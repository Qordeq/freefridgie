import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useSettingsStore } from '@/features/settings';
import { configureNotifications, onNotificationOpened } from '@/services/notifications/notifier';
import { requestNotificationPermission } from '@/services/permissions/permissions';
import { toast } from '@/shared/ui';

import { useReminderSync } from '../hooks/useReminderSync';
import { usePermissionPrompt } from '../model/permissionPromptStore';

import { PermissionSheet } from './PermissionSheet';

export const formatHour = (h: number) => `${String(h).padStart(2, '0')}:00`;

/**
 * Усе про сповіщення на рівні застосунку (монтується в кореневому layout, коли БД готова):
 * канал Android, синхронізація нагадувань, тап по сповіщенню → рецепти з фокусом, шит дозволу.
 */
export function NotificationsHost() {
  const { t, i18n } = useTranslation();
  const resync = useReminderSync();
  const name = usePermissionPrompt((s) => s.name);
  const hide = usePermissionPrompt((s) => s.hide);
  const hour = useSettingsStore((s) => s.reminderHour);
  const setAsked = useSettingsStore((s) => s.setNotificationsAsked);

  useEffect(() => {
    void configureNotifications(i18n.t('reminders.channel')).catch((e: unknown) =>
      console.error('[notifications] setup failed', e),
    );
  }, [i18n, i18n.language]);

  // Deep link зі сповіщення: freefridgie://recipes?focus=<productId> (SPEC §6).
  useEffect(
    () =>
      onNotificationOpened(({ productId }) =>
        router.push({ pathname: '/recipes', params: { focus: productId } }),
      ),
    [],
  );

  const accept = async () => {
    hide();
    setAsked();
    const state = await requestNotificationPermission();
    if (state === 'granted') {
      toast(t('reminders.enabled'), { icon: 'bell' });
      resync();
    } else {
      toast(t('reminders.blocked'), { icon: 'alert', tone: 'er' });
    }
  };

  const later = () => {
    hide();
    setAsked();
  };

  return (
    <PermissionSheet name={name} time={formatHour(hour)} onAccept={() => void accept()} onLater={later} />
  );
}
