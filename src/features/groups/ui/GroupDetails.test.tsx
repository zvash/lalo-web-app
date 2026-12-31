import { createRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Conversation } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { GroupDetails } from './GroupDetails';

const member = (userId: string, username: string, nickname: string | null, role = 'MEMBER') => ({
  userId,
  username,
  nickname,
  status: 'ACTIVE',
  role,
  joinedAt: '2026-12-08T10:00:00Z',
});
const MEMBERS = {
  items: [
    member('a', 'ahmed', 'احمد'),
    member('me', 'mehmet', null),
    member('s', 'sara', 'Sara', 'CREATOR'),
  ],
  nextCursor: null,
};
const group = (creatorId: string, memberCount = 3): Conversation => ({
  id: 'g',
  kind: 'GROUP',
  name: 'تیم انتشار',
  creatorId,
  memberCount,
  otherUserId: null,
  otherUser: null,
  lastSeq: 5,
  lastReadSeq: 5,
  unreadCount: 0,
  lastMessageAt: '2026-12-08T10:00:00Z',
  lastMessage: null,
  createdAt: '2026-12-08T10:00:00Z',
});

function setup(conversation: Conversation) {
  const posts: string[] = [];
  const { wrapper } = withQuery((request) => {
    if (request.method !== 'GET') posts.push(`${request.method} ${new URL(request.url).pathname}`);
    return Promise.resolve(
      request.method === 'GET' ? Response.json(MEMBERS) : new Response(null, { status: 204 }),
    );
  });
  const onLeft = vi.fn();
  render(
    <GroupDetails
      workspaceId="o"
      meId="me"
      conversation={conversation}
      onLeft={onLeft}
      fallbackFocus={createRef()}
    />,
    { wrapper },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Group details, 3 members' }));
  return { posts, onLeft };
}

it('GRP-15: the details list every member and mark the group creator', async () => {
  setup(group('s'));
  const dialog = screen.getByRole('dialog', { name: 'تیم انتشار' });
  const rows = await within(dialog).findAllByRole('listitem');
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringContaining('احمد'),
    expect.stringContaining('@mehmet'),
    expect.stringContaining('Sara'),
  ]);
  expect(rows[2]).toHaveTextContent(en.groups.creator);
  expect(rows[1]).toHaveTextContent(en.groups.you);
});

it('GRP-07: only the creator sees Remove (never on their own row) and Change name', async () => {
  setup(group('s'));
  const dialog = screen.getByRole('dialog', { name: 'تیم انتشار' });
  await within(dialog).findAllByRole('listitem');
  expect(within(dialog).queryByRole('button', { name: /^Remove / })).toBeNull();
  expect(within(dialog).queryByRole('button', { name: en.groups.rename })).toBeNull();
  expect(within(dialog).getByRole('button', { name: en.groups.add })).toBeVisible(); // GRP-05: everyone adds
});

it('GRP-07: the creator removes after a confirmation', async () => {
  const { posts } = setup(group('me'));
  const dialog = screen.getByRole('dialog', { name: 'تیم انتشار' });
  await within(dialog).findAllByRole('listitem');
  expect(within(dialog).getAllByRole('button', { name: /^Remove / })).toHaveLength(2); // not on "me"
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Sara from the group' }));
  const confirm = screen.getByRole('dialog', { name: 'Remove Sara from the group?' });
  expect(within(confirm).getByRole('button', { name: en.common.cancel })).toHaveFocus();
  fireEvent.click(within(confirm).getByRole('button', { name: en.groups.remove }));
  await vi.waitFor(() => {
    expect(posts).toEqual(['DELETE /v1/workspaces/o/conversations/g/members/s']);
  });
});

it('GRP-10: the creator reads the hand-over note before leaving; the page runs the exit', async () => {
  const { posts, onLeft } = setup(group('me'));
  fireEvent.click(screen.getByRole('button', { name: en.groups.leave }));
  const confirm = screen.getByRole('dialog', { name: 'Leave تیم انتشار?' });
  expect(confirm).toHaveTextContent(en.groups.leaveCreator);
  fireEvent.click(within(confirm).getByRole('button', { name: en.groups.leave }));
  await vi.waitFor(() => {
    expect(onLeft).toHaveBeenCalledOnce();
  });
  expect(posts).toEqual(['POST /v1/workspaces/o/conversations/g/leave']);
});
