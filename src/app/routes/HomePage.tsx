import { useQuery } from '@tanstack/react-query';
import { meQuery } from '@/features/profile';
import { useApiClient } from '@/shared/api';
import { useTranslation } from 'react-i18next';
import { SignOutButton } from '@/features/auth';
export function HomePage() {
  const { t } = useTranslation();
  const { data } = useQuery(meQuery(useApiClient()));
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold">{t('home.signedInTitle')}</h1>
      <p dir="auto" className="text-lg wrap-anywhere">
        {data?.displayName}
      </p>
      <SignOutButton />
    </main>
  );
}
