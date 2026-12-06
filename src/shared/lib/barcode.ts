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

/** UPC-E (8 цифр: система, 6 цифр, контрольна) → UPC-A (12 цифр) за стандартним правилом розгортання. */
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [n, d1, d2, d3, d4, d5, d6, c] = code.split('') as [string, ...string[]];
  const body =
    d6 === '0' || d6 === '1' || d6 === '2'
      ? `${d1}${d2}${d6}0000${d3}${d4}${d5}`
      : d6 === '3'
        ? `${d1}${d2}${d3}00000${d4}${d5}`
        : d6 === '4'
          ? `${d1}${d2}${d3}${d4}00000${d5}`
          : `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  return `${n}${body}${c}`;
}

/**
 * Штрихкод зі сканера камери → EAN-13/EAN-8 або null (QR, сміття, невірна контрольна цифра).
 * type — тип від expo-camera (ean13, ean8, upc_a, upc_e, qr …).
 */
export function normalizeScannedBarcode(type: string, data: string): string | null {
  const code = data.replace(/[\s-]/g, '');
  if (type === 'upc_e' || type === 'upce') {
    const upcA = expandUpcE(code);
    return upcA ? normalizeBarcode(upcA) : null;
  }
  if (type === 'qr') return null;
  return normalizeBarcode(code);
}
