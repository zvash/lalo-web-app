import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { forgetConversationHits, withoutConversation, type SearchPages } from './message-hits';
import type { MessageHit } from './models';
import { queryKeys } from './query-keys';

const hit = (messageId: string, conversationId: string): MessageHit => ({
  messageId,
  conversationId,
  seq: 1,
  senderId: 's',
  createdAt: '2026-12-10T08:00:00Z',
  editedAt: null,
  snippet: [{ text: 'plan', match: true }],
});
const data = (...pages: MessageHit[][]): SearchPages => ({
  pages: pages.map((items) => ({ items, nextCursor: null, people: [] })),
  pageParams: pages.map(() => null),
});
const idsOf = (pages: SearchPages | undefined) =>
  pages?.pages.flatMap((page) => page.items.map((h) => h.messageId));

it('SRC-07: only the hits of the lost conversation go; everything else keeps its object', () => {
  const pages = data([hit('1', 'a')], [hit('2', 'A'), hit('3', 'b')]);
  const next = withoutConversation(pages, 'a');
  expect(idsOf(next)).toEqual(['3']);
  expect(withoutConversation(pages, 'c')).toBe(pages);
  expect(withoutConversation(next, 'a')).toBe(next);
  expect(withoutConversation(pages, 'b').pages[0]).toBe(pages.pages[0]);
});

it('SRC-07: lost access takes the hits out of every cached search of that organization only', () => {
  const client = new QueryClient();
  const searches = [
    ['o', 'plan'],
    ['o', 'date'],
    ['other', 'plan'],
  ] as const;
  for (const [workspaceId, q] of searches)
    client.setQueryData(
      queryKeys.messageSearch(workspaceId, { q }),
      data([hit('1', 'gone'), hit('2', 'kept')]),
    );
  forgetConversationHits(client, 'o', 'gone');
  expect(
    searches.map(([workspaceId, q]) =>
      idsOf(client.getQueryData(queryKeys.messageSearch(workspaceId, { q }))),
    ),
  ).toEqual([['2'], ['2'], ['1', '2']]);
});
