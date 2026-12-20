import { useRef, useState, useMemo, type SubmitEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { can } from '@/features/organizations';
import { isApiError, type InviteRole, type OrgRole } from '@/shared/api';
import { Dialog, TextAreaField, SelectField } from '@/shared/ui';
import { errorKey } from '@/shared/i18n';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { createDateFormatter } from '@/shared/lib/datetime';
import { useInviteMutation, type InviteBody } from '../api/mutations';
import { parseAddresses, addressesAt, checkAddresses } from '../model/addresses';
export interface InviteProps {
  orgId: string;
  orgName: string;
  myRole: OrgRole;
  timeZone: string;
}
interface Props {
  myRole: OrgRole;
  invite: ReturnType<typeof useInviteMutation>;
  onClose: () => void;
}
export function InviteDialog({
  orgId,
  orgName,
  myRole,
  timeZone,
  open,
  onClose,
}: InviteProps & { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const invite = useInviteMutation(orgId);
  const date = useMemo(() => createDateFormatter(timeZone), [timeZone]);
  function close() {
    invite.reset();
    onClose();
  }
  return (
    <Dialog
      open={open}
      onClose={close}
      busy={invite.isPending}
      title={
        <Trans i18nKey="invite.title" values={{ org: orgName }} components={{ name: <bdi /> }} />
      }
    >
      {invite.isSuccess ? (
        <>
          <table className="w-full table-fixed text-start text-sm">
            <caption className="mb-2 text-start font-semibold">{t('invite.results')}</caption>
            <thead>
              <tr>
                <th scope="col" className="text-start">
                  {t('invite.address')}
                </th>
                <th scope="col" className="text-start">
                  {t('invite.resultLabel')}
                </th>
              </tr>
            </thead>
            <tbody>
              {invite.data.items.map((item) => (
                <tr key={item.email} className="border-t border-line">
                  <td className="py-2 pe-2 wrap-anywhere" dir="ltr">
                    {item.email}
                  </td>
                  <td>
                    {t(`invite.result.${item.result}`, {
                      date: item.expiresAt ? date(item.expiresAt) : '',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                invite.reset();
              }}
            >
              {t('invite.more')}
            </button>
            <button
              type="button"
              className="rounded bg-accent px-3 py-2 text-on-accent"
              onClick={close}
            >
              {t('invite.done')}
            </button>
          </div>
        </>
      ) : (
        <InviteForm invite={invite} myRole={myRole} onClose={close} />
      )}
    </Dialog>
  );
}
// src/features/invitations/ui/InviteDialog.tsx — the form part
function InviteForm({ myRole, invite, onClose }: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [role, setRole] = useState<InviteRole>('MEMBER');
  const parsed = parseAddresses(text); // derived on every render, never stored (D5)
  const [shownProblem, setShownProblem] = useState<{
    readonly reason: NonNullable<ReturnType<typeof checkAddresses>>;
    readonly addresses: string;
  } | null>(null);
  const attempt = useRef<IdempotentAttempt<InviteBody> | null>(null); // one key per action (F2 C5)

  const area = useRef<HTMLTextAreaElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invite.isPending) return;
    const reason = checkAddresses(parsed);
    if (reason !== null) {
      setShownProblem({ reason, addresses: parsed.invalid.join(', ') });
      area.current?.focus();
      return;
    }
    setShownProblem(null);
    attempt.current = nextAttempt(attempt.current, { emails: parsed.valid, role });
    invite.mutate(attempt.current, {
      onSuccess: () => {
        attempt.current = null;
        // the dialog switches to the results table
      },
      onError: (error) => {
        const bad = isApiError(error)
          ? addressesAt(error.fieldErrors, attempt.current?.body.emails ?? [])
          : [];
        if (bad.length > 0) area.current?.focus();
        if (bad.length > 0)
          setShownProblem({ reason: 'INVALID_FORMAT', addresses: bad.join(', ') });
      },
    });
  }

  const summary =
    t('invite.summary', { count: parsed.valid.length }) +
    (parsed.duplicates > 0 ? ` ${t('invite.duplicates', { count: parsed.duplicates })}` : '');
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextAreaField
        ref={area}
        name="emails"
        label={t('invite.addresses')}
        dir="auto"
        readOnly={invite.isPending}
        rows={5}
        spellCheck={false}
        autoComplete="off"
        hint={t('invite.addressesHint')}
        value={text}
        error={
          shownProblem === null
            ? undefined
            : t(`fields.emails.${shownProblem.reason}`, { addresses: shownProblem.addresses })
        }
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <p className="text-sm text-ink-muted" aria-live="polite">
        {summary}
      </p>
      {can(myRole, 'invitations.inviteAdmin') ? (
        <SelectField
          disabled={invite.isPending}
          label={t('invite.role')}
          value={role}
          options={[
            { value: 'MEMBER', label: t('roles.MEMBER') },
            { value: 'ADMIN', label: t('roles.ADMIN') },
          ]}
          onChange={(event) => {
            setRole(event.target.value === 'ADMIN' ? 'ADMIN' : 'MEMBER');
          }}
        />
      ) : (
        <p className="text-sm text-ink-muted">{t('invite.memberOnly')}</p> // PRD 8: only an Owner invites an Admin
      )}
      {invite.isError && shownProblem === null && (
        <p role="alert" className="text-danger">
          {t(errorKey(invite.error))}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} disabled={invite.isPending}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 text-on-accent"
          disabled={invite.isPending}
        >
          {invite.isPending ? t('invite.sending') : t('invite.send')}
        </button>
      </div>
    </form>
  );
}
