import { daysLeft, type Product } from '@/entities/product';
import { useSettingsStore } from '@/features/settings';
import { presentNow } from '@/services/notifications/notifier';
import { getNotificationPermission } from '@/services/permissions/permissions';
import { i18n } from '@/shared/i18n';

import { reminderContent } from './model/planReminders';
import { usePermissionPrompt } from './model/permissionPromptStore';

/** Пауза, щоб шит з'явився вже на Головній, після закриття екрана додавання й тосту. */
const PROMPT_DELAY_MS = 700;

/**
 * Після збереження нового продукту:
 * - перший раз — спитати дозвіл на сповіщення (не при першому запуску, SPEC §9);
 * - «Миттєві попередження» (рішення 11) — одразу сповістити, якщо псується сьогодні/завтра.
 * Заплановані нагадування оновлює useReminderSync (живий запит до БД).
 */
export async function afterProductAdded(p: Product, now = new Date()): Promise<void> {
  const s = useSettingsStore.getState();
  if (!s.notificationsEnabled || p.isForeign) return;
  const permission = await getNotificationPermission();
  if (permission === 'undetermined' && !s.notificationsAsked) {
    setTimeout(() => usePermissionPrompt.getState().show(p.name), PROMPT_DELAY_MS);
    return;
  }
  const days = daysLeft(p.expiresOn, now);
  if (permission === 'granted' && s.instantWarnings && (days === 0 || days === 1)) {
    const content = reminderContent(
      { at: now, items: [{ id: p.id, name: p.name, offset: days }] },
      i18n.t,
      i18n.language,
    );
    await presentNow(content);
  }
}
