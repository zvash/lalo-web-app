import { memo, type MouseEventHandler } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageText } from '@/shared/content';
import { Avatar, RenderProbe } from '@/shared/ui';
import type { TimelineMessageRow } from '../model/timeline-row';
import { usePerson, MemberName, initialSource, memberLabel } from '@/features/members';
import { canRetrySend } from '../model/pending';
import { errorKeyOfCode } from '@/shared/i18n';
import { MessageActions } from './MessageActions';
import { SystemMessageRow } from './SystemMessageRow';

export interface MessageRowProps {
  readonly workspaceId: string;
  /** F6: system sentences say "You" for the signed-in person (a primitive prop, TRD 8.7). */
  readonly meId: string;
  readonly row: TimelineMessageRow;
  readonly formatTime: (iso: string) => string;
  readonly highlighted: boolean; // a primitive, not the highlight state (E3)
  /** F7: the composer edits this message now. */
  readonly editing?: boolean;
  readonly onAction: MouseEventHandler<HTMLButtonElement>; // ONE stable handler for all rows (F3 D10), PR 09/10
}

/** One message. memo: it renders again only when its own props change (TRD 8.7). */
export const MessageRow = memo(function MessageRow({
  workspaceId,
  meId,
  row,
  formatTime,
  highlighted,
  editing = false,
  onAction,
}: MessageRowProps) {
  const { t } = useTranslation();
  // TRD 8.11: the newest name of the sender; a select on ONE person, so a new nickname re-renders only these rows.
  const person = usePerson(workspaceId, row.senderId ?? '');
  if (row.system)
    return row.systemEvent === null ? (
      <p className="px-4 py-1 text-center text-sm text-ink-muted">{t('system.unknown')}</p>
    ) : (
      <RenderProbe id={`message:${row.key}`}>
        <SystemMessageRow workspaceId={workspaceId} meId={meId} event={row.systemEvent} />
      </RenderProbe>
    );
  const label = person === undefined ? null : memberLabel(person);
  return (
    <RenderProbe id={`message:${row.key}`}>
      <div
        className="group flex gap-3 px-4 py-1 hover:bg-surface-muted data-[editing]:bg-accent-soft data-[highlighted]:bg-accent-soft"
        data-status={row.status}
        data-highlighted={highlighted ? '' : undefined}
        data-editing={editing ? '' : undefined}
      >
        <div className="w-9 shrink-0">
          {!row.continuesGroup && (
            <Avatar
              id={row.senderId ?? row.key}
              name={label === null ? '?' : initialSource(label)}
            />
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
          {row.status === 'sending' && (
            <p className="text-xs text-ink-muted">{t('timeline.sending')}</p>
          )}
          {row.status === 'retrying' && (
            <p className="text-xs text-ink-muted">{t('timeline.retrying')}</p>
          )}
          {row.status === 'failed' && (
            <p className="flex flex-wrap items-center gap-2 text-xs text-danger">
              <span>
                {t('timeline.notSent')} {t(errorKeyOfCode(row.errorCode))}
              </span>
              {canRetrySend(row.errorCode) && (
                <button
                  type="button"
                  data-action="retry"
                  data-key={row.key}
                  onClick={onAction}
                  className="font-semibold underline"
                >
                  {t('timeline.retry')}
                </button>
              )}
              <button
                type="button"
                data-action="discard"
                data-key={row.key}
                onClick={onAction}
                aria-label={t('timeline.discardLabel')}
                className="underline"
              >
                {t('timeline.discard')}
              </button>
            </p>
          )}
        </div>
        {row.isOwn && row.messageId !== null && !row.deleted && (
          <MessageActions messageKey={row.messageId} onAction={onAction} />
        )}
      </div>
    </RenderProbe>
  );
});
