import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  checkConversation,
  ErrorCodes,
  isApiError,
  mutationKeys,
  queryKeys,
  shouldRetryIdempotentPost,
  shouldRetryIdempotentWrite,
  unwrap,
  unwrapModel,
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
function onAdmissionError(client: ReturnType<typeof useQueryClient>, orgId: string) {
  return (error: unknown) => {
    if (isApiError(error) && error.is(ErrorCodes.NOT_ACTIVE_MEMBERS))
      void client.invalidateQueries({ queryKey: queryKeys.membersAll(orgId) });
  };
}

/** The creator changed meanwhile (403 NOT_GROUP_CREATOR): reload the summary and the members (GRP-10). */
function onCreatorError(
  api: ReturnType<typeof useApiClient>,
  client: ReturnType<typeof useQueryClient>,
  orgId: string,
  conversationId: string,
) {
  return (error: unknown) => {
    if (!isApiError(error) || !error.is(ErrorCodes.NOT_GROUP_CREATOR)) return;
    void refreshConversation(api, client, orgId, conversationId).catch(() => undefined);
    void client.invalidateQueries({ queryKey: queryKeys.groupMembers(orgId, conversationId) });
  };
}

/**
 * GRP-01–GRP-04: POST /groups with an Idempotency-Key per action (TRD 7.3, F2 C5). The key travels in the
 * variables, so TanStack's retries send the same one; the dialog makes the attempt once per click (nextAttempt).
 */
export function useCreateGroupMutation(orgId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.createGroup(orgId),
    mutationFn: async ({ key, body }: IdempotentAttempt<CreateGroupBody>) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.POST('/v1/orgs/{orgId}/conversations/groups', {
            params: { path: { orgId }, header: { 'Idempotency-Key': key } },
            body: { name: body.name, memberIds: [...body.memberIds] },
          }),
        ),
      ),
    retry: shouldRetryIdempotentPost, // network, 408, 5xx, 409 IDEMPOTENCY_KEY_IN_USE; never 429
    retryDelay: writeRetryDelay,
    onSuccess: (group) => {
      writeConversation(client, orgId, group); // the sidebar shows it at once; the page opens it next
    },
    onError: onAdmissionError(client, orgId),
  });
}

/** GRP-05, GRP-06, GRP-11: add 1–50 people. Every member may add; the dialog warns first (Q6). */
export function useAddPeopleMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const onAdmission = onAdmissionError(client, orgId);
  return useMutation({
    mutationKey: mutationKeys.addToGroup(orgId, conversationId),
    mutationFn: async ({ key, body }: IdempotentAttempt<AddPeopleBody>) => {
      const result = await unwrapModel<AddMembersResult>(
        api.POST('/v1/orgs/{orgId}/conversations/{id}/members', {
          params: { path: { orgId, id: conversationId }, header: { 'Idempotency-Key': key } },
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
        void afterGroupChange(api, client, orgId, conversationId, toSeq(result.seq));
    },
    onError: (error) => {
      onAdmission(error);
      onCreatorError(api, client, orgId, conversationId)(error);
    },
  });
}

/**
 * GRP-07: the creator removes one person. DELETE repeats safely (TRD 7.3): after a lost 204 the retry gets
 * 404 NOT_A_GROUP_MEMBER, which means "already removed" (Q10).
 */
export function useRemoveFromGroupMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.removeFromGroup(orgId, conversationId),
    mutationFn: ({ userId }: { readonly userId: string }) =>
      unwrap(
        api.DELETE('/v1/orgs/{orgId}/conversations/{id}/members/{userId}', {
          params: { path: { orgId, id: conversationId, userId } },
        }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: () => {
      void afterGroupChange(api, client, orgId, conversationId, null);
    },
    onError: (error) => {
      if (isApiError(error) && error.is(ErrorCodes.NOT_A_GROUP_MEMBER))
        void afterGroupChange(api, client, orgId, conversationId, null);
      onCreatorError(api, client, orgId, conversationId)(error);
    },
  });
}

/**
 * GRP-09: leave. Never retried automatically (backend: @NotIdempotent; the caller loses access). The key is outside
 * the conversation prefix, so the global exit does not show "We could not find this conversation." for a manual retry
 * after a lost 204: the dialog treats that 404 as "you left" (Q10). The page runs the exit (onLeft).
 */
export function useLeaveGroupMutation(orgId: string) {
  const api = useApiClient();
  return useMutation({
    mutationKey: mutationKeys.leaveGroup(orgId),
    mutationFn: ({ conversationId }: { readonly conversationId: string }) =>
      unwrap(
        api.POST('/v1/orgs/{orgId}/conversations/{id}/leave', {
          params: { path: { orgId, id: conversationId } },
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
export function useRenameGroupMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.renameGroup(orgId, conversationId),
    mutationFn: async (name: string) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.PATCH('/v1/orgs/{orgId}/conversations/{id}', {
            params: { path: { orgId, id: conversationId } },
            body: { name },
          }),
        ),
      ),
    retry: shouldRetryIdempotentWrite, // the same name twice is a no-op (backend TRD 8.7)
    retryDelay: writeRetryDelay,
    onSuccess: (group) => {
      writeConversation(client, orgId, group);
      void catchUpTimeline(api, client, orgId, conversationId, toSeq(group.lastSeq)).catch(
        () => undefined,
      );
    },
    onError: onCreatorError(api, client, orgId, conversationId),
  });
}
