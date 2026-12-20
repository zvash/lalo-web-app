// src/features/timeline/api/lru.ts
export const MAX_TIMELINES = 20; // TRD 7.4

/** E11: keep at most `max` timeline entries; evict the least recently used that no screen uses and that hold no pending send. */
export function installTimelineLru(client: QueryClient, max: number = MAX_TIMELINES): () => void {
  const cache = client.getQueryCache();
  const recent = new Map<string, Query>(); // insertion order = least recently used first

  const evict = () => {
    for (const query of recent.values()) {
      if (recent.size <= max) return;
      if (query.getObserversCount() > 0 || hasPendingSends(query.state.data)) continue;
      cache.remove(query); // fires 'removed', which deletes it from `recent`
    }
  };

  return cache.subscribe((event) => {
    if (event.type === 'removed') {
      recent.delete(event.query.queryHash);
      return;
    }
    const query = cache.get(event.query.queryHash);
    if (!query || !isTimelineKey(query.queryKey)) return;
    if (event.type === 'added' || event.type === 'observerAdded') {
      recent.delete(query.queryHash); // "touch": move to the end
      recent.set(query.queryHash, query);
      evict();
    }
  });
}

import type { Query, QueryClient } from '@tanstack/react-query';
import { isTimelineKey } from '@/shared/api';
import { hasPendingSends } from '../model/pending';
