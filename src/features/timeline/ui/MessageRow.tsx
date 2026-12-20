import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageText } from '@/shared/content';
import { Avatar } from '@/shared/ui';
import type { TimelineMessageRow } from '../model/timeline-row';

import type { MouseEventHandler } from 'react';
import { usePerson, MemberName, initialSource, memberLabel } from '@/features/members';
// src/features/timeline/ui/MessageRow.tsx
export interface MessageRowProps {
  readonly orgId: string;
  readonly row: TimelineMessageRow;
  readonly formatTime: (iso: string) => string;
  readonly highlighted: boolean; // a primitive, not the highlight state (E3)
  readonly onAction: MouseEventHandler<HTMLButtonElement>; // ONE stable handler for all rows (F3 D10), PR 09/10
}

/** One message. memo: it renders again only when its own props change (TRD 8.7). */
export const MessageRow = memo(function MessageRow({
  orgId,
  row,
  formatTime,
  highlighted,
}: MessageRowProps) {
  const { t } = useTranslation();
  // TRD 8.11: the newest name of the sender; a select on ONE person, so a new nickname re-renders only these rows.
  const person = usePerson(orgId, row.senderId ?? '');
  if (row.system)
    return <p className="px-4 py-1 text-sm text-ink-muted">{t('timeline.systemChange')}</p>;
  const label = person === undefined ? null : memberLabel(person);
  return (
    <div
      className="group flex gap-3 px-4 py-1 hover:bg-surface-muted data-[highlighted]:bg-accent-soft"
      data-status={row.status}
      data-highlighted={highlighted ? '' : undefined}
    >
      <div className="w-9 shrink-0">
        {!row.continuesGroup && (
          <Avatar id={row.senderId ?? row.key} name={label === null ? '?' : initialSource(label)} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {!row.continuesGroup && (
          <div className="flex items-baseline gap-2">
            <span className="truncate font-semibold text-ink">
              {person === undefined ? t('people.removedMember') : <MemberName person={person} />}
            </span>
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
