// src/features/timeline/ui/TimelinePill.tsx
export function TimelinePill({
  kind,
  onClick,
}: {
  readonly kind: 'jump' | 'new';
  readonly onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute end-4 bottom-3 rounded-full bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent shadow-md focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
    >
      <span aria-hidden="true">↓ </span>
      {kind === 'jump' ? t('timeline.jumpToLatest') : t('timeline.newMessages')}
    </button>
  );
}

import { useTranslation } from 'react-i18next';
