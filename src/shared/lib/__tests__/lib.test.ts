import { expandUpcE, isValidEan13, isValidEan8, normalizeBarcode, normalizeScannedBarcode } from '../barcode';
import { isoDateInDays, parseIsoDate, toIsoDate } from '../dates';
import { validateExpiry } from '../validateExpiry';

const TODAY = new Date(2026, 11, 6, 15, 30); // 6 грудня 2026, 15:30 локального часу

describe('validateExpiry (SPEC §5.2)', () => {
  it.each([
    [null, 'missing'],
    ['', 'missing'],
    ['сміття', 'missing'],
    ['10.12.2026', 'missing'],
    ['2026-02-30', 'missing'], // неіснуючий день
    [isoDateInDays(-31, TODAY), 'suspicious'], // ймовірно, дата виготовлення
    [isoDateInDays(-30, TODAY), 'ok'],
    [isoDateInDays(0, TODAY), 'ok'],
    [isoDateInDays(365 * 5, TODAY), 'ok'],
    [isoDateInDays(365 * 6, TODAY), 'suspicious'],
  ] as const)('%s → %s', (value, expected) => {
    expect(validateExpiry(value, TODAY)).toBe(expected);
  });
});

describe('isValidEan13 (SPEC §5.3)', () => {
  it.each(['4820063500912', '4821077120394', '5901234123457'])('валідний код %s', (code) => {
    expect(isValidEan13(code)).toBe(true);
  });

  it('помилка в одній цифрі — невалідний', () => {
    expect(isValidEan13('4820063500913')).toBe(false);
    expect(isValidEan13('4820063510912')).toBe(false);
  });

  it('не 13 цифр — невалідний', () => {
    expect(isValidEan13('482006350091')).toBe(false);
    expect(isValidEan13('48200635009a2')).toBe(false);
  });
});

describe('normalizeBarcode', () => {
  it('EAN-13 лишається, пробіли прибираються', () => {
    expect(normalizeBarcode(' 4 820063 500912 ')).toBe('4820063500912');
  });
  it('UPC-A → EAN-13 з нулем спереду', () => {
    expect(normalizeBarcode('036000291452')).toBe('0036000291452');
  });
  it('EAN-8 допустимий', () => {
    expect(isValidEan8('96385074')).toBe(true);
    expect(normalizeBarcode('96385074')).toBe('96385074');
  });
  it('сміття → null', () => {
    expect(normalizeBarcode('4820063500913')).toBeNull();
    expect(normalizeBarcode('abc')).toBeNull();
    expect(normalizeBarcode(null)).toBeNull();
  });
});

describe('dates', () => {
  it('toIsoDate / parseIsoDate за локальним календарем', () => {
    expect(toIsoDate(TODAY)).toBe('2026-12-06');
    expect(parseIsoDate('2026-12-06')?.getDate()).toBe(6);
    expect(isoDateInDays(26, TODAY)).toBe('2027-01-01');
  });
});

describe('штрихкод зі сканера', () => {
  it('UPC-E розгортається в UPC-A і нормалізується до EAN-13', () => {
    expect(expandUpcE('04252614')).toBe('042100005264');
    expect(normalizeScannedBarcode('upc_e', '04252614')).toBe('0042100005264');
  });

  it('EAN-13 / UPC-A проходять, QR і невірна контрольна цифра — ні', () => {
    expect(normalizeScannedBarcode('ean13', '4820063500912')).toBe('4820063500912');
    expect(normalizeScannedBarcode('upc_a', '036000291452')).toBe('0036000291452');
    expect(normalizeScannedBarcode('qr', '4820063500912')).toBeNull();
    expect(normalizeScannedBarcode('ean13', '4820063500913')).toBeNull();
  });
});
