import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
export function CallbackPendingPage() {
  const { t } = useTranslation();
  return (
    <main aria-busy="true" className="grid min-h-dvh place-items-center">
      <h1>{t('auth.callback.pending')}</h1>
    </main>
  );
}
export function CallbackPage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">{t('auth.callback.failedTitle')}</h1>
      <p>{t('auth.callback.failedBody')}</p>
      <Link to="/" replace className="text-accent underline">
        {t('notFound.back')}
      </Link>
    </main>
  );
}
