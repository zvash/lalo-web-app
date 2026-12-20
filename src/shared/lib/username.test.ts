import { it, expect } from 'vitest';
import { normalizeUsername, checkUsername } from './username';
it('ORG-17: folds ASCII only and trims space separators', () => {
  expect(normalizeUsername('  AB.K\u00a0')).toBe('ab.K');
  expect(normalizeUsername('\tABC\n')).toBe('\tabc\n');
});
it('ORG-17: requires 3 to 32 ASCII characters with single internal separators', () => {
  for (const n of ['ab', '', 'a'.repeat(33)]) expect(checkUsername(n)).toBe('SIZE');
  for (const n of ['a.b', '9_2-3', 'a'.repeat(32)]) expect(checkUsername(n)).toBeNull();
  for (const n of ['.ab', 'ab_', 'ab--c', 'a._b', 'a b', 'aK1', 'احمد'])
    expect(checkUsername(n)).toBe('PATTERN');
});
