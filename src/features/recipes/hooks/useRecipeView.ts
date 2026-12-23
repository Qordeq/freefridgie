import { useTranslation } from 'react-i18next';

import { daysLeft, productProfile, type Product } from '@/entities/product';
import type { Recipe } from '@/entities/recipe';
import type { IconName } from '@/shared/ui';

import { recipeArt, type RecipeArt } from '../model/recipeArt';
import { RESCUE_DAYS } from '../model/recipeList';

export type IngredientView = {
  key: string;
  name: string;
  glyph: IconName;
  /** Продукт ще вдома (pk + ✓) чи його бракує (py + «+»). */
  have: boolean;
  productId?: string;
};

export type RecipeView = {
  art: RecipeArt;
  minutes: string;
  /** «Усе є» / «Не вистачає N». */
  status: { label: string; complete: boolean };
  /** «Псується: сир (завтра)» — доповнення за SPEC §6. */
  rescue: string | null;
  /** Продукт із позначки rescue: на картці його чип не повторюємо. */
  rescueId: string | null;
  ingredients: IngredientView[];
};

const lowerFirst = (s: string, lng: string) => s.charAt(0).toLocaleLowerCase(lng) + s.slice(1);

/** Рецепт → дані картки (як recipes.map у прототипі). */
export function useRecipeView(products: readonly Product[], today: Date) {
  const { t, i18n } = useTranslation();
  const byId = new Map(products.map((p) => [p.id, p]));

  return (r: Recipe): RecipeView => {
    const own = r.usesProductIds.map((id) => ({ id, product: byId.get(id) ?? null }));
    const ingredients: IngredientView[] = [
      ...own.map(({ id, product }) => {
        const name = product?.name ?? r.productNames[id] ?? '';
        return {
          key: `p:${id}`,
          name,
          glyph: productProfile(name, product?.category ?? 'other').glyph,
          have: product !== null,
          productId: id,
        };
      }),
      ...r.missing.map((name, i) => ({
        key: `m:${i}`,
        name,
        glyph: productProfile(name, 'other').glyph,
        have: false,
      })),
    ];
    const lacking = ingredients.filter((i) => !i.have).length;

    let rescue: { product: Product; days: number } | null = null;
    for (const { product } of own) {
      const d = product ? daysLeft(product.expiresOn, today) : null;
      if (product && d !== null && d >= 0 && d <= RESCUE_DAYS && (!rescue || d < rescue.days)) {
        rescue = { product, days: d };
      }
    }
    const main = rescue?.product ?? own.find((o) => o.product)?.product ?? null;
    const mainName = main?.name ?? r.productNames[r.usesProductIds[0] ?? ''] ?? null;

    return {
      art: recipeArt(mainName, main?.category ?? null),
      minutes: t('recipes.minutes', { count: r.timeMinutes }),
      status:
        lacking === 0
          ? { label: t('recipes.allSet'), complete: true }
          : { label: t('recipes.missing', { count: lacking }), complete: false },
      rescue: rescue
        ? t('recipes.saves', {
            name: lowerFirst(rescue.product.name, i18n.language),
            when:
              rescue.days === 0
                ? t('recipes.when.today')
                : rescue.days === 1
                  ? t('recipes.when.tomorrow')
                  : t('recipes.when.inDays', { count: rescue.days }),
          })
        : null,
      rescueId: rescue?.product.id ?? null,
      ingredients,
    };
  };
}
