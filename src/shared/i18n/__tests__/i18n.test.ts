import en from '../en.json';
import uk from '../uk.json';

type Tree = { [k: string]: string | Tree };

const keys = (t: Tree, prefix = ''): string[] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === 'string' ? [prefix + k] : keys(v, `${prefix}${k}.`)));

// Плюральні суфікси відрізняються між мовами (uk: one/few/many/other, en: one/other).
const base = (k: string) => k.replace(/_(one|few|many|other)$/, '');

describe('i18n', () => {
  it('має однаковий набір ключів у uk та en', () => {
    const u = new Set(keys(uk).map(base));
    const e = new Set(keys(en).map(base));
    expect([...u].filter((k) => !e.has(k))).toEqual([]);
    expect([...e].filter((k) => !u.has(k))).toEqual([]);
  });

  it('містить тексти з дизайну слово в слово', () => {
    expect(uk.onboarding.title).toBe('Знайте, що лежить у холодильнику');
    expect(uk.camera.reading).toBe('Розпізнаю назву і дату');
    expect(uk.review.title).toBe('Розпізнано');
    expect(uk.inventory.dragHint).toBe('Перетягуйте продукти між полицями');
  });
});
