import { describe, it, expect } from 'vitest';
import type { Conversation, Message } from '@/shared/api';
import {
  firstPage,
  applyRead,
  appendPage,
  conversationAfterRead,
  conversationAfterMessage,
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

describe('GRP-12: SYSTEM messages and my read position', () => {
  const group: Conversation = {
    id: 'g',
    kind: 'GROUP',
    createdAt: '2026-12-08T10:00:00Z',
    lastMessage: null,
    lastSeq: 5,
    lastReadSeq: 5,
    unreadCount: 0,
    memberCount: 3,
    name: 'Release team',
    lastMessageAt: '2026-12-08T10:00:00Z',
    creatorId: 's',
    otherUser: null,
    otherUserId: null,
  };
  const system = (seq: number, actorId: string | null): Message => ({
    id: `m${String(seq)}`,
    seq,
    kind: 'SYSTEM',
    senderId: null,
    clientMessageId: null,
    text: null,
    version: 1,
    createdAt: '2026-12-08T10:05:00Z',
    editedAt: null,
    deletedAt: null,
    system: {
      type: actorId === null ? 'creatorChanged' : 'membersAdded',
      actorId,
      userIds: ['x'],
      name: null,
    },
  });
  it('GRP-12: a change that I made is read at once; someone else’s change counts as unread', () => {
    expect(conversationAfterMessage(group, system(6, 'me'), 'me').unreadCount).toBe(0);
    expect(conversationAfterMessage(group, system(6, 's'), 'me').unreadCount).toBe(1);
    expect(conversationAfterMessage(group, system(6, null), 'me').unreadCount).toBe(1);
  });
});
