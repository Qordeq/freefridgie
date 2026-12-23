import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Recipe, RecipeProduct } from '@/entities/recipe';
import { useSettingsStore } from '@/features/settings';
import { isOnline } from '@/services/network/useIsOnline';
import { useToday } from '@/shared/lib';

import { readCache, useLatestCache, writeCache } from '../model/recipeCache';
import { MIN_PRODUCTS, recipeProductsOf, recipesCacheKey } from '../model/recipeInputs';
import { failureOf, RecipeError, type RecipeFailure, type RecipeRequest } from '../services/recipeProvider';
import { getRecipeProvider } from '../services/recipeProviderRegistry';

import { useRecipeProducts } from './useRecipeProducts';

/** Максимум назв у exclude (бекенд приймає 20). */
const EXCLUDE_LIMIT = 20;

export type RecipesStatus =
  | { kind: 'loadingProducts' }
  /** othersHidden — продуктів замало, бо вибрано «Лише мої». */
  | { kind: 'needMore'; othersHidden: boolean }
  | { kind: 'loading' }
  /**
   * saved — кеш іншого складу: рецепти для поточного ще підбираються (updating)
   * або їх не вдалося отримати (failure).
   */
  | { kind: 'ready'; recipes: Recipe[]; saved: false }
  | { kind: 'ready'; recipes: Recipe[]; saved: true; updating: boolean; failure: RecipeFailure | null }
  | { kind: 'error'; failure: RecipeFailure };

async function fetchRecipes(request: RecipeRequest): Promise<Recipe[]> {
  if (!(await isOnline())) throw new RecipeError('network');
  return getRecipeProvider().suggest(request);
}

/**
 * Рецепти для поточного складу (SPEC §10.2, §10.5): кеш MMKV як initialData,
 * запит — лише якщо для складу ще немає кешу; поки його немає (завантаження, збій, offline) —
 * останній кеш. active — екран відкрито: у фоні не генеруємо, щоб кожен доданий продукт
 * не витрачав ліміт ШІ.
 */
export function useRecipes(active: boolean) {
  const { products, loaded, othersHidden } = useRecipeProducts();
  const today = useToday();
  const pantry = useSettingsStore((s) => s.pantry);
  const maxMissing = useSettingsStore((s) => s.maxMissing);
  const maxTimeMinutes = useSettingsStore((s) => s.maxTimeMinutes);
  const queryClient = useQueryClient();
  const latest = useLatestCache();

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
      // Порожню відповідь не зберігаємо: вона стерла б попередні рецепти й лишилася б назавжди.
      if (recipes.length > 0) writeCache(key, recipes);
      return recipes;
    },
    enabled: active && loaded && enough,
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
  else if (!enough) status = { kind: 'needMore', othersHidden };
  else if (query.data) status = { kind: 'ready', recipes: query.data, saved: false };
  else {
    // Під час повторної спроби (isFetching) попередня помилка вже не актуальна.
    const failure = query.isError && !query.isFetching ? failureOf(query.error) : null;
    const recipes = latest?.recipes ?? [];
    if (recipes.length > 0) status = { kind: 'ready', recipes, saved: true, updating: !failure, failure };
    else if (failure) status = { kind: 'error', failure };
    else status = { kind: 'loading' };
  }

  return {
    status,
    products: items,
    retry: () => void query.refetch(),
    more: (shown: readonly Recipe[]) => more.mutateAsync(shown),
    moreLoading: more.isPending,
  };
}
