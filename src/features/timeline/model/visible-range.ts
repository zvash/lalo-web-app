import type { Seq } from '@/shared/lib/seq';
import type { TimelineRow } from './timeline-row';

/**
 * Q4: the message rows that a mounted timeline renders, by conversation. The Timeline writes it when its rendered
 * range changes; the real-time reconciliation reads it to refresh "the visible range" (TRD 7.8.5 step 4).
 * UI state outside React on purpose: it is read once per reconnect, so nothing subscribes to it.
 */
export interface SeqRange {
  readonly first: Seq;
  readonly last: Seq;
}
const ranges = new Map<string, SeqRange>();

export function reportVisibleRange(conversationId: string, range: SeqRange | null): void {
  if (range === null) ranges.delete(conversationId);
  else ranges.set(conversationId, range);
}
export function visibleRangeOf(conversationId: string): SeqRange | null {
  return ranges.get(conversationId) ?? null;
}

/** The lowest and highest confirmed seq among rows[from..to] (pending rows have none). */
export function seqRangeOf(
  rows: readonly TimelineRow[],
  from: number,
  to: number,
): SeqRange | null {
  let first: Seq | null = null;
  let last: Seq | null = null;
  for (let i = Math.max(0, from); i <= Math.min(to, rows.length - 1); i++) {
    const row = rows[i];
    if (row?.kind !== 'message' || row.seq === null) continue;
    first ??= row.seq;
    last = row.seq;
  }
  return first === null || last === null ? null : { first, last };
}
