import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuthSession, useAuthSnapshot, SignInActions } from '@/features/auth';
import { InvitationFlow } from '@/features/invitations';
import { localStore } from '@/shared/lib/storage';
import { readPendingInvite, clearPendingInvite } from '../boot/capture-invite-fragment';
import { initialInviteCapture } from '../boot/invite-fragment-guard';
function InviteMessage({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-ink-muted">{body}</p>
    </main>
  );
}
// src/app/routes/InvitePage.tsx
export function InvitePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const auth = useAuthSession();
  const signedIn = useAuthSnapshot().status === 'signedIn';
  // Read once (the token does not change while the page is open). Later clearing only touches storage.
  const [token] = useState(() =>
    initialInviteCapture.kind === 'invalid'
      ? null
      : readPendingInvite({ store: localStore, now: () => Date.now() }),
  );
  const clear = useCallback(() => {
    if (token !== null && readPendingInvite({ store: localStore, now: Date.now }) === token)
      clearPendingInvite({ store: localStore });
  }, [token]); // Q5: local storage

  if (initialInviteCapture.kind === 'invalid')
    return <InviteMessage title={t('invite.invalidTitle')} body={t('invite.invalidBody')} />;
  if (token === null)
    return (
      <InviteMessage
        title={t('invite.missingTitle')}
        body={t(signedIn ? 'invite.missingSignedIn' : 'invite.missingBody')}
      />
    ); // Q5
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <InvitationFlow
        token={token}
        signedIn={signedIn}
        signIn={<SignInActions returnTo="/invite" register />}
        onFinal={clear}
        onJoined={(org) => {
          clear();
          void navigate(`/o/${org.id}`, { replace: true });
        }}
        onSignOut={() => {
          void auth.signOut();
        }}
      />
    </main>
  );
}
