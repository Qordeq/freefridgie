import { isMine, type Fridge } from '@/entities/fridge';

import type { Product } from './types';

/** Чиї продукти враховувати у спільному холодильнику (нагадування, рецепти). */
export type ProductScope = 'all' | 'mine';

/** Усі продукти або лише мої: особистий холодильник + додане мною в спільних. */
export function productsInScope(
  products: readonly Product[],
  scope: ProductScope,
  fridges: readonly Fridge[],
  me: string | null,
): Product[] {
  if (scope === 'all') return [...products];
  const shared = new Set(fridges.filter((f) => !f.isPersonal).map((f) => f.id));
  return products.filter((p) => p.fridgeId === null || !shared.has(p.fridgeId) || isMine(p, me));
}
