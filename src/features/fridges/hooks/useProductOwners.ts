import { ownerMarks, useFridgeMembers, useFridges, type OwnerMark } from '@/entities/fridge';
import type { Product } from '@/entities/product';
import { useAccount } from '@/features/account';

/**
 * Мітки власників для продуктів холодильника. null — мітка не потрібна:
 * холодильник особистий, у спільному поки лише я, або акаунт ще завантажується.
 */
export function useProductOwners(fridgeId: string | null): (p: Product) => OwnerMark | null {
  const me = useAccount()?.id ?? null;
  const { fridges } = useFridges();
  const members = useFridgeMembers(fridgeId ?? '');
  const shared = fridges.some((f) => f.id === fridgeId && !f.isPersonal);
  if (!shared || me === null || members.length < 2) return () => null;
  return ownerMarks(members, me);
}
