import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { Dialog } from './Dialog';
it('TRD 8.8: a named dialog handles Escape only when idle and resets its form', () => {
  const onClose = vi.fn();
  const input = createRef<HTMLInputElement>();
  const view = (open: boolean, busy = false) => (
    <Dialog open={open} onClose={onClose} busy={busy} initialFocus={input} title="Edit">
      <input ref={input} />
    </Dialog>
  );
  const { rerender } = render(view(true));
  const dialog = screen.getByRole('dialog', { name: 'Edit' });
  expect(input.current).toHaveFocus();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'changed' } });
  const cancel = () => fireEvent(dialog, new Event('cancel', { cancelable: true }));
  rerender(view(true, true));
  cancel();
  expect(onClose).not.toHaveBeenCalled();
  rerender(view(true));
  cancel();
  expect(onClose).toHaveBeenCalledOnce();
  rerender(view(false));
  expect(screen.queryByRole('textbox')).toBeNull();
  rerender(view(true));
  expect(input.current).toHaveValue('');
});
it.each([true, false])('TRD 8.8: returns focus when opener was removed = %s', (removed) => {
  const fallback = createRef<HTMLButtonElement>();
  const view = (open: boolean, show = true) => (
    <>
      <button ref={fallback}>Fallback</button>
      {show && <button>Open</button>}
      <Dialog open={open} onClose={vi.fn()} title="Edit" fallbackFocus={fallback}>
        <input />
      </Dialog>
    </>
  );
  const { rerender } = render(view(false));
  const opener = screen.getByText('Open');
  opener.focus();
  rerender(view(true));
  rerender(view(false, !removed));
  expect(removed ? fallback.current : opener).toHaveFocus();
});

it('TRD 8.8: Esc that a control inside already handled (a combobox list) does not close the dialog', () => {
  vi.useFakeTimers();
  const onClose = vi.fn();
  render(
    <Dialog open onClose={onClose} title="Pick">
      <input
        aria-label="Search"
        onKeyDown={(event) => {
          if (event.key === 'Escape') event.preventDefault();
        }}
      />
    </Dialog>,
  );
  const dialog = screen.getByRole('dialog', { name: 'Pick' });
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search' }), { key: 'Escape' });
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(onClose).not.toHaveBeenCalled();
  vi.runAllTimers(); // the next Esc is the dialog's again
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(onClose).toHaveBeenCalledOnce();
  vi.useRealTimers();
});
