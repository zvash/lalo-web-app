import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { useHistory } from './history';
import { openWindow } from '../model/timeline-window';
import { page } from '../model/fixtures.test-data';
it('TRD 7.9: late history cannot restore removed messages or names', async () => {
  let reply!: (response: Response) => void;
  const fetch = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        reply = resolve;
      }),
  );
  const { wrapper, queryClient } = withQuery(fetch);
  const key = queryKeys.timeline('o', 'c');
  queryClient.setQueryData(key, openWindow(page(1)));
  const { result } = renderHook(() => useHistory('o', 'c'), { wrapper });
  await act(async () => {
    const done = result.current.mutateAsync({ kind: 'latest' });
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalledOnce();
    });
    queryClient.removeQueries({ queryKey: queryKeys.workspace('o') });
    reply(
      Response.json({
        ...page(2),
        people: [{ userId: 'p', nickname: null, username: 'peer', status: 'ACTIVE' }],
      }),
    );
    await done;
  });
  expect(queryClient.getQueryData(key)).toBeUndefined();
  expect(queryClient.getQueryData(queryKeys.people('o'))).toBeUndefined();
});
it('CHT-09: a jump reads both sides and joins in ascending order', async () => {
  const fetch = vi.fn((req: Request) =>
    Promise.resolve(
      Response.json(new URL(req.url).searchParams.has('beforeSeq') ? page(3, 2) : page(4)),
    ),
  );
  const { wrapper, queryClient } = withQuery(fetch);
  const key = queryKeys.timeline('o', 'c');
  queryClient.setQueryData(key, openWindow(page(8)));
  const { result } = renderHook(() => useHistory('o', 'c'), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ kind: 'jump', seq: 3 });
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(queryClient.getQueryData(key)).toMatchObject({
    messages: [{ seq: 2 }, { seq: 3 }, { seq: 4 }],
  });
});
