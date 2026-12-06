import * as Notifications from 'expo-notifications';
import { IosAuthorizationStatus } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

/** Стан дозволу: granted — можна; blocked — відмовлено назавжди (лише через налаштування ОС). */
export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'blocked';

function toState(p: Notifications.NotificationPermissionsStatus): PermissionState {
  if (p.granted || p.ios?.status === IosAuthorizationStatus.PROVISIONAL) return 'granted';
  if (p.status === 'undetermined') return 'undetermined';
  return p.canAskAgain ? 'denied' : 'blocked';
}

export async function getNotificationPermission(): Promise<PermissionState> {
  if (Platform.OS === 'web') return 'blocked';
  return toState(await Notifications.getPermissionsAsync());
}

/** Системний запит дозволу на сповіщення (лише якщо ОС ще дозволяє питати). */
export async function requestNotificationPermission(): Promise<PermissionState> {
  if (Platform.OS === 'web') return 'blocked';
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return toState(current);
  return toState(
    await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    }),
  );
}

/** Відкрити налаштування застосунку в ОС (коли дозвіл заблоковано). */
export function openAppSettings(): Promise<void> {
  return Linking.openSettings();
}
