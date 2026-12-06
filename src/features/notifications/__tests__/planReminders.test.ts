import type { Product } from '@/entities/product';
import { i18n, initI18n } from '@/shared/i18n';
import { isoDateInDays } from '@/shared/lib';

import { MAX_SCHEDULED, planReminders, reminderContent } from '../model/planReminders';

initI18n('uk');

let n = 0;
function product(name: string, expiresOn: string | null, extra: Partial<Product> = {}): Product {
  return {
    id: `p${++n}`,
    name,
    category: 'other',
    barcode: null,
    expiresOn,
    expiryKind: 'manual',
    quantity: 1,
    status: 'active',
    source: 'manual',
    zone: 'fridge',
    shelf: 'mid',
    isForeign: false,
    owner: null,
    addedAt: '2026-12-01T09:00:00Z',
    closedAt: null,
    fridgeId: null,
    addedBy: null,
    updatedAt: null,
    dirty: false,
    deleted: false,
    rev: 0,
    ...extra,
  };
}

const settings = { reminderOffsets: [2, 1, 0], reminderHour: 9 };
// 6 грудня 2026, 10:00 за локальним часом.
const now = new Date(2026, 11, 6, 10, 0);
const t = i18n.t.bind(i18n);

describe('planReminders', () => {
  it('за 2, 1, 0 днів о 09:00; минулі моменти не плануються', () => {
    const plan = planReminders([product('Молоко', '2026-12-08')], settings, now);
    // 6.12 09:00 (offset 2) вже минуло.
    expect(plan.map((r) => r.at)).toEqual([new Date(2026, 11, 7, 9), new Date(2026, 11, 8, 9)]);
    expect(plan.map((r) => r.items[0]!.offset)).toEqual([1, 0]);
  });

  it('продукт, що псується сьогодні після 09:00, не планується; прострочений — теж', () => {
    expect(
      planReminders([product('Сир', '2026-12-06'), product('Кефір', '2026-12-01')], settings, now),
    ).toEqual([]);
  });

  it('пропускає чужі, використані й викинуті продукти', () => {
    const plan = planReminders(
      [
        product('Чужий', null, { isForeign: true, owner: 1 }),
        product('З’їли', '2026-12-10', { status: 'consumed' }),
        product('Викинули', '2026-12-10', { status: 'discarded' }),
      ],
      settings,
      now,
    );
    expect(plan).toEqual([]);
  });

  it('кілька продуктів на один момент → одне сповіщення-дайджест', () => {
    const plan = planReminders(
      [product('Сир', '2026-12-09'), product('Молоко', '2026-12-09'), product('Йогурт', '2026-12-10')],
      settings,
      now,
    );
    // 8.12: сир і молоко (за 1 день) + йогурт (за 2 дні) — один момент.
    const dec8 = plan.find((r) => r.at.getTime() === new Date(2026, 11, 8, 9).getTime())!;
    expect(dec8.items.map((i) => `${i.name}:${i.offset}`)).toEqual(['Молоко:1', 'Сир:1', 'Йогурт:2']);
    expect(new Set(plan.map((r) => r.at.getTime())).size).toBe(plan.length);
  });

  it('не більше 60 сповіщень, найближчі першими', () => {
    // Кожні 3 дні — моменти не збігаються: 30 продуктів × 3 = 90 кандидатів.
    const many = Array.from({ length: 30 }, (_, i) => product(`П${i}`, isoDateInDays(10 + 3 * i, now)));
    const plan = planReminders(many, settings, now);
    expect(plan).toHaveLength(MAX_SCHEDULED);
    const times = plan.map((r) => r.at.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('враховує годину й дні з налаштувань', () => {
    const plan = planReminders(
      [product('Молоко', '2026-12-12')],
      { reminderOffsets: [3], reminderHour: 20 },
      now,
    );
    expect(plan.map((r) => r.at)).toEqual([new Date(2026, 11, 9, 20)]);
  });
});

describe('reminderContent', () => {
  const one = (name: string, offset: number) => ({
    at: now,
    items: [{ id: 'x', name, offset }],
  });

  it('тексти SPEC §9 для одного продукту', () => {
    expect(reminderContent(one('Йогурт', 2), t, 'uk').title).toBe(
      'Йогурт зіпсується через 2 дні — подивіться рецепти',
    );
    expect(reminderContent(one('Йогурт', 5), t, 'uk').title).toBe(
      'Йогурт зіпсується через 5 днів — подивіться рецепти',
    );
    expect(reminderContent(one('Сир', 1), t, 'uk').title).toBe('Сир псується завтра');
    expect(reminderContent(one('сиру', 0), t, 'uk').title).toBe('Сьогодні останній день для сиру');
  });

  it('дайджест: «Завтра псуються: сир, молоко і ще 1»', () => {
    const r = {
      at: now,
      items: [
        { id: 'a', name: 'Сир', offset: 1 },
        { id: 'b', name: 'Молоко', offset: 1 },
        { id: 'c', name: 'Кефір', offset: 1 },
      ],
    };
    const c = reminderContent(r, t, 'uk');
    expect(c.title).toBe('Завтра псуються: сир, молоко і ще 1');
    expect(c.data).toEqual({ url: 'freefridgie://recipes?focus=a', productId: 'a' });
    expect(reminderContent({ at: now, items: r.items.slice(0, 2) }, t, 'uk').title).toBe(
      'Завтра псуються: сир і молоко',
    );
    expect(
      reminderContent({ at: now, items: [r.items[0]!, { id: 'd', name: 'Йогурт', offset: 2 }] }, t, 'uk')
        .title,
    ).toBe('Скоро псуються: сир і йогурт');
  });
});
