import { it, expect } from 'vitest';
import type { Member, OrgRole } from '@/shared/api';
import { rowActions } from './member-actions';
const row: Member = {
  userId: 'A',
  username: 'ali',
  nickname: null,
  details: { role: 'MEMBER', status: 'ACTIVE', joinedAt: '', endedAt: null, email: '' },
};
it.each(['MEMBER', 'ADMIN', 'OWNER'] as const)(
  'ORG-09: %s actions depend on target role and status',
  (role) => {
    expect(rowActions({ role, userId: 'a' }, row)).toEqual({
      canMessage: false,
      isSelf: true,
      canChangeRole: false,
      canRemove: false,
    });
    function actions(target: OrgRole, status: 'ACTIVE' | 'LEFT' = 'ACTIVE') {
      if (!row.details) throw new Error();
      return rowActions(
        { role, userId: 'b' },
        { ...row, details: { ...row.details, role: target, status } },
      );
    }
    expect(actions('MEMBER').canChangeRole).toBe(role === 'OWNER');
    expect(actions('MEMBER').canRemove).toBe(role !== 'MEMBER');
    for (const target of ['ADMIN', 'OWNER'] as const)
      expect(actions(target).canRemove).toBe(role === 'OWNER');
    expect(actions('MEMBER', 'LEFT')).toMatchObject({ canChangeRole: false, canRemove: false });
  },
);

it('CHT-01: message active peers only', () => {
  expect(rowActions({ role: 'MEMBER', userId: 'b' }, row).canMessage).toBe(true);
});
