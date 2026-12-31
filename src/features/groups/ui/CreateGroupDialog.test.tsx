import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { CreateGroupDialog } from './CreateGroupDialog';

const MEMBERS = {
  items: [
    { userId: 'i', username: 'ines', nickname: null },
    { userId: 'a', username: 'ahmed', nickname: 'احمد' },
  ],
  nextCursor: null,
};
const GROUP = {
  id: 'g',
  kind: 'GROUP',
  name: 'Release team',
  creatorId: 'me',
  memberCount: 3,
  otherUserId: null,
  otherUser: null,
  lastSeq: 1,
  lastReadSeq: 1,
  unreadCount: 0,
  lastMessageAt: '2026-12-08T10:00:00Z',
  lastMessage: null,
  createdAt: '2026-12-08T10:00:00Z',
};
const problem = (status: number, code: string, errors: unknown[] = []) =>
  Response.json({ status, code, title: code, traceId: 'a'.repeat(32), errors }, { status });

function setup(answers: Response[]) {
  const posts: { key: string | null; body: unknown }[] = [];
  const { wrapper } = withQuery(async (request) => {
    if (request.method === 'GET') return Response.json(MEMBERS);
    posts.push({ key: request.headers.get('Idempotency-Key'), body: await request.json() });
    return answers.shift() ?? Response.json(GROUP, { status: 201 });
  });
  const onCreated = vi.fn();
  render(
    <CreateGroupDialog workspaceId="o" meId="me" open onClose={vi.fn()} onCreated={onCreated} />,
    {
      wrapper,
    },
  );
  const name = screen.getByRole('textbox', { name: en.groups.name });
  const box = screen.getByRole('combobox', { name: en.groups.people });
  const choose = async (label: string) => {
    fireEvent.click(box);
    fireEvent.mouseDown(await screen.findByRole('option', { name: label }));
  };
  const submit = () => {
    fireEvent.click(screen.getByRole('button', { name: en.groups.create }));
  };
  return { posts, onCreated, name, box, choose, submit };
}

it('GRP-02: a blank name and no people are refused before any request', () => {
  const { posts, name, submit } = setup([]);
  submit();
  expect(screen.getByText(en.fields.groupName.NOT_BLANK)).toBeVisible();
  expect(screen.getByText(en.fields.people.SIZE)).toBeVisible();
  expect(name).toHaveFocus();
  expect(posts).toHaveLength(0);
});

it('GRP-01: a manual retry keeps the Idempotency-Key; a changed choice gets a new key', async () => {
  // 429 is never retried automatically for these writes (TRD 7.3): the person clicks again.
  const { posts, onCreated, name, choose, submit } = setup([
    problem(429, 'RATE_LIMITED'),
    problem(429, 'RATE_LIMITED'),
  ]);
  fireEvent.change(name, { target: { value: '  تیم انتشار 🚀 ' } });
  await choose('@ines');
  submit();
  await screen.findByRole('alert');
  submit(); // the same body: the same key, so a create that did reach the server is replayed, not repeated
  await vi.waitFor(() => {
    expect(posts).toHaveLength(2);
  });
  await choose('احمد');
  submit();
  await vi.waitFor(() => {
    expect(onCreated).toHaveBeenCalledOnce();
  });
  expect(posts[0]?.body).toEqual({ name: 'تیم انتشار 🚀', memberIds: ['i'] }); // normalized before sending
  expect(posts[1]?.key).toBe(posts[0]?.key);
  expect(posts[2]?.key).not.toBe(posts[0]?.key);
  expect(posts[2]?.body).toEqual({ name: 'تیم انتشار 🚀', memberIds: ['i', 'a'] });
});

it('GRP-04: 422 NOT_ACTIVE_MEMBERS marks the person at the reported index', async () => {
  const { name, choose, submit } = setup([
    problem(422, 'NOT_ACTIVE_MEMBERS', [
      { field: 'memberIds[1]', reason: 'NOT_ACTIVE_MEMBERS', message: 'x' },
    ]),
  ]);
  fireEvent.change(name, { target: { value: 'Release team' } });
  await choose('@ines');
  await choose('احمد');
  submit();
  expect(await screen.findByText(en.fields.people.NOT_ACTIVE_MEMBERS)).toBeVisible();
  const chips = screen.getByRole('list', { name: en.groups.picker.selected });
  const marked = within(chips).getByText(en.groups.personNotActive).closest('li');
  expect(marked).toHaveTextContent('احمد');
});

it('GRP-03: GROUP_FULL says how big a group may be', async () => {
  const { name, choose, submit } = setup([problem(409, 'GROUP_FULL')]);
  fireEvent.change(name, { target: { value: 'Release team' } });
  await choose('@ines');
  submit();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This group has too many members. A group can have up to 100 members.',
  );
});
