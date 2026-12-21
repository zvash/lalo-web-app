import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import {
  queryKeys as keys,
  mutationKeys,
  orgIdOfKey,
  conversationOfKey,
  isTimelineKey,
} from './query-keys';

const detail = keys.org('a');
const members = keys.members('a');

it("TRD 7.4: every organization key starts with ['org', orgId]", () => {
  for (const key of [
    detail,
    members,
    keys.people('a'),
    keys.invitations('a'),
    keys.conversations('a'),
    keys.conversation('a', 'c'),
    keys.timeline('a', 'c'),
    keys.groupMembers('a', 'c'),
    keys.memberSearch('a', 'q'),
    keys.messageSearch('a', {}),
    keys.auditLog('a'),
    mutationKeys.updateOrg('a'),
  ]) {
    expect(key.slice(0, 2)).toEqual(['org', 'a']);
  }
});

it('TRD 7.9: removing the organization prefix removes only that organization', () => {
  const client = new QueryClient();
  for (const key of [detail, members, keys.org('b'), keys.me()]) client.setQueryData(key, true);
  client.removeQueries({ queryKey: detail });
  expect(client.getQueryData(detail)).toBeUndefined();
  expect(client.getQueryData(members)).toBeUndefined();
  expect(client.getQueryData(keys.org('b'))).toBe(true);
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
  expect(orgIdOfKey(members)).toBe('a');
  for (const key of [keys.orgs(), keys.me(), undefined, ['org', 3]])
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
    expect(conversationOfKey(key('a', 'c'))).toEqual({ orgId: 'a', conversationId: 'c' });
    expect(isTimelineKey(key('a', 'c'))).toBe(false);
  }
  expect(isTimelineKey(keys.timeline('a', 'c'))).toBe(true);
  expect(conversationOfKey(keys.conversations('a'))).toBeNull();
});

it('TRD 7.9 (F6): group writes on a group carry its ID at index 3; create and leave do not', () => {
  const target = { orgId: 'a', conversationId: 'g' };
  expect(conversationOfKey(mutationKeys.addToGroup('a', 'g'))).toEqual(target);
  expect(conversationOfKey(mutationKeys.removeFromGroup('a', 'g'))).toEqual(target);
  expect(conversationOfKey(mutationKeys.renameGroup('a', 'g'))).toEqual(target);
  expect(conversationOfKey(mutationKeys.createGroup('a'))).toBeNull();
  expect(conversationOfKey(mutationKeys.leaveGroup('a'))).toBeNull(); // Q10: its own 404 means "you left"
  expect(orgIdOfKey(mutationKeys.leaveGroup('a'))).toBe('a'); // access loss still applies
});
