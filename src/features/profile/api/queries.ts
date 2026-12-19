import { queryOptions } from '@tanstack/react-query';
import { queryKeys, unwrapModel, type LaloApiClient, type Me } from '@/shared/api';
export function meQuery(api: LaloApiClient) {
  return queryOptions({
    queryKey: queryKeys.me(),
    // `signal`: TanStack Query cancels the request when the query is cancelled (session end).
    queryFn: ({ signal }) => unwrapModel<Me>(api.GET('/v1/me', { signal })),
    staleTime: 60_000, // TRD 7.4
  });
}
