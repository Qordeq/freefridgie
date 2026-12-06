import { isoDateInDays } from '@/shared/lib';

import { daysLeft, freshnessView, getFreshness, needsAttention } from '../freshness';

const TODAY = new Date(2026, 11, 6, 23, 59); // пізній вечір не повинен зсувати дні

describe('getFreshness (SPEC §5.1)', () => {
  it.each([
    [-1, 'expired'],
    [0, 'critical'],
    [1, 'critical'],
    [2, 'soon'],
    [3, 'soon'],
    [4, 'fresh'],
  ] as const)('%i дн. → %s', (days, expected) => {
    expect(getFreshness(isoDateInDays(days, TODAY), TODAY)).toBe(expected);
  });

  it('daysLeft рахує календарні дні', () => {
    expect(daysLeft('2026-12-07', TODAY)).toBe(1);
    expect(daysLeft('2026-12-05', TODAY)).toBe(-1);
    expect(daysLeft(null, TODAY)).toBeNull();
  });
});

describe('freshnessView — як stat() у дизайні', () => {
  it('прострочено: червоний, «!»', () => {
    expect(freshnessView(-1)).toMatchObject({
      tone: 'pr',
      icon: 'alert',
      label: { key: 'expired' },
      badge: '!',
    });
  });
  it('сьогодні: жовтий, «0»', () => {
    expect(freshnessView(0)).toMatchObject({
      tone: 'py',
      icon: 'clock',
      label: { key: 'today' },
      badge: '0',
    });
  });
  it('1–3 дні: жовтий, цифра в бейджі', () => {
    expect(freshnessView(3)).toMatchObject({ tone: 'py', label: { key: 'days', count: 3 }, badge: '3' });
  });
  it('4–59 днів: зелений, без бейджа', () => {
    expect(freshnessView(21)).toMatchObject({
      tone: 'pk',
      icon: 'check',
      label: { key: 'days', count: 21 },
      badge: '',
    });
  });
  it('≥60 днів: місяці', () => {
    expect(freshnessView(90).label).toEqual({ key: 'months', count: 3 });
    expect(freshnessView(150).label).toEqual({ key: 'months', count: 5 });
  });
  it('без дати (чужий): нейтральний, без підпису', () => {
    expect(freshnessView(null)).toMatchObject({ tone: 'ng', icon: 'user', label: null, badge: '' });
  });
  it('needsAttention: прострочені й ≤3 дні', () => {
    expect([-2, 0, 3, 4, null].map(needsAttention)).toEqual([true, true, true, false, false]);
  });
});
