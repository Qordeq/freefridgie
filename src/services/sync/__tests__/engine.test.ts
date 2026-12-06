/** Двигун синхронізації на справжній SQLite (better-sqlite3) з фейковим сервером у пам'яті. */
import Database from 'better-sqlite3';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';

import { fridgeMembers, fridges, products, schema, shoppingItems } from '@/services/db/schema';

import { createSyncEngine, type SyncKv } from '../engine';
import type { RemoteProduct, RemoteShoppingItem } from '../mapping';
import type { RemoteFridge, RemoteRow, RemoteUser, SyncRemote, SyncTable } from '../remote';

const MIGRATIONS = path.join(__dirname, '../../db/migrations');

type ServerFridge = {
  id: string;
  name: string;
  isPersonal: boolean;
  ownerId: string;
  members: string[];
  layout?: unknown;
};

/** Мінімальна модель Supabase: холодильники, учасники, рядки з серверним updated_at. */
function fakeServer() {
  let tick = 0;
  const stamp = () => new Date(Date.UTC(2026, 11, 7, 0, 0, 0, ++tick)).toISOString();
  const state = {
    user: null as RemoteUser | null,
    fridges: new Map<string, ServerFridge>(),
    rows: {
      products: new Map<string, RemoteProduct>(),
      shopping_items: new Map<string, RemoteShoppingItem>(),
    },
    names: new Map<string, string>(),
    /** Викликається посеред upsert — імітує зміну на телефоні під час відправки. */
    duringUpsert: null as null | (() => void),
  };
  let n = 0;

  const put = <T extends SyncTable>(table: T, row: RemoteRow<T>, by: string) => {
    const map = state.rows[table] as Map<string, RemoteRow<T>>;
    const prev = map.get(row.id);
    map.set(row.id, { ...row, added_by: prev?.added_by ?? by, updated_at: stamp() });
  };

  const remote: SyncRemote = {
    getUser: async () => state.user,
    async ensurePersonalFridge(id, name) {
      const me = state.user!.id;
      const own = [...state.fridges.values()].find((f) => f.isPersonal && f.ownerId === me);
      if (own) return own.id;
      const fid = state.fridges.has(id) ? `srv-${++n}` : id;
      state.fridges.set(fid, { id: fid, name, isPersonal: true, ownerId: me, members: [me] });
      return fid;
    },
    async listFridges(): Promise<RemoteFridge[]> {
      const me = state.user!.id;
      return [...state.fridges.values()]
        .filter((f) => f.members.includes(me))
        .map((f) => ({
          id: f.id,
          name: f.name,
          isPersonal: f.isPersonal,
          layout: f.layout ?? null,
          members: f.members.map((u) => ({
            userId: u,
            role: u === f.ownerId ? ('owner' as const) : ('member' as const),
            displayName: state.names.get(u) ?? u,
          })),
        }));
    },
    async setLayout(fridgeId, layout) {
      const f = state.fridges.get(fridgeId);
      if (!f || !f.members.includes(state.user!.id)) throw new Error('not_member');
      f.layout = layout;
    },
    async upsert(table, rows) {
      state.duringUpsert?.();
      state.duringUpsert = null;
      for (const r of rows) {
        const f = state.fridges.get(r.fridge_id);
        if (!f || !f.members.includes(state.user!.id)) throw new Error('RLS: not a member');
        put(table, r, state.user!.id);
      }
    },
    async pull(table, fridgeId, since, limit) {
      return [...(state.rows[table] as Map<string, RemoteRow<typeof table>>).values()]
        .filter((r) => r.fridge_id === fridgeId && (!since || r.updated_at! > since))
        .sort((a, b) => a.updated_at!.localeCompare(b.updated_at!))
        .slice(0, limit);
    },
  };
  return { remote, state, put };
}

function setup() {
  const db = drizzle(new Database(':memory:'), { schema });
  migrate(db, { migrationsFolder: MIGRATIONS });
  const server = fakeServer();
  const store = new Map<string, string>();
  const kv: SyncKv = {
    get: (k) => store.get(k),
    set: (k, v) => void store.set(k, v),
    remove: (k) => void store.delete(k),
    keys: () => [...store.keys()],
  };
  let n = 0;
  const engine = createSyncEngine({
    db,
    remote: server.remote,
    kv,
    uuid: () => `local-${++n}`,
    now: () => new Date(Date.UTC(2026, 11, 6, 9)),
    personalName: () => 'Мій холодильник',
  });

  const addProduct = (id: string, fridgeId: string, name = id) =>
    db
      .insert(products)
      .values({
        id,
        name,
        expiresOn: '2026-12-10',
        addedAt: '2026-12-06T09:00:00.000Z',
        fridgeId,
        dirty: true,
        rev: 1,
      })
      .run();
  const personal = () => db.select().from(fridges).where(eq(fridges.isPersonal, true)).get();
  const product = (id: string) => db.select().from(products).where(eq(products.id, id)).get();
  return { db, engine, server, kv, addProduct, personal, product };
}

const remoteProduct = (id: string, fridgeId: string, extra: Partial<RemoteProduct> = {}): RemoteProduct => ({
  id,
  fridge_id: fridgeId,
  name: id,
  category: 'other',
  barcode: null,
  expires_on: '2026-12-12',
  expiry_kind: 'manual',
  quantity: 1,
  status: 'active',
  source: 'manual',
  zone: 'fridge',
  shelf: 'mid',
  is_foreign: false,
  owner: null,
  added_at: '2026-12-06T10:00:00+00:00',
  closed_at: null,
  deleted: false,
  ...extra,
});

describe('sync engine', () => {
  it('без користувача нічого не робить', async () => {
    const { engine } = setup();
    await expect(engine.sync()).resolves.toBe('no-user');
  });

  it('перший прохід: особистий холодильник з локальним id і відправка продуктів', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: true };
    await t.engine.sync();
    const home = t.personal()!;
    expect(home.pending).toBe(false);
    expect(t.server.state.fridges.get(home.id)).toMatchObject({ isPersonal: true, ownerId: 'u1' });

    t.addProduct('milk', home.id, 'Молоко');
    await t.engine.sync();
    expect(t.server.state.rows.products.get('milk')).toMatchObject({ name: 'Молоко', fridge_id: home.id });
    expect(t.product('milk')!.dirty).toBe(false);
    expect(t.db.select().from(fridgeMembers).all()).toEqual([
      { fridgeId: home.id, userId: 'u1', displayName: 'u1', role: 'owner' },
    ]);
  });

  it('отримує спільний холодильник і продукти інших учасників', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: false };
    t.server.state.fridges.set('shared', {
      id: 'shared',
      name: 'Гуртожиток',
      isPersonal: false,
      ownerId: 'u2',
      members: ['u2', 'u1'],
    });
    t.server.put('products', remoteProduct('cheese', 'shared', { expires_on: '2026-12-20' }), 'u2');
    await t.engine.sync();

    expect(t.db.select().from(fridges).where(eq(fridges.id, 'shared')).get()).toMatchObject({
      name: 'Гуртожиток',
      role: 'member',
    });
    expect(t.product('cheese')).toMatchObject({
      fridgeId: 'shared',
      addedBy: 'u2',
      expiresOn: '2026-12-20',
      addedAt: '2026-12-06T10:00:00.000Z',
      dirty: false,
    });
  });

  it('не перезаписує локальні незбережені зміни, а надсилає їх', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: false };
    await t.engine.sync();
    const home = t.personal()!.id;
    t.server.put('products', remoteProduct('egg', home, { quantity: 6 }), 'u1');
    await t.engine.sync();
    expect(t.product('egg')!.quantity).toBe(6);

    // На телефоні змінили кількість, а на сервері — назву (інший пристрій).
    t.db
      .update(products)
      .set({ quantity: 4, dirty: true, rev: sql`${products.rev} + 1` })
      .run();
    t.server.put('products', remoteProduct('egg', home, { quantity: 6, name: 'Яйця' }), 'u1');
    await t.engine.sync();
    expect(t.server.state.rows.products.get('egg')!.quantity).toBe(4);
    expect(t.product('egg')!.quantity).toBe(4);
  });

  it('зміна під час відправки лишає рядок «брудним» до наступного проходу', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: false };
    await t.engine.sync();
    const home = t.personal()!.id;
    t.addProduct('kefir', home);
    t.server.state.duringUpsert = () =>
      t.db
        .update(products)
        .set({ quantity: 2, dirty: true, rev: sql`${products.rev} + 1` })
        .where(eq(products.id, 'kefir'))
        .run();
    await t.engine.sync();
    expect(t.product('kefir')!.dirty).toBe(true);
    await t.engine.sync();
    expect(t.product('kefir')!.dirty).toBe(false);
    expect(t.server.state.rows.products.get('kefir')!.quantity).toBe(2);
  });

  it('видалення: локальне надсилається й стирається; серверне прибирає рядок', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: false };
    await t.engine.sync();
    const home = t.personal()!.id;
    t.addProduct('a', home);
    t.addProduct('b', home);
    await t.engine.sync();

    t.db
      .update(products)
      .set({ deleted: true, dirty: true, rev: sql`${products.rev} + 1` })
      .where(eq(products.id, 'a'))
      .run();
    t.server.put('products', { ...t.server.state.rows.products.get('b')!, deleted: true }, 'u1');
    await t.engine.sync();
    expect(t.server.state.rows.products.get('a')!.deleted).toBe(true);
    expect(t.product('a')).toBeUndefined();
    expect(t.product('b')).toBeUndefined();
  });

  it('анонім увійшов в акаунт: його продукти переходять в особистий холодильник акаунта', async () => {
    const t = setup();
    t.server.state.user = { id: 'anon', isAnonymous: true };
    await t.engine.sync();
    t.addProduct('apple', t.personal()!.id);
    t.db
      .insert(shoppingItems)
      .values({ id: 's1', name: 'хліб', createdAt: '2026-12-06T09:00:00.000Z', fridgeId: t.personal()!.id })
      .run();
    await t.engine.sync();

    // В акаунта вже є особистий холодильник (з іншого телефона).
    t.server.state.fridges.set('acc-home', {
      id: 'acc-home',
      name: 'Дім',
      isPersonal: true,
      ownerId: 'acc',
      members: ['acc'],
    });
    t.server.state.user = { id: 'acc', isAnonymous: false };
    await t.engine.sync();

    expect(t.personal()!.id).toBe('acc-home');
    expect(t.db.select().from(fridges).all()).toHaveLength(1);
    expect(t.server.state.rows.products.get('apple')).toMatchObject({ fridge_id: 'acc-home' });
    expect(t.server.state.rows.shopping_items.get('s1')).toMatchObject({ fridge_id: 'acc-home' });
    expect(t.product('apple')).toMatchObject({ fridgeId: 'acc-home', dirty: false });
  });

  it('вихід з акаунта: локальні дані стираються (лишаються на сервері)', async () => {
    const t = setup();
    t.server.state.user = { id: 'acc', isAnonymous: false };
    await t.engine.sync();
    t.addProduct('pear', t.personal()!.id);
    await t.engine.sync();

    t.server.state.user = { id: 'anon2', isAnonymous: true };
    await t.engine.sync();
    expect(t.product('pear')).toBeUndefined();
    expect(t.personal()).toMatchObject({ pending: false });
    expect(t.server.state.rows.products.get('pear')).toBeDefined();
  });

  it('холодильник, з якого вийшли, зникає разом із продуктами', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: false };
    t.server.state.fridges.set('shared', {
      id: 'shared',
      name: 'Офіс',
      isPersonal: false,
      ownerId: 'u2',
      members: ['u2', 'u1'],
    });
    t.server.put('products', remoteProduct('tea', 'shared'), 'u2');
    await t.engine.sync();
    expect(t.product('tea')).toBeDefined();

    t.server.state.fridges.get('shared')!.members = ['u2'];
    await t.engine.sync();
    expect(t.product('tea')).toBeUndefined();
    expect(t.db.select().from(fridges).where(eq(fridges.id, 'shared')).get()).toBeUndefined();
  });

  it('розкладка полиць: локальна зміна йде на сервер, серверна — на телефон (якщо локальної немає)', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: false };
    await t.engine.sync();
    const home = t.personal()!.id;
    const local = () => t.db.select().from(fridges).where(eq(fridges.id, home)).get()!;

    t.db
      .update(fridges)
      .set({ layout: JSON.stringify({ shelves: 4, door: false, drawers: 1 }), layoutDirty: true })
      .where(eq(fridges.id, home))
      .run();
    await t.engine.sync();
    expect(t.server.state.fridges.get(home)!.layout).toEqual({ shelves: 4, door: false, drawers: 1 });
    expect(local().layoutDirty).toBe(false);

    // Інший учасник змінив розкладку.
    t.server.state.fridges.get(home)!.layout = { shelves: 2, door: true, drawers: 3 };
    await t.engine.sync();
    expect(JSON.parse(local().layout!)).toEqual({ shelves: 2, door: true, drawers: 3 });
  });

  it('паралельні виклики sync() не запускають два проходи одночасно', async () => {
    const t = setup();
    t.server.state.user = { id: 'u1', isAnonymous: false };
    const spy = jest.spyOn(t.server.remote, 'listFridges');
    await Promise.all([t.engine.sync(), t.engine.sync(), t.engine.sync()]);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
