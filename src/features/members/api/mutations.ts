import { useWorkspaceMutation, type WorkspaceVariables } from '@/shared/api';
import { useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import {
  queryKeys,
  mutationKeys,
  writePeople,
  personOfMember,
  markRemoved,
  replaceInPages,
  unwrap,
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
import { organizationKeyForWorkspace } from '@/features/workspaces';
import type { NamesPatch } from '../model/own-names';
// src/features/members/api/mutations.ts
type MemberPages = InfiniteData<CursorPage<Member>, string | null>;
const sameUser = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** My role may have changed (D6): load the organization detail and the lists again. */
function refreshMyRole(client: QueryClient, workspaceId: string): void {
  const key = organizationKeyForWorkspace(client, workspaceId);
  if (key) void client.invalidateQueries({ queryKey: key, exact: true });
  void client.invalidateQueries({ queryKey: queryKeys.me() });
  void client.invalidateQueries({ queryKey: queryKeys.membersAll(workspaceId) }); // details may appear or go away
}
const onForbidden = (client: QueryClient, workspaceId: string) => (error: unknown) => {
  if (isApiError(error) && error.is(ErrorCodes.FORBIDDEN)) refreshMyRole(client, workspaceId);
};

export function useUpdateOwnNamesMutation(workspaceId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.updateOwnNames(workspaceId),
    scope: { id: `names:${workspaceId}` }, // two quick saves run one after another (F2 C5)
    mutationFn: ({ workspaceId, input: patch }: WorkspaceVariables<NamesPatch>) =>
      unwrap<MemberNames>(
        api.PATCH('/v1/workspaces/{workspaceId}/members/me', {
          params: { path: { workspaceId } },
          body: patch,
        }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onError: onForbidden(queryClient, workspaceId),
    onSuccess: (names) => {
      writePeople(queryClient, workspaceId, [{ ...names, status: 'ACTIVE' }]); // every label of mine updates (D3)
      const key = organizationKeyForWorkspace(queryClient, workspaceId);
      if (key)
        queryClient.setQueryData<Organization>(key, (org) =>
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

export function useChangeRoleMutation(workspaceId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.changeRole(workspaceId),
    mutationFn: ({ workspaceId, input: { userId, role } }: WorkspaceVariables<RoleChange>) =>
      unwrap<Member>(
        api.PATCH('/v1/workspaces/{workspaceId}/members/{userId}', {
          params: { path: { workspaceId, userId } },
          body: { role },
        }),
      ),
    retry: shouldRetryIdempotentWrite, // the same role twice is a no-op (backend TRD 8.8)
    retryDelay: writeRetryDelay,
    onSuccess: (member) => {
      // D2: the answer holds the new state → write it; no list refetch.
      writePeople(queryClient, workspaceId, [personOfMember(member)]);
      queryClient.setQueriesData<MemberPages>(
        { queryKey: queryKeys.membersAll(workspaceId) },
        (data) => replaceInPages(data, (item) => sameUser(item.userId, member.userId), member),
      );
      // Q11: the UI never changes my own role, so my role is refreshed only after a 403 (onForbidden).
    },
    onError: onForbidden(queryClient, workspaceId),
  });
}

export function useRemoveMemberMutation(workspaceId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const afterRemoval = (userId: string) => {
    markRemoved(queryClient, workspaceId, userId); // labels elsewhere become "Removed member" (TRD 8.11)
    // D2: 204 has no body and the row moves between filters → invalidate every filter.
    void queryClient.invalidateQueries({ queryKey: queryKeys.membersAll(workspaceId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.memberSearchAll(workspaceId) }); // F8: search finds active members only
  };
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.removeMember(workspaceId),
    mutationFn: ({
      workspaceId,
      input: { userId },
    }: WorkspaceVariables<{ readonly userId: string }>) =>
      unwrap(
        api.DELETE('/v1/workspaces/{workspaceId}/members/{userId}', {
          params: { path: { workspaceId, userId } },
        }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (_data, { input: { userId } }) => {
      afterRemoval(userId);
    },
    onError: (error, { input: { userId } }) => {
      // Q2: after a lost 204 the retry finds no active member; someone else may also have removed them.
      if (isApiError(error) && error.is(ErrorCodes.MEMBER_NOT_FOUND)) afterRemoval(userId);
      onForbidden(queryClient, workspaceId)(error);
    },
  });
}

export function useLeaveOrganizationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  const api = useApiClient();
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.leaveOrg(workspaceId),
    mutationFn: ({ workspaceId }) =>
      unwrap(api.POST('/v1/workspaces/{workspaceId}/leave', { params: { path: { workspaceId } } })),
    onError: onForbidden(queryClient, workspaceId),
    retry: false, // Q2: not idempotent; the caller runs the organization exit on success (Step 8.3)
  });
}
