import { FunctionsFetchError, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';

import { validateRecipes } from '@/entities/recipe';
import { ensureSession } from '@/services/supabase/client';

import { RecipeError, type RecipeProvider } from './recipeProvider';

const TIMEOUT_MS = 45_000;

/** SupabaseRecipeProvider (SPEC §10.1) + повторна перевірка на клієнті (SPEC §10.4). */
export function createSupabaseRecipeProvider(sb: SupabaseClient): RecipeProvider {
  return {
    async suggest(input) {
      const signedIn = await ensureSession().catch(() => false);
      if (!signedIn) throw new RecipeError('network');
      const { data, error } = await sb.functions.invoke('suggest-recipes', {
        body: input,
        timeout: TIMEOUT_MS,
      });
      if (error) {
        if (error instanceof FunctionsHttpError) {
          const status = (error.context as { status?: number } | undefined)?.status;
          throw new RecipeError(status === 429 ? 'limit' : status === 503 ? 'busy' : 'server');
        }
        throw new RecipeError(error instanceof FunctionsFetchError ? 'network' : 'server');
      }
      const raw = (data as { recipes?: unknown } | null)?.recipes;
      if (!Array.isArray(raw)) throw new RecipeError('server');
      return validateRecipes(raw, input.products, input.maxMissing);
    },
  };
}
