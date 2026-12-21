import type { QueryClient } from '@tanstack/react-query';
import { isApiError, ErrorCodes, queryKeys, conversationOfKey } from '@/shared/api';
import { type ConversationListState, removeConversation } from '@/features/conversations';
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
  queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline
  queryClient.setQueryData<ConversationListState>(
    queryKeys.conversations(orgId),
    (s) => (s === undefined ? s : removeConversation(s, conversationId)), // the reducer of Step 1.1
  );
  if (notice !== null) deps.notify(notice);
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
