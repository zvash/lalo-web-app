import { useTranslation } from 'react-i18next';
import { SignInActions } from './SignInActions';
export function SignedOutPage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">{t('auth.signedOut.title')}</h1>
      <p>{t('auth.signedOut.body')}</p>
      <SignInActions returnTo="/" />
    </main>
  );
}
