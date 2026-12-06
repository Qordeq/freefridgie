import type { Product } from '@/entities/product';
import { cancelAllScheduled, scheduleAt } from '@/services/notifications/notifier';
import { getNotificationPermission } from '@/services/permissions/permissions';
import { i18n } from '@/shared/i18n';

import { planReminders, reminderContent, type ReminderSettings } from './model/planReminders';

export type ReminderPrefs = ReminderSettings & {
  notificationsEnabled: boolean;
  remindersEnabled: boolean;
};

let queue: Promise<unknown> = Promise.resolve();
let lastKey: string | null = null;

/**
 * Ідемпотентна синхронізація запланованих нагадувань (SPEC §9): скасувати всі й запланувати наново.
 * Викликається після змін інвентарю, на старті й при поверненні в foreground (useReminderSync).
 * Виклики йдуть по черзі; той самий план повторно не перепланується, якщо не force.
 * Повертає кількість запланованих сповіщень.
 */
export function syncReminders(
  products: readonly Product[],
  prefs: ReminderPrefs,
  now = new Date(),
  { force = false }: { force?: boolean } = {},
): Promise<number> {
  const run = async (): Promise<number> => {
    const allowed =
      prefs.notificationsEnabled &&
      prefs.remindersEnabled &&
      (await getNotificationPermission()) === 'granted';
    const lng = i18n.language;
    const plan = allowed ? planReminders(products, prefs, now) : [];
    const contents = plan.map((r) => ({ at: r.at, content: reminderContent(r, i18n.t, lng) }));
    const key = JSON.stringify(contents);
    if (!force && key === lastKey) return contents.length;
    await cancelAllScheduled();
    for (const c of contents) await scheduleAt(c.content, c.at);
    lastKey = key;
    return contents.length;
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

/** Для тестів: забути останній план. */
export function resetReminderCache() {
  lastKey = null;
}
