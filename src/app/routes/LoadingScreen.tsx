import { useTranslation } from 'react-i18next';
export function LoadingScreen() {
  const { t } = useTranslation();
  return (
    <main aria-busy="true" className="grid min-h-dvh place-items-center">
      <h1>{t('auth.loading')}</h1>
    </main>
  );
}
