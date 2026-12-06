import { asc, desc, eq } from 'drizzle-orm';

import { shoppingItems } from '@/services/db/schema';
import type { SyncDb } from '@/services/db/types';

export type ShoppingItem = typeof shoppingItems.$inferSelect;

export type ShoppingRepositoryDeps = { uuid: () => string; now: () => Date };

/** Довжина назви пункту (як назва продукту). */
export const MAX_ITEM_NAME = 60;

/** Довжина поля «скільки купити». */
export const MAX_ITEM_NOTE = 20;

const clean = (name: string, max = MAX_ITEM_NAME) => name.trim().replace(/\s+/g, ' ').slice(0, max);

/** Список покупок (SPEC §4 shopping_items, §10.3). Фабрика — для тестів на better-sqlite3. */
export function createShoppingRepository(db: SyncDb, deps: ShoppingRepositoryDeps) {
  /** Некуплені зверху (новіші першими), куплені — внизу. */
  const listQuery = () =>
    db
      .select()
      .from(shoppingItems)
      .orderBy(asc(shoppingItems.done), desc(shoppingItems.createdAt), asc(shoppingItems.name));

  /**
   * Некуплений пункт з такою ж назвою без урахування регістру — щоб не дублювати.
   * Порівнюємо в JS: lower() у SQLite не знає кирилиці.
   */
  const findOpen = (name: string): ShoppingItem | null => {
    const key = name.toLocaleLowerCase('uk');
    const open = db.select().from(shoppingItems).where(eq(shoppingItems.done, false)).all();
    return open.find((i) => i.name.toLocaleLowerCase('uk') === key) ?? null;
  };

  const repo = {
    listQuery,
    list: (): ShoppingItem[] => listQuery().all(),

    /** Додає пункт; порожня назва → null; такий самий некуплений → повертає наявний. */
    add(name: string): ShoppingItem | null {
      const n = clean(name);
      if (!n) return null;
      const existing = findOpen(n);
      if (existing) return existing;
      return db
        .insert(shoppingItems)
        .values({ id: deps.uuid(), name: n, done: false, createdAt: deps.now().toISOString() })
        .returning()
        .get();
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
      return (
        db
          .update(shoppingItems)
          .set({ done })
          .where(eq(shoppingItems.id, id))
          .returning({ id: shoppingItems.id })
          .all().length > 0
      );
    },

    /**
     * Редагування пункту: назва (порожня — без змін) і «скільки купити» (порожньо — прибрати).
     * Повертає оновлений пункт або null, якщо такого немає / назва порожня.
     */
    update(id: string, patch: { name: string; note?: string | null }): ShoppingItem | null {
      const name = clean(patch.name);
      if (!name) return null;
      const note = patch.note ? clean(patch.note, MAX_ITEM_NOTE) || null : null;
      return (
        db.update(shoppingItems).set({ name, note }).where(eq(shoppingItems.id, id)).returning().get() ?? null
      );
    },

    remove(id: string): boolean {
      return (
        db.delete(shoppingItems).where(eq(shoppingItems.id, id)).returning({ id: shoppingItems.id }).all()
          .length > 0
      );
    },

    /** «Очистити куплене». */
    clearDone(): number {
      return db
        .delete(shoppingItems)
        .where(eq(shoppingItems.done, true))
        .returning({ id: shoppingItems.id })
        .all().length;
    },
  };
  return repo;
}

export type ShoppingRepository = ReturnType<typeof createShoppingRepository>;
