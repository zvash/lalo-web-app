import { describe, expect, it } from 'vitest';
import { ApiError } from './problem';
import {
  queryRetryDelay,
  shouldRetryQuery,
  writeRetryDelay,
  shouldRetryIdempotentWrite,
  shouldRetryIdempotentPost,
  shouldRetrySend,
  sendRetryDelay,
} from './retry-policy';

const error = (status: number, retryAfterMs: number | null = null) =>
  new ApiError({ status, code: 'X', title: 'x', retryAfterMs });

describe('query retry policy', () => {
  it('retries network errors and temporary server errors', () => {
    expect(shouldRetryQuery(0, error(0))).toBe(true);
    expect(shouldRetryQuery(0, error(503))).toBe(true);
    expect(shouldRetryQuery(2, error(429))).toBe(true);
  });

  it('stops after three retries', () => {
    expect(shouldRetryQuery(3, error(503))).toBe(false);
  });

  it('never retries client errors such as 403 or 404', () => {
    expect(shouldRetryQuery(0, error(403))).toBe(false);
    expect(shouldRetryQuery(0, error(404))).toBe(false);
    expect(shouldRetryQuery(0, new Error('bug'))).toBe(false);
  });

  it('waits at least Retry-After', () => {
    expect(queryRetryDelay(0, error(429, 7_000))).toBeGreaterThanOrEqual(7_000);
  });
});

describe('TRD 7.3: idempotent writes', () => {
  const conflict = (status: number, code = 'IDEMPOTENCY_KEY_IN_USE') =>
    new ApiError({ status, code, title: 'x' });
  it('retries network failures, timeouts and every 5xx for three retries', () => {
    for (const retry of [shouldRetryIdempotentPost, shouldRetryIdempotentWrite]) {
      for (const status of [0, 408, ...Array.from({ length: 100 }, (_, i) => 500 + i)]) {
        expect(retry(0, error(status))).toBe(true);
        expect(retry(2, error(status))).toBe(true);
        expect(retry(3, error(status))).toBe(false);
      }
      for (const status of [400, 403, 409, 422, 429, 499, 600])
        expect(retry(0, error(status))).toBe(false);
      expect(retry(0, new Error())).toBe(false);
    }
    expect(shouldRetryQuery(0, error(501))).toBe(false);
  });
  it('only retries a busy key on a keyed POST with HTTP 409', () => {
    expect(shouldRetryIdempotentPost(2, conflict(409))).toBe(true);
    expect(shouldRetryIdempotentPost(3, conflict(409))).toBe(false);
    expect(shouldRetryIdempotentPost(0, conflict(422))).toBe(false);
    expect(shouldRetryIdempotentPost(0, conflict(409, 'SLUG_TAKEN'))).toBe(false);
    expect(shouldRetryIdempotentWrite(0, conflict(409))).toBe(false);
  });
  it('waits at least Retry-After', () => {
    expect(writeRetryDelay(0, error(503, 7000))).toBeGreaterThanOrEqual(7000);
  });
});

it.each([
  [409, 'LAST_OWNER'],
  [409, 'CANNOT_REMOVE_SELF'],
  [404, 'MEMBER_NOT_FOUND'],
  [409, 'USERNAME_TAKEN'],
  [409, 'MEMBER_LIMIT_REACHED'],
  [429, 'INVITATION_SEND_LIMIT'],
  [429, 'RATE_LIMITED'],
] as const)('TRD 7.3: never retry %i %s on a write', (status, code) => {
  const failure = new ApiError({ status, code, title: '', retryAfterMs: 2000 });
  expect(shouldRetryIdempotentPost(0, failure)).toBe(false);
  expect(shouldRetryIdempotentWrite(0, failure)).toBe(false);
});

it.each([0, 408, 429, 500, 503])('CHT-07: retry %i until attempt five', (status) => {
  expect(shouldRetrySend(3, error(status))).toBe(true);
  expect(shouldRetrySend(4, error(status))).toBe(false);
});
it('TRD 7.7: never shorter than Retry-After', () => {
  expect(sendRetryDelay(0, error(429, 9000))).toBe(9000);
});

it('CHT-12: a permanent send error stops immediately', () => {
  expect(shouldRetrySend(0, error(409))).toBe(false);
});
it('TRD 7.7: send delays double with less than 500 ms of jitter', () => {
  for (const n of [0, 1, 2, 3]) {
    const delay = 1000 * 2 ** n;
    expect(sendRetryDelay(n, error(0), () => 0)).toBe(delay);
    expect(sendRetryDelay(n, error(0), () => 0.999)).toBe(delay + 499);
  }
});
