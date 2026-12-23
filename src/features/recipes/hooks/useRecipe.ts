import type { Recipe } from '@/entities/recipe';

import { allCachedRecipes } from '../model/recipeCache';
import { useFavorites } from '../model/favoritesStore';

/** Рецепт за id: кеш MMKV (найновіша версія), потім обрані ♥. Працює й після перезапуску застосунку. */
export function useRecipe(id: string | undefined): Recipe | null {
  const favorite = useFavorites((s) => s.items.find((r) => r.id === id) ?? null);
  if (!id) return null;
  return allCachedRecipes().find((r) => r.id === id) ?? favorite;
}
