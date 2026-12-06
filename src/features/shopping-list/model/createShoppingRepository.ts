import { and, asc, desc, eq, isNull, sql, type SQL } from 'drizzle-orm';

import { shoppingItems } from '@/services/db/schema';
import type { SyncDb } from '@/services/db/types';

export type ShoppingItem = typeof shoppingItems.$inferSelect;

export type ShoppingRepositoryDeps = {
  uuid: () => string;
  now: () => Date;
  /** Відкритий холодильник: у кожного холодильника свій список покупок. */
  fridgeId?: () => string | null;
  /** Після кожного запису — сигнал синхронізації. */
  onChange?: () => void;
};

/** Довжина назви пункту (як назва продукту). */
export const MAX_ITEM_NAME = 60;

/** Довжина поля «скільки купити». */
export const MAX_ITEM_NOTE = 20;

const clean = (name: string, max = MAX_ITEM_NAME) => name.trim().replace(/\s+/g, ' ').slice(0, max);

/** Локальна зміна: позначити для відправки на сервер і збільшити лічильник версії. */
const touched = () => ({ dirty: true, rev: sql`${shoppingItems.rev} + 1` });

/**
 * Список покупок відкритого холодильника (SPEC §4 shopping_items, §10.3).
 * Фабрика — для тестів на better-sqlite3.
 */
export function createShoppingRepository(db: SyncDb, deps: ShoppingRepositoryDeps) {
  const currentFridge = () => deps.fridgeId?.() ?? null;
  const changed = () => deps.onChange?.();
  const alive = eq(shoppingItems.deleted, false);
  const inFridge = (fridgeId: string | null): SQL =>
    fridgeId === null ? isNull(shoppingItems.fridgeId) : eq(shoppingItems.fridgeId, fridgeId);
  const byId = (id: string) => and(eq(shoppingItems.id, id), alive);

  /** Некуплені зверху (новіші першими), куплені — внизу. */
  const listQuery = (fridgeId: string | null = currentFridge()) =>
    db
      .select()
      .from(shoppingItems)
      .where(and(alive, inFridge(fridgeId)))
      .orderBy(asc(shoppingItems.done), desc(shoppingItems.createdAt), asc(shoppingItems.name));

  /**
   * Некуплений пункт з такою ж назвою без урахування регістру — щоб не дублювати.
   * Порівнюємо в JS: lower() у SQLite не знає кирилиці.
   */
  const findOpen = (name: string): ShoppingItem | null => {
    const key = name.toLocaleLowerCase('uk');
    const open = db
      .select()
      .from(shoppingItems)
      .where(and(eq(shoppingItems.done, false), alive, inFridge(currentFridge())))
      .all();
    return open.find((i) => i.name.toLocaleLowerCase('uk') === key) ?? null;
  };

  const write = <T>(result: T, ok: boolean): T => {
    if (ok) changed();
    return result;
  };

  const repo = {
    listQuery,
    list: (fridgeId?: string | null): ShoppingItem[] => listQuery(fridgeId).all(),

    /** Додає пункт; порожня назва → null; такий самий некуплений → повертає наявний. */
    add(name: string): ShoppingItem | null {
      const n = clean(name);
      if (!n) return null;
      const existing = findOpen(n);
      if (existing) return existing;
      const created = db
        .insert(shoppingItems)
        .values({
          id: deps.uuid(),
          name: n,
          done: false,
          createdAt: deps.now().toISOString(),
          fridgeId: currentFridge(),
          dirty: true,
          rev: 1,
        })
        .returning()
        .get();
      return write(created, true);
    },

    /** «Додати відсутнє до списку покупок»: повертає кількість нових пунктів. */
    addMany(names: readonly string[]): number {
      let added = 0;
      for (const name of names) {
        const n = clean(name);
        if (!n || findOpen(n)) continue;
        repo.add(n);
        added++;
      }
      return added;
    },

    setDone(id: string, done: boolean): boolean {
      const ok =
        db
          .update(shoppingItems)
          .set({ done, ...touched() })
          .where(byId(id))
          .returning({ id: shoppingItems.id })
          .all().length > 0;
      return write(ok, ok);
    },

    /**
     * Редагування пункту: назва (порожня — без змін) і «скільки купити» (порожньо — прибрати).
     * Повертає оновлений пункт або null, якщо такого немає / назва порожня.
     */
    update(id: string, patch: { name: string; note?: string | null }): ShoppingItem | null {
      const name = clean(patch.name);
      if (!name) return null;
      const note = patch.note ? clean(patch.note, MAX_ITEM_NOTE) || null : null;
      const updated =
        db
          .update(shoppingItems)
          .set({ name, note, ...touched() })
          .where(byId(id))
          .returning()
          .get() ?? null;
      return write(updated, updated !== null);
    },

    /** М'яке видалення: остаточно стирається після того, як про нього дізнався сервер. */
    remove(id: string): boolean {
      const ok =
        db
          .update(shoppingItems)
          .set({ deleted: true, ...touched() })
          .where(byId(id))
          .returning({ id: shoppingItems.id })
          .all().length > 0;
      return write(ok, ok);
    },

    /** «Очистити куплене» у відкритому холодильнику. */
    clearDone(): number {
      const n = db
        .update(shoppingItems)
        .set({ deleted: true, ...touched() })
        .where(and(eq(shoppingItems.done, true), alive, inFridge(currentFridge())))
        .returning({ id: shoppingItems.id })
        .all().length;
      return write(n, n > 0);
    },
  };
  return repo;
}

export type ShoppingRepository = ReturnType<typeof createShoppingRepository>;
