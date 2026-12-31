import { workspaceFixture } from '@/test/workspace';
import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys, peopleQuery } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import {
  useUpdateOwnNamesMutation,
  useChangeRoleMutation,
  useRemoveMemberMutation,
  useLeaveOrganizationMutation,
} from './mutations';
const names = { userId: 'A', username: 'ali', nickname: 'Al' };
const keys = [queryKeys.members('o'), queryKeys.members('o', { status: 'ACTIVE' })];
it('ORG-17: sends changed fields and updates people and organization', async () => {
  const { wrapper, queryClient } = withQuery(async (req) => {
    expect(await req.json()).toEqual({ nickname: 'Al' });
    return Response.json(names);
  });
  queryClient.setQueryData(queryKeys.workspaces(), [workspaceFixture('o', 'org')]);
  queryClient.setQueryData(queryKeys.org('org'), { id: 'o' });
  const { result } = renderHook(() => useUpdateOwnNamesMutation('o'), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ nickname: 'Al' });
  });
  expect(queryClient.getQueryData(queryKeys.org('org'))).toMatchObject({ nickname: 'Al' });
  expect((await queryClient.query(peopleQuery('o'))).a?.nickname).toBe('Al');
});
it('ORG-08: replaces the member across filters without another request', async () => {
  const updated = { ...names, details: { role: 'ADMIN', status: 'ACTIVE' } };
  const fetch = vi.fn(() => Promise.resolve(Response.json(updated)));
  const { wrapper, queryClient } = withQuery(fetch);
  for (const k of keys) queryClient.setQueryData(k, { pages: [{ items: [{ userId: 'a' }] }] });
  const { result } = renderHook(() => useChangeRoleMutation('o'), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ userId: 'a', role: 'ADMIN' });
  });
  for (const k of keys)
    expect(queryClient.getQueryData(k)).toEqual({ pages: [{ items: [updated] }] });
  expect(fetch).toHaveBeenCalledOnce();
});
it.each([204, 404, 403])(
  'ORG-09: removal refreshes lists on %i and respects forbidden responses',
  async (status) => {
    const { wrapper, queryClient } = withQuery(() =>
      Promise.resolve(
        status === 204
          ? new Response(null, { status })
          : Response.json({ code: status === 404 ? 'MEMBER_NOT_FOUND' : 'FORBIDDEN' }, { status }),
      ),
    );
    queryClient.setQueryData(queryKeys.workspaces(), [workspaceFixture('o', 'org')]);
    for (const k of [...keys, queryKeys.org('org')]) queryClient.setQueryData(k, {});
    const { result } = renderHook(() => useRemoveMemberMutation('o'), { wrapper });
    await act(async () => {
      const call = result.current.mutateAsync({ userId: 'a' });
      if (status === 204) await call;
      else await expect(call).rejects.toMatchObject({ status });
    });
    for (const k of keys) expect(queryClient.getQueryState(k)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(queryKeys.org('org'))?.isInvalidated).toBe(status === 403);
    expect((await queryClient.query(peopleQuery('o'))).a?.status).toBe(
      status === 403 ? undefined : 'REMOVED',
    );
  },
);
it('ORG-10: never retries leave', async () => {
  const fetch = vi.fn(() => Promise.reject(new TypeError()));
  const { wrapper } = withQuery(fetch);
  const { result } = renderHook(() => useLeaveOrganizationMutation('o'), { wrapper });
  await act(async () => {
    await expect(result.current.mutateAsync()).rejects.toBeDefined();
  });
  expect(fetch).toHaveBeenCalledOnce();
});
