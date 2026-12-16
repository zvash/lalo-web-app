import { describe, expect, it } from 'vitest';
import { apiErrorFromResponse, ErrorCodes, networkError } from './problem';

function problemResponse(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

describe('apiErrorFromResponse', () => {
  it('reads code, trace ID and field errors from Problem Details', () => {
    const error = apiErrorFromResponse(problemResponse(400), {
      type: 'https://docs.lalo.example/errors/validation-failed',
      title: 'Some of the data is not valid.',
      status: 400,
      code: 'VALIDATION_FAILED',
      traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
      errors: [{ field: 'name', reason: 'NOT_BLANK', message: 'Enter a value.' }],
    });
    expect(error.status).toBe(400);
    expect(error.is(ErrorCodes.VALIDATION_FAILED)).toBe(true);
    expect(error.traceId).toBe('4bf92f3577b34da6a3ce929d0e0e4736');
    expect(error.fieldErrors).toHaveLength(1);
  });

  it('reads Retry-After for rate limits', () => {
    const error = apiErrorFromResponse(problemResponse(429, { 'Retry-After': '3' }), {
      code: 'RATE_LIMITED',
      title: 'Too many requests. Wait and try again.',
    });
    expect(error.retryAfterMs).toBe(3_000);
  });

  it('still works when the body is not Problem Details', () => {
    const error = apiErrorFromResponse(problemResponse(502), 'Bad gateway');
    expect(error.code).toBe('HTTP_502');
    expect(error.traceId).toBeNull();
  });

  it('marks network failures with status 0', () => {
    expect(networkError(new TypeError('Failed to fetch')).isNetworkError).toBe(true);
  });
});
