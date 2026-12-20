// src/app/shell/use-pending-sends-guard.ts
/** TRD 7.7 rule 8 (Q11): while any timeline holds unsent or failed messages, ask before the page unloads. */
export function usePendingSendsGuard(): void {
  const client = useQueryClient();
  const subscribe = useCallback(
    (onChange: () => void) =>
      client.getQueryCache().subscribe((event) => {
        if (
          isTimelineKey(client.getQueryCache().get(event.query.queryHash)?.queryKey ?? []) ||
          event.type === 'removed'
        )
          onChange();
      }),
    [client],
  );
  const getSnapshot = useCallback(
    () =>
      client
        .getQueryCache()
        .findAll({ predicate: (query) => isTimelineKey(query.queryKey) })
        .some((query) => hasPendingSends(query.state.data)),
    [client],
  );
  const pending = useSyncExternalStore(subscribe, getSnapshot);
  useEffect(() => {
    if (!pending) return; // E12: no listener when nothing is pending (keeps the back-forward cache)
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault(); // the browser shows its own text
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [pending]);
}

import { useCallback, useSyncExternalStore, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isTimelineKey } from '@/shared/api';
import { hasPendingSends } from '@/features/timeline';
