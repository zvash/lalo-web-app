import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { queryKeys as keys, mutationKeys, orgIdOfKey } from './query-keys';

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
