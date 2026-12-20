import { it, expect } from 'vitest';
import { deepEqual } from './equal';
it('compares nested fields', () => {
  expect(deepEqual([{ a: null }], [{ a: {} }])).toBe(false);
});
