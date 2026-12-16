import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { changeUiLocale, isSupportedLocale, SUPPORTED_LOCALES } from '@/shared/i18n';

/**
 * UI language picker. In milestone F2 the choice is also saved to the profile
 * (PATCH /v1/me `locale`, PRD USR-01), so it follows the user to other devices.
 */
export function LanguageSelect() {
  const { t, i18n } = useTranslation();
  const id = useId();
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="text-ink-muted">
        {t('preferences.language')}
      </label>
      <select
        id={id}
        value={i18n.language}
        onChange={(event) => {
          const next = event.target.value;
          if (isSupportedLocale(next)) void changeUiLocale(next);
        }}
        className="rounded-md border border-line bg-surface px-2 py-1 text-ink"
      >
        {SUPPORTED_LOCALES.map((locale) => (
          <option key={locale} value={locale} lang={locale}>
            {t(`preferences.languages.${locale}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
