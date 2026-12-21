import { it, expect } from 'vitest';
import type { Conversation } from '@/shared/api';
import { neighbour, sidebarOrder } from './neighbour';
it('TRD 8.8: keys stop at ends', () => {
  expect(neighbour(['a', 'b'], 'a', -1)).toBeNull();
  expect(neighbour(['a', 'b'], 'a', 1)).toBe('b');
});
const item = (id: string, kind: 'DIRECT' | 'GROUP'): Conversation => ({
  id,
  kind,
  createdAt: '2026-12-08T10:00:00Z',
  lastMessage: null,
  lastSeq: 0,
  lastReadSeq: 0,
  unreadCount: 0,
  memberCount: kind === 'DIRECT' ? 2 : 3,
  name: kind === 'GROUP' ? id : null,
  lastMessageAt: null,
  creatorId: null,
  otherUser: null,
  otherUserId: null,
});
it('TRD 8.8: Alt+↑/↓ follow the sidebar: groups first, then direct messages', () => {
  const items = [
    item('d1', 'DIRECT'),
    item('g1', 'GROUP'),
    item('d2', 'DIRECT'),
    item('g2', 'GROUP'),
  ];
  expect(sidebarOrder(items)).toEqual(['g1', 'g2', 'd1', 'd2']);
});
