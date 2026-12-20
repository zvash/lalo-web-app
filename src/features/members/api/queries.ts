import { infiniteQueryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  writePeople,
  personOfMember,
  unwrapPage,
  type MemberStatus,
  type Member,
  type LaloApiClient,
} from '@/shared/api';
// src/features/members/api/queries.ts
const PAGE_SIZE = 50;
const FIRST_PAGE: string | null = null;

/** `{}` means "the server's default" (Members: ACTIVE; Owners and Admins: all statuses). */
export type MemberFilter = Readonly<{ status?: MemberStatus }>;

export function membersQuery(api: LaloApiClient, orgId: string, filter: MemberFilter) {
  return infiniteQueryOptions({
    queryKey: queryKeys.members(orgId, filter),
    queryFn: async ({ pageParam, signal, client }) => {
      const page = await unwrapPage<Member>(
        api.GET('/v1/orgs/{orgId}/members', {
          params: {
            path: { orgId },
            query: {
              limit: PAGE_SIZE,
              ...(pageParam === null ? {} : { cursor: pageParam }),
              ...(filter.status === undefined ? {} : { status: filter.status }),
            },
          },
          signal,
        }),
      );
      if (!signal.aborted) writePeople(client, orgId, page.items.map(personOfMember)); // D3
      return page;
    },
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
