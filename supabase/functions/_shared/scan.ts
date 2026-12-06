import { asCategory, type Category } from './categories.ts';
import { isValidEan13, normalizeBarcode } from './ean.ts';
import { addDaysIso, parseIsoDate, validateExpiry, type ExpiryCheck } from './expiry.ts';

export type ScanInput = {
  imageBase64: string;
  barcode?: string | null;
  knownName?: string | null;
  mode: 'full' | 'date_only';
};

/** Відповідь клієнту (SPEC §7.4). */
export type ScanResult = {
  name: string | null;
  category: Category | null;
  barcode: string | null;
  expiresOn: string | null;
  expiryRawText: string | null;
  /** estimated — продукт без пакування: дата = сьогодні + типовий термін зберігання від ШІ. */
  expiryKind: 'printed' | 'calculated' | 'month_only' | 'estimated' | null;
  confidence: number | null;
  source: 'openfoodfacts' | 'web' | 'photo' | null;
  /** Кількість штук на фото (яйця, яблука); null — не визначено. */
  quantity: number | null;
};

/** Сирі дані запиту A (фото). */
export type PhotoData = {
  expiresOn?: unknown;
  expiryRawText?: unknown;
  expiryKind?: unknown;
  confidence?: unknown;
  name?: unknown;
  category?: unknown;
  barcodeDigits?: unknown;
  packaged?: unknown;
  shelfLifeDays?: unknown;
  quantity?: unknown;
};

const MAX_SHELF_DAYS = 90;
const MAX_QUANTITY = 60;

/** Ціле число в межах [1, max] або null. */
function intInRange(v: unknown, max: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const n = Math.round(v);
  return n >= 1 && n <= max ? n : null;
}

export type NameHit = { name: string; category: Category | null };

export type ScanDeps = {
  /** Open Food Facts; помилка/таймаут = null. */
  off: (barcode: string) => Promise<NameHit | null>;
  /** Запит A: фото → дата (+ назва, якщо needName). Помилка — пробрасується (5xx). */
  photo: (imageBase64: string, needName: boolean) => Promise<PhotoData>;
  /** Запит B: Gemini + Google Search за штрихкодом; без джерел або помилка = null. */
  web: (barcode: string) => Promise<NameHit | null>;
  todayIso: string;
  log?: (msg: string, data: Record<string, unknown>) => void;
};

const EXPIRY_KINDS = ['printed', 'calculated', 'month_only'] as const;

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Алгоритм SPEC §8.4: OFF / web за штрихкодом паралельно з фото; фото дає дату (і назву про запас). */
export async function scanProduct(input: ScanInput, deps: ScanDeps): Promise<ScanResult> {
  const barcode = normalizeBarcode(input.barcode);
  const needName = input.mode === 'full' && !str(input.knownName);

  const byBarcode = async (code: string): Promise<(NameHit & { source: 'openfoodfacts' | 'web' }) | null> => {
    const off = await deps.off(code).catch(() => null);
    if (off) return { ...off, source: 'openfoodfacts' };
    const web = await deps.web(code).catch(() => null);
    return web ? { ...web, source: 'web' } : null;
  };

  const [named, photo] = await Promise.all([
    needName && barcode ? byBarcode(barcode) : Promise.resolve(null),
    deps.photo(input.imageBase64, needName),
  ]);

  // Крок 5: цифри штрихкоду з фото → ще одна спроба Open Food Facts.
  const digits = str(photo.barcodeDigits)?.replace(/\D/g, '') ?? null;
  const photoBarcode = digits && isValidEan13(digits) ? digits : null;
  let hit = named;
  if (needName && !hit && photoBarcode && photoBarcode !== barcode) {
    const off = await deps.off(photoBarcode).catch(() => null);
    if (off) hit = { ...off, source: 'openfoodfacts' };
  }

  const photoName = needName ? str(photo.name) : null;
  const name = needName ? (hit?.name ?? photoName) : (str(input.knownName) ?? null);
  const category = needName ? (hit?.category ?? asCategory(photo.category)) : null;
  const source = !needName ? null : hit ? hit.source : photoName ? 'photo' : null;

  const printed = parseIsoDate(str(photo.expiresOn)) ? str(photo.expiresOn) : null;
  // Продукт без пакування й без штампа: орієнтовна дата з типового терміну зберігання.
  const shelfDays = intInRange(photo.shelfLifeDays, MAX_SHELF_DAYS);
  const estimated =
    !printed && needName && photo.packaged === false && shelfDays
      ? addDaysIso(deps.todayIso, shelfDays)
      : null;
  const expiresOn = printed ?? estimated;
  const kind = str(photo.expiryKind);
  const confidence =
    typeof photo.confidence === 'number' && Number.isFinite(photo.confidence)
      ? Math.min(1, Math.max(0, photo.confidence))
      : null;

  const result: ScanResult = {
    name,
    category: name ? category : null,
    barcode: barcode ?? photoBarcode,
    expiresOn,
    expiryRawText: printed && str(photo.expiryRawText) ? str(photo.expiryRawText) : null,
    expiryKind: estimated
      ? 'estimated'
      : printed && kind && (EXPIRY_KINDS as readonly string[]).includes(kind)
        ? (kind as ScanResult['expiryKind'])
        : printed
          ? 'printed'
          : null,
    confidence,
    source,
    quantity: needName ? intInRange(photo.quantity, MAX_QUANTITY) : null,
  };
  const check: ExpiryCheck = validateExpiry(result.expiresOn, deps.todayIso);
  deps.log?.('scan', {
    mode: input.mode,
    source,
    hasName: !!name,
    check,
    confidence,
    estimated: !!estimated,
  });
  return result;
}

/** Відповідь запиту B — JSON текстом, можливо в ```-блоці. Не розібралося → null. */
export function parseWebAnswer(
  text: string | null | undefined,
): { name: string | null; category: Category | null } | null {
  if (!text) return null;
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    const data = JSON.parse(m[0]) as { name?: unknown; category?: unknown };
    return { name: str(data.name), category: asCategory(data.category) };
  } catch {
    return null;
  }
}
