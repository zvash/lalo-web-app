import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sessionStore } from '@/shared/lib/storage';
import { readPendingInvite } from '../boot/capture-invite-fragment';
import { initialInviteCapture } from '../boot/invite-fragment-guard';

/**
 * /invite (PRD F2, ORG-05, ORG-06). The token was already taken from the URL by the
 * invite fragment guard. Milestone F3 adds the preview (GET /v1/invitations/{token}),
 * sign-in or sign-up, and accept.
 */
export function InvitePage() {
  const { t } = useTranslation();
  // Read once, when the page opens (the token does not change while the page is open).
  const [state] = useState(() => {
    if (initialInviteCapture.kind === 'invalid') return 'invalid' as const;
    const token = readPendingInvite({ store: sessionStore, now: () => Date.now() });
    return token === null ? ('missing' as const) : ('found' as const);
  });

  const title = {
    found: t('invite.foundTitle'),
    invalid: t('invite.invalidTitle'),
    missing: t('invite.missingTitle'),
  }[state];
  const body = {
    found: t('invite.foundBody'),
    invalid: t('invite.invalidBody'),
    missing: t('invite.missingBody'),
  }[state];

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="text-ink-muted">{body}</p>
    </main>
  );
}
