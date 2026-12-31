import { it, expect, vi } from 'vitest';
import { screen, render, fireEvent, within } from '@testing-library/react';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { LeaveOrganizationSection } from './LeaveOrganizationSection';
it('ORG-10: the last owner stays in the organization', async () => {
  const onLeft = vi.fn();
  const { wrapper } = withQuery(() =>
    Promise.resolve(Response.json({ code: 'LAST_OWNER' }, { status: 409 })),
  );
  render(<LeaveOrganizationSection workspaceId="o" orgName="Team" onLeft={onLeft} />, { wrapper });
  fireEvent.click(screen.getByText(en.leave.open));
  fireEvent.click(within(screen.getByRole('dialog')).getByText(en.leave.confirm));
  expect(await screen.findByRole('alert')).toHaveTextContent(en.errors.LAST_OWNER);
  expect(onLeft).not.toHaveBeenCalled();
});
