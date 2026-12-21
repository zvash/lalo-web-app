import { renderHook, act } from '@testing-library/react';
import { it, expect, vi, afterEach } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { useSendMessage } from './send';
import type { TimelineWindow } from '@/features/timeline';
afterEach(() => {
  vi.useRealTimers();
});
it.each([1, 5])(
  'CHT-07: retry after %i failed attempts reuses the clientMessageId',
  async (failures) => {
    vi.useFakeTimers();
    const ids: string[] = [];
    const { wrapper, queryClient } = withQuery(async (request) => {
      const body: unknown = await request.json();
      if (
        !body ||
        typeof body !== 'object' ||
        !('clientMessageId' in body) ||
        typeof body.clientMessageId !== 'string'
      )
        throw new Error('Invalid send');
      ids.push(body.clientMessageId);
      if (ids.length <= failures) throw new TypeError('Network failure');
      return Response.json({
        id: 'm',
        seq: 1,
        version: 1,
        kind: 'USER',
        senderId: 'me',
        clientMessageId: body.clientMessageId,
        text: 'sample',
        createdAt: '2026-01-01T00:00:00Z',
        editedAt: null,
        deletedAt: null,
        system: null,
      });
    });
    const key = queryKeys.timeline('o', 'c');
    queryClient.setQueryData<TimelineWindow>(key, {
      messages: [],
      pending: [],
      hasOlder: false,
      hasNewer: false,
      highestSeq: 0,
    });
    const { result } = renderHook(() => useSendMessage('o', 'c', 'me', 'peer'), { wrapper });
    await act(async () => {
      result.current.send('sample');
      await vi.advanceTimersByTimeAsync(20000);
    });
    if (failures === 5) {
      const item = queryClient.getQueryData<TimelineWindow>(key)?.pending[0];
      expect(item?.state).toBe('failed');
      await act(async () => {
        result.current.retry(item?.clientMessageId ?? '');
        await vi.advanceTimersByTimeAsync(1);
      });
    }
    expect(ids).toHaveLength(failures + 1);
    expect(new Set(ids).size).toBe(1);
    expect(queryClient.getQueryData(key)).toMatchObject({ pending: [], messages: [{ id: 'm' }] });
  },
);
