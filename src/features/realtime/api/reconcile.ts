import type { MyWorkspace } from '@/shared/api';
import type { QueryClient } from '@tanstack/react-query';
import {
  conversationOfKey,
  isConversationListKey,
  isTimelineKey,
  queryKeys,
  recheckMessageSearches,
  type ApiClient,
} from '@/shared/api';
import { reconcileTimeline } from '@/features/timeline';
import type { SessionReady } from '../model/events';
import { memberWorkspaceIds, type RemovalReason } from './dispatch';

export interface ReconcileDeps {
  readonly api: ApiClient;
  readonly client: QueryClient;
  readonly leaveWorkspace: (
    workspaceId: string,
    reason: RemovalReason,
    previous?: MyWorkspace,
  ) => void;
}

/**
 * TRD 7.8.5 steps 2–5, run on every session.ready while new events wait (the client holds them). REST is the source
 * of truth: whatever push lost while the socket was down comes back here.
 */
export function createReconciler(deps: ReconcileDeps) {
  const { api, client } = deps;

  /** Step 2 (Q5): compare workspaces; confirm a missing one over REST before leaving it. */
  async function checkWorkspaces(workspaceIds: readonly string[]): Promise<void> {
    // The refresh removes the mapping needed to clear the old organization's cache.
    const previous = client.getQueryData<MyWorkspace[]>(queryKeys.workspaces());
    const known = memberWorkspaceIds(previous);
    const listed = new Set(workspaceIds);
    const missing = known.filter((workspaceId) => !listed.has(workspaceId));
    const added = workspaceIds.some((workspaceId) => !known.includes(workspaceId));
    if (missing.length === 0 && !added) return;
    await client.refetchQueries(
      { queryKey: queryKeys.workspaces(), exact: true },
      { throwOnError: true },
    );
    void client.invalidateQueries({ queryKey: queryKeys.orgs() });
    const fresh = new Set(
      memberWorkspaceIds(client.getQueryData<{ workspaceId: string }[]>(queryKeys.workspaces())),
    );
    for (const workspaceId of missing)
      if (!fresh.has(workspaceId))
        deps.leaveWorkspace(
          workspaceId,
          null,
          previous?.find((row) => row.workspaceId === workspaceId),
        );
  }

  return async function reconcile(ready: SessionReady | null, signal: AbortSignal): Promise<void> {
    // A profile failure cannot confirm removal. Still repair the other screens.
    const profile =
      ready === null ? [] : await Promise.allSettled([checkWorkspaces(ready.workspaceIds)]);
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
      ...timelines.map((t) =>
        reconcileTimeline(api, client, t.workspaceId, t.conversationId, signal),
      ),
    ]);
    if (signal.aborted) return;
    // Step 5: everything not on screen is stale and reloads when a screen uses it.
    await client.invalidateQueries({ type: 'inactive', refetchType: 'none' });
    const failure = [...profile, ...results].find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
  };
}
