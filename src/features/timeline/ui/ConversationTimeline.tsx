// src/features/timeline/ui/ConversationTimeline.tsx
export interface ConversationTimelineProps {
  readonly orgId: string;
  readonly conversationId: string;
  readonly meId: string;
  readonly timeZone: string;
  readonly label: string;
  readonly jumpSeq: Seq | null; // from ?seq= (Q13)
  readonly unreadAfterSeq: Seq | null; // frozen at open (Q12)
  readonly onLatest: () => void; // removes ?seq= (Q13)
  readonly onReadableChange: (seq: Seq | null) => void; // newest seq while it is on screen at the live end
  readonly onSendAction: (action: 'retry' | 'discard', key: string) => void; // PR 09
}

export function ConversationTimeline(p: ConversationTimelineProps) {
  const { t } = useTranslation();
  const api = useApiClient();
  const {
    orgId,
    conversationId,
    meId,
    unreadAfterSeq,
    jumpSeq,
    onLatest,
    onReadableChange,
    onSendAction,
  } = p;
  const [buildRows] = useState(createRowBuilder); // one builder per mounted timeline (Step 4.1)
  const formatTime = useMemo(() => createTimeFormatter(p.timeZone), [p.timeZone]);
  const dayKey = useMemo(() => createDayKey(p.timeZone), [p.timeZone]);
  const dayLabel = useMemo(() => createDayFormatter(p.timeZone), [p.timeZone]);

  const select = useCallback(
    (w: TimelineWindow) => ({
      rows: buildRows(w, { meId, unreadAfterSeq, dayKey, dayLabel }),
      hasOlder: w.hasOlder,
      hasNewer: w.hasNewer,
      newestSeq: w.messages.at(-1)?.seq ?? null,
      highlightKey:
        jumpSeq === null ? null : (w.messages.find((m) => m.seq === jumpSeq)?.id ?? null),
    }),
    [buildRows, meId, unreadAfterSeq, dayKey, dayLabel, jumpSeq],
  );
  // With ?seq= the jump loads the window, so the newest-page query waits (Q13).
  const timeline = useQuery({
    ...timelineQuery(api, orgId, conversationId),
    enabled: jumpSeq === null,
    select,
  });
  const history = useHistory(orgId, conversationId);
  const { mutate: run, isPending: loading } = history;

  useEffect(() => {
    if (jumpSeq !== null) run({ kind: 'jump', seq: jumpSeq }); // CHT-09: every change of ?seq= jumps
  }, [jumpSeq, run]);

  const onNearStart = useCallback(() => {
    if (!loading) run({ kind: 'older' });
  }, [loading, run]);
  const onNearEnd = useCallback(() => {
    if (!loading) run({ kind: 'newer' });
  }, [loading, run]);
  const onJumpToLatest = useCallback(() => {
    run({ kind: 'latest' });
    onLatest();
  }, [run, onLatest]);

  const [atEnd, setAtEnd] = useState(true);
  const data = timeline.data;
  const readable = data !== undefined && atEnd && !data.hasNewer ? data.newestSeq : null;
  useEffect(() => {
    onReadableChange(readable);
  }, [readable, onReadableChange]);

  const onRowAction = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { action, key } = event.currentTarget.dataset;
      if (key === undefined) return;
      if (action === 'retry' || action === 'discard') onSendAction(action, key);
      // PR 10: 'edit' and 'delete' open dialogs here.
    },
    [onSendAction],
  );

  const highlightKey = data?.highlightKey ?? null;
  const scrollTarget = useMemo<ScrollTarget>(
    () => (highlightKey === null ? { kind: 'end' } : { kind: 'row', key: highlightKey }),
    [highlightKey],
  );

  if (data === undefined) {
    const error = timeline.error ?? history.error;
    return error !== null ? (
      <InlineError
        error={error}
        onRetry={() => {
          void timeline.refetch();
        }}
      />
    ) : (
      <p aria-busy="true" className="p-4 text-ink-muted">
        {t('timeline.loading')}
      </p>
    );
  }
  return (
    <>
      {history.isError && (
        <p role="alert" className="px-4 py-1 text-sm text-danger">
          {t('timeline.loadFailed')}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              history.reset();
            }}
          >
            {t('common.retry')}
          </button>
        </p>
      )}
      <Timeline
        orgId={orgId}
        rows={data.rows}
        label={p.label}
        formatTime={formatTime}
        conversationKey={conversationId}
        scrollTarget={scrollTarget}
        highlightKey={highlightKey}
        hasOlder={data.hasOlder}
        hasNewer={data.hasNewer}
        onNearStart={onNearStart}
        onNearEnd={onNearEnd}
        onEndChange={setAtEnd}
        onRowAction={onRowAction}
        onJumpToLatest={onJumpToLatest}
      />
    </>
  );
}

import { useState, useCallback, useMemo, useEffect, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/shared/api';
import { InlineError } from '@/shared/ui';
import { createTimeFormatter, createDayKey, createDayFormatter } from '@/shared/lib/datetime';
import type { Seq } from '@/shared/lib/seq';
import { type TimelineWindow } from '../model/timeline-window';
import { createRowBuilder } from '../model/timeline-rows';
import { timelineQuery } from '../api/queries';
import { useHistory } from '../api/history';
import { Timeline, type ScrollTarget } from './Timeline';
