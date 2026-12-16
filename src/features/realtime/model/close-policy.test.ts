import { describe, expect, it } from 'vitest';
import { decideAfterClose, SLOW_RETRY_MS } from './close-policy';

const base = { attempt: 0, shutdownDelayMs: null, random: () => 0.5 };

describe('decideAfterClose (backend TRD 10.5 close codes)', () => {
  it('1012: waits the server-provided reconnectAfterMs', () => {
    expect(decideAfterClose(1012, { ...base, shutdownDelayMs: 3_210 })).toEqual({
      kind: 'reconnect',
      delayMs: 3_210,
      reason: 'service-restart',
    });
  });

  it('1012 without server.shutdown: spreads over 0-5 s', () => {
    const action = decideAfterClose(1012, base);
    expect(action).toMatchObject({ kind: 'reconnect', delayMs: 2_500 });
  });

  it('4001: stops; the user must sign in again', () => {
    expect(decideAfterClose(4001, base).kind).toBe('stop-session-ended');
  });

  it('4003: retries slowly when there are too many sessions', () => {
    expect(decideAfterClose(4003, base)).toMatchObject({
      kind: 'reconnect-slowly',
      delayMs: SLOW_RETRY_MS,
    });
  });

  it.each([1006, 1011, 1013, 4004, 4005])(
    '%i: reconnects with growing jittered backoff',
    (code) => {
      const first = decideAfterClose(code, { ...base, attempt: 0 });
      const later = decideAfterClose(code, { ...base, attempt: 4 });
      expect(first.kind).toBe('reconnect');
      expect(later.kind).toBe('reconnect');
      if (first.kind === 'reconnect' && later.kind === 'reconnect') {
        expect(later.delayMs).toBeGreaterThan(first.delayMs);
        expect(later.delayMs).toBeLessThanOrEqual(30_000);
      }
    },
  );
});
