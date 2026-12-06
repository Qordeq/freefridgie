import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useShelves } from '@/entities/fridge';
import {
  bestShelf,
  getProductRepository,
  isGoodShelf,
  productProfile,
  zoneOfShelf,
  type Product,
  type Shelf,
} from '@/entities/product';
import { toast } from '@/shared/ui';

export type Advice = { id: string; title: string; text: string; best: Shelf };

/**
 * Переміщення продукту (moveItem у прототипі): на гарне місце — тост «Гарне місце: …»,
 * інакше панель «є краще місце» з порадою й кнопкою переміщення.
 */
export function useMoveProduct() {
  const { t } = useTranslation();
  const [advice, setAdvice] = useState<Advice | null>(null);
  const shelves = useShelves();

  const move = (p: Product, shelf: Shelf) => {
    if (p.shelf === shelf) return;
    getProductRepository().move(p.id, shelf);
    const profile = productProfile(p.name, p.category);
    if (isGoodShelf(profile, shelf, p.isForeign)) {
      setAdvice(null);
      toast(t('product.goodSpot', { shelf: t(`shelves.${shelf}`) }));
      return;
    }
    setAdvice({
      id: p.id,
      title: t('product.betterSpot', { name: p.name }),
      text: t(`tips.${profile.tipsKey}.where`),
      // Краща з наявних у цьому холодильнику (розкладка може не мати, напр., дверцят).
      best: bestShelf(
        profile,
        zoneOfShelf(profile.best[0] ?? 'mid'),
        shelves[zoneOfShelf(profile.best[0] ?? 'mid')],
      ),
    });
  };

  const accept = () => {
    if (!advice) return;
    getProductRepository().move(advice.id, advice.best);
    toast(t('product.goodSpot', { shelf: t(`shelves.${advice.best}`) }));
    setAdvice(null);
  };

  return { advice, move, accept, dismiss: () => setAdvice(null) };
}
