import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

/**
 * UI strings (TRD 8.10, FE-ADR-014). Phase 1 has one UI language: English, in simple English (PRD NFR-15,
 * backend PRD Q12). index.html sets <html lang="en" dir="ltr"> and nothing changes it at runtime.
 * Content direction never depends on this (TRD 8.4): user text gets dir="auto".
 */
export const UI_LOCALE = 'en';
export const resources = { en: { translation: en } } as const;

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['en'];
  }
}

export function initI18n(productName = ''): typeof i18next {
  void i18next.use(initReactI18next).init({
    resources,
    lng: UI_LOCALE,
    fallbackLng: UI_LOCALE,
    initAsync: false,
    interpolation: { escapeValue: false, defaultVariables: { productName } }, // React escapes.
    returnNull: false,
  });
  return i18next;
}
