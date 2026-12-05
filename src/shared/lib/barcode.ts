/**
 * Контрольна цифра GTIN (EAN-13, EAN-8): ваги 1/3 чергуються так, що остання
 * цифра перед контрольною завжди має вагу 3.
 */
function hasValidCheckDigit(code: string): boolean {
  const digits = code.split('').map(Number);
  const check = digits.pop();
  const sum = digits.reduce((acc, d, i) => acc + d * ((digits.length - i) % 2 === 1 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** EAN-13 з правильною контрольною цифрою (SPEC §5.3). */
export function isValidEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && hasValidCheckDigit(code);
}

export function isValidEan8(code: string): boolean {
  return /^\d{8}$/.test(code) && hasValidCheckDigit(code);
}

/**
 * Нормалізує штрихкод з камери або від ШІ: прибирає пробіли/дефіси,
 * UPC-A (12 цифр) → EAN-13 додаванням '0' спереду. EAN-8 лишається як є.
 * Повертає null, якщо код невалідний.
 */
export function normalizeBarcode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.replace(/[\s-]/g, '');
  if (isValidEan13(code)) return code;
  if (/^\d{12}$/.test(code) && isValidEan13(`0${code}`)) return `0${code}`;
  if (isValidEan8(code)) return code;
  return null;
}
