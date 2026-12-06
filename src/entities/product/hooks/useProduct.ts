import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { getProductRepository } from '../repository/productRepository';

/** Живий продукт за id (оновлюється після редагування / переміщення). */
export function useProduct(id: string) {
  const { data, error, updatedAt } = useLiveQuery(getProductRepository().byIdQuery(id), [id]);
  return { product: data[0] ?? null, error, loaded: updatedAt !== undefined };
}
