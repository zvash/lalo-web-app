import { backoffDelay, RECONNECT_BACKOFF, type BackoffOptions } from '@/shared/lib/backoff';

/**
 * What the real-time client does after the WebSocket closes (TRD section 7.8,
 * backend TRD 10.5). This is pure logic: the connection state machine (milestone F5)
 * calls it and schedules the returned action.
 *
 * Browsers answer the server's ping frames (every 25 s) by themselves; JavaScript never
 * sees them. So the client learns about problems only from close codes, `onerror`, the
 * `offline` event and timer drift after sleep.
 */
export type ReconnectAction =
  /** Get a fresh ticket and reconnect after `delayMs`. */
  | { readonly kind: 'reconnect'; readonly delayMs: number; readonly reason: string }
  /** Do not reconnect. The user must sign in again. */
  | { readonly kind: 'stop-session-ended'; readonly reason: string }
  /** Do not reconnect automatically; show a message and retry slowly. */
  | { readonly kind: 'reconnect-slowly'; readonly delayMs: number; readonly reason: string };

export interface CloseContext {
  /** Number of failed attempts in a row (0 after a healthy connection). */
  readonly attempt: number;
  /** `reconnectAfterMs` from the last `server.shutdown` event, if one arrived. */
  readonly shutdownDelayMs: number | null;
  readonly backoff?: BackoffOptions;
  readonly random?: () => number;
}

/** Slow retry for conditions that a fast retry cannot fix (too many sessions, client bug). */
export const SLOW_RETRY_MS = 60_000;

export function decideAfterClose(code: number, ctx: CloseContext): ReconnectAction {
  const backoff = {
    ...(ctx.backoff ?? RECONNECT_BACKOFF),
    ...(ctx.random ? { random: ctx.random } : {}),
  };
  const jittered = (reason: string): ReconnectAction => ({
    kind: 'reconnect',
    delayMs: backoffDelay(ctx.attempt, backoff),
    reason,
  });

  switch (code) {
    case 1012: {
      // SERVICE_RESTART (rolling deploy). The server already spread clients with
      // `reconnectAfterMs` (0–5 s). Without it, spread over 0–5 s ourselves.
      const random = ctx.random ?? Math.random;
      const delayMs = ctx.shutdownDelayMs ?? Math.floor(random() * 5_000);
      return { kind: 'reconnect', delayMs, reason: 'service-restart' };
    }
    case 4001:
      // SESSION_REVOKED: the account was disabled or the session ended.
      return { kind: 'stop-session-ended', reason: 'session-revoked' };
    case 4003:
      // TOO_MANY_SESSIONS: more than 10 open connections for this user (tabs, devices).
      return { kind: 'reconnect-slowly', delayMs: SLOW_RETRY_MS, reason: 'too-many-sessions' };
    case 1003:
    case 1009:
      // The client sent data. Lalo clients never send data: this is a bug. Retry slowly.
      return { kind: 'reconnect-slowly', delayMs: SLOW_RETRY_MS, reason: 'client-protocol-error' };
    case 1011:
      return jittered('server-error');
    case 1013:
      return jittered('try-again-later');
    case 4004:
      return jittered('pong-timeout');
    case 4005:
      return jittered('slow-consumer');
    default:
      // 1000, 1001, 1006 (network lost, or the upgrade was refused before 101) and unknown codes.
      return jittered(`closed-${String(code)}`);
  }
}
