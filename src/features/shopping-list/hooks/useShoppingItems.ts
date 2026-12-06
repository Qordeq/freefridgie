import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { useActiveFridgeId } from '@/entities/fridge';

import { getShoppingRepository } from '../model/shoppingRepository';

/** Живий список покупок відкритого холодильника із SQLite. */
export function useShoppingItems() {
  const fridgeId = useActiveFridgeId();
  const { data, updatedAt } = useLiveQuery(getShoppingRepository().listQuery(fridgeId), [fridgeId]);
  return { items: data, loaded: updatedAt !== undefined };
}
