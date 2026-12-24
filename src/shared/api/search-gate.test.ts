import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from './problem';
import { createSearchGate, throughSearchGate } from './search-gate';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
const signal = () => new AbortController().signal;
const tooMany = (retryAfterMs: number | null) =>
  new ApiError({ status: 429, code: 'RATE_LIMITED', title: 'x', retryAfterMs });

it('TRD 7.3: a 429 closes the gate for Retry-After; the next search waits, then goes out once', async () => {
  const gate = createSearchGate();
  await expect(
    throughSearchGate(signal(), () => Promise.reject(tooMany(12_000)), gate),
  ).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  expect(gate.secondsLeft()).toBe(12);

  const request = vi.fn(() => Promise.resolve('hits'));
  const waiting = throughSearchGate(signal(), request, gate);
  await vi.advanceTimersByTimeAsync(11_000);
  expect(request).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  await expect(waiting).resolves.toBe('hits');
  expect(request).toHaveBeenCalledOnce();
  expect(gate.secondsLeft()).toBe(0);
});

it('SRC-01: a search that is replaced while the gate is closed never goes out', async () => {
  const gate = createSearchGate();
  gate.close(5_000);
  const typedOn = new AbortController();
  const request = vi.fn(() => Promise.resolve('hits'));
  const waiting = throughSearchGate(typedOn.signal, request, gate);
  typedOn.abort();
  await expect(waiting).rejects.toMatchObject({ name: 'AbortError' });
  await vi.advanceTimersByTimeAsync(10_000);
  expect(request).not.toHaveBeenCalled();
});

it('TRD 7.3: only a 429 closes the gate; without Retry-After it waits a minute', async () => {
  const gate = createSearchGate();
  const broken = new ApiError({ status: 503, code: 'SEARCH_UNAVAILABLE', title: 'x' });
  await expect(throughSearchGate(signal(), () => Promise.reject(broken), gate)).rejects.toBe(
    broken,
  );
  expect(gate.secondsLeft()).toBe(0);
  await expect(
    throughSearchGate(signal(), () => Promise.reject(tooMany(null)), gate),
  ).rejects.toMatchObject({ status: 429 });
  expect(gate.secondsLeft()).toBe(60);
});

it('TRD 7.2.5: sign-out opens the gate and stops its clock', () => {
  const gate = createSearchGate();
  const listener = vi.fn();
  gate.subscribe(listener);
  gate.close(30_000);
  expect(vi.getTimerCount()).toBe(1);
  gate.clear();
  expect(gate.secondsLeft()).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
  expect(listener).toHaveBeenCalledTimes(2);
});
