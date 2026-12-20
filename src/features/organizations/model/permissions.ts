import type { OrgRole } from '@/shared/api';

const ALL: readonly OrgRole[] = ['OWNER', 'ADMIN', 'MEMBER'];
const MANAGERS: readonly OrgRole[] = ['OWNER', 'ADMIN'];
const OWNERS: readonly OrgRole[] = ['OWNER'];

/** PRD section 8, plus the backend's ADMIN_INVITE rule for resending an Admin invitation (backend TRD 9.2). */
const MATRIX = {
  'org.update': MANAGERS, // name and description (ORG-02)
  'org.updateSlug': OWNERS,
  'org.leave': ALL, // the last Owner is refused by the server (LAST_OWNER)
  'members.read': ALL,
  'members.readDetails': MANAGERS, // email, role, status, dates, status filter (ORG-07)
  'members.changeRole': OWNERS, // Member ↔ Admin and "make Owner" (ORG-08)
  'members.removeMember': MANAGERS, // target role MEMBER (ORG-09)
  'members.removeAdminOrOwner': OWNERS,
  'members.updateOwnNames': ALL, // ORG-17, ORG-18
  'invitations.inviteMember': MANAGERS, // ORG-03
  'invitations.inviteAdmin': OWNERS,
  'invitations.manage': MANAGERS, // list, revoke, resend a Member invitation (ORG-04)
  'invitations.resendAdmin': OWNERS,
  'auditLog.read': MANAGERS, // F9
} as const satisfies Record<string, readonly OrgRole[]>;

export type OrgAction = keyof typeof MATRIX;

/** A hint for the UI only (D6): the server decides, and every 403 is handled. */
export function can(role: OrgRole | null | undefined, action: OrgAction): boolean {
  if (role === null || role === undefined) return false;
  const allowed: readonly OrgRole[] = MATRIX[action];
  return allowed.includes(role);
}

/** PRD 8 has two remove rows; the target's role picks one. */
export function removeAction(targetRole: OrgRole): OrgAction {
  return targetRole === 'MEMBER' ? 'members.removeMember' : 'members.removeAdminOrOwner';
}
