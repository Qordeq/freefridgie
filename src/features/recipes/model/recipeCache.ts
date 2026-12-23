import { useSyncExternalStore } from 'react';

import type { Recipe } from '@/entities/recipe';
import { storage } from '@/services/storage/mmkv';

/** MMKV: recipes:<cacheKey>; зберігаються останні 5 ключів (SPEC §10.5). */
export const CACHE_LIMIT = 5;
const KEYS = 'recipes:keys';
const itemKey = (key: string) => `recipes:${key}`;

export type CacheEntry = { key: string; recipes: Recipe[]; savedAt: number };

function readJson<T>(k: string): T | null {
  const raw = storage.getString(k);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const keys = (): string[] => {
  const v = readJson<unknown>(KEYS);
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
};

export function readCache(key: string): CacheEntry | null {
  const e = readJson<CacheEntry>(itemKey(key));
  return e && Array.isArray(e.recipes) ? e : null;
}

/** Найсвіжіший кеш будь-якого складу — для offline («Збережені рецепти»). */
export function readLatestCache(): CacheEntry | null {
  for (const k of keys()) {
    const e = readCache(k);
    if (e) return e;
  }
  return null;
}

const listeners = new Set<() => void>();
/** Знімок для useLatestCache; undefined — ще не читали. */
let latest: CacheEntry | null | undefined;

function setLatest(entry: CacheEntry | null) {
  latest = entry;
  listeners.forEach((notify) => notify());
}

/**
 * Найсвіжіший кеш у компоненті. Саме хук, а не readLatestCache() у рендері: React Compiler
 * запам'ятав би результат першого читання й не побачив нових рецептів.
 */
export function useLatestCache(): CacheEntry | null {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => (latest === undefined ? (latest = readLatestCache()) : latest),
  );
}

/** Усі рецепти з кешу (для екрана рецепта після перезапуску). */
export function allCachedRecipes(): Recipe[] {
  return keys().flatMap((k) => readCache(k)?.recipes ?? []);
}

export function writeCache(key: string, recipes: Recipe[], now = Date.now()): CacheEntry {
  const entry: CacheEntry = { key, recipes, savedAt: now };
  storage.set(itemKey(key), JSON.stringify(entry));
  const next = [key, ...keys().filter((k) => k !== key)];
  for (const old of next.slice(CACHE_LIMIT)) storage.remove(itemKey(old));
  storage.set(KEYS, JSON.stringify(next.slice(0, CACHE_LIMIT)));
  setLatest(entry);
  return entry;
}

export function clearRecipeCache() {
  for (const k of keys()) storage.remove(itemKey(k));
  storage.remove(KEYS);
  setLatest(null);
}
