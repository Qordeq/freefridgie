import { randomUUID } from 'expo-crypto';

import { getDb } from '@/services/db/client';

import { createProductRepository, type ProductRepository } from './createProductRepository';

let instance: ProductRepository | null = null;

/** Репозиторій застосунку поверх expo-sqlite (після готовності БД — див. useDatabase). */
export function getProductRepository(): ProductRepository {
  instance ??= createProductRepository(getDb(), { uuid: randomUUID, now: () => new Date() });
  return instance;
}
