// src/features/timeline/model/timeline-row.ts — new row types (senderName goes: names come from the people entry)
import type { SystemEvent } from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';

export type TimelineRowStatus = 'sent' | 'sending' | 'retrying' | 'failed';
export interface TimelineMessageRow {
  readonly kind: 'message';
  /** Virtualizer and React key (TRD 8.6): the message id, or the clientMessageId while pending. */
  readonly key: string;
  readonly messageId: string | null; // null while pending
  readonly seq: Seq | null;
  readonly senderId: string | null; // null for SYSTEM
  readonly system: boolean;
  /** F6: what a SYSTEM message says (the cached object: it never changes, version 1). Null for USER rows. */
  readonly systemEvent: SystemEvent | null;
  readonly text: string | null; // null when deleted
  readonly createdAt: string;
  readonly edited: boolean;
  readonly deleted: boolean;
  readonly isOwn: boolean;
  readonly status: TimelineRowStatus;
  readonly errorCode: string | null;
  readonly continuesGroup: boolean;
}
export interface TimelineDayRow {
  readonly kind: 'day';
  readonly key: string; // `day-YYYY-MM-DD`
  readonly label: string;
}
export interface TimelineUnreadRow {
  readonly kind: 'unread';
  readonly key: 'unread';
}
export type TimelineRow = TimelineMessageRow | TimelineDayRow | TimelineUnreadRow;

/** First guess of a row's height in pixels. The virtualizer measures the real height (E4). */
export function estimateRowHeight(row: TimelineRow): number {
  if (row.kind !== 'message') return 40;
  if (row.system) return 32;
  const header = row.continuesGroup ? 0 : 24;
  const status = row.status === 'sent' ? 0 : 20;
  const length = row.text?.length ?? 30;
  const lines = Math.max(1, Math.ceil(length / 80)) + (row.text?.split('\n').length ?? 1) - 1;
  return 12 + header + status + lines * 24;
}
