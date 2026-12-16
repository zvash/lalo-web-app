import { describe, expect, it } from 'vitest';
import { backoffDelay, RECONNECT_BACKOFF, retryAfterMs } from './backoff';

describe('backoffDelay', () => {
  it('grows exponentially up to the cap', () => {
    const top = () => 0.999_999;
    const delays = [0, 1, 2, 3, 4, 5, 6].map((a) =>
      backoffDelay(a, { ...RECONNECT_BACKOFF, random: top }),
    );
    expect(delays).toEqual([999, 1999, 3999, 7999, 15999, 29999, 29999]);
  });

  it('never goes below the minimum', () => {
    expect(backoffDelay(3, { ...RECONNECT_BACKOFF, random: () => 0 })).toBe(250);
  });

  it('spreads clients over the whole window (full jitter)', () => {
    const delay = backoffDelay(4, { ...RECONNECT_BACKOFF, random: () => 0.5 });
    expect(delay).toBe(8_000);
  });
});

describe('retryAfterMs', () => {
  it('reads whole seconds', () => {
    expect(retryAfterMs('7')).toBe(7_000);
    expect(retryAfterMs(' 1 ')).toBe(1_000);
  });

  it('ignores missing or invalid values', () => {
    expect(retryAfterMs(null)).toBeNull();
    expect(retryAfterMs('')).toBeNull();
    expect(retryAfterMs('soon')).toBeNull();
    expect(retryAfterMs('-3')).toBeNull();
  });
});
