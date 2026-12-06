import { hashTitle, validateRecipes } from '../validateRecipes';

const products = [
  { id: 'milk', name: 'Молоко', daysLeft: 5 },
  { id: 'cheese', name: 'Сир', daysLeft: 1 },
  { id: 'eggs', name: 'Яйця', daysLeft: 10 },
];

const recipe = (over: Record<string, unknown> = {}) => ({
  title: 'Омлет',
  usesProductIds: ['eggs', 'milk'],
  usesPantry: ['сіль'],
  missing: [],
  timeMinutes: 15,
  servings: 2,
  steps: ['Збити', 'Посмажити'],
  meal: 'breakfast',
  vegetarian: true,
  ...over,
});

describe('validateRecipes (клієнт, SPEC §10.4)', () => {
  it('відкидає вигадані id, зайві відсутні й сміття', () => {
    const out = validateRecipes(
      [
        recipe(),
        recipe({ title: 'Фантазія', usesProductIds: ['ghost'] }),
        recipe({ title: 'Багато бракує', missing: ['a', 'b', 'c'] }),
        recipe({ title: '', steps: ['x'] }),
        recipe({ title: 'Без кроків', steps: [] }),
        null,
        'текст',
      ],
      products,
      2,
    );
    expect(out.map((r) => r.title)).toEqual(['Омлет']);
  });

  it('спершу рецепти з продуктом, що псується раніше, далі — менше відсутніх', () => {
    const out = validateRecipes(
      [
        recipe({ title: 'А', usesProductIds: ['eggs'], missing: [] }),
        recipe({ title: 'Б', usesProductIds: ['cheese'], missing: ['хліб'] }),
        recipe({ title: 'В', usesProductIds: ['cheese'], missing: [] }),
      ],
      products,
      2,
    );
    expect(out.map((r) => r.title)).toEqual(['В', 'Б', 'А']);
  });

  it('id = hash(назви), дублікати назв зливаються, назви продуктів зберігаються', () => {
    const out = validateRecipes([recipe(), recipe({ title: ' омлет ' })], products, 2);
    expect(out).toHaveLength(1);
    expect(out[0]!.id).toBe(hashTitle('Омлет'));
    expect(out[0]!.productNames).toEqual({ eggs: 'Яйця', milk: 'Молоко' });
  });

  it('нормалізує поля: meal, час, порції', () => {
    const [r] = validateRecipes(
      [recipe({ meal: 'brunch', timeMinutes: 999, servings: 0, vegetarian: 'так' })],
      products,
      2,
    );
    expect(r).toMatchObject({ meal: 'lunch', timeMinutes: 240, servings: 1, vegetarian: false });
  });

  it('hashTitle збігається з бекендом (FNV-1a, без регістру й пробілів)', () => {
    expect(hashTitle('Омлет')).toBe(hashTitle('  омлет'));
    expect(hashTitle('Омлет')).toMatch(/^r[0-9a-z]+$/);
  });
});
