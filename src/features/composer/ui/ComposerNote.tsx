// src/features/composer/ui/ComposerNote.tsx
const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const isOnline = () => onlineManager.isOnline();

/** One line above the composer: the CHT-12 text, or "offline" (TRD 7.7 rule 3). */
export function ComposerNote({ peerLeft }: { readonly peerLeft: boolean }) {
  const { t } = useTranslation();
  const online = useSyncExternalStore(subscribe, isOnline);
  if (peerLeft)
    return <p className="px-1 pb-2 text-sm text-ink-muted">{t('errors.PARTICIPANT_NOT_ACTIVE')}</p>;
  if (!online)
    return (
      <p role="status" className="px-1 pb-2 text-sm text-ink-muted">
        {t('composer.offline')}
      </p>
    );
  return null;
}

import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
