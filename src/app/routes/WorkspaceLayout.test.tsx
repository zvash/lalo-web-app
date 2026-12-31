import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { queryKeys } from '@/shared/api';
import { readLastWorkspace, forgetLastWorkspace } from '@/features/workspaces';
import { WorkspaceLayout } from './WorkspaceLayout';
import { OrgHomePage } from './OrgHomePage';
vi.mock('@/features/auth', () => ({ SignOutButton: vi.fn(() => null) }));
const workspaceId = '0193a2c4-0000-7000-8000-00000000a001';
const userId = '00000000-0000-4000-8000-100000000004';
afterEach(() => {
  vi.restoreAllMocks();
  forgetLastWorkspace(workspaceId);
});
it('USR-04: remembers the organization after loading it once', async () => {
  const fetch = vi.fn(() =>
    Promise.resolve(
      Response.json({
        id: 'org',
        name: 'Acme',
        username: 'mehmet',
        nickname: null,
        role: 'MEMBER',
      }),
    ),
  );
  const { wrapper, queryClient } = withQuery(fetch);
  queryClient.setQueryData(queryKeys.workspaces(), [{ workspaceId, orgId: 'org', name: 'Acme' }]);
  queryClient.setQueryData(queryKeys.me(), { userId, displayName: 'Test' });
  queryClient.setQueryData(queryKeys.conversations(workspaceId), {
    items: [],
    pages: 1,
    loadedAt: Date.now(),
    nextCursor: null,
  });
  show(wrapper, workspaceId);
  expect(readLastWorkspace()).toBeNull();
  expect(await screen.findByRole('heading', { name: 'Acme' })).toBeVisible();
  await waitFor(() => {
    expect(readLastWorkspace()).toEqual({ userId, workspaceId });
  });
  expect(fetch).toHaveBeenCalledOnce();
});

function show(wrapper: ReturnType<typeof withQuery>['wrapper'], id: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/w/:workspaceId',
        element: <WorkspaceLayout />,
        children: [{ index: true, element: <OrgHomePage /> }],
      },
    ],
    { initialEntries: ['/w/' + id] },
  );
  render(<RouterProvider router={router} />, { wrapper });
}
it('USR-04: rejects a malformed organization ID without a request', () => {
  const fetch = vi.fn(() => Promise.reject(new Error()));
  show(withQuery(fetch).wrapper, 'bad');
  expect(screen.getByRole('heading', { name: en.notFound.title })).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});
it('TRD 8.9: a sidebar error leaves the main pane working', async () => {
  const { SignOutButton } = await import('@/features/auth');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(SignOutButton).mockImplementation(() => {
    throw new Error('Sidebar');
  });
  try {
    const { wrapper, queryClient } = withQuery(() =>
      Promise.resolve(
        Response.json({
          id: 'org',
          name: 'Acme',
          username: 'mehmet',
          nickname: null,
          role: 'MEMBER',
        }),
      ),
    );
    queryClient.setQueryData(queryKeys.workspaces(), [{ workspaceId, orgId: 'org', name: 'Acme' }]);
    queryClient.setQueryData(queryKeys.me(), { userId, displayName: 'Test' });
    queryClient.setQueryData(queryKeys.conversations(workspaceId), {
      items: [],
      pages: 1,
      loadedAt: Date.now(),
      nextCursor: null,
    });
    show(wrapper, workspaceId);
    expect(await screen.findByText(en.errorBoundary.feature)).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Acme' })).toBeVisible();
  } finally {
    vi.mocked(SignOutButton).mockReset();
  }
});
