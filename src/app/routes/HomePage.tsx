import { useTranslation } from 'react-i18next';
import { SignOutButton } from '@/features/auth';
export function HomePage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold">{t('home.signedInTitle')}</h1>
      <SignOutButton />
    </main>
  );
}
