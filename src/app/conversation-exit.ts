import { createContext, use } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import {
  isApiError,
  ErrorCodes,
  queryKeys,
  conversationOfKey,
  type Conversation,
} from '@/shared/api';
import {
  listedConversation,
  updateConversationList,
  removeConversation,
} from '@/features/conversations';
import type { NoticeInput } from '@/shared/lib/notifications';

export interface ConversationExitDeps {
  readonly queryClient: QueryClient;
  readonly currentPath: () => string;
  readonly navigate: (to: string) => Promise<void>;
  readonly notify: (notice: NoticeInput) => void;
}

const conversationInPath = (path: string) =>
  /^\/o\/[^/]+\/c\/([^/?#]+)/.exec(path)?.[1]?.toLowerCase() ?? null;

/**
 * Leave a conversation that is gone (TRD 7.9). Leave its page first (a mounted page would fetch it again), then remove
 * its entries and its list item. F5 (Q1) calls it for conversation.left; the error handler below for a 404.
 */
export async function leaveConversation(
  deps: ConversationExitDeps,
  orgId: string,
  conversationId: string,
  notice: NoticeInput | null,
): Promise<void> {
  const { queryClient } = deps;
  if (conversationInPath(deps.currentPath()) === conversationId) await deps.navigate(`/o/${orgId}`);
  await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
  queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline, members
  updateConversationList(queryClient, orgId, (s) => removeConversation(s, conversationId));
  if (notice !== null) deps.notify(notice);
}

/** F6: why I am out of a group: `conversation.left` reasons (contracts/realtime) or my own leave on this device. */
export type GroupExitReason = 'left' | 'removed' | 'leftOrganization'; // rtl-check-ignore: contract values

/**
 * F6 (Q18): leave a group with a notice that names it: "You left <group>.", "You were removed from <group>.",
 * "You are no longer in <group>.". The name is read before the cache forgets it. When nothing of the group is cached
 * any more, another path already ran the exit (my own leave and its `conversation.left` echo): no second notice.
 */
export async function exitGroup(
  deps: ConversationExitDeps,
  orgId: string,
  conversationId: string,
  reason: GroupExitReason,
): Promise<void> {
  const { queryClient } = deps;
  const detail = queryClient.getQueryData<Conversation>(
    queryKeys.conversation(orgId, conversationId),
  );
  const listed = listedConversation(queryClient, orgId, conversationId);
  const known =
    detail !== undefined ||
    listed !== undefined ||
    queryClient.getQueryData(queryKeys.timeline(orgId, conversationId)) !== undefined;
  const name = detail?.name ?? listed?.name ?? null;
  await leaveConversation(
    deps,
    orgId,
    conversationId,
    known ? groupExitNotice(reason, name) : null,
  );
}

export function groupExitNotice(reason: GroupExitReason, name: string | null): NoticeInput {
  if (name === null) return { kind: 'info', key: 'conversations.left' };
  const key =
    reason === 'left' // rtl-check-ignore: a contract value
      ? 'conversations.leftGroup'
      : reason === 'removed'
        ? 'conversations.removedFromGroup'
        : 'conversations.noLongerInGroup';
  return { kind: 'info', key, values: { name } };
}

/** TRD 7.9: the QueryCache / MutationCache error handler for CONVERSATION_NOT_FOUND (F4 Q17). */
export function createConversationExit(deps: ConversationExitDeps) {
  return async (error: unknown, key: readonly unknown[] | undefined): Promise<void> => {
    if (!isApiError(error) || !error.is(ErrorCodes.CONVERSATION_NOT_FOUND)) return;
    const target = conversationOfKey(key);
    if (target === null) return;
    await leaveConversation(deps, target.orgId, target.conversationId, {
      kind: 'error',
      key: 'errors.CONVERSATION_NOT_FOUND',
    });
  };
}

/** F6: pages reach the group exit through this context, as they reach the organization exit (F3 Q16). */
export type ExitGroup = (
  orgId: string,
  conversationId: string,
  reason: GroupExitReason,
) => Promise<void>;
export const GroupExitContext = createContext<ExitGroup | null>(null);
export function useGroupExit(): ExitGroup {
  const exit = use(GroupExitContext);
  if (!exit) throw new Error('Missing group exit provider');
  return exit;
}
