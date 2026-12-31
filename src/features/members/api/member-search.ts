import { queryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  throughSearchGate,
  unwrapModel,
  writePeople,
  type ApiClient,
  type CursorPage,
  type MemberHit,
} from '@/shared/api';
import { MEMBER_HITS, personOfHit } from '../model/member-search';

/**
 * SRC-01: active members whose username, nickname or email starts with `q`, best match first; the server also accepts
 * small spelling errors in nicknames (SRC-08). `email` is there only for Owners and Admins (ORG-07). `signal` aborts the
 * request when nobody waits for this text any more (K2).
 */
export function memberSearchQuery(api: ApiClient, workspaceId: string, q: string) {
  return queryOptions({
    queryKey: queryKeys.memberSearch(workspaceId, q),
    queryFn: ({ signal, client }) =>
      throughSearchGate(signal, async () => {
        const { items } = await unwrapModel<CursorPage<MemberHit>>(
          api.GET('/v1/workspaces/{workspaceId}/search/members', {
            params: { path: { workspaceId }, query: { q, limit: MEMBER_HITS } },
            signal,
          }),
        );
        signal.throwIfAborted();
        writePeople(client, workspaceId, items.map(personOfHit)); // D3: rows read the newest names from there
        return items;
      }),
    staleTime: 30_000, // TRD 7.4
  });
}
