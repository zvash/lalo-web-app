import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ErrorCodes,
  isApiError,
  mutationKeys,
  queryKeys,
  shouldRetryIdempotentPost,
  shouldRetryIdempotentWrite,
  unwrapModel,
  useApiClient,
  writeRetryDelay,
  type Organization,
} from '@/shared/api';
import type { IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import type { CreateOrgBody, UpdateOrgPatch } from '../model/org-form';

export function useCreateOrganizationMutation() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.createOrg(),
    // The key comes from the VARIABLES: a retry calls this function again with the same object (C5).
    mutationFn: ({ key, body }: IdempotentAttempt<CreateOrgBody>) =>
      unwrapModel<Organization>(
        api.POST('/v1/orgs', { params: { header: { 'Idempotency-Key': key } }, body }),
      ),
    retry: shouldRetryIdempotentPost,
    retryDelay: writeRetryDelay,
    onSuccess: (org) => {
      queryClient.setQueryData(queryKeys.org(org.id), org); // the new page opens without a GET
      // Not awaited: the page should not wait for these refetches (C6).
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() }); // memberships changed
    },
  });
}

export function useUpdateOrganizationMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.updateOrg(orgId), // the access-loss handler reads orgId from here (Step 5.2)
    scope: { id: `org-update:${orgId}` }, // two quick saves run one after another
    mutationFn: (patch: UpdateOrgPatch) =>
      unwrapModel<Organization>(
        api.PATCH('/v1/orgs/{orgId}', { params: { path: { orgId } }, body: patch }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (org) => {
      queryClient.setQueryData(queryKeys.org(orgId), org);
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() });
    },
    onError: (error) => {
      // My role changed in the meantime (for example an Owner made me Admin): load the current role.
      if (isApiError(error) && error.is(ErrorCodes.FORBIDDEN)) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.org(orgId), exact: true });
      }
    },
  });
}
