import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { RemoveMemberDialog } from './RemoveMemberDialog';
import { notifications } from '@/shared/lib/notifications';
it('ORG-09: an already removed member closes the confirmation with a notice', async () => {
  const { wrapper } = withQuery((req) => {
    expect(req.method).toBe('DELETE');
    return Promise.resolve(Response.json({ code: 'MEMBER_NOT_FOUND' }, { status: 404 }));
  });
  const close = vi.fn();
  render(
    <RemoveMemberDialog
      workspaceId="o"
      orgName="Team"
      open
      userId="a"
      fallbackFocus={{ current: null }}
      onClose={close}
    />,
    { wrapper },
  );
  fireEvent.click(screen.getByText(en.members.removeConfirm));
  await waitFor(() => {
    expect(close).toHaveBeenCalledOnce();
  });
  expect(notifications.getSnapshot().at(-1)?.key).toBe('members.alreadyGone');
  notifications.clear();
});
