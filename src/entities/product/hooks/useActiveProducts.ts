import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { useActiveFridgeId } from '@/entities/fridge';

import { getProductRepository } from '../repository/productRepository';

/** Живий список активних продуктів відкритого холодильника (без дублювання в zustand, SPEC §16). */
export function useActiveProducts() {
  const fridgeId = useActiveFridgeId();
  const { data, error, updatedAt } = useLiveQuery(getProductRepository().activeQuery(fridgeId), [fridgeId]);
  return { products: data, error, loaded: updatedAt !== undefined };
}

/** Активні продукти всіх моїх холодильників (нагадування). */
export function useAllActiveProducts() {
  const { data, error, updatedAt } = useLiveQuery(getProductRepository().activeQuery('all'));
  return { products: data, error, loaded: updatedAt !== undefined };
}
