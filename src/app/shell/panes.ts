export type Pane = 'list' | 'main';
export const ORG_HOME_ROUTE_ID = 'org-home';

/**
 * Below 768 px the shell shows one pane (TRD 8.2): the list (sidebar) on the organization home, the main pane
 * on every page below it (settings now; conversations in F4). From 768 px both are visible.
 */
export function activePane(routeIds: readonly string[]): Pane {
  return routeIds.at(-1) === ORG_HOME_ROUTE_ID ? 'list' : 'main';
}
