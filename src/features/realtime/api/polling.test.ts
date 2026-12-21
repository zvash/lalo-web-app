import { expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api';
import { FakeClock } from '@/test/fakes/fake-realtime';
import type { ConnectionSnapshot } from '../model/connection-state';
import { POLL_INTERVAL_MS, startPolling } from './polling';

function source(initial: ConnectionSnapshot) {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    getSnapshot: () => snapshot,
    set(next: Partial<ConnectionSnapshot>) {
      snapshot = { ...snapshot, ...next };
      for (const l of listeners) l();
    },
  };
}

it('TRD 7.8.5: after 30 s without a live connection, the lists on screen reload every 30 s; live stops it', async () => {
  const clock = new FakeClock();
  const client = new QueryClient();
  const queryFn = vi.fn(() =>
    Promise.resolve({ items: [], nextCursor: null, pages: 1, loadedAt: 0 }),
  );
  const unsubscribe = new QueryObserver(client, {
    queryKey: queryKeys.conversations('o'),
    queryFn,
    staleTime: Infinity,
  }).subscribe(() => undefined);
  await vi.waitFor(() => {
    expect(client.isFetching()).toBe(0); // the first load is done (a refetch would join a running one)
  });
  const s = source({
    phase: 'waiting',
    status: 'reconnecting',
    retryAt: null,
    reason: null,
    downSince: clock.now(),
  });
  const stop = startPolling(client, s, clock);
  clock.advance(POLL_INTERVAL_MS - 1);
  expect(queryFn).toHaveBeenCalledTimes(1);
  clock.advance(1);
  await vi.waitFor(() => {
    expect(queryFn).toHaveBeenCalledTimes(2);
  });
  s.set({ phase: 'live', status: 'live', downSince: null });
  clock.advance(5 * POLL_INTERVAL_MS);
  expect(queryFn).toHaveBeenCalledTimes(2);
  stop();
  unsubscribe();
});

it('Q17: no polling while offline', () => {
  const clock = new FakeClock();
  const s = source({
    phase: 'offline',
    status: 'offline',
    retryAt: null,
    reason: null,
    downSince: 0,
  });
  const stop = startPolling(new QueryClient(), s, clock);
  expect(clock.pendingTimers).toBe(0);
  stop();
});
