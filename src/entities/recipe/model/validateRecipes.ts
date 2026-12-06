import { fnv1a } from '@/shared/lib';

import { MEALS, type Recipe, type RecipeProduct } from './types';

/** Стабільний id рецепта з назви (FNV-1a, як на бекенді). */
export const hashTitle = (title: string): string => `r${fnv1a(title.trim().toLowerCase())}`;

const str = (v: unknown, max = 120): string | null =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
const strList = (v: unknown, maxItems: number, maxLen = 80): string[] =>
  Array.isArray(v)
    ? v
        .map((x) => str(x, maxLen))
        .filter((x): x is string => x !== null)
        .slice(0, maxItems)
    : [];
const int = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

/**
 * Повторна перевірка на клієнті (SPEC §10.4): лише реальні id продуктів, ≤ maxMissing відсутніх,
 * спершу рецепти, що рятують продукт, який псується найраніше. Сміття відкидається.
 */
export function validateRecipes(
  raw: unknown,
  products: readonly RecipeProduct[],
  maxMissing: number,
): Recipe[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const out: Recipe[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const r = (item ?? {}) as Record<string, unknown>;
    const title = str(r.title, 80);
    const steps = strList(r.steps, 12, 300);
    const uses = [...new Set(strList(r.usesProductIds, 12, 64))];
    const missing = strList(r.missing, 6, 60);
    if (!title || steps.length === 0 || uses.length === 0) continue;
    if (!uses.every((id) => byId.has(id)) || missing.length > maxMissing) continue;
    const id = hashTitle(title);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      title,
      usesProductIds: uses,
      usesPantry: strList(r.usesPantry, 12, 40),
      missing,
      timeMinutes: int(r.timeMinutes, 1, 240, 20),
      servings: int(r.servings, 1, 12, 2),
      steps,
      meal: MEALS.find((m) => m === r.meal) ?? 'lunch',
      vegetarian: r.vegetarian === true,
      productNames: Object.fromEntries(uses.map((u) => [u, byId.get(u)!.name])),
    });
  }
  const minDays = (r: Recipe) => Math.min(...r.usesProductIds.map((u) => byId.get(u)!.daysLeft));
  return out.sort((a, b) => minDays(a) - minDays(b) || a.missing.length - b.missing.length);
}
