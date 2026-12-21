import { describe, it, expect } from 'vitest';
import type { Conversation } from '@/shared/api';
import {
  firstPage,
  applyRead,
  appendPage,
  conversationAfterRead,
  type ConversationPage,
} from './conversation-list';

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

describe('conversationAfterRead (F5, CHT-11)', () => {
  it('CHT-11: a read from another device lowers the count; an older one changes nothing', () => {
    const item: Conversation = {
      id: 'a',
      kind: 'DIRECT',
      createdAt: 'now',
      lastMessage: null,
      lastSeq: 10,
      lastReadSeq: 4,
      unreadCount: 6,
      memberCount: 2,
      name: null,
      lastMessageAt: null,
      creatorId: null,
      otherUser: null,
      otherUserId: 'b',
    };
    expect(conversationAfterRead(item, 10)).toMatchObject({ lastReadSeq: 10, unreadCount: 0 });
    expect(conversationAfterRead(item, 3)).toBe(item);
  });
});
