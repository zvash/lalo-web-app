import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { ChangeRoleDialog } from './ChangeRoleDialog';
it('ORG-08: unchanged role closes without a request', () => {
  const fetch = vi.fn();
  const { wrapper } = withQuery(fetch);
  const close = vi.fn();
  render(
    <ChangeRoleDialog
      workspaceId="o"
      open
      userId="a"
      currentRole="ADMIN"
      fallbackFocus={{ current: null }}
      onClose={close}
    />,
    { wrapper },
  );
  fireEvent.click(screen.getByText(en.members.roleSave));
  expect(close).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});
