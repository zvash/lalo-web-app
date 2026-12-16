/**
 * What one row of the timeline shows (TRD section 8.6).
 *
 * The timeline UI never reads API objects directly. A selector turns the cached
 * conversation window (milestone F4) into these rows. This keeps rendering cheap and
 * lets tests and the design preview build rows without a backend.
 */
export type TimelineRowStatus = 'sent' | 'pending' | 'failed';

export interface TimelineMessageRow {
  readonly kind: 'message';
  /** Stable React and virtualizer key: the message ID, or the clientMessageId while pending. */
  readonly key: string;
  readonly senderId: string | null;
  /** Display name, or null for a removed or deleted user (the UI shows a label). */
  readonly senderName: string | null;
  /** null when the message was deleted. */
  readonly text: string | null;
  /** RFC 3339 UTC time from the server. */
  readonly createdAt: string;
  readonly edited: boolean;
  readonly deleted: boolean;
  readonly isOwn: boolean;
  readonly status: TimelineRowStatus;
  /** True when the previous row has the same sender within a few minutes: hide the header. */
  readonly continuesGroup: boolean;
}

export interface TimelineDayRow {
  readonly kind: 'day';
  readonly key: string;
  /** Local calendar day, already formatted for the UI language and time zone. */
  readonly label: string;
}

export type TimelineRow = TimelineMessageRow | TimelineDayRow;

/** First guess of a row's height in pixels. The virtualizer measures the real height. */
export function estimateRowHeight(row: TimelineRow): number {
  if (row.kind === 'day') return 40;
  const header = row.continuesGroup ? 0 : 24;
  const length = row.text?.length ?? 30;
  const lines = Math.max(1, Math.ceil(length / 80)) + (row.text?.split('\n').length ?? 1) - 1;
  return 12 + header + lines * 24;
}
