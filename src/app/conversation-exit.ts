// src/app/conversation-exit.ts
export interface ConversationExitDeps {
  readonly queryClient: QueryClient;
  readonly currentPath: () => string;
  readonly navigate: (to: string) => Promise<void>;
  readonly notify: (notice: NoticeInput) => void;
}

const conversationInPath = (path: string) =>
  /^\/o\/[^/]+\/c\/([^/?#]+)/.exec(path)?.[1]?.toLowerCase() ?? null;

/** TRD 7.9: remove a conversation that is gone; leave its page first (a mounted page would fetch again). */
export function createConversationExit(deps: ConversationExitDeps) {
  return async (error: unknown, key: readonly unknown[] | undefined): Promise<void> => {
    if (!isApiError(error) || !error.is(ErrorCodes.CONVERSATION_NOT_FOUND)) return;
    const target = conversationOfKey(key);
    if (target === null) return;
    const { orgId, conversationId } = target;
    const { queryClient } = deps;
    if (conversationInPath(deps.currentPath()) === conversationId)
      await deps.navigate(`/o/${orgId}`);
    await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
    queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline
    queryClient.setQueryData<ConversationListState>(
      queryKeys.conversations(orgId),
      (s) => (s === undefined ? s : removeConversation(s, conversationId)), // the reducer of Step 1.1
    );
    deps.notify({ kind: 'error', key: 'errors.CONVERSATION_NOT_FOUND' });
  };
}

import type { QueryClient } from '@tanstack/react-query';
import { isApiError, ErrorCodes, queryKeys, conversationOfKey } from '@/shared/api';
import { type ConversationListState, removeConversation } from '@/features/conversations';
import type { NoticeInput } from '@/shared/lib/notifications';
