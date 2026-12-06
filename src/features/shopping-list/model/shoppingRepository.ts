import { randomUUID } from 'expo-crypto';

import { getDb } from '@/services/db/client';

import { createShoppingRepository, type ShoppingRepository } from './createShoppingRepository';

let instance: ShoppingRepository | null = null;

export function getShoppingRepository(): ShoppingRepository {
  instance ??= createShoppingRepository(getDb(), { uuid: randomUUID, now: () => new Date() });
  return instance;
}
