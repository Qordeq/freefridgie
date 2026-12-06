import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useActiveProducts } from '@/entities/product';
import type { Recipe, RecipeProduct } from '@/entities/recipe';
import { useSettingsStore } from '@/features/settings';
import { isOnline } from '@/services/network/useIsOnline';
import { useToday } from '@/shared/lib';

import { readCache, readLatestCache, writeCache } from '../model/recipeCache';
import { MIN_PRODUCTS, recipeProductsOf, recipesCacheKey } from '../model/recipeInputs';
import { failureOf, RecipeError, type RecipeFailure, type RecipeRequest } from '../services/recipeProvider';
import { getRecipeProvider } from '../services/recipeProviderRegistry';

/** Максимум назв у exclude (бекенд приймає 20). */
const EXCLUDE_LIMIT = 20;

export type RecipesStatus =
  | { kind: 'loadingProducts' }
  | { kind: 'needMore' }
  | { kind: 'loading' }
  /** saved — offline-кеш іншого складу («Збережені рецепти»). */
  | { kind: 'ready'; recipes: Recipe[]; saved: boolean }
  | { kind: 'error'; failure: RecipeFailure };

async function fetchRecipes(request: RecipeRequest): Promise<Recipe[]> {
  if (!(await isOnline())) throw new RecipeError('network');
  return getRecipeProvider().suggest(request);
}

/**
 * Рецепти для поточного складу (SPEC §10.2, §10.5): кеш MMKV як initialData,
 * запит — лише якщо для складу ще немає кешу; offline → останній кеш або «Немає зв'язку».
 */
export function useRecipes() {
  const { products, loaded } = useActiveProducts();
  const today = useToday();
  const pantry = useSettingsStore((s) => s.pantry);
  const maxMissing = useSettingsStore((s) => s.maxMissing);
  const maxTimeMinutes = useSettingsStore((s) => s.maxTimeMinutes);
  const queryClient = useQueryClient();

  const items: RecipeProduct[] = recipeProductsOf(products, today);
  const key = recipesCacheKey(items, maxMissing, maxTimeMinutes);
  const enough = items.length >= MIN_PRODUCTS;
  const request = (exclude: string[]): RecipeRequest => ({
    products: items,
    pantry,
    maxMissing,
    maxTimeMinutes,
    exclude,
  });

  const query = useQuery({
    queryKey: ['recipes', key],
    queryFn: async () => {
      const recipes = await fetchRecipes(request([]));
      writeCache(key, recipes);
      return recipes;
    },
    enabled: loaded && enough,
    staleTime: Infinity,
    initialData: () => readCache(key)?.recipes,
    initialDataUpdatedAt: () => readCache(key)?.savedAt,
  });

  // «Інші варіанти»: новий запит з exclude; порожня відповідь не стирає поточні рецепти.
  const more = useMutation({
    mutationFn: (shown: readonly Recipe[]) =>
      fetchRecipes(request(shown.map((r) => r.title).slice(0, EXCLUDE_LIMIT))),
    onSuccess: (recipes) => {
      if (recipes.length === 0) return;
      writeCache(key, recipes);
      queryClient.setQueryData(['recipes', key], recipes);
    },
  });

  let status: RecipesStatus;
  if (!loaded) status = { kind: 'loadingProducts' };
  else if (!enough) status = { kind: 'needMore' };
  else if (query.data) status = { kind: 'ready', recipes: query.data, saved: false };
  else if (query.isError) {
    const failure = failureOf(query.error);
    const latest = failure === 'network' ? readLatestCache() : null;
    status = latest ? { kind: 'ready', recipes: latest.recipes, saved: true } : { kind: 'error', failure };
  } else status = { kind: 'loading' };

  return {
    status,
    products: items,
    retry: () => void query.refetch(),
    more: (shown: readonly Recipe[]) => more.mutateAsync(shown),
    moreLoading: more.isPending,
  };
}
