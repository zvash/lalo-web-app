import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { OrgList } from './OrgList';
function show(...pages: unknown[]) {
  const fetch = vi.fn(() => Promise.resolve(Response.json(pages.shift())));
  const { wrapper } = withQuery(fetch);
  render(
    <MemoryRouter>
      <OrgList />
    </MemoryRouter>,
    { wrapper },
  );
  return fetch;
}
it('USR-04: lists roles and loads another page on request with independent name and slug directions', async () => {
  const fetch = show(
    { items: [{ id: 'a', name: 'آکمه', slug: 'acme', role: 'OWNER' }], nextCursor: 'c1' },
    { items: [{ id: 'b', name: 'Example', slug: 'example', role: 'ADMIN' }], nextCursor: null },
  );
  expect(await screen.findByRole('link', { name: /آکمه/u })).toHaveAttribute('href', '/o/a');
  expect(screen.getByText(en.roles.OWNER)).toBeVisible();
  expect(screen.getByText('آکمه')).toHaveAttribute('dir', 'auto');
  expect(screen.getByText('acme')).toHaveAttribute('dir', 'ltr');
  expect(fetch).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: en.orgs.showMore }));
  expect(await screen.findByText('Example')).toHaveAttribute('dir', 'auto');
  expect(screen.getByText(en.roles.ADMIN)).toBeVisible();
  expect(screen.queryByRole('button', { name: en.orgs.showMore })).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
});
it('USR-04: explains what to do without organizations', async () => {
  show({ items: [] });
  expect(await screen.findByRole('heading', { name: en.orgs.emptyTitle })).toBeVisible();
  expect(screen.getByText(en.orgs.emptyBody)).toBeVisible();
});
