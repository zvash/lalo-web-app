/**
 * Connection states (TRD 7.1, 7.8.2; Q7). The client moves through phases; the UI sees a smaller status.
 *
 *   idle → ticket → connecting → awaitingReady → reconciling → live
 *                ↘ waiting (a timer) ↗          offline (no network)     stopped (signed out, 4001)
 */
export type ConnectionPhase =
  | 'idle'
  | 'ticket' // POST /v1/realtime/tickets is running
  | 'connecting' // new WebSocket(url): waiting for `open`
  | 'awaitingReady' // open: waiting for session.ready (10 s)
  | 'reconciling' // REST refresh, events held (TRD 7.8.5)
  | 'live'
  | 'waiting' // a timer runs before the next attempt
  | 'offline' // navigator.onLine is false: no requests
  | 'stopped';

/** What the UI shows (TRD 7.1). */
export type ConnectionStatus =
  'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline' | 'stopped';

export interface ConnectionSnapshot {
  readonly phase: ConnectionPhase;
  readonly status: ConnectionStatus;
  /** Clock time of the next attempt while waiting; the banner counts down to it. */
  readonly retryAt: number | null;
  /** Why the last attempt ended (a close-policy or ticket reason), or null. */
  readonly reason: string | null;
  /** Clock time since the app has had no live connection; null while live. Polling starts 30 s after it. */
  readonly downSince: number | null;
}

export function statusOf(
  phase: ConnectionPhase,
  flags: { readonly everLive: boolean; readonly socketLive: boolean },
): ConnectionStatus {
  switch (phase) {
    case 'idle':
    case 'stopped':
    case 'offline':
    case 'live':
      return phase;
    case 'reconciling':
      // A reconciliation on a socket that is already live (the tab was hidden > 60 s) is invisible.
      if (flags.socketLive) return 'live';
      return flags.everLive ? 'reconnecting' : 'connecting';
    case 'waiting':
      return 'reconnecting';
    case 'ticket':
    case 'connecting':
    case 'awaitingReady':
      return flags.everLive ? 'reconnecting' : 'connecting';
  }
}

/** Q8: the banner waits this long before it says "Connecting" or "Reconnecting" (a deploy reconnects in 0–5 s). */
export const BANNER_GRACE_MS = 3_000;
/** TRD 7.8.5: polling starts after 30 s without a live connection. */
export const POLL_AFTER_MS = 30_000;

export type BannerKind =
  'none' | 'connecting' | 'reconnecting' | 'offline' | 'tooManySessions' | 'unavailable';
export interface Banner {
  readonly kind: BannerKind;
  /** Whole seconds until the next attempt, for the visual countdown; null when no timer runs. */
  readonly seconds: number | null;
}
const NONE: Banner = { kind: 'none', seconds: null };

/** The banner for a snapshot at clock time `now` (pure, so every case is a unit test). */
export function bannerOf(snapshot: ConnectionSnapshot, now: number): Banner {
  const { status, downSince, retryAt, reason } = snapshot;
  if (status === 'live' || status === 'idle' || status === 'stopped' || downSince === null)
    return NONE;
  const seconds = retryAt === null ? null : Math.max(0, Math.ceil((retryAt - now) / 1_000));
  if (status === 'offline') return { kind: 'offline', seconds: null };
  if (reason === 'too-many-sessions') return { kind: 'tooManySessions', seconds };
  const down = now - downSince;
  if (down >= POLL_AFTER_MS) return { kind: 'unavailable', seconds };
  if (down < BANNER_GRACE_MS) return NONE;
  return { kind: status === 'connecting' ? 'connecting' : 'reconnecting', seconds };
}
