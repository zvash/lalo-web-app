import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Trans, useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { ErrorCodes, isApiError, useApiClient, type OrgRole } from '@/shared/api';
import { errorKey } from '@/shared/i18n';
import { ConfirmDialog, InlineError, SelectField } from '@/shared/ui';
import { createDateFormatter } from '@/shared/lib/datetime';
import { notify } from '@/shared/lib/notifications';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { invitationsQuery } from '../api/queries';
import { useResendInvitationMutation, useRevokeInvitationMutation } from '../api/mutations';
import { cooldownUntil, minutesLeft } from '../model/cooldown';
import { InvitationRow } from './InvitationRow';
const choices = ['PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED', 'ALL'] as const;
interface Props {
  orgId: string;
  myRole: OrgRole;
  timeZone: string;
  fallbackFocus: RefObject<HTMLElement | null>;
}
export function InvitationList({ orgId, myRole, timeZone, fallbackFocus }: Props) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const choice = choices.find((c) => c === params.get('status')) ?? 'PENDING';
  const list = useInfiniteQuery(
    invitationsQuery(useApiClient(), orgId, choice === 'ALL' ? {} : { status: choice }),
  );
  const date = useMemo(() => createDateFormatter(timeZone), [timeZone]);
  const [target, setTarget] = useState<string | null>(null);
  const revoke = useRevokeInvitationMutation(orgId);
  const inFlight = useRef(new Set<string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  // src/features/invitations/ui/InvitationList.tsx — per-row state (D10)
  const { mutateAsync: resend } = useResendInvitationMutation(orgId); // `mutate` is stable
  const attempts = useRef(new Map<string, IdempotentAttempt<{ readonly id: string }>>()); // no re-render needed
  const [cooldowns, setCooldowns] = useState<
    Readonly<Record<string, { readonly until: number; readonly minutes: number }>>
  >({});
  const [limited, setLimited] = useState<ReadonlySet<string>>(new Set());

  const onResend = useCallback(
    (id: string) => {
      const attempt = nextAttempt(attempts.current.get(id) ?? null, { id }); // same invitation, same key until success
      attempts.current.set(id, attempt);
      if (inFlight.current.has(id)) return;
      inFlight.current.add(id);
      setPending(new Set(inFlight.current));
      void resend(attempt)
        .then(
          (invitation) => {
            attempts.current.delete(id); // the NEXT resend must get a new key, or the server replays this one (Step 9.3)
            notify({
              kind: 'success',
              key: 'invitations.resent',
              values: { email: invitation.email },
            });
          },
          (error: unknown) => {
            if (!isApiError(error)) return;
            const now = Date.now(); // in an event handler, not during render
            const until = error.is(ErrorCodes.RATE_LIMITED)
              ? cooldownUntil(now, error.retryAfterMs)
              : null;
            if (until !== null)
              setCooldowns((all) => ({
                ...all,
                [id]: { until, minutes: minutesLeft(until, now) },
              }));
            else if (error.is(ErrorCodes.INVITATION_SEND_LIMIT))
              setLimited((all) => new Set(all).add(id));
            else notify({ kind: 'error', key: errorKey(error) });
          },
        )
        .finally(() => {
          inFlight.current.delete(id);
          setPending(new Set(inFlight.current));
        });
    },
    [resend],
  );

  // One timer for the earliest cooldown; each run removes the cooldowns that are over (D10).
  useEffect(() => {
    const ends = Object.values(cooldowns).map((entry) => entry.until);
    if (ends.length === 0) return;
    const timer = setTimeout(
      () => {
        const now = Date.now();
        setCooldowns((all) =>
          Object.fromEntries(Object.entries(all).filter(([, entry]) => entry.until > now)),
        );
      },
      Math.max(0, Math.min(...ends) - Date.now()),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [cooldowns]);

  if (list.isPending) return <p aria-busy="true">{t('invitations.loading')}</p>;
  if (list.isError)
    return (
      <InlineError
        error={list.error}
        onRetry={() => {
          void list.refetch();
        }}
      />
    );
  const items = list.data.pages.flatMap((page) => page.items);
  const selected = items.find((i) => i.id === target);
  function close() {
    setTarget(null);
    revoke.reset();
  }
  return (
    <div className="flex flex-col gap-3">
      <SelectField
        label={t('invitations.show')}
        options={choices.map((value) => ({ value, label: t(`invitations.filter.${value}`) }))}
        value={choice}
        onChange={(event) => {
          setParams({ status: event.target.value });
        }}
      />
      {items.length === 0 ? (
        <p>{t('invitations.empty')}</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {items.map((item) => (
            <InvitationRow
              key={item.id}
              item={item}
              date={date}
              myRole={myRole}
              cooldown={cooldowns[item.id]?.minutes}
              limited={limited.has(item.id)}
              busy={pending.has(item.id)}
              onResend={onResend}
              onRevoke={setTarget}
            />
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <button
          className="self-start rounded border border-line px-3 py-2"
          type="button"
          disabled={list.isFetchingNextPage}
          onClick={() => {
            void list.fetchNextPage();
          }}
        >
          {t('members.showMore')}
        </button>
      )}
      <ConfirmDialog
        open={selected !== undefined}
        onClose={close}
        fallbackFocus={fallbackFocus}
        pending={revoke.isPending}
        error={revoke.isError ? t(errorKey(revoke.error)) : undefined}
        title={
          <Trans
            i18nKey="invitations.revokeTitle"
            values={{ email: selected?.email }}
            components={{ name: <bdi /> }}
          />
        }
        confirmLabel={t('invitations.revoke')}
        pendingLabel={t('invitations.revoking')}
        onConfirm={() => {
          if (selected)
            revoke.mutate(
              { id: selected.id },
              {
                onSuccess: () => {
                  close();
                  notify({ kind: 'success', key: 'invitations.revoked' });
                  requestAnimationFrame(() => {
                    fallbackFocus.current?.focus();
                  });
                },
              },
            );
        }}
      >
        {t('invitations.revokeBody')}
      </ConfirmDialog>
    </div>
  );
}
