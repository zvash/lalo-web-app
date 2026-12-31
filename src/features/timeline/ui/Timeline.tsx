import { useVirtualizer } from '@tanstack/react-virtual';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEventHandler,
  type RefObject,
} from 'react';
import { estimateRowHeight, type TimelineRow } from '../model/timeline-row';
import { MessageRow } from './MessageRow';
import type { ParseKeys } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { pillKind, nextUnseen } from '../model/pill';
import { TimelinePill } from './TimelinePill';
import { usePerson, useLabelString } from '@/features/members';
import { seqRangeOf, type SeqRange } from '../model/visible-range';
import type { SystemEvent } from '@/shared/api';
import { isMySystemChange } from '../model/system-message';
import { SystemMessageText } from './SystemMessageRow';

function Divider({ text, accent }: { text: string; accent?: boolean }) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-2 text-sm ${accent ? 'text-accent' : 'text-ink-muted'}`}
    >
      <span className="flex-1 border-t border-line" />
      {text}
      <span className="flex-1 border-t border-line" />
    </div>
  );
}

/**
 * Q9: the polite announcement of a new message from someone else: "New message from @ines". F6 (Q19): a SYSTEM
 * message is announced with its own sentence ("Sara added احمد.").
 */
function Arrival({
  workspaceId,
  meId,
  senderId,
  systemEvent,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly senderId: string | null;
  readonly systemEvent: SystemEvent | null;
}) {
  const { t } = useTranslation();
  const name = useLabelString(usePerson(workspaceId, senderId ?? ''));
  if (systemEvent !== null)
    return (
      <span>
        <SystemMessageText workspaceId={workspaceId} meId={meId} event={systemEvent} />
      </span>
    );
  return (
    <span>
      {senderId === null ? (
        t('timeline.newMessages')
      ) : (
        <Trans<ParseKeys>
          i18nKey="timeline.newMessageFrom"
          values={{ name }}
          components={{ name: <bdi dir="auto" /> }}
        />
      )}
    </span>
  );
}

// ResizeObserver pinning, own-message scroll). Optional props keep /dev/preview working.
export type ScrollTarget =
  { readonly kind: 'end' } | { readonly kind: 'row'; readonly key: string };
const END: ScrollTarget = { kind: 'end' };
const noop = () => undefined;
export const END_THRESHOLD_PX = 48; // Q24: "the newest row is on screen"
const LOAD_EDGE_ROWS = 10; // TRD 8.6

export interface TimelineProps {
  sectionRef?: RefObject<HTMLElement | null>;
  readonly workspaceId: string;
  /** F6: the signed-in person, for "You" in system sentences. Empty in /dev/preview. */
  readonly meId?: string;
  readonly rows: readonly TimelineRow[];
  readonly label: string;
  readonly formatTime: (iso: string) => string;
  readonly conversationKey: string;
  readonly scrollTarget?: ScrollTarget;
  readonly highlightKey?: string | null;
  /** F7: the message that the composer edits. */
  readonly editingKey?: string | null;
  readonly hasOlder?: boolean;
  readonly hasNewer?: boolean;
  readonly onNearStart?: () => void;
  readonly onNearEnd?: () => void;
  readonly onEndChange?: (atEnd: boolean) => void;
  readonly onRowAction?: MouseEventHandler<HTMLButtonElement>;
  readonly onJumpToLatest?: () => void;
  /** F5 (Q4): the confirmed messages that are rendered now, for the reconciliation after a reconnect. */
  readonly onRangeChange?: (range: SeqRange | null) => void;
}

export function Timeline({
  sectionRef,
  workspaceId,
  meId = '',
  rows,
  label,
  formatTime,
  conversationKey,
  scrollTarget = END,
  highlightKey = null,
  editingKey = null,
  hasOlder = false,
  hasNewer = false,
  onNearStart = noop,
  onNearEnd = noop,
  onEndChange = noop,
  onRowAction = noop,
  onJumpToLatest = noop,
  onRangeChange = noop,
}: TimelineProps) {
  const { t } = useTranslation();
  const fallback = useRef<HTMLElement>(null);
  const scrollRef = sectionRef ?? fallback;
  const rowsRef = useRef(rows);
  const settled = useRef(false); // the first scroll (end or jump target) is done: edge loading may start
  // We do not use the React Compiler, so this hook is used as TanStack documents it.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => {
      const row = rows[index];
      return row ? estimateRowHeight(row) : 48;
    },
    getItemKey: (index) => rows[index]?.key ?? index,
    overscan: 8,
    anchorTo: 'end',
    followOnAppend: true,
    // React 19: avoid flushSync warnings during render.
    useFlushSync: false,
  });

  useLayoutEffect(() => {
    rowsRef.current = rows;
  });

  // Open, or a jump target arrived (CHT-09): scroll there once per target.
  const targetKey = scrollTarget.kind === 'row' ? scrollTarget.key : null;
  useLayoutEffect(() => {
    settled.current = false;
    const done = () => {
      settled.current = true;
    };
    const index =
      targetKey === null ? -1 : rowsRef.current.findIndex((row) => row.key === targetKey);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: 'center', onSettled: done });
    else virtualizer.scrollToEnd({ onSettled: done });
  }, [virtualizer, conversationKey, targetKey]);

  // F7: show the message that the composer edits. 'auto' scrolls only when it is not on screen.
  useLayoutEffect(() => {
    const index = rowsRef.current.findIndex((row) => row.key === editingKey);
    if (editingKey !== null && index >= 0) virtualizer.scrollToIndex(index, { align: 'auto' });
  }, [virtualizer, editingKey]);

  // The page needs to know whether the newest row is on screen (mark as read, Q24).
  const atEnd = virtualizer.isAtEnd(END_THRESHOLD_PX);
  useEffect(() => {
    onEndChange(atEnd);
  }, [atEnd, onEndChange]);

  // TRD 8.6: load near the edges, only after the first scroll settled (otherwise index 0 at mount loads a page).
  const items = virtualizer.getVirtualItems();
  const firstIndex = items[0]?.index ?? 0;
  const lastIndex = items.at(-1)?.index ?? 0;
  useEffect(() => {
    if (settled.current && hasOlder && firstIndex < LOAD_EDGE_ROWS) onNearStart();
  }, [firstIndex, hasOlder, onNearStart]);
  useEffect(() => {
    if (settled.current && hasNewer && lastIndex >= rows.length - LOAD_EDGE_ROWS) onNearEnd();
  }, [lastIndex, rows.length, hasNewer, onNearEnd]);
  const range = seqRangeOf(rows, firstIndex, lastIndex);
  const rangeFirst = range?.first ?? null;
  const rangeLast = range?.last ?? null;
  useEffect(() => {
    onRangeChange(
      rangeFirst === null || rangeLast === null ? null : { first: rangeFirst, last: rangeLast },
    );
  }, [rangeFirst, rangeLast, onRangeChange]);

  // The pill (TRD 8.6): adjust state while rendering when the last row changes.
  const last = rows.at(-1);
  const lastKey = last?.key ?? null;
  const lastIsOwn = last?.kind === 'message' && last.isOwn;
  const [seenLastKey, setSeenLastKey] = useState(lastKey);
  const [unseen, setUnseen] = useState(false);
  if (lastKey !== seenLastKey) {
    setSeenLastKey(lastKey);
    setUnseen(nextUnseen(unseen, { lastKeyChanged: true, atEnd, lastIsOwn }));
  } else if (atEnd && unseen) {
    setUnseen(false);
  }
  const pill = pillKind({ hasNewer, atEnd, unseen });

  // Remember whether the reader is at the bottom. A resize of the scroll area does not fire
  // a scroll event, so this keeps the value from before the resize.
  const pinnedToEnd = useRef(targetKey === null);
  useEffect(() => {
    const element = scrollRef.current;
    if (element === null) return;
    const update = () => {
      pinnedToEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight <= 2;
    };
    const observer = new ResizeObserver(() => {
      if (pinnedToEnd.current) virtualizer.scrollToEnd();
    });
    element.addEventListener('scroll', update, { passive: true });
    observer.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [virtualizer, scrollRef]);

  // The user's own new message: always show it.

  const [previousTail, setPreviousTail] = useState(lastKey);
  const [announcement, setAnnouncement] = useState<{
    readonly key: string;
    readonly senderId: string | null;
    readonly systemEvent: SystemEvent | null;
  } | null>(null);
  const lastSystem = last?.kind === 'message' ? last.systemEvent : null;
  const mineToAnnounce = lastIsOwn || (lastSystem !== null && isMySystemChange(lastSystem, meId));
  if (previousTail !== lastKey) {
    setPreviousTail(lastKey);
    if (
      !hasNewer &&
      !mineToAnnounce &&
      previousTail !== null &&
      rows.some((row) => row.key === previousTail)
    )
      setAnnouncement({
        key: lastKey ?? '',
        senderId: last?.kind === 'message' ? last.senderId : null,
        systemEvent: lastSystem,
      });
  }
  const lastOwnKey = last?.kind === 'message' && last.isOwn ? last.key : null;
  const previousOwnKey = useRef(lastOwnKey);
  useLayoutEffect(() => {
    if (
      !hasNewer &&
      targetKey === null &&
      lastOwnKey !== null &&
      lastOwnKey !== previousOwnKey.current
    ) {
      virtualizer.scrollToEnd();
    }
    previousOwnKey.current = lastOwnKey;
  }, [virtualizer, lastOwnKey, targetKey, hasNewer]);

  const offset = items[0]?.start ?? 0;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <section
        ref={scrollRef}
        aria-label={label}
        // A scrollable region must be reachable with the keyboard (WCAG 2.1.1).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        data-testid="timeline"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-focus"
      >
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          <ol
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${String(offset)}px)` }}
          >
            {items.map((item) => {
              const row = rows[item.index];
              if (!row) return null;
              return (
                <li
                  key={item.key}
                  data-index={item.index}
                  data-key={row.key}
                  data-seq={row.kind === 'message' && row.seq !== null ? row.seq : undefined}
                  ref={virtualizer.measureElement}
                  aria-setsize={rows.length}
                  aria-posinset={item.index + 1}
                  aria-current={row.key === highlightKey ? 'true' : undefined}
                >
                  {row.kind === 'day' ? (
                    <Divider text={row.label} />
                  ) : row.kind === 'unread' ? (
                    <Divider text={t('timeline.newMessages')} accent />
                  ) : (
                    <MessageRow
                      workspaceId={workspaceId}
                      meId={meId}
                      row={row}
                      formatTime={formatTime}
                      highlighted={row.key === highlightKey}
                      editing={row.key === editingKey}
                      onAction={onRowAction}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </section>
      <div aria-live="polite" className="sr-only">
        {announcement && (
          <Arrival
            key={announcement.key}
            workspaceId={workspaceId}
            meId={meId}
            senderId={announcement.senderId}
            systemEvent={announcement.systemEvent}
          />
        )}
      </div>
      {pill !== null && (
        <TimelinePill
          kind={pill}
          onClick={
            pill === 'jump'
              ? onJumpToLatest
              : () => {
                  virtualizer.scrollToEnd();
                }
          }
        />
      )}
    </div>
  );
}
