import type { Member, OrgRole } from '@/shared/api';
import { can, removeAction } from '@/features/organizations';
export interface RowActions {
  readonly canMessage: boolean;
  readonly isSelf: boolean;
  readonly canChangeRole: boolean;
  readonly canRemove: boolean;
}
export function rowActions(
  viewer: { readonly userId: string; readonly role: OrgRole },
  member: Member,
): RowActions {
  const isSelf = member.userId.toLowerCase() === viewer.userId.toLowerCase();
  const details = member.details;
  if (details?.status !== 'ACTIVE')
    return {
      canMessage: !isSelf && !details,
      isSelf,
      canChangeRole: false,
      canRemove: false,
    };
  return {
    isSelf,
    canMessage: !isSelf,
    canChangeRole: !isSelf && can(viewer.role, 'members.changeRole'), // never on my own row (Q11)
    canRemove: !isSelf && can(viewer.role, removeAction(details.role)), // self: use Leave (CANNOT_REMOVE_SELF)
  };
}
