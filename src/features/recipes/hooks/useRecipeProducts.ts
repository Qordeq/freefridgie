import { useFridges } from '@/entities/fridge';
import { productsInScope, useActiveProducts } from '@/entities/product';
import { useAccount } from '@/features/account';
import { useSettingsStore } from '@/features/settings';

/**
 * Продукти, з яких готуємо: відкритий холодильник, а в спільному — усі або лише мої
 * (налаштування recipeScope). Чужі за вибору «Лише мої» вважаються відсутніми.
 */
export function useRecipeProducts() {
  const { products, loaded } = useActiveProducts();
  const { fridges } = useFridges();
  const me = useAccount()?.id ?? null;
  const scope = useSettingsStore((s) => s.recipeScope);
  const chosen = productsInScope(products, scope, fridges, me);
  /** othersHidden — у холодильнику є продукти, які налаштування не дає використати. */
  return { products: chosen, loaded, othersHidden: chosen.length < products.length };
}
