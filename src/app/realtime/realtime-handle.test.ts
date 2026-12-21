import { expect, it, vi } from 'vitest';
import type { RealtimeControl } from '@/features/realtime';
import { createRealtimeHandle } from './realtime-handle';

function control(): RealtimeControl {
  return {
    start: vi.fn(),
    stop: vi.fn(),
    retryNow: vi.fn(),
    subscribe: vi.fn(() => () => undefined),
    getSnapshot: vi.fn(
      () =>
        ({ phase: 'live', status: 'live', retryAt: null, reason: null, downSince: null }) as const,
    ),
  };
}

it('Q14: loads the feature once and starts it; StrictMode start-stop-start starts it once', async () => {
  const loaded = control();
  const load = vi.fn(() => Promise.resolve(loaded));
  const handle = createRealtimeHandle(load);
  expect(handle.getSnapshot().status).toBe('idle');
  handle.start();
  handle.stop();
  handle.start();
  await vi.waitFor(() => {
    expect(loaded.start).toHaveBeenCalledOnce();
  });
  expect(load).toHaveBeenCalledOnce();
  expect(handle.getSnapshot().status).toBe('live');
});

it('TRD 7.2.5: stop() before the chunk arrives means it never starts', async () => {
  const loaded = control();
  const handle = createRealtimeHandle(() => Promise.resolve(loaded));
  handle.start();
  handle.stop();
  await Promise.resolve();
  await Promise.resolve();
  expect(loaded.start).not.toHaveBeenCalled();
});
