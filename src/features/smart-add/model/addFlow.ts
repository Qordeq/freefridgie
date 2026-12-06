import { create } from 'zustand';

import type { Category, ExpiryKind, ProductSource } from '@/entities/product';
import type { ExpiryCheck } from '@/shared/lib';

/** Чернетка продукту з камери (SPEC §7.1). */
export type ProductDraft = {
  name: string | null;
  category: Category | null;
  barcode: string | null;
  expiresOn: string | null;
  expiryRawText: string | null;
  expiryKind: ExpiryKind | null;
  expiryCheck: ExpiryCheck;
  confidence: number | null;
  source: ProductSource | null;
  quantity: number;
};

export type CaptureMode = 'product' | 'date';

/** Автомат станів «Розумного додавання» (SPEC §7.1). */
export type AddFlowState =
  | { step: 'idle' }
  | { step: 'permissionDenied' }
  | { step: 'capturing'; mode: 'product'; barcode?: string }
  | { step: 'analyzing'; mode: CaptureMode; barcode?: string; draft?: ProductDraft }
  | { step: 'needDatePhoto'; draft: ProductDraft }
  | { step: 'review'; draft: ProductDraft }
  | { step: 'offline'; draft: Partial<ProductDraft> }
  | { step: 'error'; message: string; draft?: Partial<ProductDraft>; retry: RetryTarget }
  | { step: 'saved' }
  | { step: 'cancelled' };

/** Куди повертає «Повторити»: знову фото продукту чи фото дати. */
export type RetryTarget = { mode: 'product'; barcode?: string } | { mode: 'date'; draft: ProductDraft };

export type AddFlowEvent =
  | { type: 'start' }
  | { type: 'permissionDenied' }
  | { type: 'barcode'; code: string }
  | { type: 'shoot' }
  | { type: 'needDate'; draft: ProductDraft }
  | { type: 'review'; draft: ProductDraft }
  | { type: 'offline'; draft: Partial<ProductDraft> }
  | { type: 'failed'; message: string; draft?: Partial<ProductDraft> }
  | { type: 'retry' }
  | { type: 'saved' }
  | { type: 'cancel' };

/** Режим камери для поточного стану (needDatePhoto → фото місця з датою). */
export function captureModeOf(s: AddFlowState): CaptureMode | null {
  if (s.step === 'capturing') return 'product';
  if (s.step === 'needDatePhoto') return 'date';
  if (s.step === 'analyzing') return s.mode;
  return null;
}

/** Чистий перехід станів; недоречні події ігноруються (стан не змінюється). */
export function addFlowReducer(s: AddFlowState, e: AddFlowEvent): AddFlowState {
  switch (e.type) {
    case 'start':
      return { step: 'capturing', mode: 'product' };
    case 'permissionDenied':
      return { step: 'permissionDenied' };
    case 'cancel':
      return { step: 'cancelled' };
    case 'saved':
      return s.step === 'review' ? { step: 'saved' } : s;
    case 'barcode':
      return s.step === 'capturing' && s.barcode !== e.code ? { ...s, barcode: e.code } : s;
    case 'shoot':
      if (s.step === 'capturing') return { step: 'analyzing', mode: 'product', barcode: s.barcode };
      if (s.step === 'needDatePhoto')
        return { step: 'analyzing', mode: 'date', barcode: s.draft.barcode ?? undefined, draft: s.draft };
      return s;
    case 'needDate':
      return s.step === 'analyzing' ? { step: 'needDatePhoto', draft: e.draft } : s;
    case 'review':
      return s.step === 'analyzing' ? { step: 'review', draft: e.draft } : s;
    case 'offline':
      return s.step === 'analyzing' ? { step: 'offline', draft: e.draft } : s;
    case 'failed': {
      if (s.step !== 'analyzing') return s;
      const retry: RetryTarget =
        s.mode === 'date' && s.draft
          ? { mode: 'date', draft: s.draft }
          : { mode: 'product', barcode: s.barcode };
      return { step: 'error', message: e.message, draft: e.draft, retry };
    }
    case 'retry':
      if (s.step !== 'error') return s;
      return s.retry.mode === 'date'
        ? { step: 'needDatePhoto', draft: s.retry.draft }
        : { step: 'capturing', mode: 'product', barcode: s.retry.barcode };
  }
}

export const useAddFlow = create<{ state: AddFlowState; dispatch: (e: AddFlowEvent) => AddFlowState }>()(
  (set, get) => ({
    state: { step: 'idle' },
    dispatch: (e) => {
      const next = addFlowReducer(get().state, e);
      set({ state: next });
      return next;
    },
  }),
);
