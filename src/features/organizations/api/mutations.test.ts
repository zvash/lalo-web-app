import { renderHook, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';

import { nextAttempt } from '@/shared/lib/idempotent-attempt';
import { useCreateOrganizationMutation, useUpdateOrganizationMutation } from './mutations';

const body = { name: 'Team', slug: 'team', description: null };
const org = { id: 'a', ...body };
it('ORG-01: retries a lost response with the same Idempotency-Key', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    const keys: (string | null)[] = [];
    const { wrapper } = withQuery((request) => {
      keys.push(request.headers.get('Idempotency-Key'));
      if (keys.length === 1) return Promise.reject(new TypeError('Failed to fetch'));
      return Promise.resolve(Response.json(org, { status: 201 }));
    });
    const { result } = renderHook(useCreateOrganizationMutation, { wrapper });
    const attempt = nextAttempt(null, body);
    await act(async () => {
      await result.current.mutateAsync(attempt);
    });
    expect(keys).toEqual([attempt.key, attempt.key]);
    expect(keys[0]).toMatch(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/iu);
  } finally {
    vi.useRealTimers();
  }
});
it('ORG-01: caches the new organization and marks both lists stale', async () => {
  const { wrapper, queryClient } = withQuery(() =>
    Promise.resolve(Response.json(org, { status: 201 })),
  );
  queryClient.setQueryData(queryKeys.orgs(), []);
  queryClient.setQueryData(queryKeys.me(), {});
  const { result } = renderHook(useCreateOrganizationMutation, { wrapper });
  await act(async () => {
    await result.current.mutateAsync(nextAttempt(null, body));
  });
  expect(queryClient.getQueryData(queryKeys.org(org.id))).toEqual(org);
  for (const key of [queryKeys.orgs(), queryKeys.me()])
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
});
it('ORG-01: SLUG_TAKEN is not retried', async () => {
  const fetch = vi.fn(() =>
    Promise.resolve(Response.json({ code: 'SLUG_TAKEN' }, { status: 409 })),
  );
  const { wrapper } = withQuery(fetch);
  const { result } = renderHook(useCreateOrganizationMutation, { wrapper });
  await act(async () => {
    await expect(result.current.mutateAsync(nextAttempt(null, body))).rejects.toMatchObject({
      code: 'SLUG_TAKEN',
    });
  });
  expect(fetch).toHaveBeenCalledOnce();
});
it('ORG-02: sends the patch and replaces the cached organization', async () => {
  const { wrapper, queryClient } = withQuery(async (request) => {
    expect(request.method).toBe('PATCH');
    expect(await request.json()).toEqual({ name: org.name });
    return Response.json(org);
  });
  queryClient.setQueryData(queryKeys.org(org.id), { name: 'Old' });
  const { result } = renderHook(() => useUpdateOrganizationMutation(org.id), { wrapper });
  await act(async () => {
    await result.current.mutateAsync({ name: org.name });
  });
  expect(queryClient.getQueryData(queryKeys.org(org.id))).toEqual(org);
});
it('ORG-02: FORBIDDEN refreshes only the role detail', async () => {
  const { wrapper, queryClient } = withQuery(() =>
    Promise.resolve(Response.json({ code: 'FORBIDDEN' }, { status: 403 })),
  );
  const detail = queryKeys.org(org.id);
  const members = queryKeys.members(org.id);
  queryClient.setQueryData(detail, org);
  queryClient.setQueryData(members, []);
  const { result } = renderHook(() => useUpdateOrganizationMutation(org.id), { wrapper });
  await act(async () => {
    await expect(result.current.mutateAsync({ name: 'New' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });
  expect(queryClient.getQueryState(detail)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(members)?.isInvalidated).toBe(false);
});
