import { addDays, format, isValid, parse } from 'date-fns';

/** Формат дати придатності в БД: 'YYYY-MM-DD' (без часу й часового поясу). */
export const ISO_DATE = 'yyyy-MM-dd';
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Date → 'YYYY-MM-DD' за локальним календарем. */
export function toIsoDate(date: Date): string {
  return format(date, ISO_DATE);
}

/**
 * 'YYYY-MM-DD' → локальна північ цього дня, або null для сміття / неіснуючої дати (2026-02-30).
 * На відміну від parseISO, не «перекочує» неіснуючі дні.
 */
export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value || !ISO_DATE_RE.test(value)) return null;
  const date = parse(value, ISO_DATE, new Date(0));
  return isValid(date) ? date : null;
}

/** Дата через n днів від today, у форматі 'YYYY-MM-DD'. */
export function isoDateInDays(n: number, today = new Date()): string {
  return toIsoDate(addDays(today, n));
}
