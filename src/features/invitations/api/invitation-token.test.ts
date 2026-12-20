import { QueryClient } from '@tanstack/react-query';
import { it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createApiClient, queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { invitationPreviewQuery } from './queries';
import { useAcceptInvitationMutation } from './mutations';
const token = 'a'.repeat(43);
it('ORG-06: preview is public, never cached by HTTP and has a constant key', async () => {
  const getAccessToken = vi.fn(() => Promise.resolve('test'));
  const api = createApiClient({
    baseUrl: 'http://localhost',
    tokens: { getAccessToken, forceRefresh: vi.fn(), onUnauthorized: vi.fn() },
    fetch: (req) => {
      expect(req.headers.has('Authorization')).toBe(false);
      expect(req.cache).toBe('no-store');
      expect(req.referrerPolicy).toBe('no-referrer');
      return Promise.resolve(Response.json({ organizationName: 'Team' }));
    },
  });
  const opts = invitationPreviewQuery(api, token);
  expect(opts.queryKey).toEqual(['invitation-preview']);
  expect(opts.gcTime).toBe(0);
  await new QueryClient({ defaultOptions: { queries: { retry: false } } }).query(opts);
  expect(getAccessToken).not.toHaveBeenCalled();
});
it('ORG-05: accept keeps the token out of variables and stores the organization', async () => {
  const { wrapper, queryClient } = withQuery(async (req) => {
    expect(req.cache).toBe('no-store');
    expect(req.referrerPolicy).toBe('no-referrer');
    expect(await req.json()).toEqual({ username: 'ali' });
    return Response.json({ id: 'o', username: 'ali' });
  });
  for (const key of [queryKeys.me(), queryKeys.orgs()]) queryClient.setQueryData(key, {});
  const { result } = renderHook(() => useAcceptInvitationMutation(token), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ username: 'ali' });
  });
  expect(queryClient.getMutationCache().getAll()[0]?.state.variables).toEqual({ username: 'ali' });
  expect(queryClient.getQueryData(queryKeys.org('o'))).toMatchObject({ username: 'ali' });
  expect(queryClient.getMutationCache().getAll()[0]?.options.mutationKey).toEqual([
    'invitation',
    'accept',
  ]);
  for (const key of [queryKeys.me(), queryKeys.orgs()])
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
});
