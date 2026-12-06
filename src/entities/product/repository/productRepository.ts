import { randomUUID } from 'expo-crypto';

import { currentFridgeId } from '@/entities/fridge';
import { getDb } from '@/services/db/client';
import { requestSync } from '@/services/sync/signal';

import { createProductRepository, type ProductRepository } from './createProductRepository';

let instance: ProductRepository | null = null;

/** Репозиторій застосунку поверх expo-sqlite (після готовності БД — див. useDatabase). */
export function getProductRepository(): ProductRepository {
  instance ??= createProductRepository(getDb(), {
    uuid: randomUUID,
    now: () => new Date(),
    fridgeId: currentFridgeId,
    onChange: requestSync,
  });
  return instance;
}
