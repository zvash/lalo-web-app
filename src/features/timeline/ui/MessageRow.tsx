import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageText } from '@/shared/content';
import { Avatar } from '@/shared/ui';
import type { TimelineMessageRow } from '../model/timeline-row';

/**
 * One message. Memoized: a row re-renders only when its own data changes, never when
 * another message arrives (TRD 8.7, no re-render storms).
 */
export const MessageRow = memo(function MessageRow({
  row,
  formatTime,
}: {
  row: TimelineMessageRow;
  formatTime: (iso: string) => string;
}) {
  const { t } = useTranslation();
  const name = row.senderName ?? t('timeline.removedMember');

  return (
    <div
      className="group flex gap-3 px-4 py-1 hover:bg-surface-muted data-[status=pending]:opacity-70"
      data-status={row.status}
    >
      <div className="w-9 shrink-0">
        {!row.continuesGroup && <Avatar name={name} id={row.senderId ?? row.key} />}
      </div>
      <div className="min-w-0 flex-1">
        {!row.continuesGroup && (
          <div className="flex items-baseline gap-2">
            {/* <bdi> isolates the name, so an RTL name never reorders the time next to it. */}
            <bdi className="truncate font-semibold text-ink">{name}</bdi>
            <time dateTime={row.createdAt} className="shrink-0 text-xs text-ink-muted">
              {formatTime(row.createdAt)}
            </time>
          </div>
        )}
        {row.deleted || row.text === null ? (
          <p className="text-ink-muted italic">{t('timeline.deleted')}</p>
        ) : (
          <MessageText text={row.text} />
        )}
        {row.edited && !row.deleted && (
          <span className="text-xs text-ink-muted">({t('timeline.edited')})</span>
        )}
      </div>
    </div>
  );
});
