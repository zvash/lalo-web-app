import { it, expect } from 'vitest';
import { addPending, confirmSend, canRetrySend } from './pending';
import { message, page } from './fixtures.test-data';
import { newClientMessageId } from '@/shared/lib/ids';
import { openWindow, applyGapFill } from './timeline-window';

it('Q4: a confirmation replaces the pending row once', () => {
  const clientMessageId = newClientMessageId();
  const w = addPending(openWindow(page()), { clientMessageId, text: 'test', createdAt: 'now' });
  expect(confirmSend(w, { ...message(1), clientMessageId }).window).toMatchObject({
    pending: [],
    highestSeq: 1,
  });
});
it('CHT-12: permanent failure cannot retry', () => {
  expect(canRetrySend('PARTICIPANT_NOT_ACTIVE')).toBe(false);
});

it('Q4: a confirmation after a gap keeps its pending item until the gap closes', () => {
  const clientMessageId = newClientMessageId();
  const w = addPending(openWindow(page(1)), { clientMessageId, text: 'sample', createdAt: 'now' });
  const sent = { ...message(3), clientMessageId };
  const applied = confirmSend(w, sent);
  expect(applied.gap).toEqual({ afterSeq: 1, beforeSeq: 3 });
  expect(applied.window.pending).toHaveLength(1);
  const filled = applyGapFill(
    applied.window,
    { kind: 'filled', afterSeq: 1, messages: [message(2)], people: [] },
    sent,
  );
  expect(filled.pending).toHaveLength(0);
  expect(filled.messages.map((m) => m.seq)).toEqual([1, 2, 3]);
});
