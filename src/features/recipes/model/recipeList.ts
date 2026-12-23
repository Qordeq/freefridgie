import type { Recipe, RecipeProduct } from '@/entities/recipe';

export const RECIPE_FILTERS = ['all', 'breakfast', 'lunch', 'dinner', 'quick', 'vegetarian', 'mine'] as const;
export type RecipeFilter = (typeof RECIPE_FILTERS)[number];

/** «До 20 хв» (рішення 7). */
export const QUICK_MINUTES = 20;
/** «Рятує»: продукт, якому лишилось ≤ 3 днів (як «Потребують уваги»). */
export const RESCUE_DAYS = 3;

export function matchesFilter(r: Recipe, f: RecipeFilter): boolean {
  switch (f) {
    case 'all':
      return true;
    case 'quick':
      return r.timeMinutes <= QUICK_MINUTES;
    case 'vegetarian':
      return r.vegetarian;
    case 'mine':
      return r.missing.length === 0;
    default:
      return r.meal === f;
  }
}

/** Пошук локально (рішення 7): назва страви або будь-який інгредієнт. */
export function matchesQuery(r: Recipe, query: string): boolean {
  const q = query.trim().toLocaleLowerCase('uk');
  if (!q) return true;
  const hay = [r.title, ...Object.values(r.productNames), ...r.missing, ...r.usesPantry];
  return hay.some((s) => s.toLocaleLowerCase('uk').includes(q));
}

/**
 * Порядок на екрані: рецепти з продуктом із deep link (?focus) → обрані ♥ → решта
 * (у порядку validateRecipes: спершу ті, що рятують продукт, який псується найраніше).
 */
export function arrangeRecipes({
  recipes,
  favorites,
  filter,
  query,
  focus,
}: {
  recipes: readonly Recipe[];
  favorites: readonly Recipe[];
  filter: RecipeFilter;
  query: string;
  focus?: string;
}): Recipe[] {
  const favIds = new Set(favorites.map((r) => r.id));
  // Обраний рецепт, який підібрано знову, показуємо в новій версії: у старій — продукти, яких уже немає.
  const fresh = new Map(recipes.map((r) => [r.id, r]));
  const merged = [...favorites.map((r) => fresh.get(r.id) ?? r), ...recipes.filter((r) => !favIds.has(r.id))];
  const rank = (r: Recipe) => (focus && r.usesProductIds.includes(focus) ? 0 : favIds.has(r.id) ? 1 : 2);
  return merged
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => matchesFilter(r, filter) && matchesQuery(r, query))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    .map(({ r }) => r);
}

/** Продукт, який рецепт «рятує» (найменше днів, ≤ RESCUE_DAYS), серед тих, що ще є вдома. */
export function rescuedProduct(r: Recipe, products: readonly RecipeProduct[]): RecipeProduct | null {
  const byId = new Map(products.map((p) => [p.id, p]));
  let best: RecipeProduct | null = null;
  for (const id of r.usesProductIds) {
    const p = byId.get(id);
    if (p && p.daysLeft <= RESCUE_DAYS && (!best || p.daysLeft < best.daysLeft)) best = p;
  }
  return best;
}
