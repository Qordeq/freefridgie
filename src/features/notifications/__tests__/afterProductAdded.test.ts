import * as Notifications from 'expo-notifications';

import type { Product } from '@/entities/product';
import { useSettingsStore } from '@/features/settings';
import { initI18n } from '@/shared/i18n';

import { afterProductAdded } from '../afterProductAdded';
import { usePermissionPrompt } from '../model/permissionPromptStore';
import { planReminders } from '../model/planReminders';

jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  getPermissionsAsync: jest.fn(async () => mockPermission),
  IosAuthorizationStatus: { PROVISIONAL: 3 },
}));
jest.mock('@/features/settings', () => jest.requireActual('@/features/settings/model/settingsStore'));
jest.mock('@/entities/product', () => jest.requireActual('@/entities/product/model/freshness'));

initI18n('uk');

const granted = { granted: true, status: 'granted', canAskAgain: true };
let mockPermission = granted;
const show = jest.mocked(Notifications.scheduleNotificationAsync);
const now = new Date(2026, 11, 6, 15, 0);
const yogurt = (expiresOn: string) => ({ id: 'y', name: 'Йогурт', expiresOn, status: 'active' }) as Product;

beforeEach(() => {
  show.mockClear();
  mockPermission = granted;
  useSettingsStore.setState(useSettingsStore.getInitialState());
  usePermissionPrompt.getState().hide();
});

describe('afterProductAdded', () => {
  it.each([
    ['2026-12-07', 'Йогурт: термін спливає завтра'],
    ['2026-12-06', 'Йогурт: сьогодні останній день'],
  ])('термін %s → одразу «%s», без жодних налаштувань', async (date, title) => {
    await afterProductAdded(yogurt(date), now);
    expect(show).toHaveBeenCalledTimes(1);
    expect(show.mock.calls[0]![0].content.title).toBe(title);
  });

  it('термін завтра → повторне сповіщення вранці останнього дня', () => {
    const plan = planReminders([yogurt('2026-12-07')], useSettingsStore.getState(), now);
    expect(plan.map((r) => [r.at, r.items[0]!.offset])).toEqual([[new Date(2026, 11, 7, 9), 0]]);
  });

  it.each(['2026-12-08', '2026-12-05'])('термін %s → одразу нічого', async (date) => {
    await afterProductAdded(yogurt(date), now);
    expect(show).not.toHaveBeenCalled();
  });

  it('«Сповіщення» вимкнено → нічого', async () => {
    useSettingsStore.setState({ notificationsEnabled: false });
    await afterProductAdded(yogurt('2026-12-07'), now);
    expect(show).not.toHaveBeenCalled();
  });

  it('дозволу ще не питали → спершу шит із цим продуктом', async () => {
    jest.useFakeTimers();
    mockPermission = { granted: false, status: 'undetermined', canAskAgain: true };
    await afterProductAdded(yogurt('2026-12-07'), now);
    jest.runAllTimers();
    jest.useRealTimers();
    expect(show).not.toHaveBeenCalled();
    expect(usePermissionPrompt.getState().product?.name).toBe('Йогурт');
  });
});
