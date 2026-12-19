export type RouteAccess = 'signedIn' | 'public' | 'callback';
export interface RouteHandle {
  readonly access: RouteAccess;
}
export const publicRoute: RouteHandle = { access: 'public' };

/** The access rule of the deepest matched route; routes without a handle need a session. */
export function accessOf(handles: readonly unknown[]): RouteAccess {
  const handle = handles.at(-1);
  if (typeof handle === 'object' && handle !== null && 'access' in handle) {
    if (handle.access === 'public' || handle.access === 'callback') return handle.access;
  }
  return 'signedIn';
}
