import { create } from 'zustand';

import type { Product } from '@/entities/product';

/** Шит «Нагадати, коли … буде псуватися?» після першого збереженого продукту (SPEC §9). */
export const usePermissionPrompt = create<{
  product: Product | null;
  show: (product: Product) => void;
  hide: () => void;
}>()((set) => ({
  product: null,
  show: (product) => set({ product }),
  hide: () => set({ product: null }),
}));
