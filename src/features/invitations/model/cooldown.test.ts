import { it, expect } from 'vitest';
import { cooldownUntil, minutesLeft } from './cooldown';
it('ORG-04: uses Retry-After only and rounds minutes up', () => {
  expect(cooldownUntil(100, null)).toBeNull();
  expect(cooldownUntil(100, 240000)).toBe(240100);
  expect(minutesLeft(240100, 100)).toBe(4);
  expect(minutesLeft(30100, 100)).toBe(1);
});
