import { startOfDay } from 'date-fns';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toIsoDate } from './dates';

/**
 * Поточна дата (північ), що оновлюється після опівночі та при поверненні застосунку
 * з фону — щоб «Сьогодні» / «Прострочено» не застрягали на вчорашньому дні.
 */
export function useToday(): Date {
  const [iso, setIso] = useState(() => toIsoDate(new Date()));

  useEffect(() => {
    const refresh = () => setIso(toIsoDate(new Date()));
    const now = new Date();
    const msToMidnight = startOfDay(now).getTime() + 86_400_000 - now.getTime() + 1000;
    const timer = setTimeout(refresh, msToMidnight);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [iso]);

  return startOfDay(new Date(`${iso}T00:00:00`));
}
