import { createMMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

/** Єдиний екземпляр MMKV (налаштування, кеш рецептів, прапорці). */
export const storage = createMMKV({ id: 'freefridgie' });

/** Адаптер для zustand/persist. */
export const zustandStorage: StateStorage = {
  getItem: (name) => storage.getString(name) ?? null,
  setItem: (name, value) => storage.set(name, value),
  removeItem: (name) => {
    storage.remove(name);
  },
};
