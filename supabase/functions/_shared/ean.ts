/** Контрольна цифра GTIN (EAN-13/EAN-8). Дзеркало src/shared/lib/barcode.ts для Deno. */
function hasValidCheckDigit(code: string): boolean {
  const digits = code.split('').map(Number);
  const check = digits.pop();
  const sum = digits.reduce((acc, d, i) => acc + d * ((digits.length - i) % 2 === 1 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

export function isValidEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && hasValidCheckDigit(code);
}

/** Штрихкод від клієнта / з фото → EAN-13 (UPC-A → 0+…) або EAN-8; інакше null. */
export function normalizeBarcode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.replace(/[\s-]/g, '');
  if (isValidEan13(code)) return code;
  if (/^\d{12}$/.test(code) && isValidEan13(`0${code}`)) return `0${code}`;
  if (/^\d{8}$/.test(code) && hasValidCheckDigit(code)) return code;
  return null;
}
