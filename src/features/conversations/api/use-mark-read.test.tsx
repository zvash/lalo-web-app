import { renderHook, act } from '@testing-library/react';
import { it, expect, vi, afterEach } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { useMarkRead } from './use-mark-read';
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('CHT-11: one second of attention sends the newest position once', async () => {
  vi.useFakeTimers();
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const detail = {
    id: 'c',
    lastSeq: 10,
    lastReadSeq: 5,
    unreadCount: 5,
    lastMessage: null,
    otherUser: null,
  };
  const fetch = vi.fn(async (req: Request) => {
    expect(req.method).toBe('PUT');
    expect(await req.json()).toEqual({ lastReadSeq: 10 });
    return Response.json({ ...detail, lastReadSeq: 10, unreadCount: 0 });
  });
  const { wrapper, queryClient } = withQuery(fetch);
  const key = queryKeys.conversations('o');
  queryClient.setQueryData(key, {
    items: [detail],
    nextCursor: null,
    pages: 1,
    loadedAt: Date.now(),
  });
  queryClient.setQueryData(queryKeys.conversation('o', 'c'), detail);
  const view = renderHook(
    (seq: number) => {
      useMarkRead('o', 'c', seq);
    },
    {
      wrapper,
      initialProps: 5,
    },
  );
  const advance = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };
  await advance(1500);
  view.rerender(9);
  await advance(600);
  view.rerender(10);
  await advance(999);
  expect(fetch).not.toHaveBeenCalled();
  await advance(1);
  expect(fetch).toHaveBeenCalledOnce();
  expect(queryClient.getQueryData(key)).toMatchObject({ items: [{ unreadCount: 0 }] });
});
