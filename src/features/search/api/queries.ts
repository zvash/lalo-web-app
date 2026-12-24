import { infiniteQueryOptions } from '@tanstack/react-query';
import {
  checkMessage,
  queryKeys,
  throughSearchGate,
  unwrapModel,
  writePeople,
  type LaloApiClient,
  type MessageSearchPage,
} from '@/shared/api';
import type { SearchQuery } from '../model/search-state';

const PAGE_SIZE = 20;
const FIRST_PAGE: string | null = null;

/**
 * SRC-02…SRC-05: message search with cursor pages. The key holds every parameter, so each search has its own entry and
 * Back shows the old one from the cache. The answer is a snapshot: real-time events do not change it (F8 Q11), only
 * lost access does (message-hits.ts).
 */
export function messageSearchQuery(api: LaloApiClient, orgId: string, query: SearchQuery) {
  return infiniteQueryOptions({
    queryKey: queryKeys.messageSearch(orgId, query),
    queryFn: ({ pageParam, signal, client }) =>
      throughSearchGate(signal, async () => {
        const page = await unwrapModel<MessageSearchPage>(
          api.GET('/v1/orgs/{orgId}/search/messages', {
            params: {
              path: { orgId },
              query: {
                ...query,
                limit: PAGE_SIZE,
                ...(pageParam === null ? {} : { cursor: pageParam }),
              },
            },
            signal,
          }),
        );
        signal.throwIfAborted();
        page.items.forEach(checkMessage); // FE-ADR-010: `seq` goes into a URL and back
        writePeople(client, orgId, page.people);
        return page;
      }),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000, // F8 Q10: Back from a result must not cost one of 30 searches per page
  });
}
