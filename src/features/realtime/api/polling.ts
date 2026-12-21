import type { QueryClient } from '@tanstack/react-query';
import { isConversationListKey, isTimelineKey } from '@/shared/api';
import type { ConnectionSnapshot } from '../model/connection-state';
import type { Clock, TimerHandle } from '../transport/ports';

/** TRD 7.8.5: every 30 s, but only after 30 s without a live connection. */
export const POLL_INTERVAL_MS = 30_000;

export interface SnapshotSource {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ConnectionSnapshot;
}

/**
 * Fallback polling (TRD 7.8.5, Q17): while the connection is down (for example, 503 on tickets during a Valkey outage),
 * refetch the conversation lists and timelines on screen every 30 s. Their queryFns merge (F4 Q3, TRD 7.5).
 * Offline: no polling (requests would fail; TanStack Query would pause them anyway).
 */
export function startPolling(
  client: QueryClient,
  source: SnapshotSource,
  clock: Clock,
): () => void {
  let timer: TimerHandle | null = null;
  const poll = () => {
    void client.refetchQueries({
      type: 'active',
      predicate: (q) => isConversationListKey(q.queryKey) || isTimelineKey(q.queryKey),
    });
  };
  const update = () => {
    const { status, downSince } = source.getSnapshot();
    const down = downSince !== null && (status === 'connecting' || status === 'reconnecting');
    if (down && timer === null) timer = clock.setInterval(poll, POLL_INTERVAL_MS);
    if (!down && timer !== null) {
      clock.clearInterval(timer);
      timer = null;
    }
  };
  const unsubscribe = source.subscribe(update);
  update();
  return () => {
    unsubscribe();
    if (timer !== null) clock.clearInterval(timer);
    timer = null;
  };
}
