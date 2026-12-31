import { render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { withQuery } from '@/test/render-with-query';
import { writePeople, type Conversation } from '@/shared/api';
import en from '@/shared/i18n/locales/en.json';
import { ConversationListItem } from './ConversationListItem';
const conversation: Conversation = {
  id: 'a',
  kind: 'DIRECT',
  createdAt: 'now',
  lastMessage: null,
  lastSeq: 123,
  lastReadSeq: 0,
  unreadCount: 123,
  memberCount: 2,
  name: null,
  lastMessageAt: null,
  creatorId: null,
  otherUser: null,
  otherUserId: 'p',
};
it('CHT-10: above 99 unread the accessible count stays exact', () => {
  const { wrapper } = withQuery(vi.fn());
  render(
    <MemoryRouter>
      <ul>
        <ConversationListItem workspaceId="o" meId="me" conversation={conversation} />
      </ul>
    </MemoryRouter>,
    { wrapper },
  );
  expect(screen.getByText(en.conversations.badgeMore)).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByRole('link')).toHaveAccessibleName(/123/);
});
it('TRD 8.11: cached organization names win over the old preview', () => {
  const { wrapper, queryClient } = withQuery(vi.fn());
  writePeople(queryClient, 'o', [
    { userId: 'p', username: 'peer', nickname: 'احمد', status: 'ACTIVE' },
  ]);
  render(
    <MemoryRouter>
      <ul>
        <ConversationListItem
          workspaceId="o"
          meId="me"
          conversation={{
            ...conversation,
            otherUser: { userId: 'p', username: 'old', nickname: null, status: 'ACTIVE' },
          }}
        />
      </ul>
    </MemoryRouter>,
    { wrapper },
  );
  expect(screen.getByRole('link')).toHaveTextContent('احمد');
});
it('GRP-12: a group item shows its own name (any direction) and a system preview without names', () => {
  const { wrapper } = withQuery(vi.fn());
  render(
    <MemoryRouter>
      <ul>
        <ConversationListItem
          workspaceId="o"
          meId="me"
          conversation={{
            ...conversation,
            kind: 'GROUP',
            name: 'تیم انتشار 🚀',
            otherUserId: null,
            memberCount: 4,
            lastMessage: {
              id: 'm',
              seq: 42,
              kind: 'SYSTEM',
              senderId: null,
              version: 1,
              text: null,
              textTruncated: false,
              createdAt: '2026-12-08T10:00:00Z',
              editedAt: null,
              deletedAt: null,
              system: { type: 'membersAdded', actorId: 'p', userIds: ['q'], name: null },
            },
          }}
        />
      </ul>
    </MemoryRouter>,
    { wrapper },
  );
  expect(screen.getByText('تیم انتشار 🚀')).toHaveAttribute('dir', 'auto');
  expect(screen.getByRole('link')).toHaveTextContent(en.conversations.systemPreview.membersAdded);
});
