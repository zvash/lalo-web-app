import type { QueryClient } from '@tanstack/react-query';
import type { MessageHit, MessageSearchPage } from './models';
import { isMessageSearchKey, queryKeys } from './query-keys';

/**
 * Search hits in the cache, and how they are forgotten (SRC-07, client view; TRD 7.9). This lives in shared/api, not in
 * features/search, because the conversation exit is part of the start of the app: importing the feature there would
 * load the whole search page with every visit.
 */

/** The cached value of a message search (TanStack's InfiniteData), written out so that model/ code can use it. */
export interface SearchPages {
  pages: MessageSearchPage[];
  pageParams: unknown[];
}

/** Drop the hits of one conversation. Unchanged pages keep their object; without such a hit, `data` itself comes back. */
export function withoutConversation(data: SearchPages, conversationId: string): SearchPages {
  const gone = (hit: MessageHit) => hit.conversationId.toLowerCase() === conversationId;
  if (!data.pages.some((page) => page.items.some(gone))) return data;
  return {
    ...data,
    pages: data.pages.map((page) =>
      page.items.some(gone) ? { ...page, items: page.items.filter((hit) => !gone(hit)) } : page,
    ),
  };
}

/** "No page yet": the results show "Searching…" for it, and a refetch loads page 1. */
const NO_PAGES: SearchPages = { pages: [], pageParams: [] };

/**
 * I left the conversation or was removed. Its hits leave every cached search at once.
 *
 * Two places are out of reach of a plain cache update:
 * - An answer on its way may bring the hits back, because the server checked my access before I left. A search on
 *   screen is invalidated, so it asks again, and TanStack aborts the request that is still running.
 * - A search without an answer shows the old results as a placeholder (K4), which TanStack keeps in the component. Such
 *   a search gets "no page yet" as data: real data replaces a placeholder at once.
 */
export function forgetConversationHits(
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
): void {
  const queryKey = queryKeys.messageSearchAll(workspaceId);
  client.setQueriesData<SearchPages>({ queryKey }, (data) =>
    data === undefined ? NO_PAGES : withoutConversation(data, conversationId),
  );
  void client.invalidateQueries({ queryKey });
}

/**
 * The socket was down, so a `conversation.left` may be lost and nobody says which hits have to go (F8 D-17, TRD 7.8.5).
 * Only the server knows: a search on screen asks again, and searches that no screen shows are removed, so Back cannot
 * show their old hits even for a moment. A search without an answer gets "no page yet", for both reasons above: only then
 * its running request, which the server may have checked too early, is aborted. Nothing waits for the answers: a search
 * may stand at the closed gate.
 */
export function recheckMessageSearches(client: QueryClient): void {
  const predicate = ({ queryKey }: { readonly queryKey: readonly unknown[] }) =>
    isMessageSearchKey(queryKey);
  client.removeQueries({ type: 'inactive', predicate });
  client.setQueriesData<SearchPages>({ type: 'active', predicate }, (data) => data ?? NO_PAGES);
  void client.invalidateQueries({ type: 'active', predicate });
}
