import { useWorkspaceMutation, type WorkspaceVariables } from '@/shared/api';
import { useQueryClient } from '@tanstack/react-query';
import {
  checkConversation,
  ErrorCodes,
  isApiError,
  mutationKeys,
  invalidateGroupMembers,
  queryKeys,
  shouldRetryIdempotentPost,
  shouldRetryIdempotentWrite,
  unwrap,
  useApiClient,
  writeRetryDelay,
  type AddMembersResult,
  type Conversation,
} from '@/shared/api';
import type { IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { toSeq } from '@/shared/lib/seq';
import { refreshConversation, writeConversation } from '@/features/conversations';
import { catchUpTimeline } from '@/features/timeline';
import { afterGroupChange } from './after-change';

export interface CreateGroupBody {
  readonly name: string;
  readonly memberIds: readonly string[];
}
export interface AddPeopleBody {
  readonly userIds: readonly string[];
}

/** The people picker's source may hold someone who left meanwhile (422 NOT_ACTIVE_MEMBERS): reload it. */
function onAdmissionError(client: ReturnType<typeof useQueryClient>, workspaceId: string) {
  return (error: unknown) => {
    if (isApiError(error) && error.is(ErrorCodes.NOT_ACTIVE_MEMBERS))
      void client.invalidateQueries({ queryKey: queryKeys.membersAll(workspaceId) });
  };
}

/** The creator changed meanwhile (403 NOT_GROUP_CREATOR): reload the summary and the members (GRP-10). */
function onCreatorError(
  api: ReturnType<typeof useApiClient>,
  client: ReturnType<typeof useQueryClient>,
  workspaceId: string,
  conversationId: string,
) {
  return (error: unknown) => {
    if (!isApiError(error) || !error.is(ErrorCodes.NOT_GROUP_CREATOR)) return;
    void refreshConversation(api, client, workspaceId, conversationId).catch(() => undefined);
    invalidateGroupMembers(client, workspaceId, conversationId);
  };
}

/**
 * GRP-01–GRP-04: POST /groups with an Idempotency-Key per action (TRD 7.3, F2 C5). The key travels in the
 * variables, so TanStack's retries send the same one; the dialog makes the attempt once per click (nextAttempt).
 */
export function useCreateGroupMutation(workspaceId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.createGroup(workspaceId),
    mutationFn: async ({
      workspaceId,
      input: { key, body },
    }: WorkspaceVariables<IdempotentAttempt<CreateGroupBody>>) =>
      checkConversation(
        await unwrap<Conversation>(
          api.POST('/v1/workspaces/{workspaceId}/conversations/groups', {
            params: { path: { workspaceId }, header: { 'Idempotency-Key': key } },
            body: { name: body.name, memberIds: [...body.memberIds] },
          }),
        ),
      ),
    retry: shouldRetryIdempotentPost, // network, 408, 5xx, 409 IDEMPOTENCY_KEY_IN_USE; never 429
    retryDelay: writeRetryDelay,
    onSuccess: (group) => {
      writeConversation(client, workspaceId, group); // the sidebar shows it at once; the page opens it next
    },
    onError: onAdmissionError(client, workspaceId),
  });
}

/** GRP-05, GRP-06, GRP-11: add 1–50 people. Every member may add; the dialog warns first (Q6). */
export function useAddPeopleMutation(workspaceId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const onAdmission = onAdmissionError(client, workspaceId);
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.addToGroup(workspaceId, conversationId),
    mutationFn: async ({
      workspaceId,
      input: { key, body },
    }: WorkspaceVariables<IdempotentAttempt<AddPeopleBody>>) => {
      const result = await unwrap<AddMembersResult>(
        api.POST('/v1/workspaces/{workspaceId}/conversations/{id}/members', {
          params: { path: { workspaceId, id: conversationId }, header: { 'Idempotency-Key': key } },
          body: { userIds: [...body.userIds] },
        }),
      );
      if (result.seq !== null) toSeq(result.seq); // FE-ADR-010 at the boundary
      return result;
    },
    retry: shouldRetryIdempotentPost,
    retryDelay: writeRetryDelay,
    onSuccess: (result) => {
      // Nobody new (seq null): nothing changed on the server (backend TRD 8.6 step 4.5).
      if (result.seq !== null)
        void afterGroupChange(api, client, workspaceId, conversationId, toSeq(result.seq));
    },
    onError: (error) => {
      onAdmission(error);
      onCreatorError(api, client, workspaceId, conversationId)(error);
    },
  });
}

/**
 * GRP-07: the creator removes one person. DELETE repeats safely (TRD 7.3): after a lost 204 the retry gets
 * 404 NOT_A_GROUP_MEMBER, which means "already removed" (Q10).
 */
export function useRemoveFromGroupMutation(workspaceId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.removeFromGroup(workspaceId, conversationId),
    mutationFn: ({
      workspaceId,
      input: { userId },
    }: WorkspaceVariables<{ readonly userId: string }>) =>
      unwrap(
        api.DELETE('/v1/workspaces/{workspaceId}/conversations/{id}/members/{userId}', {
          params: { path: { workspaceId, id: conversationId, userId } },
        }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: () => {
      void afterGroupChange(api, client, workspaceId, conversationId, null);
    },
    onError: (error) => {
      if (isApiError(error) && error.is(ErrorCodes.NOT_A_GROUP_MEMBER))
        void afterGroupChange(api, client, workspaceId, conversationId, null);
      onCreatorError(api, client, workspaceId, conversationId)(error);
    },
  });
}

/**
 * GRP-09: leave. Never retried automatically (backend: @NotIdempotent; the caller loses access). The key is outside
 * the conversation prefix, so the global exit does not show "We could not find this conversation." for a manual retry
 * after a lost 204: the dialog treats that 404 as "you left" (Q10). The page runs the exit (onLeft).
 */
export function useLeaveGroupMutation(workspaceId: string) {
  const api = useApiClient();
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.leaveGroup(workspaceId),
    mutationFn: ({
      workspaceId,
      input: { conversationId },
    }: WorkspaceVariables<{ readonly conversationId: string }>) =>
      unwrap(
        api.POST('/v1/workspaces/{workspaceId}/conversations/{id}/leave', {
          params: { path: { workspaceId, id: conversationId } },
        }),
      ),
    retry: false,
  });
}

/** True when a leave failed only because I am already out (a retry after a lost 204, or another device). */
export function isAlreadyLeft(error: unknown): boolean {
  return isApiError(error) && error.is(ErrorCodes.CONVERSATION_NOT_FOUND);
}

/** GRP-19: the creator renames. The answer is the summary (also for an unchanged name, backend TRD 9.2). */
export function useRenameGroupMutation(workspaceId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.renameGroup(workspaceId, conversationId),
    mutationFn: async ({ workspaceId, input: name }: WorkspaceVariables<string>) =>
      checkConversation(
        await unwrap<Conversation>(
          api.PATCH('/v1/workspaces/{workspaceId}/conversations/{id}', {
            params: { path: { workspaceId, id: conversationId } },
            body: { name },
          }),
        ),
      ),
    retry: shouldRetryIdempotentWrite, // the same name twice is a no-op (backend TRD 8.7)
    retryDelay: writeRetryDelay,
    onSuccess: (group) => {
      writeConversation(client, workspaceId, group);
      void catchUpTimeline(api, client, workspaceId, conversationId, toSeq(group.lastSeq)).catch(
        () => undefined,
      );
    },
    onError: onCreatorError(api, client, workspaceId, conversationId),
  });
}
