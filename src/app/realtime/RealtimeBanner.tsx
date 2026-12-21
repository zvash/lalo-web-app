import { useSyncExternalStore } from 'react';
import { ConnectionBanner } from '@/features/realtime';
import { useRealtime } from './realtime-handle';

/**
 * The only component that reads the connection state (TRD 8.7). The `role="status"` region stays in the page,
 * so a screen reader announces the banner text when it appears (C13).
 */
export function RealtimeBanner() {
  const realtime = useRealtime();
  const snapshot = useSyncExternalStore(realtime.subscribe, realtime.getSnapshot);
  return (
    <div role="status" data-testid="connection-status">
      {snapshot.downSince !== null && (
        <ConnectionBanner snapshot={snapshot} onRetry={realtime.retryNow} />
      )}
    </div>
  );
}
