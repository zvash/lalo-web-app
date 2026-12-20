import { it, expect } from 'vitest';
import { pillKind } from './pill';
it('CHT-09: jump from history', () => {
  expect(pillKind({ hasNewer: true, atEnd: true, unseen: false })).toBe('jump');
});
