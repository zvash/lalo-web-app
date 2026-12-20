// src/features/timeline/api/queries.ts
/** TRD 7.4: ['org', orgId, 'conversation', id, 'timeline'] — the window (TRD 7.6). */
export function timelineQuery(api: LaloApiClient, orgId: string, conversationId: string) {
  return queryOptions({
    queryKey: queryKeys.timeline(orgId, conversationId),
    queryFn: async ({ signal, client, queryKey }) => {
      const page = await fetchHistory(api, client, orgId, conversationId, {}, signal);
      return refreshNewest(client.getQueryData<TimelineWindow>(queryKey), page); // E1, Q3
    },
    staleTime: Infinity,
    gcTime: Infinity, // Q8: the LRU (Step 7.2) is the only eviction, so a failed send is never dropped
    refetchOnMount: 'always', // Q3: one request per open brings a cached window up to date
  });
}

import { queryOptions } from '@tanstack/react-query';
import { type LaloApiClient, queryKeys } from '@/shared/api';
import { type TimelineWindow, refreshNewest } from '../model/timeline-window';
import { fetchHistory } from './history-api';
