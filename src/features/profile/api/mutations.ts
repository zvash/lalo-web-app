import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  mutationKeys,
  queryKeys,
  shouldRetryIdempotentWrite,
  unwrapModel,
  useApiClient,
  writeRetryDelay,
  type Me,
} from '@/shared/api';
import type { MePatch } from '../model/profile-form';
export function useUpdateMeMutation() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.updateMe(),
    // Two quick saves run one after another, so their answers arrive in order (C5).
    scope: { id: 'me' },
    mutationFn: (patch: MePatch) => unwrapModel<Me>(api.PATCH('/v1/me', { body: patch })),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (me) => {
      queryClient.setQueryData(queryKeys.me(), me); // PATCH returns the whole profile (backend TRD 9.2)
    },
  });
}
