import { it, expect } from 'vitest';
import { refreshDelayMs, needsRefresh } from './refresh-schedule';
it('ID-03: with a 300 s token the refresh is planned 230 to 240 s after issue', () => {
  expect(refreshDelayMs(300000, 0, () => 0)).toBe(240000);
  expect(refreshDelayMs(300000, 0, () => 0.9999)).toBe(230001);
});
it('ID-03: checks for 60 seconds remaining before requests', () => {
  expect(needsRefresh(61000, 0)).toBe(false);
  expect(needsRefresh(61000, 1000)).toBe(true);
});
it('ID-03: halves short lifetimes and refreshes expired tokens immediately', () => {
  expect(refreshDelayMs(30000, 0, () => 0)).toBe(15000);
  expect(refreshDelayMs(30000, 30001, () => 0)).toBe(0);
});
