import { create } from 'zustand';

import type { Zone } from '@/entities/product';

type InventoryUiState = {
  /** Вибрана зона на Головній (filter у прототипі). */
  zone: Zone;
  /** Щойно доданий продукт — підсвічується (.nw). */
  newId: string | null;
  setZone: (zone: Zone) => void;
  /** Показати новий продукт: перемкнути зону й підсвітити картку. */
  showAdded: (id: string, zone: Zone) => void;
  clearNew: () => void;
};

/** Стан інтерфейсу Головної (не дані: інвентар живе лише в SQLite). */
export const useInventoryUi = create<InventoryUiState>((set) => ({
  zone: 'fridge',
  newId: null,
  setZone: (zone) => set({ zone }),
  showAdded: (id, zone) => set({ newId: id, zone }),
  clearNew: () => set({ newId: null }),
}));
