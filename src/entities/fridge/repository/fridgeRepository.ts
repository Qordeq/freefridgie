import { randomUUID } from 'expo-crypto';

import { getDb } from '@/services/db/client';
import { i18n } from '@/shared/i18n';

import { useActiveFridgeStore } from '../model/activeFridgeStore';
import { createFridgeRepository, type FridgeRepository } from './createFridgeRepository';

let instance: FridgeRepository | null = null;

export function getFridgeRepository(): FridgeRepository {
  instance ??= createFridgeRepository(getDb(), {
    uuid: randomUUID,
    now: () => new Date(),
    personalName: () => i18n.t('fridges.personalName'),
  });
  return instance;
}

/** id відкритого холодильника для запису нових продуктів / пунктів списку. */
export function currentFridgeId(): string | null {
  return getFridgeRepository().resolveActiveId(useActiveFridgeStore.getState().activeId);
}
