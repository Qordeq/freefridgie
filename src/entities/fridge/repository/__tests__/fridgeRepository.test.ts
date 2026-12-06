/** Локальні холодильники на справжній SQLite (better-sqlite3) з міграціями застосунку. */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';

import { fridges, products, schema, shoppingItems } from '@/services/db/schema';

import { createFridgeRepository } from '../createFridgeRepository';

const MIGRATIONS = path.join(__dirname, '../../../../services/db/migrations');

function setup() {
  const db = drizzle(new Database(':memory:'), { schema });
  migrate(db, { migrationsFolder: MIGRATIONS });
  let n = 0;
  const repo = createFridgeRepository(db, {
    uuid: () => `f-${++n}`,
    now: () => new Date(Date.UTC(2026, 11, 6, 9)),
    personalName: () => 'Мій холодильник',
  });
  return { db, repo };
}

describe('fridgeRepository', () => {
  it('ensurePersonal створює один особистий холодильник і прописує в нього старі записи', () => {
    const { db, repo } = setup();
    db.insert(products).values({ id: 'p1', name: 'Молоко', expiresOn: '2026-12-10', addedAt: 'x' }).run();
    db.insert(shoppingItems).values({ id: 's1', name: 'хліб', createdAt: 'x' }).run();

    const home = repo.ensurePersonal();
    expect(home).toMatchObject({ id: 'f-1', name: 'Мій холодильник', isPersonal: true, pending: true });
    expect(repo.ensurePersonal().id).toBe('f-1');
    expect(db.select().from(products).get()).toMatchObject({ fridgeId: 'f-1', dirty: true });
    expect(db.select().from(shoppingItems).get()).toMatchObject({ fridgeId: 'f-1', dirty: true });
  });

  it('список: особистий першим, далі спільні за назвою; resolveActiveId падає на особистий', () => {
    const { db, repo } = setup();
    const home = repo.ensurePersonal();
    const row = { isPersonal: false, role: 'member' as const, pending: false, createdAt: 'x' };
    db.insert(fridges)
      .values([
        { id: 'b', name: 'Офіс', ...row },
        { id: 'a', name: 'Гуртожиток', ...row },
      ])
      .run();
    expect(repo.list().map((f) => f.id)).toEqual([home.id, 'a', 'b']);
    expect(repo.resolveActiveId('a')).toBe('a');
    expect(repo.resolveActiveId('gone')).toBe(home.id);
    expect(repo.resolveActiveId(null)).toBe(home.id);
  });
});

describe('fridgeRepository.addShared', () => {
  it('одразу додає створений спільний холодильник, на який можна перемкнутися', () => {
    const { repo } = setup();
    repo.ensurePersonal();
    expect(repo.addShared('s1', 'Гуртожиток')).toMatchObject({ id: 's1', isPersonal: false, role: 'owner' });
    expect(repo.resolveActiveId('s1')).toBe('s1');
    repo.addShared('s1', 'Кімната 305');
    expect(repo.getById('s1')!.name).toBe('Кімната 305');
  });
});

describe('fridgeRepository.setLayout', () => {
  it('зберігає розкладку локально й позначає для відправки', () => {
    const { repo } = setup();
    const home = repo.ensurePersonal();
    const row = repo.setLayout(home.id, { shelves: 4, door: false, drawers: 3 })!;
    expect(JSON.parse(row.layout!)).toEqual({ shelves: 4, door: false, drawers: 3 });
    expect(row.layoutDirty).toBe(true);
    expect(repo.setLayout('nope', { shelves: 1, door: true, drawers: 1 })).toBeNull();
  });
});
