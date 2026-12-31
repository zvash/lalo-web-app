import { createContext, use } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import {
  isApiError,
  ErrorCodes,
  queryKeys,
  conversationOfKey,
  forgetConversationHits,
  type Conversation,
} from '@/shared/api';
import {
  listedConversation,
  markGone,
  recordDeparture,
  restoredAfterDeparture,
  updateConversationList,
  removeConversation,
} from '@/features/conversations';
import { drafts } from '@/shared/lib/drafts';
import type { NoticeInput } from '@/shared/lib/notifications';
import { whenUnobserved } from './when-unobserved';

export interface ConversationExitDeps {
  readonly queryClient: QueryClient;
  readonly currentPath: () => string;
  readonly navigate: (to: string) => Promise<void>;
  readonly notify: (notice: NoticeInput) => void;
}

const pendingExits = new WeakMap<QueryClient, Map<string, Promise<void>>>();

const conversationInPath = (path: string) =>
  /^\/w\/[^/]+\/c\/([^/?#]+)/.exec(path)?.[1]?.toLowerCase() ?? null;

/**
 * Leave a conversation that is gone (TRD 7.9). Leave its page first (a mounted page would fetch it again), then remove
 * its entries and its list item. F5 (Q1) calls it for conversation.left; the error handler below for a 404.
 */
export async function leaveConversation(
  deps: ConversationExitDeps,
  workspaceId: string,
  conversationId: string,
  notice: NoticeInput | null,
): Promise<void> {
  const { queryClient } = deps;
  const exits = pendingExits.get(queryClient) ?? new Map<string, Promise<void>>();
  const key = `${workspaceId}:${conversationId}`;
  const pending = exits.get(key);
  if (pending) return pending;
  pendingExits.set(queryClient, exits);
  markGone(queryClient, workspaceId, conversationId); // first: no screen may ask for it again (F8 D-18)
  const detail = queryClient.getQueryData<Conversation>(
    queryKeys.conversation(workspaceId, conversationId),
  );
  const listed = listedConversation(queryClient, workspaceId, conversationId);
  // A local leave or 404 can arrive before the socket reports the exact sequence.
  if (detail?.kind === 'GROUP' || listed?.kind === 'GROUP')
    recordDeparture(
      queryClient,
      workspaceId,
      conversationId,
      Math.max(detail?.lastSeq ?? 0, listed?.lastSeq ?? 0),
      'cache',
    );

  async function cleanup() {
    if (conversationInPath(deps.currentPath()) === conversationId) {
      await deps.navigate(`/w/${workspaceId}`);
      await whenUnobserved(queryClient, queryKeys.conversation(workspaceId, conversationId));
    }
    await queryClient.cancelQueries({
      queryKey: queryKeys.conversation(workspaceId, conversationId),
    });
    queryClient.removeQueries({ queryKey: queryKeys.conversation(workspaceId, conversationId) }); // detail, timeline, members
    drafts.forget(workspaceId, conversationId); // F7: no text of mine waits for a conversation I cannot see
    forgetConversationHits(queryClient, workspaceId, conversationId); // F8 (SRC-07)
    // A REST page may have confirmed a rejoin while navigation was pending.
    const current = listedConversation(queryClient, workspaceId, conversationId);
    if (!current || !restoredAfterDeparture(queryClient, workspaceId, current))
      updateConversationList(queryClient, workspaceId, (s) =>
        removeConversation(s, conversationId),
      );
    if (notice !== null) deps.notify(notice);
  }
  const exit = cleanup().finally(() => {
    exits.delete(key);
  });
  exits.set(key, exit);
  return exit;
}

/** F6: why I am out of a group: `conversation.left` reasons (contracts/realtime) or my own leave on this device. */
export type GroupExitReason = 'left' | 'removed' | 'leftWorkspace'; // rtl-check-ignore: contract values

/**
 * F6 (Q18): leave a group with a notice that names it: "You left <group>.", "You were removed from <group>.",
 * "You are no longer in <group>.". The name is read before the cache forgets it. When nothing of the group is cached
 * any more, another path already ran the exit (my own leave and its `conversation.left` echo): no second notice.
 */
export async function exitGroup(
  deps: ConversationExitDeps,
  workspaceId: string,
  conversationId: string,
  reason: GroupExitReason,
): Promise<void> {
  const { queryClient } = deps;
  const detail = queryClient.getQueryData<Conversation>(
    queryKeys.conversation(workspaceId, conversationId),
  );
  const listed = listedConversation(queryClient, workspaceId, conversationId);
  const known =
    detail !== undefined ||
    listed !== undefined ||
    queryClient.getQueryData(queryKeys.timeline(workspaceId, conversationId)) !== undefined;
  const name = detail?.name ?? listed?.name ?? null;
  await leaveConversation(
    deps,
    workspaceId,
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
    await leaveConversation(deps, target.workspaceId, target.conversationId, {
      kind: 'error',
      key: 'errors.CONVERSATION_NOT_FOUND',
    });
  };
}

/** F6: pages reach the group exit through this context, as they reach the organization exit (F3 Q16). */
export type ExitGroup = (
  workspaceId: string,
  conversationId: string,
  reason: GroupExitReason,
) => Promise<void>;
export const GroupExitContext = createContext<ExitGroup | null>(null);
export function useGroupExit(): ExitGroup {
  const exit = use(GroupExitContext);
  if (!exit) throw new Error('Missing group exit provider');
  return exit;
}
