const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 'YYYY-MM-DD' → дата (UTC) або null для сміття й неіснуючих днів (2026-02-30). */
export function parseIsoDate(value: string | null | undefined): Date | null {
  const m = value ? ISO_DATE_RE.exec(value) : null;
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
    ? date
    : null;
}

/** 'YYYY-MM-DD' + n днів → 'YYYY-MM-DD' (null для невалідної дати). */
export function addDaysIso(isoDate: string, days: number): string | null {
  const date = parseIsoDate(isoDate);
  if (!date) return null;
  return new Date(date.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export type ExpiryCheck = 'ok' | 'suspicious' | 'missing';

/** SPEC §5.2: раніше −30 днів (дата виготовлення?) або пізніше +5 років — підозріло. */
export function validateExpiry(expiresOn: string | null, todayIso: string): ExpiryCheck {
  const date = parseIsoDate(expiresOn);
  const today = parseIsoDate(todayIso);
  if (!date || !today) return 'missing';
  const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  if (days < -30 || days > 365 * 5) return 'suspicious';
  return 'ok';
}
