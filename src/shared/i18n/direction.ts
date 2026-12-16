/**
 * UI language and direction (TRD section 8.4).
 *
 * Two different things have a direction:
 * - The UI (menus, layout): from the UI language, set once on <html dir="...">.
 * - Content (messages, names, group names): from the text itself, with dir="auto".
 *   Never derive content direction from the UI language.
 */
export const SUPPORTED_LOCALES = ['en', 'fa'] as const;
export type UiLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: UiLocale = 'en';

export type Direction = 'ltr' | 'rtl';

/** Languages written right to left (BCP 47 primary subtags). */
const RTL_LANGUAGES = new Set([
  'ar',
  'arc',
  'ckb',
  'dv',
  'fa',
  'he',
  'ku',
  'ps',
  'sd',
  'ug',
  'ur',
  'yi',
]);

export function directionOf(locale: string): Direction {
  const language = locale.toLowerCase().split(/[-_]/)[0] ?? '';
  return RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr';
}

export function isSupportedLocale(value: string): value is UiLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Pick the first supported UI language from a list of preferences, for example
 * [stored choice, profile locale, ...navigator.languages]. "fa-IR" matches "fa".
 */
export function resolveUiLocale(candidates: readonly (string | null | undefined)[]): UiLocale {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const language = candidate.toLowerCase().split(/[-_]/)[0] ?? '';
    if (isSupportedLocale(language)) return language;
  }
  return DEFAULT_LOCALE;
}
