import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getShoppingRepository } from '../model/shoppingRepository';

/** Живий список покупок із SQLite. */
export function useShoppingItems() {
  const { data, updatedAt } = useLiveQuery(getShoppingRepository().listQuery());
  return { items: data, loaded: updatedAt !== undefined };
}
