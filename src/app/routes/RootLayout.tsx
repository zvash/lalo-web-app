import { Outlet } from 'react-router';

/**
 * Top of the route tree. Milestone F1 adds the auth gate here: signed-out users see the
 * sign-in page, signed-in users get the app shell with the real-time connection.
 */
export function RootLayout() {
  return <Outlet />;
}
