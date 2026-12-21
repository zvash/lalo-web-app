import { infiniteQueryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  unwrapPage,
  writePeople,
  personOfGroupMember,
  type GroupMember,
  type LaloApiClient,
} from '@/shared/api';

/** backend TRD 9.2: 1–100 rows per page, ordered by user ID; a group has at most 100 members by default. */
const PAGE_SIZE = 100;
const FIRST_PAGE: string | null = null;

/**
 * GRP-15: the group members with the creator's role (TRD 7.4: ['org', orgId, 'conversation', id, 'members'], 30 s).
 * A read-mostly list: pages with "Show more", not virtualized (TRD 8.7). Every page updates the people entry (TRD 8.11).
 * The key sits under the conversation, so the conversation exit removes it too (TRD 7.9).
 */
export function groupMembersQuery(api: LaloApiClient, orgId: string, conversationId: string) {
  return infiniteQueryOptions({
    queryKey: queryKeys.groupMembers(orgId, conversationId),
    queryFn: async ({ pageParam, signal, client }) => {
      const page = await unwrapPage<GroupMember>(
        api.GET('/v1/orgs/{orgId}/conversations/{id}/members', {
          params: {
            path: { orgId, id: conversationId },
            query: { limit: PAGE_SIZE, ...(pageParam === null ? {} : { cursor: pageParam }) },
          },
          signal,
        }),
      );
      if (!signal.aborted) writePeople(client, orgId, page.items.map(personOfGroupMember));
      return page;
    },
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
