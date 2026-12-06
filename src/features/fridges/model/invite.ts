/** Абетка кодів запрошень (як на сервері: без схожих 0/O та 1/I). */
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;

export const INVITE_CODE_LENGTH = 6;

/** Посилання з QR-коду: системна камера відкриє застосунок одразу на екрані приєднання. */
export function inviteLink(code: string): string {
  return `freefridgie://join?code=${code}`;
}

/** Нормалізує введений код: великі літери, без пробілів і дефісів. */
export function normalizeCode(text: string): string {
  return text.toUpperCase().replace(/[\s-]/g, '');
}

/**
 * Код із тексту чи QR: «AB3K7Q», «ab3-k7q» або посилання freefridgie://join?code=AB3K7Q.
 * null — це не код запрошення.
 */
export function parseInviteCode(text: string): string | null {
  const raw = text.trim();
  const fromLink = /[?&]code=([^&#\s]+)/i.exec(raw)?.[1];
  const code = normalizeCode(fromLink ? decodeURIComponent(fromLink) : raw);
  return CODE.test(code) ? code : null;
}
