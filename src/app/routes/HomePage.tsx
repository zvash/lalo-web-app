import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { LanguageSelect } from '@/features/preferences';
import { useRuntimeConfig } from '@/shared/config';

export function HomePage() {
  const { t } = useTranslation();
  const config = useRuntimeConfig();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div className="flex justify-end">
        <LanguageSelect />
      </div>
      <h1 className="text-3xl font-semibold text-ink">{t('home.title')}</h1>
      <p className="text-ink-muted">{t('home.body')}</p>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled
          aria-describedby="sign-in-later"
          className="self-start rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted"
        >
          {t('home.signIn')}
        </button>
        <p id="sign-in-later" className="text-sm text-ink-muted">
          {t('home.signInLater')}
        </p>
      </div>
      {config.features.devPreview && (
        <Link to="/dev/preview" className="self-start text-accent underline">
          {t('home.openPreview')}
        </Link>
      )}
    </main>
  );
}
