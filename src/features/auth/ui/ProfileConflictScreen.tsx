import { useTranslation } from 'react-i18next';
import { SignOutButton } from './SignInActions';
export function ProfileConflictScreen() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{t('auth.profileConflict.title')}</h1>
      <SignOutButton />
    </main>
  );
}
