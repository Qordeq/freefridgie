import { hashTitle as clientHash } from '../../../../src/entities/recipe/model/validateRecipes';
import {
  hashTitle,
  InputError,
  parseRecipesInput,
  parseRecipesJson,
  recipesPrompt,
  validateRecipes,
} from '../recipes.ts';

const products = [
  { id: 'milk', name: 'Молоко', daysLeft: 3 },
  { id: 'cheese', name: 'Сир', daysLeft: 1 },
  { id: 'eggs', name: 'Яйця', daysLeft: 10 },
];

const raw = (title: string, uses: string[], missing: string[] = [], extra: Record<string, unknown> = {}) => ({
  title,
  usesProductIds: uses,
  usesPantry: ['сіль'],
  missing,
  timeMinutes: 15,
  servings: 2,
  steps: ['Змішати', 'Посмажити'],
  meal: 'breakfast',
  vegetarian: true,
  ...extra,
});

describe('validateRecipes (SPEC §10.4)', () => {
  it('відкидає вигадані id, забагато відсутніх і дублі; сортує за терміном, потім за відсутніми', () => {
    const out = validateRecipes(
      [
        raw('Омлет', ['eggs', 'milk']),
        raw('Сирники', ['cheese', 'eggs'], ['борошно']),
        raw('Вигадане', ['ghost']),
        raw('Без продуктів', []),
        raw('Забагато', ['milk'], ['а', 'б', 'в']),
        raw('сирники', ['cheese']),
        raw('Тост із сиром', ['cheese']),
      ],
      products,
      2,
    );
    expect(out.map((r) => r.title)).toEqual(['Тост із сиром', 'Сирники', 'Омлет']);
    expect(out[0]!.id).toBe(hashTitle('Тост із сиром'));
  });

  it('нормалізує поля і відкидає сміття', () => {
    const [r] = validateRecipes(
      [
        raw('Каша', ['milk'], [], { timeMinutes: 900, servings: 0, meal: 'snack', vegetarian: 'yes' }),
        null,
        5,
      ],
      products,
      2,
    );
    expect(r).toMatchObject({ timeMinutes: 240, servings: 1, meal: 'lunch', vegetarian: false });
    expect(validateRecipes('not array', products, 2)).toEqual([]);
    expect(validateRecipes([raw('Без кроків', ['milk'], [], { steps: [] })], products, 2)).toEqual([]);
  });

  it('hashTitle стабільний і не залежить від регістру/пробілів', () => {
    expect(hashTitle(' Омлет ')).toBe(hashTitle('омлет'));
    expect(hashTitle('Омлет')).not.toBe(hashTitle('Сирники'));
  });
});

describe('parseRecipesInput', () => {
  it('лишає валідні продукти, обмежує налаштування', () => {
    const input = parseRecipesInput({
      products: [...products, { id: 'old', name: 'Кефір', daysLeft: -1 }, { id: 5 }],
      pantry: ['сіль', '', 3],
      maxMissing: 9,
      maxTimeMinutes: 1,
      exclude: ['Омлет'],
    });
    expect(input.products.map((p) => p.id)).toEqual(['milk', 'cheese', 'eggs']);
    expect(input).toMatchObject({ pantry: ['сіль'], maxMissing: 2, maxTimeMinutes: 5, exclude: ['Омлет'] });
  });

  it('менше 2 продуктів або не масив → помилка входу', () => {
    expect(() => parseRecipesInput({ products: [products[0]] })).toThrow(InputError);
    expect(() => parseRecipesInput(null)).toThrow(InputError);
  });
});

describe('промпт і JSON', () => {
  it('промпт містить правила, продукти й exclude', () => {
    const p = recipesPrompt(
      parseRecipesInput({ products, pantry: ['сіль'], exclude: ['Омлет'], maxMissing: 1 }),
    );
    expect(p).toContain('не більше 1 інгредієнтів');
    expect(p).toContain('"id":"cheese"');
    expect(p).toContain('["Омлет"]');
  });

  it('parseRecipesJson', () => {
    expect(parseRecipesJson('```json\n{"recipes":[{"title":"A"}]}\n```')).toEqual([{ title: 'A' }]);
    expect(parseRecipesJson('{"x":1}')).toBeNull();
    expect(parseRecipesJson('сміття')).toBeNull();
  });
});

describe('hashTitle: бекенд і клієнт дають той самий id', () => {
  it.each(['Омлет із сиром', '  Сирники ', 'Курка з томатами', 'Berry smoothie'])('%s', (title) => {
    expect(clientHash(title)).toBe(hashTitle(title));
  });
});
