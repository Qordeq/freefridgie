import { getSupabase } from '@/services/supabase/client';

import { RecognizerError, type ProductRecognizer } from './productRecognizer';
import { createSupabaseRecognizer } from './supabaseRecognizer';

/** Бекенд не налаштовано (.env без Supabase): завжди «недоступно» → «Повторити / Вручну». */
const unavailableRecognizer: ProductRecognizer = {
  scan: () => Promise.reject(new RecognizerError('unavailable')),
};

let override: ProductRecognizer | null = null;
let supabaseRecognizer: ProductRecognizer | null = null;

/** Supabase, якщо налаштовано; інакше заглушка. */
export function getProductRecognizer(): ProductRecognizer {
  if (override) return override;
  const sb = getSupabase();
  if (!sb) return unavailableRecognizer;
  supabaseRecognizer ??= createSupabaseRecognizer(sb);
  return supabaseRecognizer;
}

/** Підміна реалізації (фейк у тестах); null — повернути стандартну. */
export function setProductRecognizer(r: ProductRecognizer | null) {
  override = r;
}
