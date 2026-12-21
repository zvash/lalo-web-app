import { describe, expect, it } from 'vitest';
import { bannerOf, statusOf, type ConnectionSnapshot } from './connection-state';

const snap = (over: Partial<ConnectionSnapshot>): ConnectionSnapshot => ({
  phase: 'waiting',
  status: 'reconnecting',
  retryAt: null,
  reason: null,
  downSince: 0,
  ...over,
});

describe('statusOf (TRD 7.1, Q7)', () => {
  it.each([
    ['ticket', false, false, 'connecting'],
    ['ticket', true, false, 'reconnecting'],
    ['awaitingReady', false, false, 'connecting'],
    ['reconciling', true, true, 'live'],
    ['reconciling', true, false, 'reconnecting'],
    ['waiting', false, false, 'reconnecting'],
    ['offline', true, false, 'offline'],
  ] as const)('%s (everLive %s, socketLive %s) → %s', (phase, everLive, socketLive, status) => {
    expect(statusOf(phase, { everLive, socketLive })).toBe(status);
  });
});

describe('bannerOf (Q8)', () => {
  it('Q8: nothing while live, and nothing during the first 3 s of a reconnect', () => {
    expect(bannerOf(snap({ status: 'live', downSince: null }), 10_000).kind).toBe('none');
    expect(bannerOf(snap({ retryAt: 2_000 }), 1_000).kind).toBe('none');
  });

  it('Q8: "Reconnecting" with whole seconds to the next attempt after the grace time', () => {
    expect(bannerOf(snap({ retryAt: 12_200 }), 4_000)).toEqual({
      kind: 'reconnecting',
      seconds: 9,
    });
  });

  it('TRD 7.8.4: offline shows at once', () => {
    expect(bannerOf(snap({ status: 'offline', phase: 'offline' }), 1).kind).toBe('offline');
  });

  it('TRD 7.8.3: 4003 shows the too-many-sessions banner at once', () => {
    expect(bannerOf(snap({ reason: 'too-many-sessions', retryAt: 60_000 }), 1)).toEqual({
      kind: 'tooManySessions',
      seconds: 60,
    });
  });

  it('TRD 7.8.5: after 30 s without a live connection the banner says polling has started', () => {
    expect(bannerOf(snap({ retryAt: 40_000 }), 30_000)).toEqual({
      kind: 'unavailable',
      seconds: 10,
    });
  });
});
