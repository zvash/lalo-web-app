import { it, expect, vi } from 'vitest';
import { render, act, screen } from '@testing-library/react';
import { createStorageHub } from '@/test/fakes/memory-storage';
import { FakeLocks } from '@/test/fakes/fake-locks';
import { FakeOidcProtocol } from '@/test/fakes/fake-oidc-protocol';
import { localStore, sessionStore } from '@/shared/lib/storage';
import { AuthSession } from '../model/auth-session';
import { useAuthSnapshot } from './session';
import { AuthSessionProvider } from './AuthSessionContext';
function Status() {
  return <output>{useAuthSnapshot().status}</output>;
}
it('ID-12: useAuthSnapshot re-renders on a status change', () => {
  const hub = createStorageHub();
  const protocol = new FakeOidcProtocol();
  hub.seed(protocol.issue());
  const session = new AuthSession({
    protocol,
    tokens: hub.tab(),
    locks: new FakeLocks(),
    invites: localStore,
    reauth: sessionStore,
    signedOutPath: '/signed-out',
    browser: {
      navigate: vi.fn(),
      currentPath: () => '/',
      isOnline: () => true,
      onWake: vi.fn(),
      submitSignOut: vi.fn(),
    },
  });
  render(
    <AuthSessionProvider session={session}>
      <Status />
    </AuthSessionProvider>,
  );
  expect(screen.getByText('signedIn')).toBeVisible();
  act(() => {
    session.endSession('revoked');
  });
  expect(screen.getByText('ended')).toBeVisible();
});
