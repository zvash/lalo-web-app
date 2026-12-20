import { it, expect } from 'vitest';
import { neighbour } from './neighbour';
it('TRD 8.8: keys stop at ends', () => {
  expect(neighbour(['a', 'b'], 'a', -1)).toBeNull();
  expect(neighbour(['a', 'b'], 'a', 1)).toBe('b');
});
