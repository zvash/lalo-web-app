import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import en from '@/shared/i18n/locales/en.json';
import { drafts } from '@/shared/lib/drafts';
import { MessageComposer, type MessageComposerProps } from './MessageComposer';

afterEach(() => {
  drafts.clear();
});
const send = (name: string) => screen.getByRole('button', { name });

it('CHT-14: an edit and the draft of a new message do not touch each other', () => {
  drafts.set('o', 'c', 'my draft');
  const props: MessageComposerProps = {
    workspaceId: 'o',
    conversationId: 'c',
    label: 'New message',
    disabled: false,
    editing: { messageId: 'm', text: '**old** text' },
    onSend: vi.fn(),
    onSaveEdit: vi.fn(),
    onCancelEdit: vi.fn(),
    onEditLast: () => false,
  };
  const view = render(<MessageComposer {...props} />);
  const editor = screen.getByRole('textbox', { name: en.composer.editLabel });
  expect(editor).toHaveTextContent('old text');
  expect(editor.querySelector('.composer-bold')).toHaveTextContent('old');
  expect(send(en.composer.save)).toBeDisabled(); // unchanged
  expect(screen.getByText(en.composer.editing)).toBeVisible();
  view.rerender(<MessageComposer {...props} editing={null} />);
  expect(screen.getByRole('textbox', { name: 'New message' })).toHaveTextContent('my draft');
  expect(drafts.get('o', 'c')).toBe('my draft');
});
