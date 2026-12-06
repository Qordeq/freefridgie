import { asc, desc, eq, isNull } from 'drizzle-orm';

import { fridgeMembers, fridges, products, shoppingItems } from '@/services/db/schema';
import type { SyncDb } from '@/services/db/types';

import type { Fridge } from '../model/types';

export type FridgeRepositoryDeps = {
  uuid: () => string;
  now: () => Date;
  /** Назва особистого холодильника за замовчуванням (i18n). */
  personalName: () => string;
};

/**
 * Локальні холодильники (копія з сервера; змінює їх лише синхронізація й функції сервера).
 * Особистий холодильник створюється одразу локально — продукти завжди мають fridgeId,
 * навіть до першої синхронізації чи без інтернету.
 */
export function createFridgeRepository(db: SyncDb, deps: FridgeRepositoryDeps) {
  /** Особистий першим, далі спільні за назвою. */
  const listQuery = () => db.select().from(fridges).orderBy(desc(fridges.isPersonal), asc(fridges.name));

  const membersQuery = (fridgeId: string) =>
    db
      .select()
      .from(fridgeMembers)
      .where(eq(fridgeMembers.fridgeId, fridgeId))
      .orderBy(desc(fridgeMembers.role), asc(fridgeMembers.displayName));

  const getPersonal = (): Fridge | null =>
    db.select().from(fridges).where(eq(fridges.isPersonal, true)).get() ?? null;

  const getById = (id: string): Fridge | null =>
    db.select().from(fridges).where(eq(fridges.id, id)).get() ?? null;

  return {
    listQuery,
    membersQuery,
    list: (): Fridge[] => listQuery().all(),
    getById,
    getPersonal,

    /**
     * Гарантує особистий холодильник і «прописує» в нього записи без холодильника
     * (дані, створені до оновлення застосунку). Повертає особистий холодильник.
     */
    ensurePersonal(): Fridge {
      let personal = getPersonal();
      if (!personal) {
        personal = db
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
      }
      db.update(products).set({ fridgeId: personal.id, dirty: true }).where(isNull(products.fridgeId)).run();
      db.update(shoppingItems)
        .set({ fridgeId: personal.id, dirty: true })
        .where(isNull(shoppingItems.fridgeId))
        .run();
      return personal;
    },

    /** Відкритий холодильник: вибраний, якщо він ще є, інакше особистий. */
    resolveActiveId(activeId: string | null): string | null {
      if (activeId && getById(activeId)) return activeId;
      return getPersonal()?.id ?? null;
    },
  };
}

export type FridgeRepository = ReturnType<typeof createFridgeRepository>;
