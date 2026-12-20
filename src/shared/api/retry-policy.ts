import { backoffDelay } from '@/shared/lib/backoff';
import { ErrorCodes, isApiError } from './problem';

/**
 * Retry rules for reads (TanStack Query `retry` and `retryDelay`, TRD section 7.3).
 *
 * - Retry network failures, 408, 429 and 5xx (500, 502, 503, 504), at most 3 times.
 * - Never retry other 4xx: the answer will not change (401 is handled by the auth layer).
 * - Wait at least as long as the server's Retry-After.
 *
 * Writes do not use this policy. Each mutation declares its own rule (TRD 7.7).
 */
const RETRYABLE_STATUS = new Set([0, 408, 429, 500, 502, 503, 504]);
const MAX_QUERY_RETRIES = 3;

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  if (!isApiError(error)) return false;
  return RETRYABLE_STATUS.has(error.status);
}

export function queryRetryDelay(attempt: number, error: unknown): number {
  const backoff = backoffDelay(attempt, { baseMs: 500, capMs: 10_000, minMs: 250 });
  if (isApiError(error) && error.retryAfterMs !== null) {
    return Math.max(error.retryAfterMs, backoff);
  }
  return backoff;
}

const MAX_WRITE_RETRIES = 3;

/** Same-body PATCH requests can retry transient failures. Surface rate limits immediately. */
export function shouldRetryIdempotentWrite(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_WRITE_RETRIES || !isApiError(error)) return false;
  const { status } = error;
  return status === 0 || status === 408 || (status >= 500 && status < 600);
}

/** POST with Idempotency-Key (TRD 7.3): the same, plus 409 IDEMPOTENCY_KEY_IN_USE (wait for Retry-After). */
export function shouldRetryIdempotentPost(failureCount: number, error: unknown): boolean {
  if (shouldRetryIdempotentWrite(failureCount, error)) return true;
  return (
    failureCount < MAX_WRITE_RETRIES &&
    isApiError(error) &&
    error.status === 409 &&
    error.is(ErrorCodes.IDEMPOTENCY_KEY_IN_USE)
  );
}

/** The same jittered backoff as reads, never shorter than Retry-After. */
export const writeRetryDelay = queryRetryDelay;

// src/shared/api/retry-policy.ts — additions
/** TRD 7.7 rule 4: up to 5 attempts (1 + 4 retries). */
export const MAX_SEND_ATTEMPTS = 5;

/**
 * A send failure that may work later: network or timeout (status 0), 408, 429 (Q7: wait for Retry-After) and 5xx.
 * The server deduplicates by clientMessageId (CHT-07), so a repeat is always safe. Also decides whether a failed row
 * offers "Retry" (Q9).
 */
export function isTransientSendError(error: unknown): boolean {
  if (!isApiError(error)) return false;
  const { status } = error;
  return status === 0 || status === 408 || status === 429 || (status >= 500 && status < 600);
}

export function shouldRetrySend(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_SEND_ATTEMPTS - 1 && isTransientSendError(error);
}

/** 1, 2, 4, 8 s plus up to 0.5 s jitter (TRD 7.7), never less than Retry-After. `failureCount` starts at 0. */
export function sendRetryDelay(
  failureCount: number,
  error: unknown,
  random: () => number = Math.random,
): number {
  const backoff = 1_000 * 2 ** Math.min(failureCount, 3) + Math.floor(random() * 500);
  return isApiError(error) && error.retryAfterMs !== null
    ? Math.max(error.retryAfterMs, backoff)
    : backoff;
}
