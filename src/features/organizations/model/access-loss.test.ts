import { it, expect } from 'vitest';
import { accessLossOf, orgIdInPath, knownOrgName } from './access-loss';
it('ID-11: 403 NOT_A_MEMBER requires an organization key', () => {
  const error = { status: 403, code: 'NOT_A_MEMBER' };
  expect(accessLossOf(error, 'a')).toEqual({ orgId: 'a', reason: error.code });
  expect(accessLossOf(error, null)).toBeNull();
});
it('TRD 7.9: 404 ORGANIZATION_NOT_FOUND is access loss', () => {
  expect(accessLossOf({ status: 404, code: 'ORGANIZATION_NOT_FOUND' }, 'a')).toEqual({
    orgId: 'a',
    reason: 'ORGANIZATION_NOT_FOUND',
  });
});
it('TRD 7.9: ignores unrelated errors and mismatched statuses', () => {
  for (const error of [
    null,
    { status: 403, code: 'FORBIDDEN' },
    { status: 404, code: 'NOT_FOUND' },
    { status: 500, code: 'NOT_A_MEMBER' },
    { status: 403, code: 'ORGANIZATION_NOT_FOUND' },
  ])
    expect(accessLossOf(error, 'a')).toBeNull();
});
it('TRD 7.9: reads only organization paths and children', () => {
  for (const path of ['/o/a', '/o/a/settings']) expect(orgIdInPath(path)).toBe('a');
  for (const path of ['/o/', '/orgs', '/x/o/a']) expect(orgIdInPath(path)).toBeNull();
});
it('TRD 7.9: prefers detail, then membership, then list', () => {
  const pages = [{ items: [{ id: 'b', name: 'Other' }] }, { items: [{ id: 'a', name: 'List' }] }];
  const memberships = [{ orgId: 'a', name: 'Membership' }];
  expect(knownOrgName('a', { detail: { name: 'Detail' }, memberships, pages })).toBe('Detail');
  expect(knownOrgName('a', { memberships, pages })).toBe('Membership');
  expect(knownOrgName('a', { pages })).toBe('List');
  expect(knownOrgName('c', { memberships, pages })).toBeNull();
});
