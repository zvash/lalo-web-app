import { useTranslation } from 'react-i18next';
import { errorKey } from '@/shared/i18n';

export function InlineError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-danger">
      <p>{t(errorKey(error))}</p>
      <button type="button" onClick={onRetry} className="text-accent underline">
        {t('common.retry')}
      </button>
    </div>
  );
}
