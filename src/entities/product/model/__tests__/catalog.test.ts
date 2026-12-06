import en from '@/shared/i18n/en.json';
import uk from '@/shared/i18n/uk.json';

import {
  bestShelf,
  defaultZone,
  detectKind,
  guessCategory,
  isGoodShelf,
  PRODUCT_KINDS,
  productProfile,
} from '../catalog';
import { CATEGORIES } from '../types';

describe('catalog', () => {
  it('розпізнає вид за назвою без урахування регістру', () => {
    expect(detectKind('Молоко 2,5%')).toBe('milk');
    expect(detectKind('СИР твердий')).toBe('cheese');
    expect(detectKind('Сметана')).toBe('smetana');
    expect(detectKind('Курячі стегна')).toBe('chicken');
    expect(detectKind('Chicken breast')).toBe('chicken');
    expect(detectKind('Щось невідоме')).toBeNull();
  });

  it('категорія з назви або профіль категорії, якщо вид невідомий', () => {
    expect(guessCategory('Пельмені')).toBe('frozen');
    expect(guessCategory('Хліб')).toBeNull();
    const p = productProfile('Хліб', 'bakery');
    expect(p).toMatchObject({ kind: null, glyph: 'box', tipsKey: 'categories.bakery' });
    expect(productProfile('Молоко', 'other').tipsKey).toBe('kinds.milk');
  });

  it('найкраща полиця в межах зони', () => {
    const milk = productProfile('Молоко', 'dairy');
    expect(bestShelf(milk, 'fridge')).toBe('mid');
    expect(bestShelf(milk, 'freezer')).toBe('ftop');
    expect(bestShelf(productProfile('Ягоди', 'fruits'), 'freezer')).toBe('ftop');
    expect(defaultZone(productProfile('Пельмені', 'frozen'))).toBe('freezer');
    expect(defaultZone(milk)).toBe('fridge');
  });

  it('найкраща полиця з урахуванням розкладки холодильника', () => {
    const milk = productProfile('Молоко', 'dairy');
    // Без середньої полиці — додаткова середня (mid2) як рівноцінна, інакше наступна з кращих.
    expect(bestShelf(milk, 'fridge', ['top', 'mid2', 'low'])).toBe('mid2');
    expect(bestShelf(milk, 'fridge', ['top', 'low'])).not.toBe('mid');
    expect(bestShelf(milk, 'freezer', ['fmid'])).toBe('fmid');
    expect(isGoodShelf(milk, 'mid2', false)).toBe(true);
  });

  it('гарне місце: краща полиця або чужий продукт', () => {
    const milk = productProfile('Молоко', 'dairy');
    expect(isGoodShelf(milk, 'mid', false)).toBe(true);
    expect(isGoodShelf(milk, 'door', false)).toBe(false);
    expect(isGoodShelf(milk, 'door', true)).toBe(true);
  });

  it('для кожного виду й категорії є поради в uk та en', () => {
    for (const tips of [uk.tips, en.tips]) {
      for (const k of PRODUCT_KINDS)
        expect(Object.keys(tips.kinds[k])).toEqual(['where', 'howLong', 'keepFresh']);
      for (const c of CATEGORIES)
        expect(Object.keys(tips.categories[c])).toEqual(['where', 'howLong', 'keepFresh']);
    }
  });
});
