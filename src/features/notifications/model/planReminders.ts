import { setHours } from 'date-fns/setHours';
import { startOfDay } from 'date-fns/startOfDay';
import { subDays } from 'date-fns/subDays';
import type { TFunction } from 'i18next';

import type { Product } from '@/entities/product';
import { parseIsoDate } from '@/shared/lib';
import type { LocalNotification } from '@/services/notifications/notifier';

/** iOS тримає максимум 64 заплановані локальні сповіщення (SPEC §9). */
export const MAX_SCHEDULED = 60;

export type ReminderItem = { id: string; name: string; offset: number };
/** Одне сповіщення: кілька продуктів на одну дату/годину → дайджест. */
export type Reminder = { at: Date; items: ReminderItem[] };

export type ReminderSettings = { reminderOffsets: readonly number[]; reminderHour: number };

/**
 * Що й коли нагадати (SPEC §9): активні свої продукти × offsets, о reminderHour;
 * минулі моменти відкидаються; однакові моменти зливаються; не більше 60 сповіщень.
 */
export function planReminders(
  products: readonly Product[],
  settings: ReminderSettings,
  now: Date,
): Reminder[] {
  const groups = new Map<number, ReminderItem[]>();
  for (const p of products) {
    if (p.status !== 'active') continue;
    const expires = parseIsoDate(p.expiresOn);
    if (!expires) continue;
    for (const offset of new Set(settings.reminderOffsets)) {
      const at = setHours(startOfDay(subDays(expires, offset)), settings.reminderHour);
      if (at.getTime() <= now.getTime()) continue;
      const list = groups.get(at.getTime()) ?? [];
      list.push({ id: p.id, name: p.name, offset });
      groups.set(at.getTime(), list);
    }
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .slice(0, MAX_SCHEDULED)
    .map(([time, items]) => ({
      at: new Date(time),
      items: items.sort((a, b) => a.offset - b.offset || a.name.localeCompare(b.name, 'uk')),
    }));
}

/** Шлях на рецепти з фокусом на продукті (SPEC §6: freefridgie://recipes?focus=<id>). */
export const recipesUrl = (productId: string) =>
  `freefridgie://recipes?focus=${encodeURIComponent(productId)}`;

const lowerFirst = (s: string, lng: string) => s.charAt(0).toLocaleLowerCase(lng) + s.slice(1);

/**
 * Тексти SPEC §9: «{name} зіпсується через 2 дні — подивіться рецепти», «{name} псується завтра»,
 * «Сьогодні останній день для {name}»; кілька продуктів → «Завтра псуються: сир, молоко і ще 1».
 */
export function reminderContent(r: Reminder, t: TFunction, lng: string): LocalNotification {
  const first = r.items[0]!;
  const data = { url: recipesUrl(first.id), productId: first.id };
  if (r.items.length === 1) {
    const key = first.offset === 0 ? 'today' : first.offset === 1 ? 'tomorrow' : 'inDays';
    return { title: t(`reminders.single.${key}`, { name: first.name, count: first.offset }), data };
  }
  const names = r.items.slice(0, 2).map((i) => lowerFirst(i.name, lng));
  const rest = r.items.length - names.length;
  const list =
    rest > 0
      ? t('reminders.listMore', { list: names.join(', '), count: rest })
      : t('reminders.listTwo', { a: names[0], b: names[1] });
  const offsets = new Set(r.items.map((i) => i.offset));
  const key =
    offsets.size > 1 ? 'mixed' : first.offset === 0 ? 'today' : first.offset === 1 ? 'tomorrow' : 'inDays';
  return { title: t(`reminders.digest.${key}`, { list, count: first.offset }), data };
}
