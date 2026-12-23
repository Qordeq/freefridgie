import { ownerColors } from '@/shared/theme';

import type { FridgeMember } from './types';

/** Хто додав запис: колір і ім'я для мітки. name = null — учасник уже вийшов із холодильника. */
export type OwnerMark = { mine: boolean; name: string | null; color: string };

type Authored = { addedBy: string | null; updatedAt: string | null };

/** Моє: додав я. Автора ставить сервер, тож щойно доданий на цьому телефоні запис — теж мій. */
export const isMine = (record: Authored, me: string | null): boolean =>
  record.addedBy === null ? record.updatedAt === null : record.addedBy === me;

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0);

/**
 * Колір кожного учасника. Я — завжди той самий колір; в інших він залежить від id,
 * тож майже не змінюється, коли хтось приєднується, і не повторюється, поки вистачає палітри.
 */
export function memberColors(members: readonly FridgeMember[], me: string | null): Map<string, string> {
  const colors = new Map<string, string>();
  const palette = ownerColors.others;
  const taken = new Set<number>();
  for (const id of members.map((m) => m.userId).sort()) {
    if (id === me) {
      colors.set(id, ownerColors.mine);
      continue;
    }
    if (taken.size === palette.length) taken.clear();
    let slot = hash(id) % palette.length;
    while (taken.has(slot)) slot = (slot + 1) % palette.length;
    taken.add(slot);
    colors.set(id, palette[slot]!);
  }
  return colors;
}

/** Мітка власника для запису спільного холодильника. */
export function ownerMarks(members: readonly FridgeMember[], me: string): (record: Authored) => OwnerMark {
  const colors = memberColors(members, me);
  const names = new Map(members.map((m) => [m.userId, m.displayName]));
  return (record) => {
    if (isMine(record, me)) return { mine: true, name: names.get(me) ?? null, color: ownerColors.mine };
    const id = record.addedBy ?? '';
    return { mine: false, name: names.get(id) ?? null, color: colors.get(id) ?? ownerColors.unknown };
  };
}
