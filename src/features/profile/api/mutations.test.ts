import { renderHook, act } from '@testing-library/react';
import { it, expect } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';

import { useUpdateMeMutation } from './mutations';
it('USR-02: sends only changed fields and caches the returned profile', async () => {
  const me = { userId: 'a', fullName: 'Test' };
  const { wrapper, queryClient } = withQuery(async (request) => {
    expect(request.method).toBe('PATCH');
    expect(await request.json()).toEqual({ fullName: 'Test' });
    return Response.json(me);
  });
  const { result } = renderHook(useUpdateMeMutation, { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ fullName: 'Test' });
  });
  expect(queryClient.getQueryData(queryKeys.me())).toEqual(me);
});
