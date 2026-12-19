import { it, expect } from 'vitest';
import { activePane, ORG_HOME_ROUTE_ID } from './panes';
it('TRD 8.2: organization home is the list pane', () => {
  expect(activePane(['root', 'o', ORG_HOME_ROUTE_ID])).toBe('list');
});
it('TRD 8.2: every child page is the main pane', () => {
  expect(activePane(['root', 'o', 'settings-id'])).toBe('main');
  expect(activePane([ORG_HOME_ROUTE_ID, 'conversation'])).toBe('main');
});
