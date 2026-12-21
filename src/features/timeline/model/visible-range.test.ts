import { expect, it } from 'vitest';
import { reportVisibleRange, seqRangeOf, visibleRangeOf } from './visible-range';
import type { TimelineRow } from './timeline-row';

const message = (seq: number | null): TimelineRow => ({
  kind: 'message',
  key: `m${String(seq)}`,
  messageId: seq === null ? null : `m${String(seq)}`,
  seq,
  senderId: 's',
  system: false,
  systemEvent: null,
  text: 'x',
  createdAt: '2026-12-08T09:30:00Z',
  edited: false,
  deleted: false,
  isOwn: false,
  status: seq === null ? 'sending' : 'sent',
  errorCode: null,
  continuesGroup: false,
});

it('Q4: the range covers the rendered message rows and skips dividers and pending rows', () => {
  const rows: TimelineRow[] = [
    { kind: 'day', key: 'day-1', label: 'Today' },
    message(40),
    message(41),
    message(null),
  ];
  expect(seqRangeOf(rows, 0, 3)).toEqual({ first: 40, last: 41 });
  expect(seqRangeOf(rows, 3, 3)).toBeNull();
});

it('Q4: a timeline reports its range and removes it when it unmounts', () => {
  reportVisibleRange('c1', { first: 1, last: 20 });
  expect(visibleRangeOf('c1')).toEqual({ first: 1, last: 20 });
  reportVisibleRange('c1', null);
  expect(visibleRangeOf('c1')).toBeNull();
});
