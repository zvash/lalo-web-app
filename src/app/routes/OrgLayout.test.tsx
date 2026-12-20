import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { queryKeys } from '@/shared/api';
import { readLastOrg, forgetLastOrg } from '@/features/organizations';
import { OrgLayout } from './OrgLayout';
import { OrgHomePage } from './OrgHomePage';
vi.mock('@/features/auth', () => ({ SignOutButton: vi.fn(() => null) }));
const orgId = '0193a2c4-0000-7000-8000-00000000a001';
const userId = '00000000-0000-4000-8000-100000000004';
afterEach(() => {
  vi.restoreAllMocks();
  forgetLastOrg(orgId);
});
it('USR-04: remembers the organization after loading it once', async () => {
  const fetch = vi.fn(() =>
    Promise.resolve(
      Response.json({
        id: orgId,
        name: 'Acme',
        username: 'mehmet',
        nickname: null,
        role: 'MEMBER',
      }),
    ),
  );
  const { wrapper, queryClient } = withQuery(fetch);
  queryClient.setQueryData(queryKeys.me(), { userId, displayName: 'Test' });
  queryClient.setQueryData(queryKeys.conversations(orgId), {
    items: [],
    pages: 1,
    loadedAt: Date.now(),
    nextCursor: null,
  });
  show(wrapper, orgId);
  expect(readLastOrg()).toBeNull();
  expect(await screen.findByRole('heading', { name: 'Acme' })).toBeVisible();
  await waitFor(() => {
    expect(readLastOrg()).toEqual({ userId, orgId });
  });
  expect(fetch).toHaveBeenCalledOnce();
});

function show(wrapper: ReturnType<typeof withQuery>['wrapper'], id: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/o/:orgId',
        element: <OrgLayout />,
        children: [{ index: true, element: <OrgHomePage /> }],
      },
    ],
    { initialEntries: ['/o/' + id] },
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
          id: orgId,
          name: 'Acme',
          username: 'mehmet',
          nickname: null,
          role: 'MEMBER',
        }),
      ),
    );
    queryClient.setQueryData(queryKeys.me(), { userId, displayName: 'Test' });
    queryClient.setQueryData(queryKeys.conversations(orgId), {
      items: [],
      pages: 1,
      loadedAt: Date.now(),
      nextCursor: null,
    });
    show(wrapper, orgId);
    expect(await screen.findByText(en.errorBoundary.feature)).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Acme' })).toBeVisible();
  } finally {
    vi.mocked(SignOutButton).mockReset();
  }
});
