import { render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';
it('TRD 8.8: focuses Cancel, blocks both actions while pending and announces errors', () => {
  const view = (pending: boolean) => (
    <ConfirmDialog
      open
      title="Remove"
      onClose={vi.fn()}
      onConfirm={vi.fn()}
      pending={pending}
      confirmLabel="Remove"
      pendingLabel="Removing"
      error="Denied"
    />
  );
  const { rerender } = render(view(false));
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  expect(screen.getByRole('alert')).toHaveTextContent('Denied');
  rerender(view(true));
  expect(screen.getByRole('button', { name: 'Removing' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
});
