import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { startOfDay } from 'date-fns/startOfDay';

import { parseIsoDate } from '@/shared/lib';

export type Freshness = 'expired' | 'critical' | 'soon' | 'fresh';

/** Тон бейджа/пігулки з дизайну: pr — червоний, py — жовтий, pk — зелений, ng — нейтральний (чужий). */
export type FreshnessTone = 'pr' | 'py' | 'pk' | 'ng';

/** Скільки календарних днів лишилося (від'ємне — прострочено). null — дати немає. */
export function daysLeft(expiresOn: string | null, today = new Date()): number | null {
  const date = parseIsoDate(expiresOn);
  if (!date) return null;
  return differenceInCalendarDays(date, startOfDay(today));
}

/** SPEC §5.1. Статус обчислюється, у БД не зберігається. */
export function freshnessOfDays(d: number): Freshness {
  if (d < 0) return 'expired'; // прострочено
  if (d <= 1) return 'critical'; // сьогодні / завтра
  if (d <= 3) return 'soon'; // 2–3 дні
  return 'fresh';
}

export function getFreshness(expiresOn: string, today = new Date()): Freshness {
  const d = daysLeft(expiresOn, today);
  // Дата в БД завжди валідна (CHECK + валідація форм); сміття вважаємо простроченим.
  return d === null ? 'expired' : freshnessOfDays(d);
}

export type FreshnessLabel =
  { key: 'expired' } | { key: 'today' } | { key: 'days'; count: number } | { key: 'months'; count: number };

/** Опис стану для UI — як stat() у прототипі. */
export type FreshnessView = {
  freshness: Freshness | null;
  tone: FreshnessTone;
  icon: 'alert' | 'clock' | 'check' | 'user';
  /** null — без підпису (чужий продукт без дати). */
  label: FreshnessLabel | null;
  /** Бейдж на картці: «!» для простроченого, цифра для 0–3 днів, інакше порожньо. */
  badge: string;
};

const MONTHS_FROM_DAYS = 60;

/**
 * Відтворює stat(d) із дизайну:
 * d<0 → «Прострочено» (червоний, !), 0 → «Сьогодні» (жовтий, 0), ≤3 → «N дні» (жовтий, N),
 * ≥60 → «N міс» (зелений), інакше «N днів» (зелений). Без дати → нейтральний.
 */
export function freshnessView(d: number | null): FreshnessView {
  if (d === null) return { freshness: null, tone: 'ng', icon: 'user', label: null, badge: '' };
  const freshness = freshnessOfDays(d);
  if (d < 0) return { freshness, tone: 'pr', icon: 'alert', label: { key: 'expired' }, badge: '!' };
  if (d === 0) return { freshness, tone: 'py', icon: 'clock', label: { key: 'today' }, badge: '0' };
  if (d <= 3)
    return { freshness, tone: 'py', icon: 'clock', label: { key: 'days', count: d }, badge: String(d) };
  if (d >= MONTHS_FROM_DAYS)
    return {
      freshness,
      tone: 'pk',
      icon: 'check',
      label: { key: 'months', count: Math.round(d / 30) },
      badge: '',
    };
  return { freshness, tone: 'pk', icon: 'check', label: { key: 'days', count: d }, badge: '' };
}

/** Продукт потребує уваги (вкладка «Сповіщення», статистика): прострочений або ≤3 дні. */
export function needsAttention(d: number | null): boolean {
  return d !== null && d <= 3;
}
