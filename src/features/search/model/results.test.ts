import { expect, it } from 'vitest';
import type { MessageHit } from '@/shared/api';
import { hitsOf } from './results';

const hit = (messageId: string): MessageHit => ({
  messageId,
  conversationId: 'c',
  seq: 1,
  senderId: 's',
  createdAt: '2026-12-10T08:00:00Z',
  editedAt: null,
  snippet: [{ text: 'plan', match: true }],
});
const page = (...ids: string[]) => ({ items: ids.map(hit), nextCursor: null, people: [] });

it('SRC-05: a hit that moved to the next page shows once', () => {
  const pages = { pages: [page('1', '2'), page('2', '3')], pageParams: [null, 'c1'] };
  expect(hitsOf(pages).map((h) => h.messageId)).toEqual(['1', '2', '3']);
});
