import {
  useQueryClient,
  useMutation,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import {
  queryKeys,
  mutationKeys,
  writePeople,
  personOfMember,
  markRemoved,
  replaceInPages,
  unwrap,
  unwrapModel,
  isApiError,
  ErrorCodes,
  useApiClient,
  shouldRetryIdempotentWrite,
  writeRetryDelay,
  type CursorPage,
  type Member,
  type MemberNames,
  type Organization,
  type OrgRole,
} from '@/shared/api';
import type { NamesPatch } from '../model/own-names';
// src/features/members/api/mutations.ts
type MemberPages = InfiniteData<CursorPage<Member>, string | null>;
const sameUser = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** My role may have changed (D6): load the organization detail and the lists again. */
function refreshMyRole(client: QueryClient, orgId: string): void {
  void client.invalidateQueries({ queryKey: queryKeys.org(orgId), exact: true });
  void client.invalidateQueries({ queryKey: queryKeys.me() });
  void client.invalidateQueries({ queryKey: queryKeys.membersAll(orgId) }); // details may appear or go away
}
const onForbidden = (client: QueryClient, orgId: string) => (error: unknown) => {
  if (isApiError(error) && error.is(ErrorCodes.FORBIDDEN)) refreshMyRole(client, orgId);
};

export function useUpdateOwnNamesMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.updateOwnNames(orgId),
    scope: { id: `names:${orgId}` }, // two quick saves run one after another (F2 C5)
    mutationFn: (patch: NamesPatch) =>
      unwrapModel<MemberNames>(
        api.PATCH('/v1/orgs/{orgId}/members/me', { params: { path: { orgId } }, body: patch }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onError: onForbidden(queryClient, orgId),
    onSuccess: (names) => {
      writePeople(queryClient, orgId, [{ ...names, status: 'ACTIVE' }]); // every label of mine updates (D3)
      queryClient.setQueryData<Organization>(queryKeys.org(orgId), (org) =>
        org === undefined
          ? undefined
          : { ...org, username: names.username, nickname: names.nickname },
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() }); // memberships carry my names
    },
  });
}

export interface RoleChange {
  readonly userId: string;
  readonly role: OrgRole;
}

export function useChangeRoleMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.changeRole(orgId),
    mutationFn: ({ userId, role }: RoleChange) =>
      unwrapModel<Member>(
        api.PATCH('/v1/orgs/{orgId}/members/{userId}', {
          params: { path: { orgId, userId } },
          body: { role },
        }),
      ),
    retry: shouldRetryIdempotentWrite, // the same role twice is a no-op (backend TRD 8.8)
    retryDelay: writeRetryDelay,
    onSuccess: (member) => {
      // D2: the answer holds the new state → write it; no list refetch.
      writePeople(queryClient, orgId, [personOfMember(member)]);
      queryClient.setQueriesData<MemberPages>({ queryKey: queryKeys.membersAll(orgId) }, (data) =>
        replaceInPages(data, (item) => sameUser(item.userId, member.userId), member),
      );
      // Q11: the UI never changes my own role, so my role is refreshed only after a 403 (onForbidden).
    },
    onError: onForbidden(queryClient, orgId),
  });
}

export function useRemoveMemberMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const afterRemoval = (userId: string) => {
    markRemoved(queryClient, orgId, userId); // labels elsewhere become "Removed member" (TRD 8.11)
    // D2: 204 has no body and the row moves between filters → invalidate every filter.
    void queryClient.invalidateQueries({ queryKey: queryKeys.membersAll(orgId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.memberSearchAll(orgId) }); // F8: search finds active members only
  };
  return useMutation({
    mutationKey: mutationKeys.removeMember(orgId),
    mutationFn: ({ userId }: { readonly userId: string }) =>
      unwrap(
        api.DELETE('/v1/orgs/{orgId}/members/{userId}', { params: { path: { orgId, userId } } }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (_data, { userId }) => {
      afterRemoval(userId);
    },
    onError: (error, { userId }) => {
      // Q2: after a lost 204 the retry finds no active member; someone else may also have removed them.
      if (isApiError(error) && error.is(ErrorCodes.MEMBER_NOT_FOUND)) afterRemoval(userId);
      onForbidden(queryClient, orgId)(error);
    },
  });
}

export function useLeaveOrganizationMutation(orgId: string) {
  const queryClient = useQueryClient();
  const api = useApiClient();
  return useMutation({
    mutationKey: mutationKeys.leaveOrg(orgId),
    mutationFn: () => unwrap(api.POST('/v1/orgs/{orgId}/leave', { params: { path: { orgId } } })),
    onError: onForbidden(queryClient, orgId),
    retry: false, // Q2: not idempotent; the caller runs the organization exit on success (Step 8.3)
  });
}
