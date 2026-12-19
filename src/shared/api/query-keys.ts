/**
 * Every TanStack Query key comes from here (TRD 7.4). Rules:
 * - Every key of organization data starts with ['org', orgId]. One call,
 *   `queryClient.removeQueries({ queryKey: queryKeys.org(orgId) })`, removes all of it (TRD 7.9).
 * - `queryKeys.org(orgId)` is the organization detail AND that prefix. To refetch only the detail,
 *   pass `exact: true`.
 * - Never type a key array in a component.
 */
type Params = Readonly<Record<string, string | number | boolean | null | undefined>>;

export const queryKeys = {
  me: () => ['me'] as const,
  orgs: () => ['orgs'] as const,
  org: (orgId: string) => ['org', orgId] as const,
  people: (orgId: string) => ['org', orgId, 'people'] as const,
  members: (orgId: string, filter: Params = {}) => ['org', orgId, 'members', filter] as const,
  invitations: (orgId: string, filter: Params = {}) =>
    ['org', orgId, 'invitations', filter] as const,
  conversations: (orgId: string) => ['org', orgId, 'conversations'] as const,
  conversation: (orgId: string, id: string) => ['org', orgId, 'conversation', id] as const,
  timeline: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'timeline'] as const,
  groupMembers: (orgId: string, id: string) =>
    ['org', orgId, 'conversation', id, 'members'] as const,
  memberSearch: (orgId: string, q: string) => ['org', orgId, 'search', 'members', q] as const,
  messageSearch: (orgId: string, params: Params) =>
    ['org', orgId, 'search', 'messages', params] as const,
  auditLog: (orgId: string) => ['org', orgId, 'audit-log'] as const,
  /** Public preview: the token is never part of the key (TRD 7.4). */
  invitationPreview: () => ['invitation-preview'] as const,
};

/** Mutation keys. The access-loss handler reads the organization from them (TRD 7.9). */
export const mutationKeys = {
  updateMe: () => ['me', 'update'] as const,
  createOrg: () => ['orgs', 'create'] as const,
  updateOrg: (orgId: string) => ['org', orgId, 'update'] as const,
};

/** The organization of a key that starts with ['org', orgId]; otherwise null. */
export function orgIdOfKey(key: readonly unknown[] | undefined): string | null {
  if (key?.[0] !== 'org') return null;
  const orgId = key[1];
  return typeof orgId === 'string' ? orgId : null;
}
