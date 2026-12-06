import { FunctionsFetchError, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';

import { RecognizerError } from '../services/productRecognizer';
import { parseScanResult } from '../services/scanResult';
import { createSupabaseRecognizer } from '../services/supabaseRecognizer';

jest.mock('@/services/supabase/client', () => ({ ensureSession: jest.fn(async () => mockSignedIn) }));

let mockSignedIn = true;
const input = { imageBase64: 'B64', barcode: '4820063500912', mode: 'full' as const };

function client(result: { data: unknown; error: unknown }) {
  const invoke = jest.fn(async () => result);
  return { sb: { functions: { invoke } } as unknown as SupabaseClient, invoke };
}

describe('parseScanResult', () => {
  it('приймає валідну відповідь', () => {
    expect(
      parseScanResult({
        name: 'Йогурт',
        category: 'dairy',
        barcode: '4820063500912',
        expiresOn: '2026-12-10',
        expiryRawText: 'ВЖ 10.12.26',
        expiryKind: 'printed',
        confidence: 0.9,
        source: 'openfoodfacts',
      }),
    ).toEqual({
      name: 'Йогурт',
      category: 'dairy',
      barcode: '4820063500912',
      expiresOn: '2026-12-10',
      expiryRawText: 'ВЖ 10.12.26',
      expiryKind: 'printed',
      confidence: 0.9,
      source: 'openfoodfacts',
      quantity: null,
    });
  });

  it('сміття → null, ніколи не падає', () => {
    expect(parseScanResult(null)).toMatchObject({ name: null, expiresOn: null, source: null });
    expect(
      parseScanResult({
        name: 5,
        category: 'cars',
        expiresOn: '31.12.2026',
        expiryKind: 'printed',
        confidence: 'x',
      }),
    ).toMatchObject({ name: null, category: null, expiresOn: null, expiryKind: null, confidence: null });
  });
});

describe('createSupabaseRecognizer', () => {
  beforeEach(() => {
    mockSignedIn = true;
  });

  it('викликає scan-product і повертає розібраний результат', async () => {
    const { sb, invoke } = client({
      data: { name: 'Сир', expiresOn: '2026-12-12', source: 'photo' },
      error: null,
    });
    await expect(createSupabaseRecognizer(sb).scan(input)).resolves.toMatchObject({
      name: 'Сир',
      source: 'photo',
    });
    expect(invoke).toHaveBeenCalledWith('scan-product', expect.objectContaining({ body: input }));
  });

  it.each([
    [new FunctionsHttpError({ status: 429 }), 'limit'],
    [new FunctionsHttpError({ status: 500 }), 'server'],
    [new FunctionsFetchError({}), 'network'],
  ])('помилка %# → %s', async (error, kind) => {
    const { sb } = client({ data: null, error });
    await expect(createSupabaseRecognizer(sb).scan(input)).rejects.toEqual(
      new RecognizerError(kind as never),
    );
  });

  it('немає сесії (анонімний вхід не вдався) → network, без запиту', async () => {
    mockSignedIn = false;
    const { sb, invoke } = client({ data: null, error: null });
    await expect(createSupabaseRecognizer(sb).scan(input)).rejects.toMatchObject({ kind: 'network' });
    expect(invoke).not.toHaveBeenCalled();
  });
});
