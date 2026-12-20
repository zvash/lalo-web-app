import {
  useQueryClient,
  useMutation,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type { IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import {
  queryKeys,
  mutationKeys,
  replaceInPages,
  unwrap,
  unwrapModel,
  isApiError,
  ErrorCodes,
  useApiClient,
  shouldRetryIdempotentWrite,
  shouldRetryIdempotentPost,
  writeRetryDelay,
  type CursorPage,
  type Invitation,
  type Organization,
  type InviteRole,
  type InviteResult,
} from '@/shared/api';
function onFailure(client: QueryClient, orgId: string) {
  return (error: unknown) => {
    if (!isApiError(error)) return;
    if (error.is(ErrorCodes.FORBIDDEN))
      void client.invalidateQueries({ queryKey: queryKeys.org(orgId), exact: true });
    if (error.is(ErrorCodes.INVITATION_NOT_PENDING))
      void client.invalidateQueries({ queryKey: queryKeys.invitationsAll(orgId) });
  };
}
// src/features/invitations/api/mutations.ts
type InvitationPages = InfiniteData<CursorPage<Invitation>, string | null>;
export interface InviteBody {
  readonly emails: readonly string[];
  readonly role: InviteRole;
}

export function useInviteMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.invite(orgId),
    // The key comes from the VARIABLES: a retry sends the same one (F2 C5).
    mutationFn: ({ key, body }: IdempotentAttempt<InviteBody>) =>
      unwrapModel<InviteResult>(
        api.POST('/v1/orgs/{orgId}/invitations', {
          params: { path: { orgId }, header: { 'Idempotency-Key': key } },
          body: { emails: [...body.emails], role: body.role },
        }),
      ),
    retry: shouldRetryIdempotentPost,
    retryDelay: writeRetryDelay,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invitationsAll(orgId) }); // D2: new rows at the top
    },
    onError: onFailure(queryClient, orgId),
  });
}

export function useResendInvitationMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.resendInvitation(orgId),
    mutationFn: ({ key, body }: IdempotentAttempt<{ readonly id: string }>) =>
      unwrapModel<Invitation>(
        api.POST('/v1/orgs/{orgId}/invitations/{id}/resend', {
          params: { path: { orgId, id: body.id }, header: { 'Idempotency-Key': key } },
        }),
      ),
    retry: shouldRetryIdempotentPost, // never 429: the cooldown is shown (Q14)
    retryDelay: writeRetryDelay,
    onError: onFailure(queryClient, orgId),
    onSuccess: (invitation) => {
      // D2: the answer holds the new expiry and lastSentAt → write it into every loaded page.
      queryClient.setQueriesData<InvitationPages>(
        { queryKey: queryKeys.invitationsAll(orgId) },
        (data) => replaceInPages(data, (item) => item.id === invitation.id, invitation),
      );
    },
  });
}

export function useRevokeInvitationMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: queryKeys.invitationsAll(orgId) });
  return useMutation({
    mutationKey: mutationKeys.revokeInvitation(orgId),
    mutationFn: ({ id }: { readonly id: string }) =>
      unwrap(api.DELETE('/v1/orgs/{orgId}/invitations/{id}', { params: { path: { orgId, id } } })),
    retry: shouldRetryIdempotentWrite, // a repeated revoke is a 204
    retryDelay: writeRetryDelay,
    onSuccess: refresh, // D2: 204, and the row leaves the Pending list
    onError: onFailure(queryClient, orgId),
  });
}

// src/features/invitations/api/mutations.ts — addition
/** The token stays in this closure: mutation variables appear in the devtools and the mutation cache (D9). */
export function useAcceptInvitationMutation(token: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.acceptInvitation(),
    mutationFn: (body: { readonly username?: string }) =>
      unwrapModel<Organization>(
        api.POST('/v1/invitations/{token}/accept', {
          params: { path: { token } },
          body,
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
        }),
      ),
    retry: shouldRetryIdempotentWrite, // Q2: the same account gets the same 200 again
    retryDelay: writeRetryDelay,
    onSuccess: (org) => {
      queryClient.setQueryData(queryKeys.org(org.id), org); // the organization opens without a GET
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() }); // a new membership
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
    },
  });
}
