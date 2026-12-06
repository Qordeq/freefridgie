import { detectKind, type Category, type ProductKind } from '@/entities/product';

/** Фон картки: стіл (t) і три кольори страви (k) — як RS у прототипі. */
export type RecipeArt = { table: string; food: readonly [string, string, string] };

// Палітри взято з рецептів дизайну (RS): вид продукту → страва з ним.
const BY_KIND: Partial<Record<ProductKind, RecipeArt>> = {
  chicken: { table: '#3A2A22', food: ['#C98A4B', '#D8402F', '#6EA043'] },
  eggs: { table: '#2E2A24', food: ['#F2C230', '#F7DB7A', '#6EA043'] },
  cheese: { table: '#34261C', food: ['#D9A04A', '#E8B866', '#F4EFE6'] },
  tomato: { table: '#1F3326', food: ['#D8402F', '#78B44A', '#F4EFE6'] },
  milk: { table: '#3A3128', food: ['#E8D3A8', '#C79A5B', '#F4EFE6'] },
  dumplings: { table: '#2A2F36', food: ['#E8D3A8', '#F4EFE6', '#6EA043'] },
  fish: { table: '#232B33', food: ['#E7A36A', '#F2D45C', '#78B44A'] },
  carrot: { table: '#3A2A1C', food: ['#E8843A', '#F4EFE6', '#78B44A'] },
  berries: { table: '#2E2233', food: ['#B03A6B', '#7A3FA0', '#F4EFE6'] },
  kefir: { table: '#34281E', food: ['#D9A04A', '#E8C27A', '#F4EFE6'] },
  cucumber: { table: '#2C3326', food: ['#F2C230', '#78B44A', '#D9A04A'] },
};

/** Доповнення (DECISIONS): фон за категорією головного продукту, якщо вид невідомий. */
const BY_CATEGORY: Record<Category, RecipeArt> = {
  dairy: BY_KIND.eggs!,
  meat: BY_KIND.chicken!,
  vegetables: BY_KIND.tomato!,
  fruits: BY_KIND.berries!,
  bakery: BY_KIND.cheese!,
  drinks: BY_KIND.kefir!,
  grocery: BY_KIND.milk!,
  frozen: BY_KIND.dumplings!,
  ready: { table: '#2F2620', food: ['#C98A4B', '#78B44A', '#D8402F'] },
  other: BY_KIND.cucumber!,
};

export function recipeArt(mainName: string | null, category: Category | null): RecipeArt {
  const kind = mainName ? detectKind(mainName) : null;
  return (kind && BY_KIND[kind]) || BY_CATEGORY[category ?? 'other'];
}
