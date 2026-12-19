import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { withQuery } from '@/test/render-with-query';
import { queryKeys } from '@/shared/api';
import { readLastOrg, forgetLastOrg } from '@/features/organizations';
import { OrgLayout } from './OrgLayout';
import { OrgHomePage } from './OrgHomePage';
vi.mock('@/features/auth', () => ({ SignOutButton: () => null }));
const orgId = '0193a2c4-0000-7000-8000-00000000a001';
const userId = '00000000-0000-4000-8000-100000000004';
afterEach(() => {
  forgetLastOrg(orgId);
});
it('USR-04: remembers the organization after loading it once', async () => {
  const fetch = vi.fn(() => Promise.resolve(Response.json({ id: orgId, name: 'Acme' })));
  const { wrapper, queryClient } = withQuery(fetch);
  queryClient.setQueryData(queryKeys.me(), { userId });
  render(
    <MemoryRouter initialEntries={['/o/' + orgId]}>
      <Routes>
        <Route path="/o/:orgId" element={<OrgLayout />}>
          <Route index element={<OrgHomePage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
    { wrapper },
  );
  expect(readLastOrg()).toBeNull();
  expect(await screen.findByRole('heading', { name: 'Acme' })).toBeVisible();
  await waitFor(() => {
    expect(readLastOrg()).toEqual({ userId, orgId });
  });
  expect(fetch).toHaveBeenCalledOnce();
});
