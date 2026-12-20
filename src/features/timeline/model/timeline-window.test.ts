import { it, expect } from 'vitest';
import {
  applyMessagePatch,
  refreshNewest,
  openWindow,
  prependOlder,
  applyMessageCreated,
  applyLocalDelete,
  applyLocalEdit,
  restoreMessage,
} from './timeline-window';
import { message, page } from './fixtures.test-data';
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
