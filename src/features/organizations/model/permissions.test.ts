import { it, expect } from 'vitest';
import { can, removeAction } from './permissions';
it.each([
  ['org.update', true, false],
  ['org.updateSlug', false, false],
  ['org.leave', true, true],
  ['members.read', true, true],
  ['members.readDetails', true, false],
  ['members.changeRole', false, false],
  ['members.removeMember', true, false],
  ['members.removeAdminOrOwner', false, false],
  ['members.updateOwnNames', true, true],
  ['invitations.inviteMember', true, false],
  ['invitations.inviteAdmin', false, false],
  ['invitations.manage', true, false],
  ['invitations.resendAdmin', false, false],
  ['auditLog.read', true, false],
] as const)('PRD 8: %s', (action, admin, member) => {
  expect(can('OWNER', action)).toBe(true);
  expect(can('ADMIN', action)).toBe(admin);
  expect(can('MEMBER', action)).toBe(member);
  expect(can(undefined, action)).toBe(false);
});
it('ORG-09: admins may remove only members', () => {
  for (const role of ['OWNER', 'ADMIN', 'MEMBER'] as const)
    expect(can('ADMIN', removeAction(role))).toBe(role === 'MEMBER');
});
