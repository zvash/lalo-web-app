import { createContext, use } from 'react';
import type { ConnectionSnapshot, RealtimeControl } from '@/features/realtime';
import { reportError } from '@/shared/lib/report-error';

/**
 * The app's handle on real time (Q14). It lives in the entry chunk and stays tiny: the RealtimeClient, the event
 * schemas and the dispatcher load on the first start() as their own chunk (`import('@/features/realtime')`).
 * Until then the banner sees an idle snapshot.
 */
export interface RealtimeHandle {
  // Properties, not methods: React and the banner pass them around without `this` (useSyncExternalStore).
  readonly start: () => void;
  readonly stop: () => void;
  readonly retryNow: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => ConnectionSnapshot;
}

const IDLE: ConnectionSnapshot = {
  phase: 'idle',
  status: 'idle',
  retryAt: null,
  reason: null,
  downSince: null,
};

export function createRealtimeHandle(load: () => Promise<RealtimeControl>): RealtimeHandle {
  let control: RealtimeControl | null = null;
  let loading: Promise<RealtimeControl> | null = null;
  let wanted = false; // the last call was start(), not stop() (StrictMode calls start, stop, start)
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return {
    start: () => {
      wanted = true;
      if (control !== null) {
        control.start();
        return;
      }
      if (loading !== null) return;
      loading = load().then((loaded) => {
        control = loaded;
        loaded.subscribe(notify);
        return loaded;
      });
      loading.then(
        (loaded) => {
          if (wanted) loaded.start();
          notify();
        },
        (error: unknown) => {
          loading = null; // a failed chunk load: the next start() tries again
          reportError(error, 'realtime');
        },
      );
    },
    stop: () => {
      wanted = false;
      control?.stop();
    },
    retryNow: () => {
      control?.retryNow();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => control?.getSnapshot() ?? IDLE,
  };
}

export const RealtimeContext = createContext<RealtimeHandle | null>(null);
export function useRealtime(): RealtimeHandle {
  const handle = use(RealtimeContext);
  if (handle === null) throw new Error('Missing RealtimeContext');
  return handle;
}
