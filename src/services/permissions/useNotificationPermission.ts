import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getNotificationPermission, type PermissionState } from './permissions';

/**
 * Поточний дозвіл на сповіщення; перечитується при поверненні в застосунок
 * (користувач міг змінити його в налаштуваннях ОС). null — ще не відомо.
 */
export function useNotificationPermission(): [PermissionState | null, () => void] {
  const [state, setState] = useState<PermissionState | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    void getNotificationPermission().then((s) => alive && setState(s));
    const sub = AppState.addEventListener('change', (a) => {
      if (a === 'active') void getNotificationPermission().then((s) => alive && setState(s));
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [tick]);

  return [state, () => setTick((n) => n + 1)];
}
