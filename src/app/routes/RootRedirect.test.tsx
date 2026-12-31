import { it, expect, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { withQuery } from '@/test/render-with-query';
import { queryKeys } from '@/shared/api';
import { rememberLastWorkspace, forgetLastWorkspace } from '@/features/workspaces';
import { RootRedirect } from './RootRedirect';
const userId = '00000000-0000-4000-8000-100000000004';
const workspaceId = '0193a2c4-0000-7000-8000-00000000a001';
afterEach(() => {
  forgetLastWorkspace(workspaceId);
});
async function check(memberships: { workspaceId: string }[], path: string) {
  const { wrapper, queryClient } = withQuery(() => Promise.reject(new Error('Unexpected request')));
  queryClient.setQueryData(queryKeys.workspaces(), memberships);
  queryClient.setQueryData(queryKeys.me(), { userId, memberships });
  const router = createMemoryRouter([
    { path: '/', element: <RootRedirect /> },
    { path: '/w/:workspaceId', element: <main /> },
    { path: '/workspaces', element: <main /> },
  ]);
  render(<RouterProvider router={router} />, { wrapper });
  await waitFor(() => {
    expect(router.state.location.pathname).toBe(path);
  });
  expect(router.state.historyAction).toBe('REPLACE');
  router.dispose();
}
it('USR-04: replaces the start entry with the remembered organization', async () => {
  rememberLastWorkspace({ userId, workspaceId });
  await check([{ workspaceId: 'first' }, { workspaceId }], '/w/' + workspaceId);
});
it('USR-04: opens the first membership', async () => {
  await check([{ workspaceId }, { workspaceId: 'second' }], '/w/' + workspaceId);
});
it('USR-04: opens the picker without memberships', async () => {
  await check([], '/workspaces');
});
