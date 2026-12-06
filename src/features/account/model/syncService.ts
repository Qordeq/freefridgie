import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';

import { getFridgeRepository } from '@/entities/fridge';
import { getDb } from '@/services/db';
import { storage } from '@/services/storage/mmkv';
import { getSupabase } from '@/services/supabase/client';
import { createSyncEngine, type SyncEngine, type SyncKv } from '@/services/sync/engine';
import { createSupabaseRemote } from '@/services/sync/supabaseRemote';
import { i18n } from '@/shared/i18n';

export type SyncStatus = 'idle' | 'syncing' | 'error';

type SyncState = { status: SyncStatus; lastSyncedAt: string | null };

/** Стан синхронізації для інтерфейсу (рядок «Синхронізовано о …» у профілі). */
export const useSyncStore = create<SyncState>(() => ({ status: 'idle', lastSyncedAt: null }));

const kv: SyncKv = {
  get: (key) => storage.getString(key),
  set: (key, value) => storage.set(key, value),
  remove: (key) => {
    storage.remove(key);
  },
  keys: () => storage.getAllKeys(),
};

let engine: SyncEngine | null = null;

function getEngine(): SyncEngine | null {
  const sb = getSupabase();
  if (!sb) return null;
  engine ??= createSyncEngine({
    db: getDb(),
    remote: createSupabaseRemote(sb),
    kv,
    uuid: randomUUID,
    now: () => new Date(),
    personalName: () => i18n.t('fridges.personalName'),
  });
  return engine;
}

/**
 * Синхронізувати зараз. Без мережі просто тихо падає зі статусом error —
 * дані лишаються в SQLite і підуть наступного разу.
 */
export async function syncNow(): Promise<boolean> {
  const e = getEngine();
  if (!e) return false;
  getFridgeRepository().ensurePersonal();
  useSyncStore.setState({ status: 'syncing' });
  try {
    const outcome = await e.sync();
    useSyncStore.setState(
      outcome === 'synced' ? { status: 'idle', lastSyncedAt: new Date().toISOString() } : { status: 'idle' },
    );
    return outcome === 'synced';
  } catch (err) {
    if (__DEV__) console.warn(String(err));
    useSyncStore.setState({ status: 'error' });
    return false;
  }
}
