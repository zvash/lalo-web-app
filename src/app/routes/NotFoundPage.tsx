import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('notFound.title')}</h1>
      <Link to="/" className="self-start text-accent underline">
        {t('notFound.back')}
      </Link>
    </main>
  );
}
