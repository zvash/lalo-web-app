import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import {
  queryKeys as keys,
  mutationKeys,
  orgIdOfKey,
  workspaceIdOfKey,
  conversationOfKey,
  isTimelineKey,
} from './query-keys';

const detail = keys.workspace('a');
const members = keys.members('a');

it("TRD 7.4: every workspace key starts with ['workspace', workspaceId]", () => {
  for (const key of [
    detail,
    members,
    keys.people('a'),
    keys.membersAll('a'),
    keys.memberSearchAll('a'),
    keys.messageSearchAll('a'),
    mutationKeys.moreConversations('a'),
    mutationKeys.openDirect('a'),
    mutationKeys.createGroup('a'),
    keys.conversations('a'),
    keys.conversation('a', 'c'),
    keys.timeline('a', 'c'),
    keys.groupMembers('a', 'c'),
    keys.memberSearch('a', 'q'),
    keys.messageSearch('a', {}),
  ]) {
    expect(key.slice(0, 2)).toEqual(['workspace', 'a']);
    expect(workspaceIdOfKey(key)).toBe('a');
    expect(orgIdOfKey(key)).toBeNull();
  }
  for (const key of [
    keys.org('a'),
    keys.invitationsAll('a'),
    keys.invitations('a'),
    keys.auditLog('a'),
    mutationKeys.updateOrg('a'),
  ]) {
    expect(workspaceIdOfKey(key)).toBeNull();
    expect(key.slice(0, 2)).toEqual(['org', 'a']);
  }
});

it('TRD 7.9: removing the workspace prefix removes only that workspace', () => {
  const client = new QueryClient();
  for (const key of [detail, members, keys.workspace('b'), keys.org('a'), keys.me()])
    client.setQueryData(key, true);
  client.removeQueries({ queryKey: detail });
  expect(client.getQueryData(detail)).toBeUndefined();
  expect(client.getQueryData(members)).toBeUndefined();
  expect(client.getQueryData(keys.workspace('b'))).toBe(true);
  expect(client.getQueryData(keys.org('a'))).toBe(true);
  expect(client.getQueryData(keys.me())).toBe(true);
});

it('TRD 7.4: invalidating the detail with exact: true leaves the members page fresh', async () => {
  const client = new QueryClient();
  client.setQueryData(detail, true);
  client.setQueryData(members, true);
  await client.invalidateQueries({ queryKey: detail, exact: true });
  expect(client.getQueryState(detail)?.isInvalidated).toBe(true);
  expect(client.getQueryState(members)?.isInvalidated).toBe(false);
});

it('TRD 7.9: orgIdOfKey reads only organization keys', () => {
  expect(orgIdOfKey(keys.org('a'))).toBe('a');
  for (const key of [
    keys.orgs(),
    keys.workspaces(),
    mutationKeys.createOrg(),
    keys.me(),
    undefined,
    ['org', 3],
  ])
    expect(orgIdOfKey(key)).toBeNull();
});

it('TRD 7.4: F3 keys group all filters and writes by organization except public invitation keys', () => {
  expect(keys.members('a', { status: 'ACTIVE' }).slice(0, 3)).toEqual(keys.membersAll('a'));
  expect(keys.invitations('a', { status: 'PENDING' }).slice(0, 3)).toEqual(
    keys.invitationsAll('a'),
  );
  for (const key of [
    mutationKeys.updateOwnNames,
    mutationKeys.changeRole,
    mutationKeys.removeMember,
    mutationKeys.leaveOrg,
  ])
    expect(workspaceIdOfKey(key('a'))).toBe('a');
  for (const key of [
    mutationKeys.invite,
    mutationKeys.resendInvitation,
    mutationKeys.revokeInvitation,
  ])
    expect(orgIdOfKey(key('a'))).toBe('a');
  expect(mutationKeys.acceptInvitation()).toEqual(['invitation', 'accept']);
  expect(keys.invitationPreview()).toEqual(['invitation-preview']);
});

it('TRD 7.9: every chat mutation carries its owner and conversation', () => {
  for (const key of [
    mutationKeys.history,
    mutationKeys.send,
    mutationKeys.editMessage,
    mutationKeys.deleteMessage,
    mutationKeys.markRead,
  ]) {
    expect(conversationOfKey(key('a', 'c'))).toEqual({ workspaceId: 'a', conversationId: 'c' });
    expect(isTimelineKey(key('a', 'c'))).toBe(false);
  }
  expect(isTimelineKey(keys.timeline('a', 'c'))).toBe(true);
  expect(conversationOfKey(keys.conversations('a'))).toBeNull();
});

it('TRD 7.9 (F6): group writes on a group carry its ID at index 3; create and leave do not', () => {
  const target = { workspaceId: 'a', conversationId: 'g' };
  expect(conversationOfKey(mutationKeys.addToGroup('a', 'g'))).toEqual(target);
  expect(conversationOfKey(mutationKeys.removeFromGroup('a', 'g'))).toEqual(target);
  expect(conversationOfKey(mutationKeys.renameGroup('a', 'g'))).toEqual(target);
  expect(conversationOfKey(mutationKeys.createGroup('a'))).toBeNull();
  expect(conversationOfKey(mutationKeys.leaveGroup('a'))).toBeNull(); // Q10: its own 404 means "you left"
  expect(workspaceIdOfKey(mutationKeys.leaveGroup('a'))).toBe('a'); // access loss still applies
});
