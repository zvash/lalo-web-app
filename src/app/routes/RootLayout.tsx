import { useLocation, useMatches, Outlet } from 'react-router';
import { useAuthSnapshot, SessionEndedScreen, StartPage } from '@/features/auth';
import { SignedInGate } from './SignedInGate';
import { RealtimeProvider } from '../realtime/RealtimeProvider';
import { accessOf } from './route-access';
// RootLayout.tsx
export function RootLayout() {
  const auth = useAuthSnapshot();
  const access = accessOf(useMatches().map((match) => match.handle));
  const location = useLocation();

  if (access === 'callback') return <Outlet />;
  if (auth.status === 'ended') return <SessionEndedScreen />;
  if (access === 'public') return <Outlet />;
  if (auth.status === 'signedOut')
    return <StartPage returnTo={`${location.pathname}${location.search}`} />;
  // key: another user in another tab remounts everything below (Q7)
  return (
    <SignedInGate key={auth.userId}>
      {/* After GET /v1/me (SignedInGate renders children only then); unmounts on sign-out (TRD 7.8.2). */}
      <RealtimeProvider>
        <Outlet />
      </RealtimeProvider>
    </SignedInGate>
  );
}
