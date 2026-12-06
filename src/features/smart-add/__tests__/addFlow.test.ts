import { addFlowReducer, captureModeOf, type AddFlowState, type ProductDraft } from '../model/addFlow';
import { analyzePhoto, EMPTY_DRAFT, type AnalyzeDeps } from '../services/analyzePhoto';
import { RecognizerError, type ScanResult } from '../services/productRecognizer';

const today = new Date(2026, 11, 6, 10);
const scan = (r: Partial<ScanResult>): ScanResult => ({
  name: null,
  category: null,
  barcode: null,
  expiresOn: null,
  expiryRawText: null,
  expiryKind: null,
  confidence: null,
  source: null,
  quantity: null,
  ...r,
});

function deps(over: Partial<AnalyzeDeps> & { result?: ScanResult; error?: unknown } = {}) {
  const calls: unknown[] = [];
  const d: AnalyzeDeps = {
    recognizer: {
      scan: async (input) => {
        calls.push(input);
        if (over.error) throw over.error;
        return over.result ?? scan({});
      },
    },
    isOnline: async () => true,
    findLocal: () => null,
    today,
    ...over,
  };
  return { d, calls };
}

describe('addFlowReducer', () => {
  const run = (events: Parameters<typeof addFlowReducer>[1][], from: AddFlowState = { step: 'idle' }) =>
    events.reduce(addFlowReducer, from);
  const draft: ProductDraft = { ...EMPTY_DRAFT, name: 'Йогурт' };

  it('happy path: capturing → штрихкод → analyzing → review → saved', () => {
    const s1 = run([{ type: 'start' }, { type: 'barcode', code: '4820063500912' }]);
    expect(s1).toEqual({ step: 'capturing', mode: 'product', barcode: '4820063500912' });
    const s2 = addFlowReducer(s1, { type: 'shoot' });
    expect(s2).toEqual({ step: 'analyzing', mode: 'product', barcode: '4820063500912' });
    const s3 = addFlowReducer(s2, { type: 'review', draft });
    expect(s3).toEqual({ step: 'review', draft });
    expect(addFlowReducer(s3, { type: 'saved' })).toEqual({ step: 'saved' });
  });

  it('немає дати → фото дати в режимі date → review', () => {
    const s = run([{ type: 'start' }, { type: 'shoot' }, { type: 'needDate', draft }]);
    expect(s).toEqual({ step: 'needDatePhoto', draft });
    expect(captureModeOf(s)).toBe('date');
    const a = addFlowReducer(s, { type: 'shoot' });
    expect(a).toMatchObject({ step: 'analyzing', mode: 'date', draft });
  });

  it('помилка зберігає чернетку; «Повторити» повертає в той самий режим', () => {
    const e1 = run([
      { type: 'start' },
      { type: 'barcode', code: '1' },
      { type: 'shoot' },
      { type: 'failed', message: 'server' },
    ]);
    expect(e1).toMatchObject({ step: 'error', retry: { mode: 'product', barcode: '1' } });
    expect(addFlowReducer(e1, { type: 'retry' })).toEqual({
      step: 'capturing',
      mode: 'product',
      barcode: '1',
    });

    const e2 = run(
      [{ type: 'needDate', draft }, { type: 'shoot' }, { type: 'failed', message: 'limit', draft }],
      { step: 'analyzing', mode: 'product' },
    );
    expect(e2).toMatchObject({ step: 'error', message: 'limit', draft });
    expect(addFlowReducer(e2, { type: 'retry' })).toEqual({ step: 'needDatePhoto', draft });
  });

  it('ігнорує недоречні події; хрестик скасовує з будь-якого стану', () => {
    const capturing: AddFlowState = { step: 'capturing', mode: 'product' };
    expect(addFlowReducer(capturing, { type: 'review', draft })).toBe(capturing);
    expect(addFlowReducer(capturing, { type: 'saved' })).toBe(capturing);
    expect(addFlowReducer({ step: 'review', draft }, { type: 'barcode', code: '1' })).toEqual({
      step: 'review',
      draft,
    });
    expect(addFlowReducer({ step: 'review', draft }, { type: 'cancel' })).toEqual({ step: 'cancelled' });
    expect(addFlowReducer(capturing, { type: 'permissionDenied' })).toEqual({ step: 'permissionDenied' });
  });
});

describe('analyzePhoto (SPEC §7.2–7.3)', () => {
  const img = 'BASE64';

  it('назва й дата → review з перевіркою дати', async () => {
    const { d, calls } = deps({
      result: scan({
        name: ' Йогурт ',
        category: 'dairy',
        expiresOn: '2026-12-10',
        expiryRawText: 'ВЖ 10.12.26',
        expiryKind: 'printed',
        confidence: 0.9,
        source: 'photo',
      }),
    });
    const e = await analyzePhoto({ imageBase64: img, mode: 'product', barcode: '4820063500912' }, d);
    expect(calls).toEqual([
      { imageBase64: img, barcode: '4820063500912', knownName: undefined, mode: 'full' },
    ]);
    expect(e).toEqual({
      type: 'review',
      draft: {
        ...EMPTY_DRAFT,
        name: 'Йогурт',
        category: 'dairy',
        barcode: '4820063500912',
        expiresOn: '2026-12-10',
        expiryRawText: 'ВЖ 10.12.26',
        expiryKind: 'printed',
        expiryCheck: 'ok',
        confidence: 0.9,
        source: 'photo',
      },
    });
  });

  it('є назва, немає дати → needDate; друге фото без дати → review з порожньою датою', async () => {
    const { d } = deps({ result: scan({ name: 'Кефір', source: 'openfoodfacts' }) });
    const e = await analyzePhoto({ imageBase64: img, mode: 'product' }, d);
    expect(e.type).toBe('needDate');
    if (e.type !== 'needDate') return;
    expect(e.draft).toMatchObject({ name: 'Кефір', category: 'dairy', expiryCheck: 'missing' });

    const second = deps({ result: scan({}) });
    const r = await analyzePhoto({ imageBase64: img, mode: 'date', draft: e.draft }, second.d);
    expect(second.calls[0]).toMatchObject({ mode: 'date_only', knownName: 'Кефір' });
    expect(r).toEqual({ type: 'review', draft: { ...e.draft, expiresOn: null, expiryCheck: 'missing' } });
  });

  it('продукт без пакування → одразу review з орієнтовною датою, кількість обрізається до 9', async () => {
    const { d } = deps({
      result: scan({
        name: 'Яйця курячі',
        category: 'dairy',
        expiresOn: '2026-12-31',
        expiryKind: 'estimated',
        confidence: 0.5,
        source: 'photo',
        quantity: 10,
      }),
    });
    const e = await analyzePhoto({ imageBase64: img, mode: 'product' }, d);
    expect(e).toMatchObject({
      type: 'review',
      draft: { name: 'Яйця курячі', expiresOn: '2026-12-31', expiryKind: 'estimated', quantity: 9 },
    });
  });

  it('немає назви → review з порожньою назвою', async () => {
    const { d } = deps({ result: scan({ expiresOn: '2026-12-20', source: 'photo' }) });
    const e = await analyzePhoto({ imageBase64: img, mode: 'product' }, d);
    expect(e).toMatchObject({ type: 'review', draft: { name: null, source: null, expiresOn: '2026-12-20' } });
  });

  it('штрихкод є в історії → назва з історії, на бекенд лише дата', async () => {
    const { d, calls } = deps({
      findLocal: () => ({ name: 'Молоко 2,5%', category: 'dairy' }),
      result: scan({ expiresOn: '2026-12-09', expiryKind: 'printed', confidence: 0.95 }),
    });
    const e = await analyzePhoto({ imageBase64: img, mode: 'product', barcode: '4820063500912' }, d);
    expect(calls[0]).toMatchObject({ mode: 'date_only', knownName: 'Молоко 2,5%' });
    expect(e).toMatchObject({
      type: 'review',
      draft: { name: 'Молоко 2,5%', category: 'dairy', source: 'local', expiresOn: '2026-12-09' },
    });
  });

  it('offline → ручне додавання з назвою з історії, без запиту на бекенд', async () => {
    const { d, calls } = deps({
      isOnline: async () => false,
      findLocal: () => ({ name: 'Сир', category: 'dairy' }),
    });
    const e = await analyzePhoto({ imageBase64: img, mode: 'product', barcode: '4820063500912' }, d);
    expect(calls).toEqual([]);
    expect(e).toMatchObject({
      type: 'offline',
      draft: { name: 'Сир', category: 'dairy', barcode: '4820063500912' },
    });
  });

  it('помилка сервера / ліміт → failed з причиною, чернетка лишається', async () => {
    const limit = await analyzePhoto(
      { imageBase64: img, mode: 'product', barcode: '4820063500912' },
      deps({ error: new RecognizerError('limit') }).d,
    );
    expect(limit).toMatchObject({ type: 'failed', message: 'limit', draft: { barcode: '4820063500912' } });
    const other = await analyzePhoto(
      { imageBase64: img, mode: 'product' },
      deps({ error: new Error('boom') }).d,
    );
    expect(other).toMatchObject({ type: 'failed', message: 'server' });
  });

  it('підозріла дата (дата виготовлення) позначається', async () => {
    const { d } = deps({ result: scan({ name: 'Сік', expiresOn: '2026-01-01', confidence: 0.8 }) });
    const e = await analyzePhoto({ imageBase64: img, mode: 'product' }, d);
    expect(e).toMatchObject({ type: 'review', draft: { expiryCheck: 'suspicious' } });
  });
});
