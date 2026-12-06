import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { zustandStorage } from '@/services/storage/mmkv';

/** Який холодильник зараз відкрито (перемикач на Головній). null — особистий. */
export const useActiveFridgeStore = create<{
  activeId: string | null;
  setActive: (id: string | null) => void;
}>()(
  persist((set) => ({ activeId: null, setActive: (activeId) => set({ activeId }) }), {
    name: 'active-fridge',
    version: 1,
    storage: createJSONStorage(() => zustandStorage),
  }),
);
