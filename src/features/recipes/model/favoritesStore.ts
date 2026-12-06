import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Recipe } from '@/entities/recipe';
import { zustandStorage } from '@/services/storage/mmkv';

/**
 * ♥ рецепта (рішення 6): цілі рецепти в MMKV — показуються першими
 * й не зникають, коли кеш оновлюється або продукт уже з'їли.
 */
type FavoritesState = {
  /** Новіші — першими. */
  items: Recipe[];
  toggle: (recipe: Recipe) => void;
};

export const useFavorites = create<FavoritesState>()(
  persist(
    (set) => ({
      items: [],
      toggle: (recipe) =>
        set((s) =>
          s.items.some((r) => r.id === recipe.id)
            ? { items: s.items.filter((r) => r.id !== recipe.id) }
            : { items: [recipe, ...s.items] },
        ),
    }),
    { name: 'recipe-favorites', version: 1, storage: createJSONStorage(() => zustandStorage) },
  ),
);

export const useIsFavorite = (id: string) => useFavorites((s) => s.items.some((r) => r.id === id));
