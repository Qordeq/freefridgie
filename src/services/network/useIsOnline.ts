import NetInfo, { useNetInfo } from '@react-native-community/netinfo';

/** Чи є інтернет зараз (для рішення «бекенд чи ручне додавання», SPEC §7.3). */
export async function isOnline(): Promise<boolean> {
  const s = await NetInfo.fetch();
  // isInternetReachable = null — ще не перевірено; вважаємо, що зв'язок є, якщо мережа підключена.
  return s.isConnected === true && s.isInternetReachable !== false;
}

/** Реактивний стан мережі (null — ще невідомо). */
export function useIsOnline(): boolean | null {
  const s = useNetInfo();
  if (s.isConnected === null) return null;
  return s.isConnected && s.isInternetReachable !== false;
}
