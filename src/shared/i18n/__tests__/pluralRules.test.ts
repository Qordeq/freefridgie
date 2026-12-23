import i18next from 'i18next';

import uk from '../uk.json';
import { ensurePluralRules, pluralForm } from '../pluralRules';

const native = Intl.PluralRules;

afterEach(() => {
  Object.defineProperty(Intl, 'PluralRules', { value: native, configurable: true, writable: true });
});

describe('правила множини без Intl.PluralRules (Hermes)', () => {
  it.each(['uk', 'en'])('%s: збігається зі стандартними правилами для 0–1000 і дробових', (lng) => {
    const rules = new native(lng);
    const numbers = [...Array.from({ length: 1001 }, (_, i) => i), 0.5, 1.5, 2.5];
    expect(numbers.filter((n) => pluralForm(lng, n) !== rules.select(n))).toEqual([]);
  });

  it('i18next пише «7 днів», а не «7 дня»', async () => {
    Object.defineProperty(Intl, 'PluralRules', { value: undefined, configurable: true, writable: true });
    ensurePluralRules();
    const i18n = i18next.createInstance();
    await i18n.init({ lng: 'uk', resources: { uk: { translation: uk } } });
    const days = [1, 2, 4, 5, 7, 11, 12, 21, 22].map((count) => i18n.t('freshness.days', { count }));
    expect(days).toEqual([
      '1 день',
      '2 дні',
      '4 дні',
      '5 днів',
      '7 днів',
      '11 днів',
      '12 днів',
      '21 день',
      '22 дні',
    ]);
  });
});
