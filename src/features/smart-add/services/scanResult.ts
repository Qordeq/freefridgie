import { CATEGORIES, type Category } from '@/entities/product';
import { normalizeBarcode, parseIsoDate } from '@/shared/lib';

import type { ScanResult } from './productRecognizer';

const KINDS = ['printed', 'calculated', 'month_only', 'estimated'] as const;
const SOURCES = ['openfoodfacts', 'web', 'photo', 'local'] as const;

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : null;

/** Повторна перевірка відповіді бекенду на клієнті: невідоме → null, ніколи не падати. */
export function parseScanResult(data: unknown): ScanResult {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const expiresOn = parseIsoDate(str(d.expiresOn)) ? str(d.expiresOn) : null;
  const confidence =
    typeof d.confidence === 'number' && Number.isFinite(d.confidence)
      ? Math.min(1, Math.max(0, d.confidence))
      : null;
  return {
    name: str(d.name),
    category: oneOf<Category>(CATEGORIES, d.category),
    barcode: normalizeBarcode(str(d.barcode)),
    expiresOn,
    expiryRawText: str(d.expiryRawText),
    expiryKind: expiresOn ? oneOf(KINDS, d.expiryKind) : null,
    confidence,
    source: oneOf(SOURCES, d.source),
    quantity:
      typeof d.quantity === 'number' && Number.isInteger(d.quantity) && d.quantity >= 1 ? d.quantity : null,
  };
}
