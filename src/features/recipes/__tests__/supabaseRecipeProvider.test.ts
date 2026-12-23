import { FunctionsFetchError, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';

import { createSupabaseRecipeProvider } from '../services/supabaseRecipeProvider';

jest.mock('@/services/supabase/client', () => ({ ensureSession: jest.fn(async () => mockSignedIn) }));

let mockSignedIn = true;

const input = {
  products: [
    { id: 'milk', name: 'Молоко', daysLeft: 2 },
    { id: 'eggs', name: 'Яйця', daysLeft: 6 },
  ],
  pantry: ['сіль'],
  maxMissing: 1,
  maxTimeMinutes: 30,
  exclude: [],
};

const raw = (title: string, over: Record<string, unknown> = {}) => ({
  title,
  usesProductIds: ['milk', 'eggs'],
  usesPantry: [],
  missing: [],
  timeMinutes: 10,
  servings: 1,
  steps: ['Готувати'],
  meal: 'breakfast',
  vegetarian: true,
  ...over,
});

function client(result: { data: unknown; error: unknown }) {
  const invoke = jest.fn(async () => result);
  return { sb: { functions: { invoke } } as unknown as SupabaseClient, invoke };
}

describe('SupabaseRecipeProvider', () => {
  beforeEach(() => {
    mockSignedIn = true;
  });

  it('викликає suggest-recipes і повторно перевіряє відповідь на клієнті', async () => {
    const { sb, invoke } = client({
      data: {
        recipes: [
          raw('Омлет'),
          raw('Вигадка', { usesProductIds: ['ghost'] }),
          raw('Бракує', { missing: ['a', 'b'] }),
        ],
      },
      error: null,
    });
    const out = await createSupabaseRecipeProvider(sb).suggest(input);
    expect(out.map((r) => r.title)).toEqual(['Омлет']);
    expect(invoke).toHaveBeenCalledWith('suggest-recipes', expect.objectContaining({ body: input }));
  });

  it.each([
    [new FunctionsHttpError({ status: 429 }), 'limit'],
    [new FunctionsHttpError({ status: 503 }), 'busy'],
    [new FunctionsHttpError({ status: 400 }), 'server'],
    [new FunctionsFetchError({}), 'network'],
  ])('помилка %# → %s', async (error, kind) => {
    const { sb } = client({ data: null, error });
    await expect(createSupabaseRecipeProvider(sb).suggest(input)).rejects.toMatchObject({ kind });
  });

  it('відповідь без масиву recipes → server', async () => {
    const { sb } = client({ data: { oops: true }, error: null });
    await expect(createSupabaseRecipeProvider(sb).suggest(input)).rejects.toMatchObject({ kind: 'server' });
  });

  it('немає сесії → network, без запиту', async () => {
    mockSignedIn = false;
    const { sb, invoke } = client({ data: null, error: null });
    await expect(createSupabaseRecipeProvider(sb).suggest(input)).rejects.toMatchObject({ kind: 'network' });
    expect(invoke).not.toHaveBeenCalled();
  });
});
