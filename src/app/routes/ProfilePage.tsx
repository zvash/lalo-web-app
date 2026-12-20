import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { meQuery, ProfileForm } from '@/features/profile';
import { useApiClient } from '@/shared/api';
import { BackIcon } from '@/shared/ui';
export function ProfilePage() {
  const { t } = useTranslation();
  const me = useQuery(meQuery(useApiClient())).data; // loaded by SignedInGate
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 p-6">
      <Link to="/" className="flex items-center gap-1 self-start text-accent">
        <BackIcon /> {t('shell.back')}
      </Link>
      <h1 className="text-2xl font-semibold">{t('profile.title')}</h1>
      <Suspense fallback={<p aria-busy="true">{t('auth.loading')}</p>}>
        {me && <ProfileForm key={me.userId} me={me} />}
      </Suspense>
    </main>
  );
}
