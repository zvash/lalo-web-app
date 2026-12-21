import { describe, expect, it } from 'vitest';
import { estimateRowHeight, type TimelineMessageRow } from './timeline-row';

const row = (text: string | null, continuesGroup = false): TimelineMessageRow => ({
  kind: 'message',
  key: 'm1',
  senderId: 'u1',
  messageId: null,
  seq: null,
  system: false,
  systemEvent: null,
  errorCode: null,
  text,
  createdAt: '2026-12-16T09:30:00Z',
  edited: false,
  deleted: text === null,
  isOwn: false,
  status: 'sent',
  continuesGroup,
});

describe('estimateRowHeight', () => {
  it('grows with long and multi-line text', () => {
    const short = estimateRowHeight(row('Hi'));
    expect(estimateRowHeight(row('x'.repeat(400)))).toBeGreaterThan(short);
    expect(estimateRowHeight(row('a\nb\nc'))).toBeGreaterThan(short);
  });

  it('is smaller for a row that continues a group', () => {
    expect(estimateRowHeight(row('Hi', true))).toBeLessThan(estimateRowHeight(row('Hi')));
  });
});
