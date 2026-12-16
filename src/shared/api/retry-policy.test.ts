import { describe, expect, it } from 'vitest';
import { ApiError } from './problem';
import { queryRetryDelay, shouldRetryQuery } from './retry-policy';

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
