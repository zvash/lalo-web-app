import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { recordDeparture } from './departures';
import { useLoadMoreConversations, useOpenDirectMutation } from './mutations';
import { firstPage } from '../model/conversation-list';
it.each([200, 201])(
  'CHT-01: opening a DM writes the list, detail and people (%i)',
  async (status) => {
    const otherUser = { username: 'peer', nickname: null, status: 'ACTIVE', userId: 'p' };
    const dm = {
      id: 'c',
      kind: 'DIRECT',
      lastSeq: 0,
      lastReadSeq: 0,
      unreadCount: 0,
      lastMessage: null,
      otherUserId: 'p',
      otherUser,
    };
    const fetch = vi.fn(() => Promise.resolve(Response.json(dm, { status })));
    const { wrapper, queryClient } = withQuery(fetch);
    const key = queryKeys.conversations('o');
    queryClient.setQueryData(key, firstPage({ items: [], nextCursor: null }, 0));
    const { result } = renderHook(() => useOpenDirectMutation('o'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('p');
    });
    expect(queryClient.getQueryData(key)).toMatchObject({ items: [dm] });
    expect(queryClient.getQueryData(queryKeys.conversation('o', 'c'))).toEqual(dm);
    expect(queryClient.getQueryData(queryKeys.people('o'))).toMatchObject({ p: otherUser });
  },
);

it('GRP-08: Show more skips departed groups and advances the cursor', async () => {
  const page = {
    items: [
      {
        id: 'g',
        kind: 'GROUP',
        lastSeq: 8,
        lastReadSeq: 8,
        unreadCount: 0,
        lastMessage: null,
        otherUser: null,
      },
    ],
    nextCursor: 'next',
  };
  const { wrapper, queryClient } = withQuery(() => Promise.resolve(Response.json(page)));
  const key = queryKeys.conversations('o');
  queryClient.setQueryData(key, firstPage({ items: [], nextCursor: 'first' }, 0));
  const { result } = renderHook(() => useLoadMoreConversations('o'), { wrapper });
  await act(async () => {
    const more = result.current.mutateAsync();
    recordDeparture(queryClient, 'o', 'g', 9, 'event');
    await more;
  });
  expect(queryClient.getQueryData(key)).toMatchObject({ items: [], pages: 2, nextCursor: 'next' });
});
