/**
 * Jittered exponential backoff ("full jitter", TRD section 7.8).
 *
 * delay(attempt) = random(0, min(capMs, baseMs * 2^attempt)), never below minMs.
 *
 * Jitter spreads reconnects of many clients over time, for example after a rolling
 * deploy closes thousands of sockets with code 1012.
 */
export interface BackoffOptions {
  readonly baseMs: number;
  readonly capMs: number;
  readonly minMs?: number;
  /** Injected for tests. Must return a number in [0, 1). */
  readonly random?: () => number;
}

export const RECONNECT_BACKOFF: BackoffOptions = { baseMs: 1_000, capMs: 30_000, minMs: 250 };

export function backoffDelay(attempt: number, options: BackoffOptions): number {
  const { baseMs, capMs, minMs = 0, random = Math.random } = options;
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const ceiling = Math.min(capMs, baseMs * 2 ** Math.min(safeAttempt, 30));
  return Math.max(minMs, Math.floor(random() * ceiling));
}

/**
 * Parse a Retry-After header in seconds (the backend always sends whole seconds,
 * backend TRD 9.6). Returns milliseconds, or null when the header is missing or invalid.
 */
export function retryAfterMs(header: string | null | undefined): number | null {
  if (header === null || header === undefined || header.trim() === '') return null;
  const seconds = Number(header.trim());
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.ceil(seconds) * 1_000;
}
