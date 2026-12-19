import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { LanguageSelect } from '@/features/preferences';
import { useRuntimeConfig } from '@/shared/config';

import { SignInActions } from './SignInActions';
export function StartPage({ returnTo }: { returnTo: string }) {
  const { t } = useTranslation();
  const config = useRuntimeConfig();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div className="flex justify-end">
        <LanguageSelect />
      </div>
      <h1 className="text-3xl font-semibold text-ink">{t('home.title')}</h1>
      <p className="text-ink-muted">{t('home.body')}</p>
      <SignInActions returnTo={returnTo} register />{' '}
      {config.features.devPreview && (
        <Link to="/dev/preview" className="self-start text-accent underline">
          {t('home.openPreview')}
        </Link>
      )}
    </main>
  );
}
