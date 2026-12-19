import { ErrorCodes } from '@/shared/api';

export type AccessLossReason = 'NOT_A_MEMBER' | 'ORGANIZATION_NOT_FOUND';
export interface AccessLoss {
  readonly orgId: string;
  readonly reason: AccessLossReason;
}

/** TRD 7.9: is this error on an organization request an access loss? `orgId` comes from the key. */
export function accessLossOf(
  error: { readonly status: number; readonly code: string } | null,
  orgId: string | null,
): AccessLoss | null {
  if (error === null || orgId === null) return null;
  if (error.status === 403 && error.code === ErrorCodes.NOT_A_MEMBER)
    return { orgId, reason: 'NOT_A_MEMBER' };
  if (error.status === 404 && error.code === ErrorCodes.ORGANIZATION_NOT_FOUND) {
    return { orgId, reason: 'ORGANIZATION_NOT_FOUND' };
  }
  return null;
}

/** The organization that a path shows: /o/{orgId}/… → orgId, else null. */
export function orgIdInPath(pathname: string): string | null {
  return /^\/o\/([^/]+)/.exec(pathname)?.[1] ?? null;
}

/** The name the person knows for an organization (detail, then memberships, then the list), else null. */
export function knownOrgName(
  orgId: string,
  sources: {
    readonly detail?: { readonly name: string } | undefined;
    readonly memberships?:
      readonly { readonly orgId?: string; readonly name?: string }[] | undefined;
    readonly pages?:
      | readonly { readonly items: readonly { readonly id: string; readonly name: string }[] }[]
      | undefined;
  },
): string | null {
  if (sources.detail !== undefined) return sources.detail.name;
  const membership = sources.memberships?.find((m) => m.orgId === orgId);
  if (membership?.name !== undefined) return membership.name;
  for (const page of sources.pages ?? []) {
    const item = page.items.find((org) => org.id === orgId);
    if (item !== undefined) return item.name;
  }
  return null;
}
