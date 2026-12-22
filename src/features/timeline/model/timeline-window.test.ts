import { describe, it, expect } from 'vitest';
import {
  applyMessagePatch,
  refreshNewest,
  openWindow,
  prependOlder,
  applyMessageCreated,
  applyLocalDelete,
  applyLocalEdit,
  restoreMessage,
  refreshRange,
  lastOwnMessage,
} from './timeline-window';
import { message, page } from './fixtures.test-data';
import { newClientMessageId } from '@/shared/lib/ids';
const w = openWindow(page(3, 2));
it('CHT-08: history is in sequence order', () => {
  expect(prependOlder(w, page(1), 2).messages.map((m) => m.seq)).toEqual([1, 2, 3]);
});
it('FQA-08: repeated messages stay unique', () => {
  expect(applyMessageCreated(w, message(3)).window.messages).toEqual(w.messages);
});
it('TRD 7.4: keep at most 600 messages', () => {
  let x = w;
  for (let i = 4; i <= 610; i++) x = applyMessageCreated(x, message(i)).window;
  expect(x.messages).toHaveLength(600);
});
it('CHT-14: undo an optimistic edit', () => {
  expect(restoreMessage(applyLocalEdit(w, '2', 'edit', 'now'), message(2))).toEqual(w);
});
it('CHT-15: retain the deleted row', () => {
  expect(applyLocalDelete(w, '2', 'now').messages[0]?.text).toBeNull();
});

it('CHT-15: stale edits and rollback cannot undo a confirmed deletion', () => {
  const deleted = applyMessagePatch(w, { id: '2', seq: 2, version: 3, deletedAt: 'now' });
  expect(
    applyMessagePatch(deleted, { id: '2', seq: 2, version: 2, editedAt: 'past', text: 'older' }),
  ).toBe(deleted);
  expect(restoreMessage(deleted, message(2))).toBe(deleted);
  expect(refreshNewest(deleted, page(2, 3)).messages[0]?.text).toBeNull();
});
it('TRD 7.6: a stale older page is ignored after a jump', () => {
  expect(prependOlder(w, page(1), 5)).toBe(w);
});
it('TRD 7.6: a refetch keeps an older window in place', () => {
  const older = { ...w, hasNewer: true };
  const fresh = refreshNewest(older, page(90));
  expect(fresh.messages).toBe(older.messages);
  expect(fresh.highestSeq).toBe(90);
});

describe('refreshRange (F5, TRD 7.8.5 step 4)', () => {
  it('TRD 7.8.5: a refetched range brings an edit that kept its seq', () => {
    const w = openWindow(page(3, 2, 1));
    const edited = { ...message(2), version: 2, text: 'edited', editedAt: '2026-01-01T01:00:00Z' };
    const next = refreshRange(w, [message(1), edited, message(3)]);
    expect(next.messages[1]).toBe(edited);
    expect(next.messages[0]).toBe(w.messages[0]); // unchanged rows keep their object (E1)
  });

  it('TRD 7.8.5: messages outside the window are not inserted (no holes after a jump)', () => {
    const w = openWindow(page(3, 2));
    expect(refreshRange(w, [message(1), message(4)])).toBe(w);
  });
});

describe('CHT-14: the message that ↑ edits', () => {
  const mine = { ...message(5), senderId: 'me' };
  const base = openWindow({ ...page(), items: [message(7), message(6), mine, message(4)] });
  it('is my newest confirmed message', () => {
    expect(lastOwnMessage(base, 'me')).toBe(mine);
    expect(lastOwnMessage(base, 'nobody')).toBeNull();
    expect(lastOwnMessage(undefined, 'me')).toBeNull();
  });
  it('is not a deleted message, and nothing while a send waits or away from the live end', () => {
    expect(lastOwnMessage(applyLocalDelete(base, '5', 'now'), 'me')).toBeNull();
    expect(lastOwnMessage({ ...base, hasNewer: true }, 'me')).toBeNull();
    const pending = [
      {
        clientMessageId: newClientMessageId(),
        text: 'x',
        createdAt: 'now',
        state: 'sending' as const,
        error: null,
      },
    ];
    expect(lastOwnMessage({ ...base, pending }, 'me')).toBeNull();
  });
});
