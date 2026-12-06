import { create } from 'zustand';

/** Шит «Нагадати, коли … буде псуватися?» після першого збереженого продукту (SPEC §9). */
export const usePermissionPrompt = create<{
  name: string | null;
  show: (name: string) => void;
  hide: () => void;
}>()((set) => ({
  name: null,
  show: (name) => set({ name }),
  hide: () => set({ name: null }),
}));
