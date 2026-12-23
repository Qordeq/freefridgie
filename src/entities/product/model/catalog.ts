import type { Category, Shelf, Zone } from './types';
import { SHELVES_BY_ZONE } from './types';

/**
 * Довідник «що це за продукт»: іконка, краща полиця, поради зберігання.
 * Конкретні види (kind) — з дизайну (NM/GL/BEST/TIPS у прототипі), розпізнаються за ключовими
 * словами в назві. Якщо вид не знайдено — беремо профіль категорії (доповнення, DECISIONS Q4).
 */

/** Назви іконок з дизайну, які використовує довідник (підмножина IconName з shared/ui). */
export type ProductGlyph =
  | 'milk'
  | 'cheese'
  | 'jar'
  | 'bottle'
  | 'box'
  | 'tom'
  | 'egg'
  | 'leaf'
  | 'carrot'
  | 'drum'
  | 'berry'
  | 'fish'
  | 'snow';

export const PRODUCT_KINDS = [
  'smetana',
  'kefir',
  'yogurt',
  'cheese',
  'milk',
  'butter',
  'ketchup',
  'juice',
  'tomato',
  'eggs',
  'cucumber',
  'salad',
  'carrot',
  'chicken',
  'dumplings',
  'berries',
  'fish',
] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

type Profile = { glyph: ProductGlyph; best: readonly Shelf[] };

/** GL + BEST із прототипу. */
const KINDS: Record<ProductKind, Profile & { category: Category; keywords: readonly string[] }> = {
  smetana: { glyph: 'jar', best: ['mid', 'low'], category: 'dairy', keywords: ['сметан', 'sour cream'] },
  kefir: { glyph: 'bottle', best: ['mid', 'low'], category: 'dairy', keywords: ['кефір', 'kefir'] },
  yogurt: {
    glyph: 'jar',
    best: ['mid', 'low', 'top'],
    category: 'dairy',
    keywords: ['йогурт', 'yogurt', 'yoghurt'],
  },
  milk: { glyph: 'milk', best: ['mid', 'low'], category: 'dairy', keywords: ['молок', 'milk'] },
  cheese: { glyph: 'cheese', best: ['low', 'mid'], category: 'dairy', keywords: ['сир', 'cheese'] },
  butter: {
    glyph: 'box',
    best: ['top', 'door'],
    category: 'dairy',
    keywords: ['вершкове масло', 'масло', 'butter'],
  },
  tomato: { glyph: 'tom', best: ['low'], category: 'vegetables', keywords: ['томат', 'помідор', 'tomato'] },
  eggs: { glyph: 'egg', best: ['mid', 'top'], category: 'other', keywords: ['яйц', 'яйце', 'egg'] },
  cucumber: { glyph: 'leaf', best: ['low'], category: 'vegetables', keywords: ['огір', 'cucumber'] },
  salad: { glyph: 'leaf', best: ['low'], category: 'vegetables', keywords: ['салат', 'lettuce', 'salad'] },
  carrot: {
    glyph: 'carrot',
    best: ['low'],
    category: 'vegetables',
    keywords: ['моркв', 'морков', 'carrot'],
  },
  ketchup: { glyph: 'bottle', best: ['door'], category: 'grocery', keywords: ['кетчуп', 'ketchup'] },
  juice: { glyph: 'bottle', best: ['door', 'mid'], category: 'drinks', keywords: ['сік', 'соки', 'juice'] },
  chicken: {
    glyph: 'drum',
    best: ['ftop', 'flow', 'low'],
    category: 'meat',
    keywords: ['курк', 'куряч', 'курин', 'chicken'],
  },
  dumplings: {
    glyph: 'box',
    best: ['ftop', 'flow'],
    category: 'frozen',
    keywords: ['пельмен', 'варени', 'dumpling'],
  },
  berries: {
    glyph: 'berry',
    best: ['ftop', 'flow'],
    category: 'fruits',
    keywords: ['ягід', 'ягод', 'полуниц', 'малин', 'чорниц', 'berr'],
  },
  fish: {
    glyph: 'fish',
    best: ['ftop', 'flow'],
    category: 'meat',
    keywords: ['риба', 'рибн', 'лосос', 'оселед', 'скумбр', 'fish', 'salmon'],
  },
};

/** Профілі категорій (доповнення в стилі дизайну). Запасна полиця як у прототипі: mid, low, top. */
const CATEGORY_PROFILES: Record<Category, Profile> = {
  dairy: { glyph: 'milk', best: ['mid', 'low'] },
  meat: { glyph: 'drum', best: ['low', 'ftop', 'flow'] },
  vegetables: { glyph: 'carrot', best: ['low'] },
  fruits: { glyph: 'berry', best: ['low', 'mid'] },
  bakery: { glyph: 'box', best: ['top', 'mid'] },
  drinks: { glyph: 'bottle', best: ['door', 'mid'] },
  grocery: { glyph: 'jar', best: ['door', 'top'] },
  frozen: { glyph: 'snow', best: ['ftop', 'flow'] },
  ready: { glyph: 'jar', best: ['top', 'mid'] },
  other: { glyph: 'box', best: ['mid', 'low', 'top'] },
};

/**
 * Слова, що лише схожі на ключові: сироп, сирокопчена, сиров’ялена й «сире м’ясо» — не сир,
 * куркума — не курка, «високий» — не соки.
 */
const LOOKALIKES =
  /сироп\S*|сирокопч\S*|сиров\S*|(?<!\S)сир(?:а|е|і|ий|ої|ого|их)(?!\S)|куркум\S*|\S*висок\S*|eggplant\S*|veggie\S*|peanut butter/g;

/** Вид продукту за назвою (перший збіг ключового слова, без урахування регістру). */
export function detectKind(name: string): ProductKind | null {
  const n = name.toLocaleLowerCase('uk').replace(LOOKALIKES, ' ');
  return PRODUCT_KINDS.find((k) => KINDS[k].keywords.some((w) => n.includes(w))) ?? null;
}

export type ProductProfile = {
  kind: ProductKind | null;
  glyph: ProductGlyph;
  /** Кращі полиці в порядку переваги (обидві зони). */
  best: readonly Shelf[];
  /** Ключ порад у i18n: `tips.kinds.<kind>` або `tips.categories.<category>`. */
  tipsKey: `kinds.${ProductKind}` | `categories.${Category}`;
};

export function productProfile(name: string, category: Category): ProductProfile {
  const kind = detectKind(name);
  if (kind) return { kind, glyph: KINDS[kind].glyph, best: KINDS[kind].best, tipsKey: `kinds.${kind}` };
  const p = CATEGORY_PROFILES[category];
  return { kind: null, glyph: p.glyph, best: p.best, tipsKey: `categories.${category}` };
}

/** Категорія за назвою (підказка для ручного додавання), якщо вид відомий. */
export function guessCategory(name: string): Category | null {
  const kind = detectKind(name);
  return kind ? KINDS[kind].category : null;
}

/** Додаткові полиці (більше полиць у налаштуваннях холодильника) поводяться як сусідні з дизайну. */
const SHELF_FAMILY: Partial<Record<Shelf, Shelf>> = { mid2: 'mid', mid3: 'mid', fmid: 'ftop' };
const familyOf = (s: Shelf): Shelf => SHELF_FAMILY[s] ?? s;

/**
 * Найкраща полиця в зоні серед наявних у холодильнику (available — з розкладки);
 * якщо жодна з кращих недоступна — перша полиця зони.
 */
export function bestShelf(
  profile: Pick<ProductProfile, 'best'>,
  zone: Zone,
  available: readonly Shelf[] = SHELVES_BY_ZONE[zone],
): Shelf {
  for (const b of profile.best) {
    const hit = available.find((s) => s === b) ?? available.find((s) => familyOf(s) === b);
    if (hit) return hit;
  }
  return available[0]!;
}

/** Чи гарне місце для продукту (moveItem у прототипі). */
export function isGoodShelf(profile: Pick<ProductProfile, 'best'>, shelf: Shelf): boolean {
  return profile.best.includes(shelf) || profile.best.includes(familyOf(shelf));
}

/** Зона, де продукт зазвичай зберігають (для ручного додавання). */
export function defaultZone(profile: Pick<ProductProfile, 'best'>): Zone {
  const first = profile.best[0];
  return first && SHELVES_BY_ZONE.freezer.includes(first) ? 'freezer' : 'fridge';
}
