/**
 * Every TanStack Query key comes from here (TRD 7.4). Rules:
 * - Every key of workspace data starts with ['workspace', workspaceId]. One call,
 *   `queryClient.removeQueries({ queryKey: queryKeys.workspace(workspaceId) })`, removes all of it (TRD 7.9).
 * - `queryKeys.org(orgId)` is the organization detail and the prefix for its admin pages. To refetch only the detail,
 *   pass `exact: true`.
 * - Never type a key array in a component.
 */
type Params = Readonly<Record<string, string | number | boolean | null | undefined>>;

export const queryKeys = {
  /** Every filter of the member list: `members(workspaceId, filter)` starts with it. */
  membersAll: (workspaceId: string) => ['workspace', workspaceId, 'members'] as const,
  invitationsAll: (orgId: string) => ['org', orgId, 'invitations'] as const,

  me: () => ['me'] as const,
  workspaces: () => ['me', 'workspaces'] as const,
  workspace: (workspaceId: string) => ['workspace', workspaceId] as const,
  orgs: () => ['orgs'] as const,
  org: (orgId: string) => ['org', orgId] as const,
  people: (workspaceId: string) => ['workspace', workspaceId, 'people'] as const,
  members: (workspaceId: string, filter: Params = {}) =>
    ['workspace', workspaceId, 'members', filter] as const,
  invitations: (orgId: string, filter: Params = {}) =>
    ['org', orgId, 'invitations', filter] as const,
  conversations: (workspaceId: string) => ['workspace', workspaceId, 'conversations'] as const,
  conversation: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id] as const,
  timeline: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'timeline'] as const,
  groupMembers: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'members'] as const,
  /** F8: every member search and every message search of a workspace. */
  memberSearchAll: (workspaceId: string) =>
    ['workspace', workspaceId, 'search', 'members'] as const,
  messageSearchAll: (workspaceId: string) =>
    ['workspace', workspaceId, 'search', 'messages'] as const,
  memberSearch: (workspaceId: string, q: string) =>
    ['workspace', workspaceId, 'search', 'members', q] as const,
  messageSearch: (workspaceId: string, params: Params) =>
    ['workspace', workspaceId, 'search', 'messages', params] as const,
  auditLog: (orgId: string) => ['org', orgId, 'audit-log'] as const,
  /** Public preview: the token is never part of the key (TRD 7.4). */
  invitationPreview: () => ['invitation-preview'] as const,
};

/** Mutation keys. The access-loss handler reads the workspace or organization from them (TRD 7.9). */
export const mutationKeys = {
  // src/shared/api/query-keys.ts — additions to mutationKeys
  moreConversations: (workspaceId: string) =>
    ['workspace', workspaceId, 'conversations', 'more'] as const,
  openDirect: (workspaceId: string) =>
    ['workspace', workspaceId, 'conversations', 'direct'] as const,
  history: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'history'] as const,
  send: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'send'] as const,
  editMessage: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'edit'] as const,
  deleteMessage: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'delete'] as const,
  markRead: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'read'] as const,
  // F6 (TRD 7.4). Group writes on an existing group keep the conversation ID at index 3, so a 404
  // CONVERSATION_NOT_FOUND runs the conversation exit (TRD 7.9). Leave does not: its own onError turns that 404
  // into "you left" (a retry after a lost 204, Q10).
  createGroup: (workspaceId: string) =>
    ['workspace', workspaceId, 'conversations', 'group'] as const,
  addToGroup: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'members', 'add'] as const,
  removeFromGroup: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'members', 'remove'] as const,
  renameGroup: (workspaceId: string, id: string) =>
    ['workspace', workspaceId, 'conversation', id, 'rename'] as const,
  leaveGroup: (workspaceId: string) => ['workspace', workspaceId, 'groups', 'leave'] as const,

  updateOwnNames: (workspaceId: string) => ['workspace', workspaceId, 'names', 'update'] as const,
  changeRole: (workspaceId: string) => ['workspace', workspaceId, 'role', 'update'] as const,
  removeMember: (workspaceId: string) => ['workspace', workspaceId, 'member', 'remove'] as const,
  leaveOrg: (workspaceId: string) => ['workspace', workspaceId, 'leave'] as const,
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
/** The workspace of a key that starts with ['workspace', workspaceId]; otherwise null. */
export function workspaceIdOfKey(key: readonly unknown[] | undefined): string | null {
  if (key?.[0] !== 'workspace') return null;
  const workspaceId = key[1];
  return typeof workspaceId === 'string' ? workspaceId : null;
}

// src/shared/api/query-keys.ts — new helpers
/** ['workspace', workspaceId, 'conversation', id, …] → both IDs; any other key → null (TRD 7.9, Q17). */
export function conversationOfKey(
  key: readonly unknown[] | undefined,
): { readonly workspaceId: string; readonly conversationId: string } | null {
  if (key?.[0] !== 'workspace' || key[2] !== 'conversation') return null;
  const workspaceId = key[1];
  const conversationId = key[3];
  return typeof workspaceId === 'string' && typeof conversationId === 'string'
    ? { workspaceId, conversationId }
    : null;
}

/** ['workspace', workspaceId, 'conversation', id, 'timeline'] (TRD 7.4): the LRU and the beforeunload guard look for these. */
export function isTimelineKey(key: readonly unknown[]): boolean {
  return (
    key.length === 5 && key[0] === 'workspace' && key[2] === 'conversation' && key[4] === 'timeline'
  );
}

/** ['workspace', workspaceId, 'conversations'] (TRD 7.4): F5 polling and the reconciliation refetch these when on screen. */
export function isConversationListKey(key: readonly unknown[]): boolean {
  return key.length === 3 && key[0] === 'workspace' && key[2] === 'conversations';
}

/** ['workspace', workspaceId, 'search', 'messages', query] (TRD 7.4): the reconciliation checks these again (SRC-07). */
export function isMessageSearchKey(key: readonly unknown[]): boolean {
  return key[0] === 'workspace' && key[2] === 'search' && key[3] === 'messages';
}
