import { it, expect, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { withQuery } from '@/test/render-with-query';
import { queryKeys } from '@/shared/api';
import { rememberLastOrg, forgetLastOrg } from '@/features/organizations';
import { RootRedirect } from './RootRedirect';
const userId = '00000000-0000-4000-8000-100000000004';
const orgId = '0193a2c4-0000-7000-8000-00000000a001';
afterEach(() => {
  forgetLastOrg(orgId);
});
async function check(memberships: { orgId: string }[], path: string) {
  const { wrapper, queryClient } = withQuery(() => Promise.reject(new Error('Unexpected request')));
  queryClient.setQueryData(queryKeys.me(), { userId, memberships });
  const router = createMemoryRouter([
    { path: '/', element: <RootRedirect /> },
    { path: '/o/:orgId', element: <main /> },
    { path: '/orgs', element: <main /> },
  ]);
  render(<RouterProvider router={router} />, { wrapper });
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(path);
  });
  expect(router.state.historyAction).toBe('REPLACE');
  router.dispose();
}
it('USR-04: replaces the start entry with the remembered organization', async () => {
  rememberLastOrg({ userId, orgId });
  await check([{ orgId: 'first' }, { orgId }], '/o/' + orgId);
});
it('USR-04: opens the first membership', async () => {
  await check([{ orgId }, { orgId: 'second' }], '/o/' + orgId);
});
it('USR-04: opens the picker without memberships', async () => {
  await check([], '/orgs');
});
