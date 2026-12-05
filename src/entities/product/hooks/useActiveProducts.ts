import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getProductRepository } from '../repository/productRepository';

/** Живий список активних продуктів із SQLite (без дублювання в zustand, SPEC §16). */
export function useActiveProducts() {
  const { data, error, updatedAt } = useLiveQuery(getProductRepository().activeQuery());
  return { products: data, error, loaded: updatedAt !== undefined };
}
