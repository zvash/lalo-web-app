import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from './query-keys';

/** Even a first page in flight can predate the change. Discard it before refreshing active views. */
export function invalidateGroupMembers(client: QueryClient, orgId: string, id: string) {
  const filter = { queryKey: queryKeys.groupMembers(orgId, id), exact: true };
  void client.cancelQueries(filter);
  void client.invalidateQueries(filter);
}
