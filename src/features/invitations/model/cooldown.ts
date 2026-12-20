/** Until when Resend stays disabled, from the server's Retry-After; null when the server sent none. */
export function cooldownUntil(now: number, retryAfterMs: number | null): number | null {
  return retryAfterMs === null ? null : now + retryAfterMs;
}
/** Whole minutes for the text "about N minutes": rounded up, at least 1. */
export function minutesLeft(until: number, now: number): number {
  return Math.max(1, Math.ceil((until - now) / 60_000));
}
