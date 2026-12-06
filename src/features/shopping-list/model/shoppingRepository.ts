import { randomUUID } from 'expo-crypto';

import { currentFridgeId } from '@/entities/fridge';
import { getDb } from '@/services/db/client';
import { requestSync } from '@/services/sync/signal';

import { createShoppingRepository, type ShoppingRepository } from './createShoppingRepository';

let instance: ShoppingRepository | null = null;

export function getShoppingRepository(): ShoppingRepository {
  instance ??= createShoppingRepository(getDb(), {
    uuid: randomUUID,
    now: () => new Date(),
    fridgeId: currentFridgeId,
    onChange: requestSync,
  });
  return instance;
}
