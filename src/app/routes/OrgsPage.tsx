import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { SignOutButton } from '@/features/auth';
import { OrgList } from '@/features/organizations';
export function OrgsPage() {
  const { t } = useTranslation();
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t('orgs.title')}</h1>
        <SignOutButton />
      </header>
      <OrgList />
      <Link
        to="/orgs/new"
        className="self-start rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-strong"
      >
        {t('orgs.create')}
      </Link>
    </main>
  );
}
