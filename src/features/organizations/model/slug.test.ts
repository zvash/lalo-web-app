import { it, expect } from 'vitest';
import { normalizeSlug, checkSlug, suggestSlug } from './slug';
it('ORG-01: suggests a short name from a Latin name', () => {
  expect(suggestSlug('Acme Design')).toBe('acme-design');
  expect(suggestSlug('  Café  Crème ')).toBe('cafe-creme');
  expect(suggestSlug('R&D Lab 2')).toBe('r-d-lab-2');
});
it('ORG-01: suggests nothing for a name without Latin letters', () => {
  expect(suggestSlug('شرکت آکمه')).toBe('');
  expect(suggestSlug('AB')).toBe('');
});
it('ORG-01: cuts a long suggestion on a word boundary', () => {
  expect(suggestSlug('hello '.repeat(10))).toBe('hello-hello-hello-hello-hello-hello');
  expect(suggestSlug('a'.repeat(60))).toBe('a'.repeat(40));
});
it('ORG-01: normalizes like the server', () => {
  expect(normalizeSlug(' Acme-Design ')).toBe('acme-design');
  expect(normalizeSlug('ACMÉ')).toBe('acmÉ');
  expect(checkSlug(normalizeSlug('ACMÉ'))).toBe('PATTERN');
});
it('ORG-01: checks in the server order', () => {
  expect(['', 'ab', 'a--b', 'a'.repeat(41), 'acme-design'].map(checkSlug)).toEqual([
    'NOT_BLANK',
    'SIZE',
    'PATTERN',
    'SIZE',
    null,
  ]);
});
