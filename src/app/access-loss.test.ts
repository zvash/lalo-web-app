import { workspaceFixture } from '@/test/workspace';
import { it, expect, vi } from 'vitest';
import { ApiError, queryKeys } from '@/shared/api';
import { createQueryClient } from './query-client';
import { createOrgExit } from './access-loss';
import { drafts } from '@/shared/lib/drafts';

const failure = (status = 403, code = 'NOT_A_MEMBER') =>
  new ApiError({ status, code, title: 'error' });
const key = queryKeys.members('a');
const detail = queryKeys.org('org-a');
function setup(path = '/o/org-a/settings') {
  const queryClient = createQueryClient();
  queryClient.setQueryData(queryKeys.workspaces(), [workspaceFixture('a', 'org-a')]);
  const navigate = vi.fn(() => {
    expect(queryClient.getQueryData(detail)).toBeDefined();
    return Promise.resolve();
  });
  const notify = vi.fn();
  const forgetLastWorkspace = vi.fn();
  const { onApiError: handle, exit } = createOrgExit({
    queryClient,
    currentPath: () => path,
    navigate,
    notify,
    forgetLastWorkspace,
  });
  return { queryClient, navigate, notify, forgetLastWorkspace, handle, exit };
}
it('ID-11: leaves before removing only the lost organization and names it once for ten failures', async () => {
  const { queryClient, navigate, notify, forgetLastWorkspace, handle } = setup();
  queryClient.setQueryData(detail, { name: 'Acme Design' });
  queryClient.setQueryData(key, []);
  queryClient.setQueryData(queryKeys.conversations('a'), []);
  queryClient.setQueryData(queryKeys.org('b'), { name: 'B' });
  queryClient.setQueryData(queryKeys.me(), {});
  queryClient.setQueryData(queryKeys.orgs(), {});
  await Promise.all(Array.from({ length: 10 }, () => handle(failure(), key)));
  expect(navigate).toHaveBeenCalledExactlyOnceWith('/workspaces');
  expect(queryClient.getQueriesData({ queryKey: queryKeys.workspace('a') })).toEqual([]);
  expect(queryClient.getQueriesData({ queryKey: detail })).toEqual([]);
  expect(queryClient.getQueryData(queryKeys.org('b'))).toEqual({ name: 'B' });
  expect(forgetLastWorkspace).toHaveBeenCalledExactlyOnceWith('a');
  for (const k of [queryKeys.me(), queryKeys.orgs()])
    expect(queryClient.getQueryState(k)?.isInvalidated).toBe(true);
  expect(notify).toHaveBeenCalledExactlyOnceWith({
    kind: 'error',
    key: 'access.lost',
    values: { org: 'Acme Design' },
  });
});
it('ID-11: cleans up an unknown organization without leaving another one', async () => {
  const { queryClient, navigate, notify, handle } = setup('/o/b');
  queryClient.setQueryData(key, []);
  await handle(failure(404, 'ORGANIZATION_NOT_FOUND'), key);
  expect(navigate).not.toHaveBeenCalled();
  expect(queryClient.getQueryData(key)).toBeUndefined();
  expect(notify).toHaveBeenCalledWith({ kind: 'error', key: 'errors.ORGANIZATION_NOT_FOUND' });
});
it('TRD 7.9: FORBIDDEN and 500 leave everything alone', async () => {
  const { queryClient, navigate, notify, forgetLastWorkspace, handle } = setup();
  queryClient.setQueryData(key, []);
  await handle(failure(403, 'FORBIDDEN'), key);
  await handle(failure(500), key);
  expect(queryClient.getQueryData(key)).toEqual([]);
  for (const fn of [navigate, notify, forgetLastWorkspace]) expect(fn).not.toHaveBeenCalled();
});

it('ORG-10: leaving once clears all data and announces the organization', async () => {
  const { exit, queryClient, navigate, notify } = setup();
  queryClient.setQueryData(detail, { name: 'Acme' });
  queryClient.setQueryData(key, []);
  await Promise.all([exit('a', 'LEFT'), exit('a', 'LEFT')]);
  expect(navigate).toHaveBeenCalledOnce();
  expect(queryClient.getQueriesData({ queryKey: queryKeys.workspace('a') })).toEqual([]);
  expect(queryClient.getQueriesData({ queryKey: detail })).toEqual([]);
  expect(notify).toHaveBeenCalledExactlyOnceWith({
    kind: 'success',
    key: 'access.left',
    values: { org: 'Acme' },
  });
});

it('ID-11: losing an organization forgets its drafts, not those of another one', async () => {
  drafts.set('a', 'c', 'x');
  drafts.set('b', 'c', 'y');
  await setup('/o/b').handle(failure(), key);
  expect([drafts.get('a', 'c'), drafts.get('b', 'c')]).toEqual(['', 'y']);
  drafts.clear();
});

it('ID-11: a reconnect clears the organization after the refreshed list dropped its workspace', async () => {
  const { queryClient, exit, navigate } = setup('/w/a/members');
  queryClient.setQueryData(detail, { name: 'Acme' });
  queryClient.setQueryData(key, []);
  queryClient.setQueryData(queryKeys.workspaces(), []);
  await exit('a', 'NOT_A_MEMBER', 'org-a');
  expect(navigate).toHaveBeenCalledWith('/workspaces');
  expect(queryClient.getQueryData(detail)).toBeUndefined();
  expect(queryClient.getQueryData(key)).toBeUndefined();
});
