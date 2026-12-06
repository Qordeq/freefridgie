/** suggest-recipes (SPEC §8.5, §10.4): чиста логіка без Deno й мережі. */

export const MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];

export type RecipeProductInput = { id: string; name: string; daysLeft: number };

export type RecipesInput = {
  products: RecipeProductInput[];
  pantry: string[];
  maxMissing: number;
  maxTimeMinutes: number;
  exclude: string[];
};

/** Рецепт від моделі після перевірки (+ meal і vegetarian — рішення 7). */
export type Recipe = {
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
};

export class InputError extends Error {}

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

/** Вхід від клієнта: лише активні непрострочені продукти, обмеження розмірів. */
export function parseRecipesInput(body: unknown): RecipesInput {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(b.products)) throw new InputError('products');
  const products = b.products
    .map((p) => {
      const o = (p ?? {}) as Record<string, unknown>;
      const id = str(o.id, 64);
      const name = str(o.name, 80);
      const daysLeft =
        typeof o.daysLeft === 'number' && Number.isFinite(o.daysLeft) ? Math.round(o.daysLeft) : null;
      return id && name && daysLeft !== null && daysLeft >= 0 ? { id, name, daysLeft } : null;
    })
    .filter((p): p is RecipeProductInput => p !== null)
    .slice(0, 40);
  if (products.length < 2) throw new InputError('too_few_products');
  return {
    products,
    pantry: strList(b.pantry, 30, 40),
    maxMissing: int(b.maxMissing, 0, 2, 2),
    maxTimeMinutes: int(b.maxTimeMinutes, 5, 180, 30),
    exclude: strList(b.exclude, 20),
  };
}

export function recipesPrompt(input: RecipesInput): string {
  return `Ти помічник студента, який хоче не викидати їжу. Запропонуй 3–4 різні прості страви з продуктів користувача.

Правила:
- ПРІОРИТЕТ: продукти з найменшим daysLeft. Кожна страва має використати хоча б один продукт з daysLeft <= 3, якщо такі є.
- Продукти зі списку pantry можна використовувати без обмежень.
- Дозволено, щоб бракувало не більше ${input.maxMissing} інгредієнтів — вкажи їх у "missing". Краще 0 відсутніх, ніж 2.
- До ${input.maxTimeMinutes} хвилин, звичайне обладнання гуртожитку (плита, сковорідка, каструля, мікрохвильовка).
- Посилайся на продукти користувача ТІЛЬКИ через їхні id у usesProductIds.
- Не повторюй страви: ${JSON.stringify(input.exclude)}.
- Мова: українська. Кроки — короткі, 3–8 кроків.
- meal — breakfast, lunch або dinner; vegetarian — true, якщо без м'яса й риби.

Продукти: ${JSON.stringify(input.products)}
Базові продукти (pantry): ${JSON.stringify(input.pantry)}`;
}

/** JSON-схема відповіді (для Gemini responseSchema і як опис для Groq). */
export const RECIPE_FIELDS = [
  'title',
  'usesProductIds',
  'usesPantry',
  'missing',
  'timeMinutes',
  'servings',
  'steps',
  'meal',
  'vegetarian',
] as const;

/** Стабільний id рецепта з назви (FNV-1a 32 біти, base36). */
export function hashTitle(title: string): string {
  let h = 0x811c9dc5;
  for (const ch of title.trim().toLowerCase()) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `r${h.toString(36)}`;
}

/** Сирий рецепт від моделі → Recipe або null (сміття відкидаємо). */
function normalize(raw: unknown): Omit<Recipe, 'id'> | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const title = str(r.title, 80);
  const steps = strList(r.steps, 12, 300);
  if (!title || steps.length === 0) return null;
  const meal = MEALS.find((m) => m === r.meal) ?? 'lunch';
  return {
    title,
    usesProductIds: [...new Set(strList(r.usesProductIds, 12, 64))],
    usesPantry: strList(r.usesPantry, 12, 40),
    missing: strList(r.missing, 6, 60),
    timeMinutes: int(r.timeMinutes, 1, 240, 20),
    servings: int(r.servings, 1, 12, 2),
    steps,
    meal,
    vegetarian: r.vegetarian === true,
  };
}

/**
 * SPEC §10.4: лише рецепти з реальними id продуктів, не більше maxMissing відсутніх;
 * спершу ті, що рятують продукт, який псується найраніше; без дублів назв.
 */
export function validateRecipes(
  raw: unknown,
  products: readonly { id: string; daysLeft: number }[],
  maxMissing: number,
): Recipe[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set<string>();
  const minDays = (r: Omit<Recipe, 'id'>) =>
    Math.min(...r.usesProductIds.map((id) => byId.get(id)!.daysLeft));
  return list
    .map(normalize)
    .filter((r): r is Omit<Recipe, 'id'> => r !== null)
    .filter((r) => r.usesProductIds.length > 0 && r.usesProductIds.every((id) => byId.has(id)))
    .filter((r) => r.missing.length <= maxMissing)
    .filter((r) => {
      const id = hashTitle(r.title);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .sort((a, b) => minDays(a) - minDays(b) || a.missing.length - b.missing.length)
    .map((r) => ({ ...r, id: hashTitle(r.title) }));
}

/** Відповідь Groq / текстова відповідь: {"recipes":[…]} → масив або null. */
export function parseRecipesJson(text: string | null | undefined): unknown[] | null {
  if (!text) return null;
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    const data = JSON.parse(m[0]) as { recipes?: unknown };
    return Array.isArray(data.recipes) ? data.recipes : null;
  } catch {
    return null;
  }
}
