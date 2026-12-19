import { useTranslation } from 'react-i18next';
import { SignInActions } from './SignInActions';
import { useLocation } from 'react-router';
export function SessionEndedScreen() {
  const location = useLocation();
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">{t('auth.sessionEnded.title')}</h1>
      <SignInActions returnTo={location.pathname + location.search} />
    </main>
  );
}
