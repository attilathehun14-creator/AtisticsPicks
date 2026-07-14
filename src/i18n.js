import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import translationTR from './locales/tr/translation.json';

// Single-locale setup (TR only). Previous config bundled de/en/fr (~75KB) but
// the app is Turkish-only — the other locales just inflated the initial JS.
// If a non-TR locale is needed later, switch back to LanguageDetector +
// dynamic JSON import on demand.
i18n
  .use(initReactI18next)
  .init({
    resources: {
      tr: { translation: translationTR },
    },
    lng: 'tr',
    fallbackLng: 'tr',
    supportedLngs: ['tr'],
    debug: false,
    interpolation: { escapeValue: false },
  });

export default i18n;
