import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { useActiveFridgeStore } from '../model/activeFridgeStore';
import { parseLayout, shelvesForLayout, type FridgeLayout } from '../model/layout';
import type { Fridge } from '../model/types';
import { getFridgeRepository } from '../repository/fridgeRepository';

/** Живий список холодильників (особистий першим). */
export function useFridges() {
  const { data, updatedAt } = useLiveQuery(getFridgeRepository().listQuery());
  return { fridges: data, loaded: updatedAt !== undefined };
}

/** Відкритий холодильник: вибраний користувачем, якщо він ще є, інакше особистий. */
export function useActiveFridge(): Fridge | null {
  const { fridges } = useFridges();
  const activeId = useActiveFridgeStore((s) => s.activeId);
  return fridges.find((f) => f.id === activeId) ?? fridges.find((f) => f.isPersonal) ?? null;
}

/** id відкритого холодильника (для запитів продуктів і списку покупок). */
export function useActiveFridgeId(): string | null {
  return useActiveFridge()?.id ?? null;
}

export function useFridgeMembers(fridgeId: string) {
  const { data } = useLiveQuery(getFridgeRepository().membersQuery(fridgeId), [fridgeId]);
  return data;
}

/** Розкладка полиць відкритого холодильника. */
export function useFridgeLayout(): FridgeLayout {
  return parseLayout(useActiveFridge()?.layout ?? null);
}

/** Полиці кожної зони відкритого холодильника (згори донизу). */
export function useShelves() {
  return shelvesForLayout(useFridgeLayout());
}
