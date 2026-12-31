import { render, screen, fireEvent } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { MessageRow } from './MessageRow';
import type { TimelineMessageRow } from '../model/timeline-row';
const row: TimelineMessageRow = {
  kind: 'message',
  senderId: 'me',
  key: 'key',
  messageId: null,
  seq: null,
  system: false,
  systemEvent: null,
  text: 'sample',
  createdAt: 'now',
  edited: false,
  deleted: false,
  status: 'failed',
  errorCode: null,
  isOwn: true,
  continuesGroup: false,
};
it('CHT-07: a failed row carries the action and key and offers Retry only for transient failures', () => {
  const { wrapper } = withQuery(vi.fn());
  const onAction = vi.fn();
  const show = (errorCode: string | null) => (
    <MessageRow
      workspaceId="o"
      meId="me"
      row={{ ...row, errorCode }}
      highlighted={false}
      onAction={onAction}
      formatTime={String}
    />
  );
  const view = render(show(null), { wrapper });
  const retry = screen.getByRole('button', { name: en.timeline.retry });
  expect(retry).toHaveAttribute('data-key', row.key);
  fireEvent.click(retry);
  expect(onAction).toHaveBeenCalledOnce();
  view.rerender(show('PARTICIPANT_NOT_ACTIVE'));
  expect(screen.queryByRole('button', { name: en.timeline.retry })).toBeNull();
  expect(screen.getByRole('button', { name: en.timeline.discardLabel })).toHaveAttribute(
    'data-action',
    'discard',
  );
});
