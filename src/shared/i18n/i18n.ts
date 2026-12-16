import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { localStore, StorageKeys } from '@/shared/lib/storage';
import { directionOf, resolveUiLocale, type UiLocale } from './direction';
import en from './locales/en.json';
import fa from './locales/fa.json';

/**
 * UI strings (TRD section 8.10). English is the source language and uses simple English
 * (PRD NFR-15). Every key must exist in every locale file; the unit test checks this.
 * Error messages are chosen by the API error `code`, never by the server's `title`.
 */
export const resources = {
  en: { translation: en },
  fa: { translation: fa },
} as const;

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['en'];
  }
}

/** Initial UI language: stored choice, then the browser's languages. The profile wins later. */
export function initialUiLocale(): UiLocale {
  return resolveUiLocale([localStore.get(StorageKeys.uiLocale), ...navigator.languages]);
}

export function initI18n(locale: UiLocale): typeof i18next {
  void i18next.use(initReactI18next).init({
    resources,
    lng: locale,
    fallbackLng: 'en',
    initAsync: false,
    interpolation: { escapeValue: false }, // React escapes.
    returnNull: false,
  });
  applyDocumentLocale(locale);
  return i18next;
}

export function applyDocumentLocale(locale: UiLocale): void {
  const root = document.documentElement;
  root.lang = locale;
  root.dir = directionOf(locale);
}

/** Change the UI language now and remember it on this device. */
export async function changeUiLocale(locale: UiLocale): Promise<void> {
  localStore.set(StorageKeys.uiLocale, locale);
  await i18next.changeLanguage(locale);
  applyDocumentLocale(locale);
}
