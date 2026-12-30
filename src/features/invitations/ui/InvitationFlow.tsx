import { useState, useEffect, useMemo, type SubmitEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { isApiError, useApiClient, type Organization } from '@/shared/api';
import { errorKey, serverFieldProblems } from '@/shared/i18n';
import { createDateTimeFormatter } from '@/shared/lib/datetime';
import { checkUsername, normalizeUsername } from '@/shared/lib/username';
import { InlineError, TextField, useFieldErrors } from '@/shared/ui';
import { inviteOutcome, type InviteOutcome } from '../model/invite-outcome';
import { invitationPreviewQuery } from '../api/queries';
import { useAcceptInvitationMutation } from '../api/mutations';
interface Props {
  token: string;
  signedIn: boolean;
  signIn: ReactNode;
  onFinal: () => void;
  onJoined: (org: Organization) => void;
  onSignOut: () => void;
}
type JoinProps = Omit<Props, 'signedIn' | 'signIn'> & { orgName: string };
function FinalMessage({
  error,
  outcome,
  signedIn,
  onSignOut,
}: {
  error: unknown;
  outcome: Extract<InviteOutcome, { kind: 'final' }>;
  signedIn: boolean;
  onSignOut: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <p role="alert" className="text-danger">
        {t(errorKey(error))}
      </p>
      {signedIn && outcome.signOut && (
        <>
          <p>{t('invite.signOutHint')}</p>
          <button type="button" className="rounded border border-line p-2" onClick={onSignOut}>
            {t('auth.signOut')}
          </button>
        </>
      )}
      {signedIn && outcome.openWorkspaces && (
        <Link className="underline" to="/">
          {t('invite.openWorkspaces')}
        </Link>
      )}
    </>
  );
}
// src/features/invitations/ui/InvitationFlow.tsx
export function InvitationFlow({ token, signedIn, signIn, onFinal, onJoined, onSignOut }: Props) {
  const { t } = useTranslation();
  const preview = useQuery(invitationPreviewQuery(useApiClient(), token));
  const formatExpiry = useMemo(() => createDateTimeFormatter(), []); // the browser's time zone: no profile yet
  const previewOutcome = isApiError(preview.error) ? inviteOutcome('preview', preview.error) : null;
  const previewFinal = previewOutcome?.kind === 'final';
  useEffect(() => {
    if (previewFinal) onFinal(); // syncing with storage, once per final result
  }, [previewFinal, onFinal]);

  if (preview.isPending) return <p aria-busy="true">{t('invite.loading')}</p>;
  if (preview.isError) {
    return previewOutcome?.kind === 'final' ? (
      <FinalMessage
        error={preview.error}
        outcome={previewOutcome}
        signedIn={signedIn}
        onSignOut={onSignOut}
      />
    ) : (
      <InlineError
        error={preview.error}
        onRetry={() => {
          void preview.refetch();
        }}
      />
    );
  }
  const { organizationName, inviterName, expiresAt } = preview.data;
  return (
    <section aria-labelledby="invite-title" className="flex flex-col gap-4">
      <h1 id="invite-title" className="text-2xl font-semibold">
        <Trans
          i18nKey="invite.previewTitle"
          values={{ inviter: inviterName, org: organizationName }}
          components={{ inviter: <bdi />, org: <bdi /> }}
        />
      </h1>
      <p className="text-ink-muted">{t('invite.expires', { date: formatExpiry(expiresAt) })}</p>
      {signedIn ? (
        <JoinForm
          token={token}
          orgName={organizationName}
          onFinal={onFinal}
          onJoined={onJoined}
          onSignOut={onSignOut}
        />
      ) : (
        <>
          <p>{t('invite.signInHint')}</p>
          {signIn}
        </>
      )}
    </section>
  );
}

function JoinForm({ token, orgName, onFinal, onJoined, onSignOut }: JoinProps) {
  const { t } = useTranslation();
  const accept = useAcceptInvitationMutation(token);
  const [username, setUsername] = useState('');
  const final = isApiError(accept.error) ? inviteOutcome('accept', accept.error) : null;
  const { formRef, errors, show } = useFieldErrors();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (accept.isPending) return;
    const normalized = normalizeUsername(username); // '@/shared/lib/username' (Step 4.2)
    const body = normalized === '' ? {} : { username: normalized }; // ORG-17: empty → the server keeps or picks one
    const reason = body.username === undefined ? null : checkUsername(body.username);
    show(reason === null ? [] : [{ field: 'username', reason }]);
    if (reason !== null) return;
    accept.mutate(body, {
      onSuccess: onJoined,
      onError: (error) => {
        if (!isApiError(error)) return;
        const outcome = inviteOutcome('accept', error);
        if (outcome.kind === 'username')
          show(serverFieldProblems(error, { USERNAME_TAKEN: 'username' }));
        if (outcome.kind === 'final') {
          onFinal();
        }
      },
    });
  }

  if (final?.kind === 'final')
    return <FinalMessage error={accept.error} outcome={final} signedIn onSignOut={onSignOut} />;
  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        readOnly={accept.isPending}
        name="username"
        label={t('invite.username')}
        dir="ltr"
        autoComplete="off"
        spellCheck={false}
        hint={t('invite.usernameHint')}
        value={username}
        error={errors.username && t(errors.username)}
        onChange={(event) => {
          setUsername(event.target.value);
        }}
      />
      {accept.isError && Object.keys(errors).length === 0 && (
        <p role="alert" className="text-danger">
          {t(errorKey(accept.error))}
        </p> // retry kind: the button works again
      )}
      <button
        type="submit"
        disabled={accept.isPending}
        className="rounded-lg bg-accent px-4 py-3 font-semibold text-on-accent disabled:opacity-60"
      >
        <Trans
          i18nKey={accept.isPending ? 'invite.joining' : 'invite.join'}
          values={{ org: orgName }}
          components={{ org: <bdi /> }}
        />
      </button>
    </form>
  );
}
