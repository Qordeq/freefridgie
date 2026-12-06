import type { Category, ExpiryKind, ProductSource } from '@/entities/product';

/** Відповідь розпізнавання (SPEC §7.4). */
export type ScanResult = {
  name: string | null;
  category: Category | null;
  barcode: string | null;
  expiresOn: string | null;
  expiryRawText: string | null;
  expiryKind: Exclude<ExpiryKind, 'manual'> | null;
  confidence: number | null;
  source: Exclude<ProductSource, 'manual'> | null;
};

export type ScanInput = {
  imageBase64: string;
  barcode?: string;
  knownName?: string;
  mode: 'full' | 'date_only';
};

export interface ProductRecognizer {
  scan(input: ScanInput): Promise<ScanResult>;
}

/**
 * Чому розпізнати не вдалося: unavailable — бекенд ще не налаштовано; limit — 429;
 * server — 4xx/5xx; network — запит обірвався.
 */
export type RecognizerFailure = 'unavailable' | 'limit' | 'server' | 'network';

export class RecognizerError extends Error {
  constructor(readonly kind: RecognizerFailure) {
    super(`recognizer: ${kind}`);
    this.name = 'RecognizerError';
  }
}

/** Заглушка до підключення Supabase (етап 6): завжди «недоступно» → гілка «Повторити / Вручну». */
const unavailableRecognizer: ProductRecognizer = {
  scan: () => Promise.reject(new RecognizerError('unavailable')),
};

let current: ProductRecognizer = unavailableRecognizer;

export const getProductRecognizer = (): ProductRecognizer => current;

/** Підміна реалізації (SupabaseProductRecognizer на етапі 6, фейк у тестах). */
export function setProductRecognizer(r: ProductRecognizer | null) {
  current = r ?? unavailableRecognizer;
}
