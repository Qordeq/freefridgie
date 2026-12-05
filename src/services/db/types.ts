import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type { Schema } from './schema';

/**
 * Синхронна Drizzle-БД з нашою схемою. Під неї підходить і expo-sqlite (застосунок),
 * і better-sqlite3 (unit-тести репозиторіїв на справжній SQLite з тими ж міграціями).
 */
export type SyncDb = BaseSQLiteDatabase<'sync', unknown, Schema>;
