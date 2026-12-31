import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import en from '@/shared/i18n/locales/en.json';
import { queryKeys } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { OrgSwitcher } from './OrgSwitcher';
it('USR-04: shows the current organization and lists memberships on demand, with Escape restoring focus', async () => {
  const current = { workspaceId: 'a', name: 'آکمه' };
  const fetch = vi.fn(() =>
    Promise.resolve(Response.json({ items: [current, { id: 'b', name: 'Other' }] })),
  );
  const { wrapper, queryClient } = withQuery(fetch);
  queryClient.setQueryData(queryKeys.workspaces(), [current, { workspaceId: 'b', name: 'Other' }]);
  render(
    <MemoryRouter>
      <OrgSwitcher workspaceId="a" />
    </MemoryRouter>,
    { wrapper },
  );
  const button = screen.getByRole('button', { name: current.name + ' ' + en.switcher.label });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(await screen.findByRole('link', { name: current.name })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const other = screen.getByRole('link', { name: 'Other' });
  expect(other).toHaveAttribute('href', '/w/b');
  other.focus();
  fireEvent.keyDown(other, { key: 'Escape' });
  expect(button).toHaveFocus();
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(other).not.toBeInTheDocument();
});
