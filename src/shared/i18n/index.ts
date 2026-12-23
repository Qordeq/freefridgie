import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import { ensurePluralRules } from './pluralRules';
import uk from './uk.json';

export type Language = 'uk' | 'en';
export const LANGUAGES: Language[] = ['uk', 'en'];

export const resources = { uk: { translation: uk }, en: { translation: en } } as const;

/** Мова за замовчуванням — українська (SPEC 2). Вибір користувача зберігається в налаштуваннях. */
export function initI18n(lng: Language = 'uk') {
  if (!i18n.isInitialized) {
    ensurePluralRules();
    void i18n.use(initReactI18next).init({
      resources,
      lng,
      fallbackLng: 'uk',
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  } else if (i18n.language !== lng) {
    void i18n.changeLanguage(lng);
  }
  return i18n;
}

export { i18n };
