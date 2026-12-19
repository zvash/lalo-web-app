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
