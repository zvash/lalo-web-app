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
  /** Every filter of the member list: `members(orgId, filter)` starts with it. */
  membersAll: (orgId: string) => ['org', orgId, 'members'] as const,
  invitationsAll: (orgId: string) => ['org', orgId, 'invitations'] as const,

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
  /** F8: every member search and every message search of an organization. */
  memberSearchAll: (orgId: string) => ['org', orgId, 'search', 'members'] as const,
  messageSearchAll: (orgId: string) => ['org', orgId, 'search', 'messages'] as const,
  memberSearch: (orgId: string, q: string) => ['org', orgId, 'search', 'members', q] as const,
  messageSearch: (orgId: string, params: Params) =>
    ['org', orgId, 'search', 'messages', params] as const,
  auditLog: (orgId: string) => ['org', orgId, 'audit-log'] as const,
  /** Public preview: the token is never part of the key (TRD 7.4). */
  invitationPreview: () => ['invitation-preview'] as const,
};

/** Mutation keys. The access-loss handler reads the organization from them (TRD 7.9). */
export const mutationKeys = {
  // src/shared/api/query-keys.ts — additions to mutationKeys
  moreConversations: (orgId: string) => ['org', orgId, 'conversations', 'more'] as const,
  openDirect: (orgId: string) => ['org', orgId, 'conversations', 'direct'] as const,
  history: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'history'] as const,
  send: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'send'] as const,
  editMessage: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'edit'] as const,
  deleteMessage: (orgId: string, id: string) =>
    ['org', orgId, 'conversation', id, 'delete'] as const,
  markRead: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'read'] as const,
  // F6 (TRD 7.4). Group writes on an existing group keep the conversation ID at index 3, so a 404
  // CONVERSATION_NOT_FOUND runs the conversation exit (TRD 7.9). Leave does not: its own onError turns that 404
  // into "you left" (a retry after a lost 204, Q10).
  createGroup: (orgId: string) => ['org', orgId, 'conversations', 'group'] as const,
  addToGroup: (orgId: string, id: string) =>
    ['org', orgId, 'conversation', id, 'members', 'add'] as const,
  removeFromGroup: (orgId: string, id: string) =>
    ['org', orgId, 'conversation', id, 'members', 'remove'] as const,
  renameGroup: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'rename'] as const,
  leaveGroup: (orgId: string) => ['org', orgId, 'groups', 'leave'] as const,

  updateOwnNames: (orgId: string) => ['org', orgId, 'names', 'update'] as const,
  changeRole: (orgId: string) => ['org', orgId, 'role', 'update'] as const,
  removeMember: (orgId: string) => ['org', orgId, 'member', 'remove'] as const,
  leaveOrg: (orgId: string) => ['org', orgId, 'leave'] as const,
  invite: (orgId: string) => ['org', orgId, 'invitations', 'create'] as const,
  resendInvitation: (orgId: string) => ['org', orgId, 'invitations', 'resend'] as const,
  revokeInvitation: (orgId: string) => ['org', orgId, 'invitations', 'revoke'] as const,
  /** Not an organization key (the person is not a member yet) and never the token (TRD 7.4, D9). */
  acceptInvitation: () => ['invitation', 'accept'] as const,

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

// src/shared/api/query-keys.ts — new helpers
/** ['org', orgId, 'conversation', id, …] → both IDs; any other key → null (TRD 7.9, Q17). */
export function conversationOfKey(
  key: readonly unknown[] | undefined,
): { readonly orgId: string; readonly conversationId: string } | null {
  if (key?.[0] !== 'org' || key[2] !== 'conversation') return null;
  const orgId = key[1];
  const conversationId = key[3];
  return typeof orgId === 'string' && typeof conversationId === 'string'
    ? { orgId, conversationId }
    : null;
}

/** ['org', orgId, 'conversation', id, 'timeline'] (TRD 7.4): the LRU and the beforeunload guard look for these. */
export function isTimelineKey(key: readonly unknown[]): boolean {
  return key.length === 5 && key[0] === 'org' && key[2] === 'conversation' && key[4] === 'timeline';
}

/** ['org', orgId, 'conversations'] (TRD 7.4): F5 polling and the reconciliation refetch these when on screen. */
export function isConversationListKey(key: readonly unknown[]): boolean {
  return key.length === 3 && key[0] === 'org' && key[2] === 'conversations';
}

/** ['org', orgId, 'search', 'messages', query] (TRD 7.4): the reconciliation checks these again (SRC-07). */
export function isMessageSearchKey(key: readonly unknown[]): boolean {
  return key[0] === 'org' && key[2] === 'search' && key[3] === 'messages';
}
