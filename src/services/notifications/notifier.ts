import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Обгортка над expo-notifications (SPEC §3: services/notifications/notifier.ts).
 * Лише локальні сповіщення. У вебі (перегляд під час розробки) — тихі заглушки.
 */

export const EXPIRY_CHANNEL = 'expiry';
const supported = Platform.OS !== 'web';

export type NotificationData = { url: string; productId: string };

export type LocalNotification = {
  title: string;
  body?: string;
  data: NotificationData;
};

let configured = false;

/** Показ у foreground + канал Android `expiry` з важливістю HIGH (SPEC §9). Ідемпотентно. */
export async function configureNotifications(channelName: string): Promise<void> {
  if (!supported) return;
  if (!configured) {
    configured = true;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(EXPIRY_CHANNEL, {
      name: channelName,
      importance: AndroidImportance.HIGH,
    });
  }
}

export async function cancelAllScheduled(): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function scheduleAt(n: LocalNotification, at: Date): Promise<void> {
  if (!supported) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: n.title, body: n.body, data: n.data },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: EXPIRY_CHANNEL },
  });
}

/** Показати сповіщення одразу (щойно доданий продукт псується сьогодні/завтра). */
export async function presentNow(n: LocalNotification): Promise<void> {
  if (!supported) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: n.title, body: n.body, data: n.data },
    trigger: Platform.OS === 'android' ? { channelId: EXPIRY_CHANNEL } : null,
  });
}

export async function scheduledCount(): Promise<number> {
  if (!supported) return 0;
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

function dataOf(response: Notifications.NotificationResponse | null): NotificationData | null {
  const data = response?.notification.request.content.data;
  if (!data || typeof data.productId !== 'string' || typeof data.url !== 'string') return null;
  return { url: data.url, productId: data.productId };
}

/**
 * Тап по сповіщенню: і для «холодного» старту (останній відгук), і поки застосунок живий.
 * Повертає функцію відписки.
 */
export function onNotificationOpened(handler: (data: NotificationData) => void): () => void {
  if (!supported) return () => {};
  let active = true;
  const last = Notifications.getLastNotificationResponse();
  const lastData = dataOf(last);
  if (lastData) {
    handler(lastData);
    Notifications.clearLastNotificationResponse();
  }
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const d = dataOf(r);
    if (active && d) handler(d);
  });
  return () => {
    active = false;
    sub.remove();
  };
}
