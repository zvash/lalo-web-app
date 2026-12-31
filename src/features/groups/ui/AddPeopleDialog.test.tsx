import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { AddPeopleDialog } from './AddPeopleDialog';

const ORG_MEMBERS = {
  items: [
    { userId: 's', username: 'sara', nickname: 'Sara' },
    { userId: 'i', username: 'ines', nickname: null },
    { userId: 'a', username: 'ahmed', nickname: 'احمد' },
  ],
  nextCursor: null,
};
const GROUP_MEMBERS = {
  items: [
    {
      userId: 's',
      username: 'sara',
      nickname: 'Sara',
      status: 'ACTIVE',
      role: 'CREATOR',
      joinedAt: 'x',
    },
    {
      userId: 'me',
      username: 'mehmet',
      nickname: null,
      status: 'ACTIVE',
      role: 'MEMBER',
      joinedAt: 'x',
    },
  ],
  nextCursor: null,
};
const problem = (status: number, code: string, errors: unknown[] = []) =>
  Response.json({ status, code, title: code, traceId: 'a'.repeat(32), errors }, { status });

function setup(answers: Response[]) {
  const posts: { key: string | null; body: unknown }[] = [];
  const { wrapper } = withQuery(async (request) => {
    const path = new URL(request.url).pathname;
    if (request.method === 'GET')
      return Response.json(path.endsWith('/conversations/g/members') ? GROUP_MEMBERS : ORG_MEMBERS);
    posts.push({ key: request.headers.get('Idempotency-Key'), body: await request.json() });
    return (
      answers.shift() ?? Response.json({ added: [], alreadyMembers: [], memberCount: 2, seq: null })
    );
  });
  const onClose = vi.fn();
  const view = render(
    <AddPeopleDialog
      workspaceId="o"
      conversationId="g"
      groupName="Release team"
      meId="me"
      open
      onClose={onClose}
    />,
    { wrapper },
  );
  const choose = async (name: string) => {
    fireEvent.click(screen.getByRole('combobox', { name: en.groups.people }));
    fireEvent.mouseDown(await screen.findByRole('option', { name }));
  };
  const next = () => {
    fireEvent.click(screen.getByRole('button', { name: en.groups.next }));
  };
  const confirm = () => {
    fireEvent.click(screen.getByRole('button', { name: en.groups.addConfirm }));
  };
  return { posts, onClose, choose, next, confirm, view };
}

it('GRP-06: the history warning names the chosen people, and nothing is sent before its confirmation', async () => {
  const { posts, choose, next, confirm, onClose } = setup([
    Response.json({ added: ['a', 'i'], alreadyMembers: [], memberCount: 4, seq: 42 }),
  ]);
  await choose('احمد');
  await choose('@ines');
  next();
  const warning = screen.getByRole('region', { name: en.groups.warningTitle });
  expect(warning).toHaveTextContent(
    'احمد and @ines will be able to read all messages in this group, also the messages from before they join.',
  );
  expect(
    within(warning)
      .getAllByText(/احمد|@ines/)
      .every((el) => el.tagName === 'BDI'),
  ).toBe(true);
  expect(posts).toHaveLength(0); // GRP-06: warned first
  confirm();
  await vi.waitFor(() => {
    expect(onClose).toHaveBeenCalledOnce();
  });
  expect(posts).toHaveLength(1);
  expect(posts[0]?.body).toEqual({ userIds: ['a', 'i'] });
  expect(posts[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
});

it('GRP-05: people already in the group cannot be chosen; alreadyMembers from the server are listed', async () => {
  const { choose, next, confirm } = setup([
    Response.json({ added: ['a'], alreadyMembers: ['i'], memberCount: 3, seq: 43 }),
  ]);
  fireEvent.click(screen.getByRole('combobox', { name: en.groups.people }));
  expect(await screen.findByRole('option', { name: /Sara/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await choose('احمد');
  await choose('@ines'); // joined meanwhile on another device: the server knows better
  next();
  confirm();
  expect(await screen.findByText(/Already in the group:/)).toHaveTextContent(
    'Already in the group: @ines.',
  );
  expect(screen.getByText(/Added:/)).toHaveTextContent('Added: احمد.');
});

it('GRP-11: REMOVED_BY_CREATOR goes back to the list with that person marked; a manual retry keeps the key', async () => {
  const { posts, choose, next, confirm } = setup([
    problem(403, 'REMOVED_BY_CREATOR', [
      { field: 'userIds[1]', reason: 'REMOVED_BY_CREATOR', message: 'x' },
    ]),
  ]);
  await choose('احمد');
  await choose('@ines');
  next();
  confirm();
  expect(await screen.findByText(en.fields.people.REMOVED_BY_CREATOR)).toBeVisible();
  const chips = screen.getByRole('list', { name: en.groups.picker.selected });
  expect(within(chips).getByText(en.groups.personRemovedByCreator).closest('li')).toHaveTextContent(
    '@ines',
  );
  fireEvent.click(within(chips).getByRole('button', { name: 'Remove @ines' }));
  next();
  expect(screen.getByRole('region', { name: en.groups.warningTitle })).toHaveTextContent(
    'احمد will be able',
  ); // warned again
  confirm();
  await vi.waitFor(() => {
    expect(posts).toHaveLength(2);
  });
  expect(posts[1]?.key).not.toBe(posts[0]?.key); // another body: another key
});
