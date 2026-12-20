// src/features/timeline/model/pending.ts
import type { Message } from '@/shared/api';
import type { ClientMessageId } from '@/shared/lib/ids';
import {
  applyMessageCreated,
  type Applied,
  type PendingState,
  type TimelineWindow,
} from './timeline-window';

/** onMutate of a send (TRD 7.7). A manual Retry with the same clientMessageId keeps the row and its place. */
export function addPending(
  w: TimelineWindow,
  item: {
    readonly clientMessageId: ClientMessageId;
    readonly text: string;
    readonly createdAt: string;
  },
): TimelineWindow {
  if (w.pending.some((p) => p.clientMessageId === item.clientMessageId))
    return markPending(w, item.clientMessageId, 'sending', null);
  if (w.messages.some((m) => m.clientMessageId === item.clientMessageId)) return w; // already confirmed
  return { ...w, pending: [...w.pending, { ...item, state: 'sending', error: null }] };
}

/** Change the state of an existing item only: a send that was confirmed meanwhile (FQA-08) never shows a failed row. */
export function markPending(
  w: TimelineWindow,
  clientMessageId: ClientMessageId,
  state: PendingState,
  error: string | null,
): TimelineWindow {
  const item = w.pending.find((p) => p.clientMessageId === clientMessageId);
  if (item === undefined || (item.state === state && item.error === error)) return w;
  return { ...w, pending: w.pending.map((p) => (p === item ? { ...p, state, error } : p)) };
}

/** "Delete" on a failed row: forget the local copy only (TRD 7.7 rule 4). */
export function removePending(w: TimelineWindow, clientMessageId: ClientMessageId): TimelineWindow {
  const pending = w.pending.filter((p) => p.clientMessageId !== clientMessageId);
  return pending.length === w.pending.length ? w : { ...w, pending };
}

/**
 * TRD 7.6 "send confirmed" (201 or 200): insert by seq, dedupe by id, forget the pending item. With a gap before the
 * message (Q4) the pending row stays until the gap fill inserts both (no flicker).
 */
export function confirmSend(w: TimelineWindow, message: Message): Applied {
  return applyMessageCreated(w, message);
}

/** Any cached value with unsent messages. Takes `unknown`, because the LRU and the unload guard read the query cache. */
export function hasPendingSends(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    'pending' in data &&
    Array.isArray(data.pending) &&
    data.pending.length > 0
  );
}

// src/features/timeline/model/pending.ts — addition (Q9)
/** A send that failed with one of these codes fails again with the same body: no Retry button. */
export const PERMANENT_SEND_ERRORS: ReadonlySet<string> = new Set([
  'PARTICIPANT_NOT_ACTIVE',
  'VALIDATION_FAILED',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'FORBIDDEN',
]);
export const canRetrySend = (code: string | null) =>
  code === null || !PERMANENT_SEND_ERRORS.has(code);
