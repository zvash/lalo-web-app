import { act, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import en from '@/shared/i18n/locales/en.json';
import { Composer } from './Composer';

// jsdom has no editing: typing, paste, IME and focus are e2e tests (e2e/composer/). Here: what the props decide.
const send = (name: string) => screen.getByRole('button', { name });

it('CHT-03: Send is off for blank and for too long text, and the counter counts code points', async () => {
  const view = render(<Composer label="x" onSend={vi.fn()} initialText=" " />);
  await act(async () => Promise.resolve());
  expect(send(en.composer.send)).toBeDisabled();
  view.unmount();
  const near = render(<Composer label="x" onSend={vi.fn()} initialText={'😀'.repeat(10_000)} />);
  expect(send(en.composer.send)).toBeEnabled();
  expect(screen.getByText('10,000 of 10,000')).toBeVisible();
  expect(screen.getByText(en.composer.nearLimit)).toHaveAttribute('role', 'status');
  near.unmount();
  render(<Composer label="x" onSend={vi.fn()} initialText={'a'.repeat(10_001)} />);
  expect(send(en.composer.send)).toBeDisabled();
  expect(screen.getByText(en.composer.tooLong)).toHaveAttribute('role', 'status');
});

it('CHT-12: a disabled composer has no toolbar and cannot send its draft', () => {
  render(<Composer label="x" onSend={vi.fn()} initialText="draft" disabled />);
  expect(screen.queryByRole('toolbar')).toBeNull();
  expect(send(en.composer.send)).toBeDisabled();
  expect(screen.getByRole('textbox')).toHaveAttribute('contenteditable', 'false');
  expect(screen.getByRole('textbox')).toHaveTextContent('draft');
});

it.each([
  ['```\n```', false],
  ['```sql\n \t\n```', false],
  ['```\n```\nسلام', true],
  ['```\ncode\n```', true],
  ['```\n' + 'x'.repeat(9993) + '\n```', false],
])(
  'CHT-03: visible text controls blank checks and fences count toward the limit (case %#)',
  (initialText, enabled) => {
    render(<Composer label="x" onSend={vi.fn()} initialText={initialText} />);
    if (enabled) expect(send(en.composer.send)).toBeEnabled();
    else expect(send(en.composer.send)).toBeDisabled();
  },
);
