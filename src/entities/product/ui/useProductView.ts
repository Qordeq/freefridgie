import { useTranslation } from 'react-i18next';

import type { IconName } from '@/shared/ui';

import { productProfile, type ProductProfile } from '../model/catalog';
import { daysLeft, freshnessView, type FreshnessLabel, type FreshnessView } from '../model/freshness';
import type { Owner, Product } from '../model/types';

export type ProductView = {
  /** Підпис на картці: власна назва або «Чужий продукт». */
  name: string;
  glyph: IconName;
  days: number | null;
  freshness: FreshnessView;
  /** Текст пігулки: «2 дні» / «Сьогодні» / … або власник чужого продукту. */
  label: string;
  profile: ProductProfile;
};

/** Перетворення продукту на дані для UI (mk() / stat() у прототипі). */
export function useProductView() {
  const { t } = useTranslation();

  const labelText = (l: FreshnessLabel | null): string => {
    if (!l) return '';
    if (l.key === 'expired') return t('freshness.expired');
    if (l.key === 'today') return t('freshness.today');
    if (l.key === 'days') return t('freshness.days', { count: l.count });
    return t('freshness.months', { count: l.count });
  };

  return (p: Product, today: Date): ProductView => {
    const profile = productProfile(p.name, p.category);
    if (p.isForeign) {
      const view = freshnessView(null);
      return {
        name: t('foreign.title'),
        glyph: 'user',
        days: null,
        freshness: view,
        label: t(`foreign.owners.${(p.owner ?? 0) as Owner}`),
        profile,
      };
    }
    const days = daysLeft(p.expiresOn, today);
    const view = freshnessView(days);
    return {
      name: p.name,
      glyph: profile.glyph,
      days,
      freshness: view,
      label: labelText(view.label),
      profile,
    };
  };
}
