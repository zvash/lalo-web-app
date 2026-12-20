import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { nextAttempt } from '@/shared/lib/idempotent-attempt';
import { withQuery } from '@/test/render-with-query';
import {
  useInviteMutation,
  useResendInvitationMutation,
  useRevokeInvitationMutation,
  type InviteBody,
} from './mutations';
const keys = [queryKeys.invitations('o'), queryKeys.invitations('o', { status: 'PENDING' })];
const body: InviteBody = { role: 'MEMBER', emails: ['a@b.test'] };
it('ORG-03: retries the same action and refreshes all lists', async () => {
  const sent: (string | null)[] = [];
  const { wrapper, queryClient } = withQuery((req) => {
    sent.push(req.headers.get('Idempotency-Key'));
    return sent.length === 1
      ? Promise.reject(new TypeError())
      : Promise.resolve(Response.json({ items: [], role: 'MEMBER' }));
  });
  for (const k of keys) queryClient.setQueryData(k, {});
  const { result } = renderHook(() => useInviteMutation('o'), { wrapper });
  const attempt = nextAttempt(null, body);
  await act(async () => {
    await result.current.mutateAsync(attempt);
  });
  expect(sent).toEqual([attempt.key, attempt.key]);
  for (const k of keys) expect(queryClient.getQueryState(k)?.isInvalidated).toBe(true);
});
it.each(['MEMBER_LIMIT_REACHED', 'INVITATION_BATCH_TOO_LARGE'])(
  'ORG-03: never retries %s',
  async (code) => {
    const fetch = vi.fn(() => Promise.resolve(Response.json({ code }, { status: 409 })));
    const { wrapper } = withQuery(fetch);
    const { result } = renderHook(() => useInviteMutation('o'), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(nextAttempt(null, body))).rejects.toMatchObject({
        code,
      });
    });
    expect(fetch).toHaveBeenCalledOnce();
  },
);
it('ORG-04: resend writes all loaded pages', async () => {
  const row = { id: 'a', lastSentAt: 'new' };
  const { wrapper, queryClient } = withQuery(() => Promise.resolve(Response.json(row)));
  for (const k of keys) queryClient.setQueryData(k, { pages: [{ items: [{ id: 'a' }] }] });
  const { result } = renderHook(() => useResendInvitationMutation('o'), { wrapper });
  await act(async () => {
    await result.current.mutateAsync(nextAttempt(null, { id: 'a' }));
  });
  for (const k of keys) expect(queryClient.getQueryData(k)).toEqual({ pages: [{ items: [row] }] });
});
it('ORG-04: exposes the cooldown without retrying', async () => {
  const fetch = vi.fn(() =>
    Promise.resolve(
      Response.json({ code: 'RATE_LIMITED' }, { status: 429, headers: { 'Retry-After': '240' } }),
    ),
  );
  const { wrapper } = withQuery(fetch);
  const { result } = renderHook(() => useResendInvitationMutation('o'), { wrapper });
  await act(async () => {
    await expect(result.current.mutateAsync(nextAttempt(null, { id: 'a' }))).rejects.toMatchObject({
      retryAfterMs: 240000,
    });
  });
  expect(fetch).toHaveBeenCalledOnce();
});
it.each([204, 409])('ORG-04: revoke refreshes every filter on %i', async (status) => {
  const { wrapper, queryClient } = withQuery(() =>
    Promise.resolve(
      status === 204
        ? new Response(null, { status })
        : Response.json({ code: 'INVITATION_NOT_PENDING' }, { status }),
    ),
  );
  for (const k of keys) queryClient.setQueryData(k, {});
  const { result } = renderHook(() => useRevokeInvitationMutation('o'), { wrapper });
  await act(async () => {
    const call = result.current.mutateAsync({ id: 'a' });
    if (status === 204) await call;
    else await expect(call).rejects.toMatchObject({ status });
  });
  for (const k of keys) expect(queryClient.getQueryState(k)?.isInvalidated).toBe(true);
});
