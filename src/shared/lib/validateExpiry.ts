import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';

import { parseIsoDate } from './dates';

export type ExpiryCheck = 'ok' | 'suspicious' | 'missing';

/** Межі підозрілої дати (SPEC §5.2). */
const PAST_LIMIT_DAYS = -30; // раніше — ймовірно, це дата виготовлення
const FUTURE_LIMIT_DAYS = 365 * 5; // пізніше — ймовірно, помилка розпізнавання

/** Перевірка дати придатності, яку повернув ШІ або ввела людина. */
export function validateExpiry(expiresOn: string | null, today = new Date()): ExpiryCheck {
  const date = parseIsoDate(expiresOn);
  if (!date) return 'missing';
  const d = differenceInCalendarDays(date, today);
  if (d < PAST_LIMIT_DAYS) return 'suspicious';
  if (d > FUTURE_LIMIT_DAYS) return 'suspicious';
  return 'ok';
}
