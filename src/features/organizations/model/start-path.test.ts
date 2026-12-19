import { it, expect } from 'vitest';
import { startPath } from './start-path';
const memberships = [{ orgId: 'a' }, { orgId: 'b' }];
const last = { userId: 'one', orgId: 'b' };
it('USR-04: opens the remembered membership for the same person', () => {
  expect(startPath('one', memberships, last)).toBe('/o/b');
});
it('USR-04: falls back to the first membership for another person, a departed member or no saved ID', () => {
  expect(startPath('two', memberships, last)).toBe('/o/a');
  expect(startPath('one', [{ orgId: 'a' }], last)).toBe('/o/a');
  expect(startPath('one', memberships, null)).toBe('/o/a');
});
it('USR-04: opens the picker without memberships', () => {
  expect(startPath('one', [], last)).toBe('/orgs');
});
