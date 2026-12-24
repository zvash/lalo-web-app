import { describe, it, expect, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { ApiError, queryKeys, type Conversation } from '@/shared/api';
import {
  firstPage,
  recordDeparture,
  listedConversation,
  writeConversation,
} from '@/features/conversations';
import { createConversationExit, exitGroup } from './conversation-exit';
import { drafts } from '@/shared/lib/drafts';
it('TRD 7.9: leave before clearing only the missing conversation', async () => {
  const queryClient = new QueryClient();
  const key = queryKeys.timeline('o', 'c');
  queryClient.setQueryData(key, {});
  queryClient.setQueryData(queryKeys.timeline('o', 'b'), {});
  const navigate = vi.fn(() => {
    expect(queryClient.getQueryData(key)).toBeDefined();
    return Promise.resolve();
  });
  const exit = createConversationExit({
    queryClient,
    currentPath: () => '/o/o/c/c',
    navigate,
    notify: vi.fn(),
  });
  await exit(new ApiError({ status: 404, code: 'CONVERSATION_NOT_FOUND', title: 'x' }), key);
  expect(navigate).toHaveBeenCalledWith('/o/o');
  expect(queryClient.getQueryData(key)).toBeUndefined();
  expect(queryClient.getQueryData(queryKeys.timeline('o', 'b'))).toBeDefined();
  queryClient.clear();
});

describe('GRP-08: leaving a group', () => {
  const group = (name: string): Conversation => ({
    id: 'g',
    kind: 'GROUP',
    name,
    createdAt: '2026-12-08T10:00:00Z',
    creatorId: 's',
    memberCount: 3,
    otherUserId: null,
    otherUser: null,
    lastSeq: 1,
    lastMessageAt: null,
    lastReadSeq: 1,
    unreadCount: 0,
    lastMessage: null,
  });
  function setup(path: string) {
    const queryClient = new QueryClient();
    queryClient.setQueryData(queryKeys.conversation('o', 'g'), group('تیم انتشار'));
    queryClient.setQueryData(queryKeys.timeline('o', 'g'), {});
    queryClient.setQueryData(queryKeys.groupMembers('o', 'g'), { pages: [], pageParams: [] });
    const deps = {
      queryClient,
      currentPath: () => path,
      navigate: vi.fn(() => Promise.resolve()),
      notify: vi.fn(),
    };
    return { queryClient, deps };
  }
  it.each([
    ['left', 'conversations.leftGroup'],
    ['removed', 'conversations.removedFromGroup'],
    ['leftOrganization', 'conversations.noLongerInGroup'],
  ] as const)(
    'GRP-08: reason %s closes the open group with %s and its name',
    async (reason, key) => {
      const { queryClient, deps } = setup('/o/o/c/g');
      await exitGroup(deps, 'o', 'g', reason);
      expect(deps.navigate).toHaveBeenCalledWith('/o/o');
      expect(queryClient.getQueryData(queryKeys.groupMembers('o', 'g'))).toBeUndefined();
      expect(queryClient.getQueryData(queryKeys.timeline('o', 'g'))).toBeUndefined();
      expect(deps.notify).toHaveBeenCalledWith({
        kind: 'info',
        key,
        values: { name: 'تیم انتشار' },
      });
    },
  );
  it('GRP-08: a concurrent 404 shares cleanup and an older read receipt cannot restore the group', async () => {
    const { deps, queryClient } = setup('/o/o/c/g');
    const missing = createConversationExit(deps);
    const key = queryKeys.conversation('o', 'g');
    await Promise.all([
      missing(new ApiError({ status: 404, code: 'CONVERSATION_NOT_FOUND', title: 'x' }), key),
      exitGroup(deps, 'o', 'g', 'removed'),
    ]);
    writeConversation(queryClient, 'o', group('Old'));
    expect(queryClient.getQueryData(key)).toBeUndefined();
    expect(deps.navigate).toHaveBeenCalledOnce();
    expect(deps.notify).toHaveBeenCalledOnce();
  });
  it('GRP-11: a REST admission during navigation survives cleanup', async () => {
    const { deps, queryClient } = setup('/o/o/c/g');
    const key = queryKeys.conversations('o');
    recordDeparture(queryClient, 'o', 'g', 2, 'event');
    const exiting = exitGroup(deps, 'o', 'g', 'removed');
    const restored = { ...group('New'), lastSeq: 3 };
    queryClient.setQueryData(key, firstPage({ items: [restored], nextCursor: null }, 0));
    await exiting;
    expect(listedConversation(queryClient, 'o', 'g')).toEqual(restored);
    expect(queryClient.getQueryData(queryKeys.timeline('o', 'g'))).toBeUndefined();
  });
  it('GRP-09: overlapping leave and echo share navigation and one notice', async () => {
    const { deps } = setup('/o/o/c/g');
    const leave = () => exitGroup(deps, 'o', 'g', 'left'); // rtl-check-ignore: a contract value
    await Promise.all([leave(), leave()]);
    expect(deps.navigate).toHaveBeenCalledOnce();
    expect(deps.notify).toHaveBeenCalledOnce();
  });
  it('GRP-09: the echo of my own leave finds nothing cached and shows no second notice', async () => {
    const { deps } = setup('/o/o');
    await exitGroup(deps, 'o', 'g', 'left'); // rtl-check-ignore: a contract value
    await exitGroup(deps, 'o', 'g', 'left'); // rtl-check-ignore: a contract value
    expect(deps.notify).toHaveBeenCalledOnce();
    expect(deps.navigate).not.toHaveBeenCalled();
  });
});

it('TRD 7.9: a conversation that is gone takes only its own draft with it', async () => {
  drafts.set('o', 'c', 'x');
  drafts.set('o', 'b', 'y');
  const exit = createConversationExit({
    queryClient: new QueryClient(),
    currentPath: () => '/o/o',
    navigate: vi.fn(),
    notify: vi.fn(),
  });
  await exit(
    new ApiError({ status: 404, code: 'CONVERSATION_NOT_FOUND', title: 'x' }),
    queryKeys.timeline('o', 'c'),
  );
  expect([drafts.get('o', 'c'), drafts.get('o', 'b')]).toEqual(['', 'y']);
  drafts.clear();
});

it('SRC-07: a conversation that is gone takes its search hits with it, not the hits of others', async () => {
  const queryClient = new QueryClient();
  const key = queryKeys.messageSearch('o', { q: 'plan' });
  const hit = (conversationId: string) => ({ messageId: `m-${conversationId}`, conversationId });
  queryClient.setQueryData(key, {
    pages: [{ items: [hit('g'), hit('b')], nextCursor: null, people: [] }],
    pageParams: [null],
  });
  const deps = {
    queryClient,
    currentPath: () => '/o/o/search',
    navigate: vi.fn(() => Promise.resolve()),
    notify: vi.fn(),
  };
  await exitGroup(deps, 'o', 'g', 'removed');
  expect(queryClient.getQueryData(key)).toMatchObject({ pages: [{ items: [hit('b')] }] });
  expect(deps.navigate).not.toHaveBeenCalled(); // the search page stays open
});
