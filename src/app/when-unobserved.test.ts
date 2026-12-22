import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { whenUnobserved } from './when-unobserved';

afterEach(() => {
  vi.useRealTimers();
});

it('TRD 7.9: waits until the old page has let go of its queries, but never for long', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  await whenUnobserved(client, ['c']); // nobody uses it: at once
  const observe = () =>
    new QueryObserver(client, { queryKey: ['c', 'timeline'], enabled: false }).subscribe(vi.fn());
  const done = vi.fn();
  const first = observe();
  const second = observe();
  void whenUnobserved(client, ['c']).then(done);
  first();
  await vi.advanceTimersByTimeAsync(10);
  expect(done).not.toHaveBeenCalled();
  second();
  await vi.advanceTimersByTimeAsync(0);
  expect(done).toHaveBeenCalledOnce();
  observe(); // never released
  void whenUnobserved(client, ['c']).then(done);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(done).toHaveBeenCalledTimes(2);
  client.clear();
});
