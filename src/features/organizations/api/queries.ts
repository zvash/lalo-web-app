import { cachedWorkspaces } from '@/features/workspaces';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  writePeople,
  type Me,
  unwrapModel,
  unwrapPage,
  type ApiClient,
  type MyOrganization,
  type Organization,
} from '@/shared/api';

const PAGE_SIZE = 50;
const FIRST_PAGE: string | null = null;

/** One organization with MY role (TRD 7.4: ['org', orgId], fresh for 60 s). */
export function orgQuery(api: ApiClient, orgId: string) {
  return queryOptions({
    queryKey: queryKeys.org(orgId),
    queryFn: async ({ signal, client }) => {
      const org = await unwrapModel<Organization>(
        api.GET('/v1/orgs/{orgId}', { params: { path: { orgId } }, signal }),
      );
      // My names here are people data too (D3). ['me'] is always loaded before an organization page (SignedInGate).
      const userId = client.getQueryData<Me>(queryKeys.me())?.userId;
      if (!signal.aborted && userId !== undefined)
        for (const row of cachedWorkspaces(client))
          if (row.orgId === orgId)
            writePeople(client, row.workspaceId, [
              { userId, username: org.username, nickname: org.nickname, status: 'ACTIVE' },
            ]);
      return org;
    },
    staleTime: 60_000,
  });
}

/** My organizations in cursor pages (USR-04; TRD 7.4: ['orgs'], 60 s). */
export function orgsQuery(api: ApiClient) {
  return infiniteQueryOptions({
    queryKey: queryKeys.orgs(),
    queryFn: ({ pageParam, signal }) =>
      unwrapPage<MyOrganization>(
        api.GET('/v1/orgs', {
          params: {
            query: { limit: PAGE_SIZE, ...(pageParam === null ? {} : { cursor: pageParam }) },
          },
          signal,
        }),
      ),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined, // undefined: no next page
    staleTime: 60_000,
  });
}
