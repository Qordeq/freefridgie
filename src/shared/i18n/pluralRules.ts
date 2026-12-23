/**
 * Hermes (рушій JS на Android та iOS) не має Intl.PluralRules. Без нього i18next знає лише форми
 * one/other і пише «7 дня» замість «7 днів». У браузері й Node правила є, тому там цього не видно.
 */

type PluralForm = 'one' | 'few' | 'many' | 'other';

/** Правила CLDR для мов застосунку. */
export function pluralForm(language: string, n: number): PluralForm {
  if (!language.toLowerCase().startsWith('uk')) return n === 1 ? 'one' : 'other';
  if (!Number.isInteger(n)) return 'other';
  const abs = Math.abs(n);
  const d = abs % 10;
  const dd = abs % 100;
  if (d === 1 && dd !== 11) return 'one';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'few';
  return 'many';
}

class AppPluralRules {
  constructor(private readonly locale: string = 'en') {}

  select(n: number): PluralForm {
    return pluralForm(this.locale, n);
  }

  resolvedOptions() {
    const pluralCategories: PluralForm[] = this.locale.toLowerCase().startsWith('uk')
      ? ['one', 'few', 'many', 'other']
      : ['one', 'other'];
    return { locale: this.locale, pluralCategories };
  }
}

/** Додає правила множини, якщо рушій їх не має. Викликати до i18n.init. */
export function ensurePluralRules(): void {
  if (typeof Intl.PluralRules === 'function') return;
  Object.defineProperty(Intl, 'PluralRules', {
    value: AppPluralRules,
    configurable: true,
    writable: true,
  });
}
