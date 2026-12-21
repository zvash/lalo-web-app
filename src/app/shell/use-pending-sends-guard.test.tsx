import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { usePendingSendsGuard } from './use-pending-sends-guard';
it('TRD 7.7: guard covers failed sends until discarded', () => {
  const { wrapper, queryClient } = withQuery(vi.fn());
  const key = queryKeys.timeline('o', 'c');
  queryClient.setQueryData(key, { pending: [{ state: 'failed' }] });
  const { unmount } = renderHook(usePendingSendsGuard, { wrapper });
  const warned = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  expect(warned()).toBe(true);
  act(() => {
    queryClient.setQueryData(key, { pending: [] });
  });
  expect(warned()).toBe(false);
  unmount();
});
