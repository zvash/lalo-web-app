import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { useMessageChange } from './message-changes';
import { openWindow } from '../model/timeline-window';
import { page, message } from '../model/fixtures.test-data';
it('CHT-15: delete receives a tombstone without removing the row', async () => {
  const tombstone = { ...message(1), text: null, deletedAt: '2026-01-02T00:00:00Z', version: 2 };
  const fetch = vi.fn(() => Promise.resolve(Response.json(tombstone)));
  const { wrapper, queryClient } = withQuery(fetch);
  const key = queryKeys.timeline('o', 'c');
  queryClient.setQueryData(key, openWindow(page(1)));
  const { result } = renderHook(() => useMessageChange('o', 'c'), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ kind: 'delete', messageId: '1' });
  });
  expect(queryClient.getQueryData(key)).toMatchObject({ messages: [tombstone] });
});
