import { daysLeft, type Product } from '@/entities/product';
import type { RecipeProduct } from '@/entities/recipe';
import { fnv1a } from '@/shared/lib';

/** Мінімум продуктів для генерації (SPEC §10.2). */
export const MIN_PRODUCTS = 2;

/**
 * Що бачить генерація: свої активні непрострочені продукти (чужі не йдуть у рецепти — рішення 3),
 * спершу ті, що псуються раніше.
 */
export function recipeProductsOf(products: readonly Product[], today: Date): RecipeProduct[] {
  return products
    .filter((p) => p.status === 'active' && !p.isForeign)
    .map((p) => ({ id: p.id, name: p.name, daysLeft: daysLeft(p.expiresOn, today) }))
    .filter((p): p is RecipeProduct => p.daysLeft !== null && p.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name, 'uk'));
}

/** Ключ кешу (SPEC §10.5): склад + дні до кінця терміну + налаштування. */
export function recipesCacheKey(
  products: readonly RecipeProduct[],
  maxMissing: number,
  maxTimeMinutes: number,
): string {
  const items = products.map((p) => `${p.id}:${p.daysLeft}`).sort();
  return fnv1a(`${items.join('|')}|${maxMissing}|${maxTimeMinutes}`);
}
