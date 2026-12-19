import { newIdempotencyKey, type IdempotencyKey } from './ids';

/** The variables of one write on a route with Idempotency-Key (backend TRD 9.1, TRD 7.3, C5). */
export interface IdempotentAttempt<Body> {
  readonly key: IdempotencyKey;
  readonly body: Body;
}

/**
 * Call once per click, never inside a retry (TanStack Query retries reuse these variables).
 * - The same body as the previous attempt (the person clicks again after an error): the same key. If the
 *   first request did succeed on the server, the server replays it instead of creating a second one.
 * - A different body: a new key. Reusing a key for another body gives 422 IDEMPOTENCY_KEY_REUSED.
 * After a success, the caller starts again from null.
 */
export function nextAttempt<Body>(
  previous: IdempotentAttempt<Body> | null,
  body: Body,
  makeKey: () => IdempotencyKey = newIdempotencyKey,
): IdempotentAttempt<Body> {
  if (previous !== null && JSON.stringify(previous.body) === JSON.stringify(body)) return previous;
  return { key: makeKey(), body };
}
