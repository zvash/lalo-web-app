import { queryOptions, type QueryClient } from '@tanstack/react-query';
import {
  type ApiClient,
  type Conversation,
  unwrapPage,
  unwrapModel,
  checkConversation,
  personName,
  queryKeys,
  writePeople,
} from '@/shared/api';
import {
  type ConversationPage,
  type ConversationListState,
  reconcile,
  mergeConversation,
  upsert,
} from '../model/conversation-list';

import { currentPage } from './departures';

const PAGE_SIZE = 50;

export async function fetchConversations(
  api: ApiClient,
  workspaceId: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<ConversationPage> {
  const page = await unwrapPage<Conversation>(
    api.GET('/v1/workspaces/{workspaceId}/conversations', {
      // Q1: no kind filter. One list for both kinds.
      params: {
        path: { workspaceId },
        query: { limit: PAGE_SIZE, ...(cursor === null ? {} : { cursor }) },
      },
      signal,
    }),
  );
  return { items: page.items.map(checkConversation), nextCursor: page.nextCursor };
}

export const peopleOf = (items: readonly Conversation[]) =>
  items.flatMap((c) => (c.otherUser === null ? [] : [personName(c.otherUser)]));

/** TRD 7.4: ['org', workspaceId, 'conversations'], kept fresh by writes; a refetch reconciles (TRD 7.5). */
export function conversationsQuery(api: ApiClient, workspaceId: string) {
  return queryOptions({
    queryKey: queryKeys.conversations(workspaceId),
    queryFn: async ({ signal, client, queryKey }) => {
      const page = await fetchConversations(api, workspaceId, null, signal);
      signal.throwIfAborted();
      writePeople(client, workspaceId, peopleOf(page.items));
      // E1: read the cached state AFTER the await, then return synchronously.
      const cached = client.getQueryData<ConversationListState>(queryKey);
      return reconcile(cached, currentPage(client, workspaceId, page, cached), Date.now());
    },
    staleTime: Infinity,
    // A move to the top must preserve unchanged objects by ID, not array index.
    structuralSharing: false,
  });
}

export function conversationQuery(api: ApiClient, workspaceId: string, conversationId: string) {
  return queryOptions({
    queryKey: queryKeys.conversation(workspaceId, conversationId),
    queryFn: async ({ signal, client, queryKey }) => {
      const conversation = checkConversation(
        await unwrapModel<Conversation>(
          api.GET('/v1/workspaces/{workspaceId}/conversations/{id}', {
            params: { path: { workspaceId, id: conversationId } },
            signal,
          }),
        ),
      );
      signal.throwIfAborted();
      writePeople(client, workspaceId, peopleOf([conversation]));
      updateConversationList(client, workspaceId, (s) => upsert(s, conversation));
      const cached = client.getQueryData<Conversation>(queryKey);
      return cached === undefined ? conversation : mergeConversation(cached, conversation);
    },
    staleTime: 30_000,
  });
}

// A partial update cannot replace the full refresh owed after a disconnect.
// setQueryData marks the query fresh, so restore any previous invalidation.
export function updateConversationList(
  client: QueryClient,
  workspaceId: string,
  update: (s: ConversationListState) => ConversationListState,
): void {
  const key = queryKeys.conversations(workspaceId);
  const query = client.getQueryCache().find({ queryKey: key, exact: true });
  const stale = query?.state.isInvalidated;
  client.setQueryData<ConversationListState>(key, (s) => s && update(s));
  if (stale) query.invalidate();
}
