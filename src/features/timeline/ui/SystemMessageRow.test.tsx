import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writePeople, type SystemEvent } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { SystemMessageRow } from './SystemMessageRow';

const ORG = 'org-1';
const ME = '00000000-0000-4000-8000-000000000004';
const SARA = '00000000-0000-4000-8000-000000000003';
const AHMED = '00000000-0000-4000-8000-000000000002';
const INES = '00000000-0000-4000-8000-000000000005';
const NASRIN = '00000000-0000-4000-8000-000000000006';
const OLIVIA = '00000000-0000-4000-8000-000000000001';
const GONE = '00000000-0000-4000-8000-000000000009';

function setup(event: SystemEvent) {
  const { wrapper, queryClient } = withQuery(vi.fn());
  writePeople(queryClient, ORG, [
    { userId: SARA, username: 'sara', nickname: 'Sara', status: 'ACTIVE' },
    { userId: AHMED, username: 'ahmed', nickname: 'احمد', status: 'ACTIVE' },
    { userId: INES, username: 'ines', nickname: null, status: 'ACTIVE' },
    { userId: NASRIN, username: 'nasrin', nickname: 'نسرین', status: 'ACTIVE' },
    { userId: OLIVIA, username: 'olivia', nickname: 'Olivia', status: 'ACTIVE' },
    { userId: GONE, username: null, nickname: null, status: 'REMOVED' },
    { userId: ME, username: 'mehmet', nickname: null, status: 'ACTIVE' },
  ]);
  const view = render(<SystemMessageRow workspaceId={ORG} meId={ME} event={event} />, { wrapper });
  const p = view.container.querySelector('p');
  if (p === null) throw new Error('no row');
  return { p, bdis: [...p.querySelectorAll('bdi')] };
}
const event = (type: string, parts: Partial<SystemEvent> = {}): SystemEvent => ({
  type,
  actorId: SARA,
  userIds: [],
  name: null,
  ...parts,
});

it.each([
  [event('groupCreated', { userIds: [AHMED] }), 'Sara created the group.'],
  [event('membersAdded', { actorId: ME, userIds: [AHMED] }), 'You added احمد.'],
  [event('memberRemoved', { userIds: [INES] }), 'Sara removed @ines from the group.'],
  [event('memberLeft', { actorId: INES, userIds: [INES] }), '@ines left the group.'],
  [
    event('memberLeftWorkspace', { actorId: null, userIds: [GONE] }),
    'A removed member left the group because they are no longer in this organization.',
  ],
  [event('creatorChanged', { actorId: null, userIds: [AHMED] }), 'احمد is now the group creator.'],
  [event('creatorChanged', { actorId: null, userIds: [ME] }), 'You are now the group creator.'],
  [
    event('groupRenamed', { name: 'تیم انتشار 🚀' }),
    'Sara changed the group name to تیم انتشار 🚀.',
  ],
  [event('somethingNew'), 'The group changed.'],
])('GRP-12: %j reads "%s"', (e, text) => {
  expect(setup(e).p.textContent).toBe(text);
});

it('GRP-12: every name sits in its own <bdi>; a nickname follows its text, a username is ltr', () => {
  const { bdis } = setup(event('membersAdded', { userIds: [AHMED, INES] }));
  expect(bdis.map((b) => [b.textContent, b.getAttribute('dir')])).toEqual([
    ['Sara', 'auto'],
    ['احمد', 'auto'],
    ['@ines', 'ltr'],
  ]);
});

it('GRP-12: two Persian names in a list are two isolates with an English separator between them', () => {
  const { p, bdis } = setup(event('membersAdded', { userIds: [AHMED, NASRIN] }));
  expect(p.textContent).toBe('Sara added احمد and نسرین.');
  expect(bdis.slice(1).map((b) => b.textContent)).toEqual(['احمد', 'نسرین']);
});

it('GRP-12: five or more people show three names and "N other people"', () => {
  const ids = [AHMED, INES, NASRIN, OLIVIA, ME];
  expect(setup(event('membersAdded', { userIds: ids })).p.textContent).toBe(
    'Sara added احمد, @ines, نسرین, and 2 other people.',
  );
  expect(setup(event('membersAdded', { userIds: ids.slice(0, 4) })).p.textContent).toBe(
    'Sara added احمد, @ines, نسرین, and Olivia.',
  );
});

it('GRP-12: a person the cache does not know yet is "someone", never "Removed member"', () => {
  const stranger = '00000000-0000-4000-8000-0000000000aa';
  expect(setup(event('membersAdded', { userIds: [stranger] })).p.textContent).toBe(
    'Sara added someone.',
  );
});
