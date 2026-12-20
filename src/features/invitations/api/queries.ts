import { queryOptions, infiniteQueryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  unwrapPage,
  unwrapModel,
  type InvitationPreview,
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

// src/features/invitations/api/queries.ts — addition
/** TRD 10.5 step 4. The key is a constant: the token never enters a key (D9). The client drops Authorization. */
export function invitationPreviewQuery(api: LaloApiClient, token: string) {
  return queryOptions({
    queryKey: queryKeys.invitationPreview(),
    queryFn: ({ signal }) =>
      unwrapModel<InvitationPreview>(
        api.GET('/v1/invitations/{token}', {
          params: { path: { token } },
          cache: 'no-store', // no copy in the HTTP cache
          referrerPolicy: 'no-referrer', // already the page policy; kept here on purpose
          signal,
        }),
      ),
    staleTime: 0,
    refetchOnWindowFocus: false,
    gcTime: 0, // dropped as soon as the page closes
  });
}
