import { infiniteQueryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  unwrapPage,
  type Invitation,
  type InvitationStatus,
  type LaloApiClient,
} from '@/shared/api';
const FIRST_PAGE: string | null = null;
const PAGE_SIZE = 50;
// src/features/invitations/api/queries.ts
export type InvitationFilter = Readonly<{ status?: InvitationStatus }>;

export function invitationsQuery(api: LaloApiClient, orgId: string, filter: InvitationFilter) {
  return infiniteQueryOptions({
    queryKey: queryKeys.invitations(orgId, filter),
    queryFn: ({ pageParam, signal }) =>
      unwrapPage<Invitation>(
        api.GET('/v1/orgs/{orgId}/invitations', {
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
      ),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
