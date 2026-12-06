export const CATEGORIES = [
  'dairy',
  'meat',
  'vegetables',
  'fruits',
  'bakery',
  'drinks',
  'grocery',
  'frozen',
  'ready',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export function asCategory(v: unknown): Category | null {
  return typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v) ? (v as Category) : null;
}

/** categories_tags Open Food Facts → наша категорія (перший збіг за пріоритетом). */
const OFF_RULES: [RegExp, Category][] = [
  [/frozen/, 'frozen'],
  [/dairies|milks|yogurts|cheeses|butters|creams|kefir/, 'dairy'],
  [/meats|poultr|sausages|hams|fishes|seafood/, 'meat'],
  [/vegetables|legumes/, 'vegetables'],
  [/fruits|berries/, 'fruits'],
  [/breads|bakery|pastries|biscuits|cakes/, 'bakery'],
  [/beverages|drinks|juices|waters|sodas|teas|coffees/, 'drinks'],
  [/meals|prepared|ready|salads|soups|pizzas|sandwiches/, 'ready'],
  [/cereals|pastas|rices|flours|sauces|condiments|groceries|snacks|sweets|spreads|oils|canned/, 'grocery'],
];

export function categoryFromOffTags(tags: readonly string[] | null | undefined): Category {
  const all = (tags ?? []).join(' ');
  for (const [re, c] of OFF_RULES) if (re.test(all)) return c;
  return 'other';
}
