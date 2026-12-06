import { and, eq, inArray, isNull, notInArray } from 'drizzle-orm';

import { fridgeMembers, fridges, products, shoppingItems } from '@/services/db/schema';
import type { SyncDb } from '@/services/db/types';

import {
  productFromRemote,
  productToRemote,
  shoppingFromRemote,
  shoppingToRemote,
  type RemoteProduct,
  type RemoteShoppingItem,
} from './mapping';
import type { RemoteFridge, RemoteUser, SyncRemote, SyncTable } from './remote';

/** Простий ключ-значення (MMKV у застосунку, Map у тестах). */
export type SyncKv = {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
  keys(): string[];
};

export type SyncEngineDeps = {
  db: SyncDb;
  remote: SyncRemote;
  kv: SyncKv;
  uuid: () => string;
  now: () => Date;
  personalName: () => string;
};

export type SyncOutcome = 'synced' | 'no-user';

const PAGE = 500;
const KEY_USER = 'sync.user';
const KEY_ANON = 'sync.userAnon';
const CURSOR = 'sync.cursor.';
const cursorKey = (table: SyncTable, fridgeId: string) => `${CURSOR}${table}.${fridgeId}`;

/**
 * Двостороння синхронізація локальної SQLite з Supabase (offline-first).
 *
 * 1. Хто увійшов: якщо інший користувач — дані анонімного переходять в акаунт, а після виходу
 *    з акаунта локальні дані стираються (вони лишаються на сервері).
 * 2. Особистий холодильник: створюється на сервері з локальним id (або зводиться до наявного).
 * 3. Список холодильників і учасників — з сервера; холодильники, з яких вийшли, прибираються.
 * 4. Відправка: усі рядки з dirty = true (upsert). Позначка знімається, лише якщо рядок не змінився
 *    під час відправки (rev той самий). Надіслані видалення стираються локально.
 * 5. Отримання: рядки, змінені після курсора (окремий курсор на кожен холодильник і таблицю).
 *    Локальні незбережені зміни не перезаписуються — їх буде надіслано наступним кроком.
 */
export function createSyncEngine(deps: SyncEngineDeps) {
  const { db, remote, kv } = deps;
  let running: Promise<SyncOutcome> | null = null;
  let again = false;

  const clearCursors = () => {
    for (const k of kv.keys()) if (k.startsWith(CURSOR)) kv.remove(k);
  };

  const dropFridgeData = (ids: string[]) => {
    if (ids.length === 0) return;
    db.delete(products).where(inArray(products.fridgeId, ids)).run();
    db.delete(shoppingItems).where(inArray(shoppingItems.fridgeId, ids)).run();
    db.delete(fridgeMembers).where(inArray(fridgeMembers.fridgeId, ids)).run();
    db.delete(fridges).where(inArray(fridges.id, ids)).run();
    for (const id of ids) {
      kv.remove(cursorKey('products', id));
      kv.remove(cursorKey('shopping_items', id));
    }
  };

  const localPersonal = () => {
    const found = db.select().from(fridges).where(eq(fridges.isPersonal, true)).get();
    if (found) return found;
    return db
      .insert(fridges)
      .values({
        id: deps.uuid(),
        name: deps.personalName(),
        isPersonal: true,
        role: 'owner',
        pending: true,
        createdAt: deps.now().toISOString(),
      })
      .returning()
      .get();
  };

  /** Позначити всі записи холодильника для повторної відправки (новий власник / новий id). */
  const markAllDirty = (fridgeId: string) => {
    db.update(products).set({ dirty: true }).where(eq(products.fridgeId, fridgeId)).run();
    db.update(shoppingItems).set({ dirty: true }).where(eq(shoppingItems.fridgeId, fridgeId)).run();
  };

  const handleUser = (user: RemoteUser) => {
    const prev = kv.get(KEY_USER);
    if (prev === user.id) return;
    if (prev) {
      const prevAnon = kv.get(KEY_ANON) === '1';
      const personal = localPersonal();
      if (prevAnon) {
        // Анонім увійшов в акаунт: його особисті продукти переходять в акаунт.
        const others = db
          .select({ id: fridges.id })
          .from(fridges)
          .where(eq(fridges.isPersonal, false))
          .all()
          .map((f) => f.id);
        dropFridgeData(others);
        db.delete(fridgeMembers).where(eq(fridgeMembers.fridgeId, personal.id)).run();
        db.update(fridges).set({ pending: true }).where(eq(fridges.id, personal.id)).run();
        markAllDirty(personal.id);
      } else {
        // Вийшли з акаунта: дані лишаються на сервері, на телефоні починаємо з чистого аркуша.
        dropFridgeData(
          db
            .select({ id: fridges.id })
            .from(fridges)
            .all()
            .map((f) => f.id),
        );
        localPersonal();
      }
      clearCursors();
    }
    kv.set(KEY_USER, user.id);
    kv.set(KEY_ANON, user.isAnonymous ? '1' : '0');
  };

  /** Особистий холодильник на сервері; якщо там уже інший id — переносимо записи на нього. */
  const syncPersonal = async () => {
    const personal = localPersonal();
    const serverId = await remote.ensurePersonalFridge(personal.id, personal.name);
    if (serverId === personal.id) {
      if (personal.pending)
        db.update(fridges).set({ pending: false }).where(eq(fridges.id, personal.id)).run();
      return;
    }
    db.transaction((tx) => {
      tx.update(products)
        .set({ fridgeId: serverId, dirty: true })
        .where(eq(products.fridgeId, personal.id))
        .run();
      tx.update(shoppingItems)
        .set({ fridgeId: serverId, dirty: true })
        .where(eq(shoppingItems.fridgeId, personal.id))
        .run();
      tx.delete(fridgeMembers).where(eq(fridgeMembers.fridgeId, personal.id)).run();
      tx.delete(fridges).where(eq(fridges.id, personal.id)).run();
      tx.insert(fridges)
        .values({ ...personal, id: serverId, pending: false })
        .onConflictDoUpdate({ target: fridges.id, set: { isPersonal: true, pending: false } })
        .run();
    });
  };

  /** Розкладки полиць, змінені на телефоні. Позначка знімається, якщо розкладку не змінили ще раз. */
  const pushLayouts = async () => {
    const dirty = db.select().from(fridges).where(eq(fridges.layoutDirty, true)).all();
    for (const f of dirty) {
      let value: unknown = null;
      try {
        value = f.layout ? JSON.parse(f.layout) : null;
      } catch {
        value = null;
      }
      if (value) await remote.setLayout(f.id, value);
      db.update(fridges)
        .set({ layoutDirty: false })
        .where(
          and(
            eq(fridges.id, f.id),
            f.layout === null ? isNull(fridges.layout) : eq(fridges.layout, f.layout),
          ),
        )
        .run();
    }
  };

  const applyFridges = (list: RemoteFridge[], me: string) => {
    const ids = list.map((f) => f.id);
    const gone = db
      .select({ id: fridges.id })
      .from(fridges)
      .where(ids.length > 0 ? notInArray(fridges.id, ids) : undefined)
      .all()
      .map((f) => f.id);
    dropFridgeData(gone);
    for (const f of list) {
      const role = f.members.find((m) => m.userId === me)?.role ?? 'member';
      const layout = f.layout ? JSON.stringify(f.layout) : null;
      db.insert(fridges)
        .values({
          id: f.id,
          name: f.name,
          isPersonal: f.isPersonal,
          role,
          pending: false,
          createdAt: deps.now().toISOString(),
          layout,
        })
        .onConflictDoUpdate({ target: fridges.id, set: { name: f.name, isPersonal: f.isPersonal, role } })
        .run();
      // Розкладку з сервера беремо, лише якщо на телефоні немає ще не надісланої.
      db.update(fridges)
        .set({ layout })
        .where(and(eq(fridges.id, f.id), eq(fridges.layoutDirty, false)))
        .run();
      db.delete(fridgeMembers).where(eq(fridgeMembers.fridgeId, f.id)).run();
      if (f.members.length > 0) {
        db.insert(fridgeMembers)
          .values(f.members.map((m) => ({ fridgeId: f.id, ...m })))
          .run();
      }
    }
  };

  const push = async (fridgeIds: string[]) => {
    if (fridgeIds.length === 0) return;
    const dirtyProducts = db
      .select()
      .from(products)
      .where(and(eq(products.dirty, true), inArray(products.fridgeId, fridgeIds)))
      .all();
    if (dirtyProducts.length > 0) {
      await remote.upsert('products', dirtyProducts.map(productToRemote));
      for (const p of dirtyProducts) {
        db.update(products)
          .set({ dirty: false })
          .where(and(eq(products.id, p.id), eq(products.rev, p.rev)))
          .run();
      }
      db.delete(products)
        .where(and(eq(products.deleted, true), eq(products.dirty, false)))
        .run();
    }

    const dirtyItems = db
      .select()
      .from(shoppingItems)
      .where(and(eq(shoppingItems.dirty, true), inArray(shoppingItems.fridgeId, fridgeIds)))
      .all();
    if (dirtyItems.length > 0) {
      await remote.upsert('shopping_items', dirtyItems.map(shoppingToRemote));
      for (const i of dirtyItems) {
        db.update(shoppingItems)
          .set({ dirty: false })
          .where(and(eq(shoppingItems.id, i.id), eq(shoppingItems.rev, i.rev)))
          .run();
      }
      db.delete(shoppingItems)
        .where(and(eq(shoppingItems.deleted, true), eq(shoppingItems.dirty, false)))
        .run();
    }
  };

  const applyProduct = (r: RemoteProduct) => {
    const local = db.select({ dirty: products.dirty }).from(products).where(eq(products.id, r.id)).get();
    if (local?.dirty) return;
    if (r.deleted) {
      db.delete(products).where(eq(products.id, r.id)).run();
      return;
    }
    const row = productFromRemote(r);
    db.insert(products).values(row).onConflictDoUpdate({ target: products.id, set: row }).run();
  };

  const applyShopping = (r: RemoteShoppingItem) => {
    const local = db
      .select({ dirty: shoppingItems.dirty })
      .from(shoppingItems)
      .where(eq(shoppingItems.id, r.id))
      .get();
    if (local?.dirty) return;
    if (r.deleted) {
      db.delete(shoppingItems).where(eq(shoppingItems.id, r.id)).run();
      return;
    }
    const row = shoppingFromRemote(r);
    db.insert(shoppingItems).values(row).onConflictDoUpdate({ target: shoppingItems.id, set: row }).run();
  };

  const pullTable = async (table: SyncTable, fridgeId: string) => {
    let cursor = kv.get(cursorKey(table, fridgeId)) ?? null;
    for (;;) {
      const rows = await remote.pull(table, fridgeId, cursor, PAGE);
      if (rows.length === 0) return;
      db.transaction(() => {
        for (const r of rows) {
          if (table === 'products') applyProduct(r as RemoteProduct);
          else applyShopping(r as RemoteShoppingItem);
        }
      });
      cursor = rows[rows.length - 1].updated_at ?? cursor;
      if (cursor) kv.set(cursorKey(table, fridgeId), cursor);
      if (rows.length < PAGE) return;
    }
  };

  const runOnce = async (): Promise<SyncOutcome> => {
    const user = await remote.getUser();
    if (!user) return 'no-user';
    handleUser(user);
    await syncPersonal();
    await pushLayouts();
    const list = await remote.listFridges();
    applyFridges(list, user.id);
    const ids = list.map((f) => f.id);
    await push(ids);
    for (const id of ids) {
      await pullTable('products', id);
      await pullTable('shopping_items', id);
    }
    return 'synced';
  };

  return {
    /**
     * Запустити синхронізацію. Якщо вона вже йде — після неї буде ще один прохід
     * (щоб не загубити зміни, зроблені під час відправки).
     */
    sync(): Promise<SyncOutcome> {
      if (running) {
        again = true;
        return running;
      }
      running = (async () => {
        try {
          let outcome: SyncOutcome;
          do {
            again = false;
            outcome = await runOnce();
          } while (again && outcome === 'synced');
          return outcome;
        } finally {
          running = null;
        }
      })();
      return running;
    },
  };
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;
