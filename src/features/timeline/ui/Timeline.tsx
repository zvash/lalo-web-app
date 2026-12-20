import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { estimateRowHeight, type TimelineRow } from '../model/timeline-row';
import { MessageRow } from './MessageRow';

/**
 * Virtualized message timeline (TRD section 8.6).
 *
 * - Only the visible rows (plus `overscan`) are in the DOM, so 10,000 messages cost the
 *   same as 50 on a low-end phone.
 * - Rows have different heights. `measureElement` measures each rendered row, so long
 *   messages and code blocks never overlap. `estimateSize` is only the first guess.
 * - `anchorTo: 'end'` keeps the message under the reader's eyes still when older
 *   messages are added on top. `followOnAppend` keeps the view at the bottom when a new
 *   message arrives and the reader is already at the bottom.
 * - When the scroll area gets smaller (the composer grows, the phone keyboard opens) and the
 *   reader was at the bottom, the view stays at the bottom.
 * - When the user sends a message, the view jumps to it.
 * - Rows are keyed by message ID, never by index.
 */
export interface TimelineProps {
  orgId: string;
  readonly rows: readonly TimelineRow[];
  /** Accessible name, for example "Messages in Release team". */
  readonly label: string;
  readonly formatTime: (iso: string) => string;
  /** Changes when the user opens another conversation: scroll to the end again. */
  readonly conversationKey: string;
}

export function Timeline({ orgId, rows, label, formatTime, conversationKey }: TimelineProps) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLElement>(null);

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
    virtualizer.scrollToEnd();
  }, [virtualizer, conversationKey]);

  // Remember whether the reader is at the bottom. A resize of the scroll area does not fire
  // a scroll event, so this keeps the value from before the resize.
  const pinnedToEnd = useRef(true);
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
  }, [virtualizer]);

  // The user's own new message: always show it.
  const last = rows.at(-1);
  const lastOwnKey = last?.kind === 'message' && last.isOwn ? last.key : null;
  const previousOwnKey = useRef(lastOwnKey);
  useLayoutEffect(() => {
    if (lastOwnKey !== null && lastOwnKey !== previousOwnKey.current) {
      virtualizer.scrollToEnd();
    }
    previousOwnKey.current = lastOwnKey;
  }, [virtualizer, lastOwnKey]);

  const items = virtualizer.getVirtualItems();
  const offset = items[0]?.start ?? 0;

  return (
    <section
      ref={scrollRef}
      aria-label={label}
      // A scrollable region must be reachable with the keyboard (WCAG 2.1.1).
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-focus"
      data-testid="timeline"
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
                ref={virtualizer.measureElement}
                aria-setsize={rows.length}
                aria-posinset={item.index + 1}
              >
                {row.kind === 'unread' ? (
                  <div className="text-center text-accent">{t('timeline.newMessages')}</div>
                ) : row.kind === 'day' ? (
                  <div className="flex items-center gap-3 px-4 py-2 text-xs font-semibold text-ink-muted">
                    <span className="h-px flex-1 bg-line" aria-hidden="true" />
                    <span>{row.label}</span>
                    <span className="h-px flex-1 bg-line" aria-hidden="true" />
                  </div>
                ) : (
                  <MessageRow
                    orgId={orgId}
                    highlighted={false}
                    onAction={noop}
                    row={row}
                    formatTime={formatTime}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

import { useTranslation } from 'react-i18next';
function noop() {
  return undefined;
}
