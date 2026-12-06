import type { FRIDGE_ROLES, fridgeMembers, fridges } from '@/services/db/schema';

/** Рядок таблиці fridges (локальна копія з сервера). */
export type Fridge = typeof fridges.$inferSelect;
export type FridgeMember = typeof fridgeMembers.$inferSelect;
export type FridgeRole = (typeof FRIDGE_ROLES)[number];

/** Довжина назви холодильника (як і на сервері). */
export const MAX_FRIDGE_NAME = 40;
