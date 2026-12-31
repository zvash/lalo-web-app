import { workspaceFixture } from '@/test/workspace';
import { expect, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { createApiClient, queryKeys, unwrap, type Conversation, type Message } from '@/shared/api';
import { conversationsQuery, previewOf } from '@/features/conversations';
import { timelineQuery } from '@/features/timeline';
import { CONVERSATION, ORG, SENDER } from '../model/frames.test-data';

/** A tiny fake of the REST API for the dispatcher and reconcile tests (Vitest, no browser). */
export const ME = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c99';
export const msg = (seq: number, over: Partial<Message> = {}): Message => ({
  id: `0193a2c4-7c1e-7b55-9f1a-${seq.toString(16).padStart(12, '0')}`,
  seq,
  version: 1,
  kind: 'USER',
  senderId: SENDER,
  clientMessageId: null,
  text: `message ${String(seq)}`,
  createdAt: `2026-12-08T09:${String(seq % 60).padStart(2, '0')}:00Z`,
  editedAt: null,
  deletedAt: null,
  system: null,
  ...over,
});
export const conversation = (lastSeq: number, over: Partial<Conversation> = {}): Conversation => ({
  id: CONVERSATION,
  kind: 'DIRECT',
  name: null,
  createdAt: '2026-12-01T00:00:00Z',
  creatorId: null,
  memberCount: 2,
  otherUserId: SENDER,
  otherUser: { userId: SENDER, username: 'ines', nickname: null, status: 'ACTIVE' },
  lastSeq,
  lastMessageAt: msg(lastSeq).createdAt,
  lastReadSeq: lastSeq,
  unreadCount: 0,
  lastMessage: null,
  ...over,
});
export const meWith = (...workspaceIds: string[]): { workspaceId: string }[] =>
  workspaceIds.map((workspaceId) => workspaceFixture(workspaceId, 'organization-' + workspaceId));

/** Messages on the "server", seq ASC; history answers the backend TRD 9.2 rules for the bounds the tests use. */
export function fakeBackend(messages: Message[], options: { me?: { workspaceId: string }[] } = {}) {
  const requests: URL[] = [];
  const initialReadSeq = messages.at(-1)?.seq ?? 0;
  let me = options.me ?? meWith(ORG);
  const fetch = vi.fn((request: Request) => {
    const url = new URL(request.url);
    requests.push(url);
    const path = url.pathname;
    if (path === '/v1/me/workspaces') return Promise.resolve(Response.json(me));
    if (path.endsWith('/messages')) {
      const after = Number(url.searchParams.get('afterSeq') ?? Number.NaN);
      const before = Number(url.searchParams.get('beforeSeq') ?? Number.POSITIVE_INFINITY);
      const limit = Number(url.searchParams.get('limit') ?? 50);
      const inRange = messages.filter(
        (m) => (Number.isNaN(after) || m.seq > after) && m.seq < before,
      );
      const items = Number.isNaN(after) ? inRange.slice(-limit).reverse() : inRange.slice(0, limit);
      const hasMore = inRange.length > limit;
      return Promise.resolve(Response.json({ items, hasMore, people: [] }));
    }
    if (path === `/v1/workspaces/${ORG}/conversations`) {
      const last = messages.at(-1)?.seq ?? 0;
      return Promise.resolve(Response.json({ items: [conversation(last)], nextCursor: null }));
    }
    if (path.startsWith(`/v1/workspaces/${ORG}/conversations/`)) {
      const last = messages.at(-1);
      return Promise.resolve(
        Response.json(
          conversation(last?.seq ?? 0, {
            lastMessage: last ? previewOf(last) : null,
            lastReadSeq: Math.min(initialReadSeq, last?.seq ?? 0),
            unreadCount: Math.max(0, (last?.seq ?? 0) - initialReadSeq),
          }),
        ),
      );
    }
    return Promise.resolve(new Response(null, { status: 404 }));
  });
  const api = createApiClient({ baseUrl: '/', fetch });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(queryKeys.me(), { userId: ME });
  client.setQueryData(queryKeys.workspaces(), me);
  return {
    api,
    client,
    fetch,
    requests,
    messages,
    setMe(next: { workspaceId: string }[]) {
      me = next;
    },
    historyRequests: () => requests.filter((u) => u.pathname.endsWith('/messages')),
    /** An observer of ['me'] with its queryFn, as SignedInGate has in the app. */
    watchMe() {
      return new QueryObserver(client, {
        queryKey: queryKeys.workspaces(),
        queryFn: () => unwrap<{ workspaceId: string }[]>(api.GET('/v1/me/workspaces')),
        staleTime: 60_000,
      }).subscribe(() => undefined);
    },
    /** Put the list and the timeline on "screen" (an observer, as a mounted component would be). */
    async show() {
      const unsubscribe = [
        new QueryObserver(client, conversationsQuery(api, ORG)).subscribe(() => undefined),
        new QueryObserver(client, timelineQuery(api, ORG, CONVERSATION)).subscribe(() => undefined),
      ];
      await vi.waitFor(() => {
        expect(client.isFetching()).toBe(0);
      });
      requests.length = 0; // count only what the test causes
      return () => {
        for (const u of unsubscribe) u();
      };
    },
  };
}
