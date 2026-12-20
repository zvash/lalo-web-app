import { it, expect } from 'vitest';
import { firstPage, applyRead, appendPage } from './conversation-list';
it('CHT-10: merge pages and keep the highest private read', () => {
  const p = {
    items: [
      {
        id: 'a',
        kind: 'DIRECT',
        createdAt: 'now',
        lastMessage: null,
        lastSeq: 4,
        lastReadSeq: 1,
        unreadCount: 3,
        memberCount: 2,
        name: null,
        lastMessageAt: null,
        creatorId: null,
        otherUser: null,
        otherUserId: 'b',
      },
    ],
    nextCursor: null,
  } satisfies ConversationPage;
  const s = applyRead(firstPage(p, 1), 'a', 3);
  expect(appendPage(s, p).items).toMatchObject([{ unreadCount: 1 }]);
});
import type { ConversationPage } from './conversation-list';
