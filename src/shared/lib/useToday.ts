import { addDays } from 'date-fns/addDays';
import { startOfDay } from 'date-fns/startOfDay';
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
    // addDays, а не +24 год: у день переведення годинника доба триває 23 або 25 годин.
    const msToMidnight = addDays(startOfDay(now), 1).getTime() - now.getTime() + 1000;
    const timer = setTimeout(refresh, msToMidnight);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [iso]);

  return startOfDay(new Date(`${iso}T00:00:00`));
}
