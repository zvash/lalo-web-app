import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { queryRetryDelay, shouldRetryQuery } from '@/shared/api';

export interface QueryClientHooks {
  /** Every failed query and mutation, with its key (TRD 7.9). */
  readonly onError?: (error: unknown, key: readonly unknown[] | undefined) => void;
}

/**
 * One QueryClient for the app (TRD section 7.4).
 *
 * - `refetchOnWindowFocus` is off: the real-time connection and the reconciliation after
 *   `session.ready` keep data fresh (TRD 7.8). Turning it on would cause a request storm
 *   every time the user switches tabs.
 * - Mutations never retry by default. Each mutation declares its own retry rule (TRD 7.7).
 * - gcTime bounds memory: data that no screen uses is dropped after 5 minutes.
 */
export function createQueryClient(hooks: QueryClientHooks = {}): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => hooks.onError?.(error, query.queryKey),
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _onMutateResult, mutation) =>
        hooks.onError?.(error, mutation.options.mutationKey),
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: shouldRetryQuery,
        retryDelay: queryRetryDelay,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
