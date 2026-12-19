import { it, expect } from 'vitest';
import { safeReturnTo } from './return-to';
it.each([
  '//evil.example',
  '/\\evil.example',
  '/\t/evil.example',
  '/foo/..//evil.example',
  'https://evil.example',
  'javascript:alert(1)',
  '',
  '/callback',
  '/Callback/',
  '/signed-out?x=1',
  null,
])('ID-03: rejects open-redirect inputs and auth routes (%s)', (value) => {
  expect(safeReturnTo(value)).toBe('/');
});
it('ID-03: keeps local queries and drops fragments', () => {
  expect(safeReturnTo('/o/1/c/2?seq=40')).toBe('/o/1/c/2?seq=40');
  expect(safeReturnTo('/invite#token')).toBe('/invite');
});
