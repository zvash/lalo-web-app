import { it, expect, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { ApiError, queryKeys } from '@/shared/api';
import { createConversationExit } from './conversation-exit';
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
