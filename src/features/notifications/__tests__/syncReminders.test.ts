import * as Notifications from 'expo-notifications';

import type { Product } from '@/entities/product';
import { initI18n } from '@/shared/i18n';

import { resetReminderCache, syncReminders } from '../syncReminders';

jest.mock('expo-notifications', () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  SchedulableTriggerInputTypes: { DATE: 'date' },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
}));

initI18n('uk');

const mocked = jest.mocked(Notifications);
const now = new Date(2026, 11, 6, 8, 0);
const prefs = {
  notificationsEnabled: true,
  remindersEnabled: true,
  reminderOffsets: [2, 1, 0],
  reminderHour: 9,
};
const milk = {
  id: 'm',
  name: 'Молоко',
  category: 'dairy',
  barcode: null,
  expiresOn: '2026-12-08',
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
} satisfies Product;

describe('syncReminders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetReminderCache();
  });

  it('скасовує все й планує наново на дату з каналом expiry', async () => {
    await expect(syncReminders([milk], prefs, now)).resolves.toBe(3);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(3);
    expect(mocked.scheduleNotificationAsync).toHaveBeenNthCalledWith(1, {
      content: {
        title: 'Молоко: термін спливає через 2 дні — подивіться рецепти',
        body: undefined,
        data: { url: 'freefridgie://recipes?focus=m', productId: 'm' },
      },
      trigger: { type: 'date', date: new Date(2026, 11, 6, 9), channelId: 'expiry' },
    });
  });

  it('ідемпотентна: той самий план повторно не перепланується', async () => {
    await syncReminders([milk], prefs, now);
    await syncReminders([milk], prefs, now);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    await syncReminders([milk], prefs, now, { force: true });
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('вимкнені нагадування або немає дозволу → лише скасування', async () => {
    await expect(syncReminders([milk], { ...prefs, remindersEnabled: false }, now)).resolves.toBe(0);
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
    resetReminderCache();
    mocked.getPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      status: 'denied',
      canAskAgain: false,
    } as unknown as Notifications.NotificationPermissionsStatus);
    await expect(syncReminders([milk], prefs, now)).resolves.toBe(0);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
    expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
