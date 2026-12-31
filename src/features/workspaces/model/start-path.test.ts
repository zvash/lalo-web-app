import { it, expect } from 'vitest';
import { startPath } from './start-path';
const memberships = [{ workspaceId: 'a' }, { workspaceId: 'b' }];
const last = { userId: 'one', workspaceId: 'b' };
it('USR-04: opens the remembered membership for the same person', () => {
  expect(startPath('one', memberships, last)).toBe('/w/b');
});
it('USR-04: falls back to the first membership for another person, a departed member or no saved ID', () => {
  expect(startPath('two', memberships, last)).toBe('/w/a');
  expect(startPath('one', [{ workspaceId: 'a' }], last)).toBe('/w/a');
  expect(startPath('one', memberships, null)).toBe('/w/a');
});
it('USR-04: opens the picker without memberships', () => {
  expect(startPath('one', [], last)).toBe('/workspaces');
});
