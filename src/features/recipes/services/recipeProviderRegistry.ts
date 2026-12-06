import { getSupabase } from '@/services/supabase/client';

import { RecipeError, type RecipeProvider } from './recipeProvider';
import { createSupabaseRecipeProvider } from './supabaseRecipeProvider';

/** Бекенд не налаштовано (.env без Supabase) → стан «Рецепти недоступні». */
const unavailableProvider: RecipeProvider = {
  suggest: () => Promise.reject(new RecipeError('unavailable')),
};

let override: RecipeProvider | null = null;
let supabaseProvider: RecipeProvider | null = null;

export function getRecipeProvider(): RecipeProvider {
  if (override) return override;
  const sb = getSupabase();
  if (!sb) return unavailableProvider;
  supabaseProvider ??= createSupabaseRecipeProvider(sb);
  return supabaseProvider;
}

/** Підміна (фейк у тестах); null — стандартна. */
export function setRecipeProvider(p: RecipeProvider | null) {
  override = p;
}
