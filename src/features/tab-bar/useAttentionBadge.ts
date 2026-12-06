import { daysLeft, needsAttention, useActiveProducts } from '@/entities/product';
import { useToday } from '@/shared/lib';

/** Бейдж «Сповіщень»: свої продукти, що прострочені або псуються протягом 3 днів (att у прототипі). */
export function useAttentionBadge(): number {
  const today = useToday();
  const { products } = useActiveProducts();
  return products.filter((p) => !p.isForeign && needsAttention(daysLeft(p.expiresOn, today))).length;
}
