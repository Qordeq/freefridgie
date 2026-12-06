/** Список покупок на справжній SQLite (better-sqlite3) з міграціями застосунку. */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';

import { schema } from '@/services/db/schema';

import { createShoppingRepository, MAX_ITEM_NAME } from '../model/createShoppingRepository';

const MIGRATIONS = path.join(__dirname, '../../../services/db/migrations');

function setup() {
  const db = drizzle(new Database(':memory:'), { schema });
  migrate(db, { migrationsFolder: MIGRATIONS });
  let n = 0;
  let clock = Date.UTC(2026, 11, 6, 9, 0);
  return createShoppingRepository(db, { uuid: () => `s-${++n}`, now: () => new Date((clock += 1000)) });
}

describe('shoppingRepository', () => {
  it('додає пункт, чистить пробіли й обрізає довгу назву', () => {
    const repo = setup();
    expect(repo.add('  хліб   житній ')).toMatchObject({ id: 's-1', name: 'хліб житній', done: false });
    expect(repo.add('   ')).toBeNull();
    expect(repo.add('x'.repeat(100))!.name).toHaveLength(MAX_ITEM_NAME);
  });

  it('не дублює некуплений пункт (без регістру), але дозволяє після покупки', () => {
    const repo = setup();
    const a = repo.add('Хліб')!;
    expect(repo.add('хліб')!.id).toBe(a.id);
    repo.setDone(a.id, true);
    expect(repo.add('хліб')!.id).not.toBe(a.id);
    expect(repo.list()).toHaveLength(2);
  });

  it('update змінює назву й «скільки купити»; порожня назва не зберігається', () => {
    const repo = setup();
    const a = repo.add('молоко')!;
    expect(repo.update(a.id, { name: '  Молоко 2.5% ', note: ' 2 л ' })).toMatchObject({
      name: 'Молоко 2.5%',
      note: '2 л',
    });
    expect(repo.update(a.id, { name: 'Молоко', note: '' })).toMatchObject({ name: 'Молоко', note: null });
    expect(repo.update(a.id, { name: '   ', note: '1 л' })).toBeNull();
    expect(repo.list()[0]).toMatchObject({ name: 'Молоко', note: null });
    expect(repo.update('nope', { name: 'Хліб' })).toBeNull();
  });

  it('addMany рахує лише нові пункти', () => {
    const repo = setup();
    repo.add('сметана');
    expect(repo.addMany(['Сметана', 'родзинки', ' ', 'родзинки'])).toBe(1);
    expect(repo.list().map((i) => i.name)).toEqual(['родзинки', 'сметана']);
  });

  it('некуплені зверху (новіші першими), куплені внизу; clearDone і remove', () => {
    const repo = setup();
    const a = repo.add('a')!;
    const b = repo.add('b')!;
    const c = repo.add('c')!;
    repo.setDone(b.id, true);
    expect(repo.list().map((i) => i.name)).toEqual(['c', 'a', 'b']);
    expect(repo.remove(c.id)).toBe(true);
    expect(repo.remove(c.id)).toBe(false);
    expect(repo.clearDone()).toBe(1);
    expect(repo.list().map((i) => i.id)).toEqual([a.id]);
  });
});
