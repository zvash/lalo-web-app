import { isUuid } from '@/shared/lib/ids';

export interface LastOrg {
  readonly userId: string;
  readonly orgId: string;
}

/** `comms.ui.lastOrg.v1` (TRD 10.7). A broken or foreign value is the same as none. */
export function parseLastOrg(raw: string | null): LastOrg | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'userId' in value &&
      'orgId' in value &&
      typeof value.userId === 'string' &&
      typeof value.orgId === 'string' &&
      isUuid(value.userId) &&
      isUuid(value.orgId)
    ) {
      return { userId: value.userId, orgId: value.orgId };
    }
  } catch {
    // not JSON: ignore
  }
  return null;
}

export function serializeLastOrg(last: LastOrg): string {
  return JSON.stringify({ userId: last.userId, orgId: last.orgId });
}
