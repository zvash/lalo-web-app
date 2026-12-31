import { isUuid } from '@/shared/lib/ids';

export interface LastWorkspace {
  readonly userId: string;
  readonly workspaceId: string;
}

/** `comms.ui.lastWorkspace.v1` (TRD 10.7). A broken or foreign value is the same as none. */
export function parseLastWorkspace(raw: string | null): LastWorkspace | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      'userId' in value &&
      'workspaceId' in value &&
      typeof value.userId === 'string' &&
      typeof value.workspaceId === 'string' &&
      isUuid(value.userId) &&
      isUuid(value.workspaceId)
    ) {
      return { userId: value.userId, workspaceId: value.workspaceId };
    }
  } catch {
    // not JSON: ignore
  }
  return null;
}

export function serializeLastWorkspace(last: LastWorkspace): string {
  return JSON.stringify({ userId: last.userId, workspaceId: last.workspaceId });
}
