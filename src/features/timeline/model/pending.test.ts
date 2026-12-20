import { it, expect } from 'vitest';
import { addPending, confirmSend, canRetrySend } from './pending';
import { message, page } from './fixtures.test-data';
import { newClientMessageId } from '@/shared/lib/ids';
import { openWindow } from './timeline-window';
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
