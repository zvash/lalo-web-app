import type { ParseKeys } from 'i18next';
import { useSyncExternalStore } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { notifications, type NotificationStore } from '@/shared/lib/notifications';

export function NotificationArea({ store = notifications }: { store?: NotificationStore }) {
  const { t } = useTranslation();
  const items = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return (
    // Always in the page: a screen reader announces only changes inside a region that already existed (C13).
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex flex-col items-end gap-2"
    >
      {items.map((notice) => (
        <div
          key={notice.id}
          data-kind={notice.kind}
          className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border border-line bg-surface p-3 shadow-lg data-[kind=error]:border-danger"
        >
          <p className="flex-1 text-sm text-ink">
            {/* <name>…</name> in the text becomes <bdi>: user content keeps its own direction (C15). */}
            {/* The explicit key type keeps TypeScript from expanding every key's values (TS2590, F5 Step 7.3). */}
            <Trans<ParseKeys>
              i18nKey={notice.key}
              values={notice.values}
              components={{ name: <bdi /> }}
            />
          </p>
          <button
            type="button"
            onClick={() => {
              store.dismiss(notice.id);
            }}
            className="rounded px-2 text-ink-muted hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
          >
            <span aria-hidden="true">×</span>
            <span className="sr-only">{t('notifications.dismiss')}</span>
          </button>
        </div>
      ))}
    </div>
  );
}
