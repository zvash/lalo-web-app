import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  unwrapModel,
  unwrapPage,
  type LaloApiClient,
  type MyOrganization,
  type Organization,
} from '@/shared/api';

const PAGE_SIZE = 50;
const FIRST_PAGE: string | null = null;

/** One organization with MY role (TRD 7.4: ['org', orgId], fresh for 60 s). */
export function orgQuery(api: LaloApiClient, orgId: string) {
  return queryOptions({
    queryKey: queryKeys.org(orgId),
    queryFn: ({ signal }) =>
      unwrapModel<Organization>(
        api.GET('/v1/orgs/{orgId}', { params: { path: { orgId } }, signal }),
      ),
    staleTime: 60_000,
  });
}

/** My organizations in cursor pages (USR-04; TRD 7.4: ['orgs'], 60 s). */
export function orgsQuery(api: LaloApiClient) {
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
