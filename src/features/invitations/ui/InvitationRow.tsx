import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Invitation, OrgRole } from '@/shared/api';
import { can } from '@/features/organizations';
interface Props {
  item: Invitation;
  myRole: OrgRole;
  date: (iso: string) => string;
  cooldown?: number;
  limited: boolean;
  busy: boolean;
  onResend: (id: string) => void;
  onRevoke: (id: string) => void;
}
export const InvitationRow = memo(function InvitationRow({
  item,
  myRole,
  date,
  cooldown,
  limited,
  busy,
  onResend,
  onRevoke,
}: Props) {
  const { t } = useTranslation();
  const { email, status, role, id } = item;
  return (
    <li className="flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-40 flex-1 wrap-anywhere">
        <p className="font-medium" dir="ltr">
          {email}
        </p>
        <p className="text-sm text-ink-muted">
          {t(`roles.${role}`)} · {t(`invitations.filter.${status}`)} ·{' '}
          {t('invitations.sent', { date: date(item.lastSentAt) })}
        </p>
        <p className="text-sm text-ink-muted">
          {status === 'PENDING' && t('invitations.worksUntil', { date: date(item.expiresAt) })}
          {status === 'EXPIRED' && t('invitations.expiredOn', { date: date(item.expiresAt) })}
          {status === 'ACCEPTED' &&
            item.acceptedAt &&
            t('invitations.acceptedOn', { date: date(item.acceptedAt) })}
        </p>
      </div>
      {status === 'PENDING' && (
        <>
          {can(myRole, role === 'ADMIN' ? 'invitations.resendAdmin' : 'invitations.manage') && (
            <button
              type="button"
              className="rounded border border-line px-3 py-2 text-sm disabled:opacity-60"
              aria-label={t('invitations.resendFor', { email })}
              disabled={busy || limited || cooldown !== undefined}
              onClick={() => {
                onResend(id);
              }}
            >
              {t('invitations.resend')}
            </button>
          )}
          <button
            type="button"
            className="rounded px-3 py-2 text-sm text-danger"
            aria-label={t('invitations.revokeFor', { email })}
            disabled={busy}
            onClick={() => {
              onRevoke(id);
            }}
          >
            {t('invitations.revoke')}
          </button>
          {(limited || cooldown !== undefined) && (
            <p role="status" className="w-full text-sm">
              {limited
                ? t('invitations.sendLimit')
                : t('invitations.cooldown', { count: cooldown })}
            </p>
          )}
        </>
      )}
    </li>
  );
});
