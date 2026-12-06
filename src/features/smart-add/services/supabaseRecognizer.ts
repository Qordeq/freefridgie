import { FunctionsFetchError, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';

import { ensureSession } from '@/services/supabase/client';

import { RecognizerError, type ProductRecognizer } from './productRecognizer';
import { parseScanResult } from './scanResult';

/** Gemini з пошуком інколи думає довго; далі — «Повторити / Вручну». */
const TIMEOUT_MS = 45_000;

/** SupabaseProductRecognizer (SPEC §7.4): supabase.functions.invoke('scan-product'). */
export function createSupabaseRecognizer(sb: SupabaseClient): ProductRecognizer {
  return {
    async scan(input) {
      const signedIn = await ensureSession().catch(() => false);
      if (!signedIn) throw new RecognizerError('network');
      const { data, error } = await sb.functions.invoke('scan-product', { body: input, timeout: TIMEOUT_MS });
      if (error) {
        if (error instanceof FunctionsHttpError) {
          const status = (error.context as { status?: number } | undefined)?.status;
          throw new RecognizerError(status === 429 ? 'limit' : 'server');
        }
        throw new RecognizerError(error instanceof FunctionsFetchError ? 'network' : 'server');
      }
      return parseScanResult(data);
    },
  };
}
