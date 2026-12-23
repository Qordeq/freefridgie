import { ownerColors } from '@/shared/theme/tokens';

import { isMine, memberColors, ownerMarks } from '../owners';

const member = (userId: string, displayName = userId) => ({
  fridgeId: 'f',
  userId,
  displayName,
  role: 'member' as const,
});
const record = (addedBy: string | null, updatedAt: string | null = '2026-12-22T10:00:00Z') => ({
  addedBy,
  updatedAt,
});

describe('мітки власників', () => {
  it('моє — додане мною або щойно на цьому телефоні (ще не синхронізоване)', () => {
    expect(isMine(record('me'), 'me')).toBe(true);
    expect(isMine(record(null, null), 'me')).toBe(true);
    expect(isMine(record('olia'), 'me')).toBe(false);
    // Акаунт автора видалено: сервер лишає запис без автора — це не моє.
    expect(isMine(record(null), 'me')).toBe(false);
  });

  it('я завжди одного кольору, решта — різні, поки вистачає палітри', () => {
    const others = ownerColors.others.map((_, i) => member(`user-${i}`));
    const colors = memberColors([member('me'), ...others], 'me');
    expect(colors.get('me')).toBe(ownerColors.mine);
    const used = others.map((m) => colors.get(m.userId));
    expect(new Set(used).size).toBe(others.length);
    expect(used).not.toContain(ownerColors.mine);
  });

  it('учасників більше, ніж кольорів → кожен усе одно має колір', () => {
    const many = Array.from({ length: 12 }, (_, i) => member(`user-${i}`));
    expect([...memberColors(many, 'me').values()].filter(Boolean)).toHaveLength(12);
  });

  it('порядок списку учасників не змінює кольорів', () => {
    const list = ['a', 'b', 'c', 'me'].map((id) => member(id));
    expect(memberColors([...list].reverse(), 'me')).toEqual(memberColors(list, 'me'));
  });

  it('мітка: моє / ім’я учасника / колишній учасник', () => {
    const mark = ownerMarks([member('me', 'Роман'), member('olia', 'Оля')], 'me');
    expect(mark(record('me'))).toEqual({ mine: true, name: 'Роман', color: ownerColors.mine });
    expect(mark(record('olia'))).toMatchObject({ mine: false, name: 'Оля' });
    expect(mark(record('gone'))).toEqual({ mine: false, name: null, color: ownerColors.unknown });
  });
});
