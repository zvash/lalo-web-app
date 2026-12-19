import { it, expect, vi } from 'vitest';
import { mutationKeys, queryKeys } from '@/shared/api';
import { createQueryClient } from './query-client';
it('TRD 7.9: failed queries and mutations report their respective keys', async () => {
  const onError = vi.fn();
  const client = createQueryClient({ onError });
  const error = new Error();
  const fail = () => Promise.reject(error);
  const queryKey = queryKeys.org('a');
  const mutationKey = mutationKeys.updateOrg('a');
  await expect(client.query({ queryKey, queryFn: fail })).rejects.toBe(error);
  expect(onError).toHaveBeenCalledWith(error, queryKey);
  const mutation = client.getMutationCache().build(client, { mutationKey, mutationFn: fail });
  await expect(mutation.execute(undefined)).rejects.toBe(error);
  expect(onError).toHaveBeenCalledWith(error, mutationKey);
});
