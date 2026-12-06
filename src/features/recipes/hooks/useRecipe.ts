import type { Recipe } from '@/entities/recipe';

import { allCachedRecipes } from '../model/recipeCache';
import { useFavorites } from '../model/favoritesStore';

/** Рецепт за id: обрані ♥, потім кеш MMKV (працює й після перезапуску застосунку). */
export function useRecipe(id: string | undefined): Recipe | null {
  const favorite = useFavorites((s) => s.items.find((r) => r.id === id) ?? null);
  if (!id) return null;
  return favorite ?? allCachedRecipes().find((r) => r.id === id) ?? null;
}
