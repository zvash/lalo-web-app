import { it, expect } from 'vitest';
import { compareInstants } from './instants';
it('E14: microseconds decide the order', () => {
  expect(
    compareInstants('2026-01-01T00:00:00.123001Z', '2026-01-01T00:00:00.123002Z'),
  ).toBeLessThan(0);
});
