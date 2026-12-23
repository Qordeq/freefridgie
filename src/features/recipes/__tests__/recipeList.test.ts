import { arrangeRecipes, matchesFilter, matchesQuery, rescuedProduct } from '../model/recipeList';
import { recipeProductsOf, recipesCacheKey } from '../model/recipeInputs';
import { product, recipe } from '../__fixtures__/recipes';

describe('фільтри й пошук (рішення 7)', () => {
  const quickVeg = recipe('a', { timeMinutes: 20, vegetarian: true, meal: 'breakfast' });
  const slowMeat = recipe('b', { timeMinutes: 21, vegetarian: false, meal: 'dinner', missing: ['хліб'] });

  it.each([
    ['all', true, true],
    ['breakfast', true, false],
    ['dinner', false, true],
    ['quick', true, false],
    ['vegetarian', true, false],
    ['mine', true, false],
  ] as const)('%s', (f, a, b) => {
    expect(matchesFilter(quickVeg, f)).toBe(a);
    expect(matchesFilter(slowMeat, f)).toBe(b);
  });

  it('шукає за назвою страви й інгредієнтами без регістру', () => {
    const r = recipe('c', { title: 'Сирники', missing: ['Борошно'], productNames: { x: 'Кефір' } });
    expect(matchesQuery(r, 'сирн')).toBe(true);
    expect(matchesQuery(r, 'КЕФ')).toBe(true);
    expect(matchesQuery(r, 'борош')).toBe(true);
    expect(matchesQuery(r, 'сіль')).toBe(true);
    expect(matchesQuery(r, 'риба')).toBe(false);
    expect(matchesQuery(r, '  ')).toBe(true);
  });
});

describe('arrangeRecipes', () => {
  const a = recipe('a');
  const b = recipe('b', { usesProductIds: ['cheese'] });
  const c = recipe('c');

  it('обрані першими, без дублікатів; решта в порядку від бекенду', () => {
    const out = arrangeRecipes({ recipes: [a, b, c], favorites: [c], filter: 'all', query: '' });
    expect(out.map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });

  it('обраний рецепт лишається, навіть якщо його вже немає в кеші', () => {
    const old = recipe('old');
    const out = arrangeRecipes({ recipes: [a], favorites: [old], filter: 'all', query: '' });
    expect(out.map((r) => r.id)).toEqual(['old', 'a']);
  });

  it('обраний рецепт підібрано знову → показує нову версію з теперішніми продуктами', () => {
    const stale = recipe('a', { usesProductIds: ['eaten'] });
    const out = arrangeRecipes({ recipes: [a], favorites: [stale], filter: 'all', query: '' });
    expect(out).toEqual([a]);
  });

  it('?focus=<productId> піднімає рецепти з цим продуктом', () => {
    const out = arrangeRecipes({
      recipes: [a, b, c],
      favorites: [c],
      filter: 'all',
      query: '',
      focus: 'cheese',
    });
    expect(out.map((r) => r.id)).toEqual(['b', 'c', 'a']);
  });

  it('фільтр і пошук застосовуються і до обраних', () => {
    const out = arrangeRecipes({
      recipes: [a],
      favorites: [recipe('d', { meal: 'dinner' })],
      filter: 'breakfast',
      query: '',
    });
    expect(out.map((r) => r.id)).toEqual(['a']);
  });
});

describe('рецепт «рятує»', () => {
  it('продукт із найменшим запасом, лише ≤ 3 днів', () => {
    const r = recipe('a', { usesProductIds: ['milk', 'cheese', 'eggs'] });
    const items = [
      { id: 'milk', name: 'Молоко', daysLeft: 3 },
      { id: 'cheese', name: 'Сир', daysLeft: 1 },
      { id: 'eggs', name: 'Яйця', daysLeft: 9 },
    ];
    expect(rescuedProduct(r, items)?.id).toBe('cheese');
    expect(rescuedProduct(r, [items[2]!])).toBeNull();
  });
});

describe('вхід генерації й ключ кешу (SPEC §10.5)', () => {
  const today = new Date();

  it('лише активні непрострочені продукти, спершу ті, що псуються раніше', () => {
    const out = recipeProductsOf(
      [
        product('milk', 'Молоко', 5),
        product('cheese', 'Сир', 0),
        product('old', 'Кефір', -1),
        product('nodate', 'Без дати', null),
      ],
      today,
    );
    expect(out).toEqual([
      { id: 'cheese', name: 'Сир', daysLeft: 0 },
      { id: 'milk', name: 'Молоко', daysLeft: 5 },
    ]);
  });

  it('ключ не залежить від порядку і змінюється зі складом, днями та налаштуваннями', () => {
    const x = { id: 'a', name: 'A', daysLeft: 1 };
    const y = { id: 'b', name: 'B', daysLeft: 2 };
    const k = recipesCacheKey([x, y], 2, 30);
    expect(recipesCacheKey([y, x], 2, 30)).toBe(k);
    expect(recipesCacheKey([x, { ...y, daysLeft: 1 }], 2, 30)).not.toBe(k);
    expect(recipesCacheKey([x], 2, 30)).not.toBe(k);
    expect(recipesCacheKey([x, y], 1, 30)).not.toBe(k);
    expect(recipesCacheKey([x, y], 2, 20)).not.toBe(k);
  });
});
