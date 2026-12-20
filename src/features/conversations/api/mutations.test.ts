import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { useOpenDirectMutation } from './mutations';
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
