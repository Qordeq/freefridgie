/**
 * Чиста логіка Edge Function scan-product (SPEC §8.4) — у Jest, без Deno й мережі.
 * Залежності (Open Food Facts, Gemini A/B) підмінено фейками.
 */
import { categoryFromOffTags } from '../categories.ts';
import { normalizeBarcode } from '../ean.ts';
import { validateExpiry } from '../expiry.ts';
import { photoPrompt } from '../prompts.ts';
import { parseWebAnswer, scanProduct, type NameHit, type PhotoData, type ScanDeps } from '../scan.ts';

const MILK = '4820063500912';
const OTHER = '4006381333931';

function deps(opts: {
  off?: Record<string, NameHit>;
  web?: Record<string, NameHit>;
  photo?: PhotoData;
  photoError?: Error;
}) {
  const calls = { off: [] as string[], web: [] as string[], photo: [] as boolean[] };
  const d: ScanDeps = {
    off: async (code) => {
      calls.off.push(code);
      return opts.off?.[code] ?? null;
    },
    web: async (code) => {
      calls.web.push(code);
      return opts.web?.[code] ?? null;
    },
    photo: async (_img, needName) => {
      calls.photo.push(needName);
      if (opts.photoError) throw opts.photoError;
      return opts.photo ?? { expiresOn: null, confidence: 0 };
    },
    todayIso: '2026-12-06',
  };
  return { d, calls };
}

const datePhoto: PhotoData = {
  expiresOn: '2026-12-10',
  expiryRawText: 'ВЖ 10.12.26',
  expiryKind: 'printed',
  confidence: 0.92,
};

describe('scanProduct', () => {
  it('штрихкод в Open Food Facts → назва звідти, дата з фото (паралельно)', async () => {
    const { d, calls } = deps({
      off: { [MILK]: { name: 'Молоко Галичина 2.5%', category: 'dairy' } },
      photo: { ...datePhoto, name: 'Молоко', category: 'dairy' },
    });
    const r = await scanProduct({ imageBase64: 'x', barcode: MILK, mode: 'full' }, d);
    expect(r).toEqual({
      name: 'Молоко Галичина 2.5%',
      category: 'dairy',
      barcode: MILK,
      expiresOn: '2026-12-10',
      expiryRawText: 'ВЖ 10.12.26',
      expiryKind: 'printed',
      confidence: 0.92,
      source: 'openfoodfacts',
      quantity: null,
    });
    expect(calls.web).toEqual([]);
    expect(calls.photo).toEqual([true]);
  });

  it('продукт без пакування й дати → орієнтовна дата з shelfLifeDays і кількість', async () => {
    const { d } = deps({
      photo: {
        expiresOn: null,
        confidence: 0.4,
        name: 'Яйця курячі',
        category: 'dairy',
        packaged: false,
        shelfLifeDays: 25,
        quantity: 10,
      },
    });
    const r = await scanProduct({ imageBase64: 'x', mode: 'full' }, d);
    expect(r).toMatchObject({
      name: 'Яйця курячі',
      source: 'photo',
      expiresOn: '2026-12-31',
      expiryKind: 'estimated',
      expiryRawText: null,
      quantity: 10,
    });
  });

  it('без пакування, але зі штампом дати → друкована дата, не орієнтовна', async () => {
    const { d } = deps({
      photo: { ...datePhoto, name: 'Яйця', packaged: false, shelfLifeDays: 25 },
    });
    const r = await scanProduct({ imageBase64: 'x', mode: 'full' }, d);
    expect(r).toMatchObject({ expiresOn: '2026-12-10', expiryKind: 'printed' });
  });

  it('упакований продукт без дати → shelfLifeDays ігнорується, дату треба сфотографувати', async () => {
    const { d } = deps({
      photo: { expiresOn: null, confidence: 0, name: 'Йогурт', packaged: true, shelfLifeDays: 7 },
    });
    const r = await scanProduct({ imageBase64: 'x', mode: 'full' }, d);
    expect(r).toMatchObject({ expiresOn: null, expiryKind: null });
  });

  it('безглузді shelfLifeDays і quantity відкидаються', async () => {
    const { d } = deps({
      photo: {
        expiresOn: null,
        confidence: 0,
        name: 'Яблука',
        packaged: false,
        shelfLifeDays: 900,
        quantity: -3,
      },
    });
    const r = await scanProduct({ imageBase64: 'x', mode: 'full' }, d);
    expect(r).toMatchObject({ expiresOn: null, expiryKind: null, quantity: null });
  });

  it('немає в OFF → пошук в інтернеті (запит B)', async () => {
    const { d, calls } = deps({
      web: { [MILK]: { name: 'Кефір Яготинський', category: 'dairy' } },
      photo: datePhoto,
    });
    const r = await scanProduct({ imageBase64: 'x', barcode: MILK, mode: 'full' }, d);
    expect(calls.off).toEqual([MILK]);
    expect(r).toMatchObject({ name: 'Кефір Яготинський', source: 'web' });
  });

  it('ніде не знайдено → назва з фото', async () => {
    const { d } = deps({ photo: { ...datePhoto, name: ' Йогурт ', category: 'dairy' } });
    const r = await scanProduct({ imageBase64: 'x', barcode: MILK, mode: 'full' }, d);
    expect(r).toMatchObject({ name: 'Йогурт', category: 'dairy', source: 'photo' });
  });

  it('невалідний штрихкод ігнорується; цифри з фото → ще одна спроба OFF', async () => {
    const { d, calls } = deps({
      off: { [OTHER]: { name: 'Сік Sandora', category: 'drinks' } },
      photo: { ...datePhoto, barcodeDigits: `${OTHER.slice(0, 7)} ${OTHER.slice(7)}` },
    });
    const r = await scanProduct({ imageBase64: 'x', barcode: '4820063500913', mode: 'full' }, d);
    expect(calls.web).toEqual([]);
    expect(calls.off).toEqual([OTHER]);
    expect(r).toMatchObject({ name: 'Сік Sandora', barcode: OTHER, source: 'openfoodfacts' });
  });

  it('date_only / відома назва → лише дата, без OFF і пошуку', async () => {
    const { d, calls } = deps({ photo: { ...datePhoto, name: 'Інше' } });
    const r = await scanProduct({ imageBase64: 'x', barcode: MILK, knownName: 'Молоко', mode: 'full' }, d);
    expect(calls).toEqual({ off: [], web: [], photo: [false] });
    expect(r).toMatchObject({ name: 'Молоко', category: null, source: null, expiresOn: '2026-12-10' });
  });

  it('сміття від моделі → null; невідомий expiryKind → printed; confidence обмежено 0..1', async () => {
    const bad = await scanProduct(
      { imageBase64: 'x', mode: 'date_only' },
      deps({ photo: { expiresOn: '2026-02-30', expiryKind: 'printed', confidence: 'high' } }).d,
    );
    expect(bad).toMatchObject({ expiresOn: null, expiryKind: null, confidence: null });
    const odd = await scanProduct(
      { imageBase64: 'x', mode: 'date_only' },
      deps({ photo: { expiresOn: '2026-12-31', expiryKind: 'guess', confidence: 7 } }).d,
    );
    expect(odd).toMatchObject({ expiresOn: '2026-12-31', expiryKind: 'printed', confidence: 1 });
  });

  it('помилка запиту A пробрасується (→ 500 на клієнті «Повторити / Вручну»)', async () => {
    await expect(
      scanProduct({ imageBase64: 'x', mode: 'full' }, deps({ photoError: new Error('gemini 503') }).d),
    ).rejects.toThrow('gemini 503');
  });
});

describe('допоміжне', () => {
  it('відповідь запиту B: JSON у markdown, сміття, невідома категорія', () => {
    expect(parseWebAnswer('```json\n{"name":"Сир Комо","category":"dairy"}\n```')).toEqual({
      name: 'Сир Комо',
      category: 'dairy',
    });
    expect(parseWebAnswer('{"name": null, "category": null}')).toEqual({ name: null, category: null });
    expect(parseWebAnswer('{"name":"X","category":"cars"}')).toEqual({ name: 'X', category: null });
    expect(parseWebAnswer('не знаю')).toBeNull();
    expect(parseWebAnswer('{broken')).toBeNull();
  });

  it('категорії Open Food Facts', () => {
    expect(categoryFromOffTags(['en:dairies', 'en:yogurts'])).toBe('dairy');
    expect(categoryFromOffTags(['en:frozen-foods', 'en:dumplings'])).toBe('frozen');
    expect(categoryFromOffTags(['en:beverages', 'en:juices'])).toBe('drinks');
    expect(categoryFromOffTags([])).toBe('other');
  });

  it('штрихкод і дата на бекенді', () => {
    expect(normalizeBarcode('036000291452')).toBe('0036000291452');
    expect(normalizeBarcode('4820063500913')).toBeNull();
    expect(validateExpiry('2026-12-10', '2026-12-06')).toBe('ok');
    expect(validateExpiry('2026-10-01', '2026-12-06')).toBe('suspicious');
    expect(validateExpiry(null, '2026-12-06')).toBe('missing');
  });

  it('промпт просить назву лише коли треба', () => {
    expect(photoPrompt('2026-12-06', false)).toContain('Сьогодні 2026-12-06');
    expect(photoPrompt('2026-12-06', false)).not.toContain('НАЗВА:');
    expect(photoPrompt('2026-12-06', true)).toContain('barcodeDigits');
  });
});
