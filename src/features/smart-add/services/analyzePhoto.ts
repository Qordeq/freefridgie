import { guessCategory, type Product } from '@/entities/product';
import { validateExpiry } from '@/shared/lib';

import type { AddFlowEvent, CaptureMode, ProductDraft } from '../model/addFlow';
import { RecognizerError, type ProductRecognizer, type ScanResult } from './productRecognizer';

export type AnalyzeDeps = {
  recognizer: ProductRecognizer;
  isOnline: () => Promise<boolean>;
  /** Локальна історія за штрихкодом (SPEC §7.2 п.4). */
  findLocal: (barcode: string) => Pick<Product, 'name' | 'category'> | null;
  today: Date;
};

export type AnalyzeInput = {
  imageBase64: string;
  mode: CaptureMode;
  barcode?: string;
  /** Чернетка з першого фото (режим date). */
  draft?: ProductDraft;
};

export const EMPTY_DRAFT: ProductDraft = {
  name: null,
  category: null,
  barcode: null,
  expiresOn: null,
  expiryRawText: null,
  expiryKind: null,
  expiryCheck: 'missing',
  confidence: null,
  source: null,
  quantity: 1,
};

/** Межа степера кількості й CHECK у БД (products_quantity_range). */
const MAX_QUANTITY = 9;

const clean = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

/** Поля дати з відповіді ШІ + перевірка правдоподібності (SPEC §5.2). */
function dateFields(r: ScanResult, today: Date): Partial<ProductDraft> {
  return {
    expiresOn: r.expiresOn,
    expiryRawText: clean(r.expiryRawText),
    expiryKind: r.expiresOn ? r.expiryKind : null,
    expiryCheck: validateExpiry(r.expiresOn, today),
    confidence: r.confidence,
  };
}

/**
 * Фото → наступна подія автомата (SPEC §7.2–7.3):
 * offline → ручне додавання; помилка → «Повторити / Вручну» (чернетку не губимо);
 * є назва без дати → фото дати; інакше → «Перевірка даних».
 */
export async function analyzePhoto(input: AnalyzeInput, deps: AnalyzeDeps): Promise<AddFlowEvent> {
  const barcode = input.barcode ?? input.draft?.barcode ?? undefined;
  const known = input.mode === 'product' && barcode ? deps.findLocal(barcode) : null;
  const base: ProductDraft = input.draft ?? {
    ...EMPTY_DRAFT,
    barcode: barcode ?? null,
    name: known?.name ?? null,
    category: known?.category ?? null,
    source: known ? 'local' : null,
  };

  if (!(await deps.isOnline())) return { type: 'offline', draft: base };

  let r: ScanResult;
  try {
    r = await deps.recognizer.scan({
      imageBase64: input.imageBase64,
      barcode,
      knownName: base.name ?? undefined,
      // Назва вже відома (історія або перше фото) — просимо лише дату.
      mode: input.mode === 'date' || known ? 'date_only' : 'full',
    });
  } catch (e) {
    const kind = e instanceof RecognizerError ? e.kind : 'server';
    return { type: 'failed', message: kind, draft: base };
  }

  if (input.mode === 'date') {
    // Після другого фото дати може не бути — тоді порожнє поле і «барабан» (SPEC §7.3).
    return { type: 'review', draft: { ...base, ...dateFields(r, deps.today) } };
  }
  if (known) {
    const draft = { ...base, ...dateFields(r, deps.today) };
    return draft.expiresOn ? { type: 'review', draft } : { type: 'needDate', draft };
  }

  const name = clean(r.name);
  const draft: ProductDraft = {
    ...base,
    name,
    category: r.category ?? (name ? guessCategory(name) : null),
    barcode: barcode ?? r.barcode,
    source: name ? r.source : null,
    // Поштучні продукти без пакування (яйця, яблука): кількість з фото, у межах степера 1–9.
    quantity: r.quantity ? Math.min(MAX_QUANTITY, r.quantity) : base.quantity,
    ...dateFields(r, deps.today),
  };
  if (name && !draft.expiresOn) return { type: 'needDate', draft };
  return { type: 'review', draft };
}
