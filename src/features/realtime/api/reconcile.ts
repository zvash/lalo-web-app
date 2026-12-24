import type { QueryClient } from '@tanstack/react-query';
import {
  conversationOfKey,
  isConversationListKey,
  isTimelineKey,
  queryKeys,
  recheckMessageSearches,
  type LaloApiClient,
  type Me,
} from '@/shared/api';
import { reconcileTimeline } from '@/features/timeline';
import type { SessionReady } from '../model/events';
import { memberOrgIds, type RemovalReason } from './dispatch';

export interface ReconcileDeps {
  readonly api: LaloApiClient;
  readonly client: QueryClient;
  readonly leaveOrganization: (orgId: string, reason: RemovalReason) => void;
}

/**
 * TRD 7.8.5 steps 2–5, run on every session.ready while new events wait (the client holds them). REST is the source
 * of truth: whatever push lost while the socket was down comes back here.
 */
export function createReconciler(deps: ReconcileDeps) {
  const { api, client } = deps;

  /** Step 2 (Q5): compare organizations; confirm a missing one over REST before leaving it. */
  async function checkOrganizations(organizationIds: readonly string[]): Promise<void> {
    const known = memberOrgIds(client.getQueryData<Me>(queryKeys.me()));
    const listed = new Set(organizationIds);
    const missing = known.filter((orgId) => !listed.has(orgId));
    const added = organizationIds.some((orgId) => !known.includes(orgId));
    if (missing.length === 0 && !added) return;
    await client.refetchQueries({ queryKey: queryKeys.me(), exact: true }, { throwOnError: true });
    void client.invalidateQueries({ queryKey: queryKeys.orgs() });
    const fresh = new Set(memberOrgIds(client.getQueryData<Me>(queryKeys.me())));
    for (const orgId of missing) if (!fresh.has(orgId)) deps.leaveOrganization(orgId, null);
  }

  return async function reconcile(ready: SessionReady | null, signal: AbortSignal): Promise<void> {
    // A profile failure cannot confirm removal. Still repair the other screens.
    const profile =
      ready === null ? [] : await Promise.allSettled([checkOrganizations(ready.organizationIds)]);
    const cancelled = () => signal.aborted;
    if (cancelled()) return;
    recheckMessageSearches(client); // step 3b (SRC-07): a lost conversation.left leaves no hits behind
    const timelines = client
      .getQueryCache()
      .findAll({ predicate: (q) => isTimelineKey(q.queryKey) && q.getObserversCount() > 0 })
      .map((q) => conversationOfKey(q.queryKey))
      .filter((target) => target !== null);
    const lists = client
      .getQueryCache()
      .findAll({ type: 'active', predicate: (q) => isConversationListKey(q.queryKey) });
    const results = await Promise.allSettled([
      // Step 3: page 1 of every conversation list on screen; its queryFn merges (TRD 7.5 reconcile).
      ...lists.map(async (list) => {
        // An initial fetch would otherwise be reused even if its snapshot predates ready.
        if (list.state.data === undefined && list.state.fetchStatus === 'fetching')
          await list.promise;
        if (cancelled()) return;
        await client.refetchQueries(
          { type: 'active', queryKey: list.queryKey, exact: true },
          { throwOnError: true },
        );
      }),
      // Step 4: every timeline on screen.
      ...timelines.map((t) => reconcileTimeline(api, client, t.orgId, t.conversationId, signal)),
    ]);
    if (signal.aborted) return;
    // Step 5: everything not on screen is stale and reloads when a screen uses it.
    await client.invalidateQueries({ type: 'inactive', refetchType: 'none' });
    const failure = [...profile, ...results].find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
  };
}
