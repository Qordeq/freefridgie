import type { SHELVES, ZONES } from '@/services/db/schema';

type Shelf = (typeof SHELVES)[number];
type Zone = (typeof ZONES)[number];

/** Розкладка холодильника: скільки полиць, чи є полиці на дверцятах, скільки шухляд у морозилці. */
export type FridgeLayout = { shelves: number; door: boolean; drawers: number };

export const LAYOUT_LIMITS = { shelves: { min: 1, max: 5 }, drawers: { min: 1, max: 3 } } as const;

/** Як у дизайні: верхня, середня, нижня полиці, дверцята і дві шухляди. */
export const DEFAULT_LAYOUT: FridgeLayout = { shelves: 3, door: true, drawers: 2 };

/** Полиці холодильника за кількістю (згори донизу). */
const FRIDGE_SHELVES: Record<number, readonly Shelf[]> = {
  1: ['mid'],
  2: ['top', 'low'],
  3: ['top', 'mid', 'low'],
  4: ['top', 'mid', 'mid2', 'low'],
  5: ['top', 'mid', 'mid2', 'mid3', 'low'],
};
const FREEZER_DRAWERS: Record<number, readonly Shelf[]> = {
  1: ['ftop'],
  2: ['ftop', 'flow'],
  3: ['ftop', 'fmid', 'flow'],
};
/** Повний порядок згори донизу — щоб знайти найближчу наявну полицю. */
const FRIDGE_ORDER: readonly Shelf[] = ['top', 'mid', 'mid2', 'mid3', 'low'];
const FREEZER_ORDER: readonly Shelf[] = ['ftop', 'fmid', 'flow'];

const clampInt = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

/** Розкладка з JSON (локальна колонка чи сервер); будь-яке сміття → значення за замовчуванням. */
export function parseLayout(raw: unknown): FridgeLayout {
  let v: unknown = raw;
  if (typeof raw === 'string') {
    try {
      v = JSON.parse(raw);
    } catch {
      v = null;
    }
  }
  if (!v || typeof v !== 'object') return DEFAULT_LAYOUT;
  const o = v as Record<string, unknown>;
  const { shelves, drawers } = LAYOUT_LIMITS;
  return {
    shelves: clampInt(o.shelves, shelves.min, shelves.max, DEFAULT_LAYOUT.shelves),
    door: typeof o.door === 'boolean' ? o.door : DEFAULT_LAYOUT.door,
    drawers: clampInt(o.drawers, drawers.min, drawers.max, DEFAULT_LAYOUT.drawers),
  };
}

/** Полиці кожної зони цього холодильника, згори донизу. */
export function shelvesForLayout(layout: FridgeLayout): Record<Zone, readonly Shelf[]> {
  const fridge = FRIDGE_SHELVES[layout.shelves] ?? FRIDGE_SHELVES[DEFAULT_LAYOUT.shelves]!;
  const freezer = FREEZER_DRAWERS[layout.drawers] ?? FREEZER_DRAWERS[DEFAULT_LAYOUT.drawers]!;
  return { fridge: layout.door ? [...fridge, 'door'] : fridge, freezer };
}

/**
 * Де показати продукт, якщо його полиці в цьому холодильнику вже немає (полиці прибрали
 * в налаштуваннях): найближча наявна полиця тієї ж зони. Сам запис не змінюється —
 * якщо полицю повернуть, продукт знову стоятиме на ній.
 */
export function fitShelf(shelf: Shelf, layout: FridgeLayout): Shelf {
  const zones = shelvesForLayout(layout);
  const isFreezer = FREEZER_ORDER.includes(shelf);
  const available = isFreezer ? zones.freezer : zones.fridge;
  if (available.includes(shelf)) return shelf;
  // Дверцят немає → найнижча полиця.
  if (shelf === 'door') return zones.fridge[zones.fridge.length - 1]!;
  const order = isFreezer ? FREEZER_ORDER : FRIDGE_ORDER;
  const at = order.indexOf(shelf);
  let best = available[0]!;
  let dist = Infinity;
  for (const s of available) {
    const i = order.indexOf(s);
    if (i < 0) continue;
    const d = Math.abs(i - at);
    // При рівній відстані — нижча полиця (продукт «падає» вниз).
    if (d < dist || (d === dist && i > at)) {
      best = s;
      dist = d;
    }
  }
  return best;
}

export function serializeLayout(layout: FridgeLayout): string {
  return JSON.stringify(parseLayout(layout));
}
