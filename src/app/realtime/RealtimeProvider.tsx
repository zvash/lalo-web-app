import { useEffect, type ReactNode } from 'react';
import { useRealtime } from './realtime-handle';

/**
 * Starts real time for the signed-in person and stops it when this unmounts (TRD 7.8.2). It renders inside
 * SignedInGate, so it starts only after GET /v1/me succeeded. Sign-out and session end also stop it through the auth
 * teardown (main.tsx), before the cache is cleared (TRD 7.2.5 step 1).
 */
export function RealtimeProvider({ children }: { readonly children: ReactNode }) {
  const realtime = useRealtime();
  useEffect(() => {
    realtime.start();
    return () => {
      realtime.stop();
    };
  }, [realtime]);
  return children;
}
