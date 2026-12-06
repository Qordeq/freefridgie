export const MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];

/** Рецепт від ШІ після перевірки (SPEC §8.5 + рішення 7: meal, vegetarian). */
export type Recipe = {
  /** hash(title) — стабільний між запитами. */
  id: string;
  title: string;
  usesProductIds: string[];
  usesPantry: string[];
  missing: string[];
  timeMinutes: number;
  servings: number;
  steps: string[];
  meal: Meal;
  vegetarian: boolean;
  /** Назви продуктів на момент генерації (для обраних, коли продукт уже з'їли). */
  productNames: Record<string, string>;
};

/** Продукт, як його бачить генерація рецептів. */
export type RecipeProduct = { id: string; name: string; daysLeft: number };
