import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import migrations from './migrations/migrations';
import { schema } from './schema';

const DB_NAME = 'freefridgie.db';

function open() {
  // enableChangeListener потрібен для useLiveQuery.
  return drizzle(openDatabaseSync(DB_NAME, { enableChangeListener: true }), { schema });
}

export type AppDb = ReturnType<typeof open>;

let instance: AppDb | null = null;

/**
 * Локальна SQLite — єдине джерело правди для інвентарю (offline-first).
 * Відкривається ліниво: у вебі (перегляд під час розробки) синхронний доступ
 * можливий лише після запуску воркера, тому спершу чекаємо useDatabase().
 */
export function getDb(): AppDb {
  instance ??= open();
  return instance;
}

export type DatabaseState = { ready: boolean; error: Error | null };

/** Готує БД під час старту: запускає воркер (веб) і застосовує міграції Drizzle. */
export function useDatabase(): DatabaseState {
  const [state, setState] = useState<DatabaseState>({ ready: false, error: null });

  useEffect(() => {
    let alive = true;
    (async () => {
      if (Platform.OS === 'web') await openDatabaseAsync(DB_NAME);
      await migrate(getDb(), migrations);
    })().then(
      () => {
        if (alive) setState({ ready: true, error: null });
      },
      (e: unknown) => {
        const error = e instanceof Error ? e : new Error(String(e));
        console.error('[db] init failed', error);
        if (alive) setState({ ready: false, error });
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  return state;
}
