import 'i18next';

import type uk from './uk.json';

// Типобезпечні ключі перекладу: t('inventory.title') перевіряється tsc.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof uk };
  }
}
