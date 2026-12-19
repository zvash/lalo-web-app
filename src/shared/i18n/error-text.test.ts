import { it, expect } from 'vitest';
import { ApiError, ErrorCodes } from '@/shared/api';
import { fieldErrorsOf, serverFieldProblems, errorKey, fieldErrorKey } from './error-text';
import en from './locales/en.json';

function key(status: number, code: string) {
  return errorKey(new ApiError({ status, code, title: 'Unused' }));
}
it('TRD 8.10: every known error code has an English text', () => {
  for (const code of Object.values(ErrorCodes)) {
    expect(en.errors, code).toHaveProperty(code);
    expect(key(400, code)).toBe(`errors.${code}`);
  }
});
it('TRD 8.10: an unknown code falls back to the text of its status family', () => {
  expect(key(409, 'NEW_CODE')).toBe('errorFallback.client');
  expect(key(502, 'NEW_CODE')).toBe('errorFallback.server');
  expect(key(418, 'HTTP_418')).toBe('errorFallback.client');
});
it('TRD 7.3: a network error has its own text', () => {
  expect(key(0, 'NETWORK_ERROR')).toBe('errors.NETWORK_ERROR');
});
it('TRD 8.10: a non-API error shows the server fallback', () => {
  expect(errorKey(new TypeError('x'))).toBe('errorFallback.server');
});
it('TRD 8.10: field problems use field and reason, else the fallback', () => {
  expect(fieldErrorKey('slug', 'PATTERN')).toBe('fields.slug.PATTERN');
  expect(fieldErrorKey('slug', 'NEW')).toBe('fieldFallback');
  expect(fieldErrorKey('emails[0]', 'INVALID_FORMAT')).toBe('fieldFallback');
});

it('ORG-01: SLUG_TAKEN becomes a short name problem only when requested', () => {
  const error = new ApiError({ status: 409, code: 'SLUG_TAKEN', title: '' });
  expect(serverFieldProblems(error)).toEqual([]);
  expect(serverFieldProblems(error, { SLUG_TAKEN: 'slug' })).toEqual([
    { field: 'slug', reason: 'SLUG_TAKEN' },
  ]);
});
it('TRD 7.3: validation keeps only field and reason', () => {
  const problem = { field: 'slug', reason: 'SIZE' };
  expect(
    serverFieldProblems(
      new ApiError({
        status: 400,
        code: 'VALIDATION_FAILED',
        title: '',
        fieldErrors: [{ ...problem, message: 'unused' }],
      }),
    ),
  ).toEqual([problem]);
});
it('TRD 7.3: a 400 without errors gives no field problem', () => {
  expect(
    serverFieldProblems(new ApiError({ status: 400, code: 'VALIDATION_FAILED', title: '' })),
  ).toEqual([]);
});
it('TRD 8.10: first problem wins', () => {
  expect(
    fieldErrorsOf([
      { field: 'slug', reason: 'SIZE' },
      { field: 'slug', reason: 'PATTERN' },
    ]),
  ).toEqual({ slug: 'fields.slug.SIZE' });
});
