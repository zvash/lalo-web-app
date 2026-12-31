import { RemoveMemberDialog } from './RemoveMemberDialog';
import { ChangeRoleDialog } from './ChangeRoleDialog';
import { useState, useCallback, useMemo, type MouseEvent, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { can } from '@/features/organizations';
import { InlineError, SelectField } from '@/shared/ui';
import { useApiClient, type OrgRole } from '@/shared/api';
import { createDateFormatter } from '@/shared/lib/datetime';
import { membersQuery } from '../api/queries';
import { statusChoice, memberFilter } from '../model/member-filter';
import { rowActions } from '../model/member-actions';
import { usePerson } from './use-person';
import { OwnNamesDialog } from './OwnNamesDialog';
import { MemberRow } from './MemberRow';
interface MemberListProps {
  onMessage?: (id: string) => void;
  messagePendingFor?: string | null;
  workspaceId: string;
  orgName: string;
  viewer: { userId: string; role: OrgRole; timeZone: string };
  fallbackFocus: RefObject<HTMLElement | null>;
}
export function MemberList({
  workspaceId,
  orgName,
  viewer,
  onMessage,
  messagePendingFor,
  fallbackFocus,
}: MemberListProps) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const choice = statusChoice(params.get('status'), can(viewer.role, 'members.readDetails'));
  const members = useInfiniteQuery(membersQuery(useApiClient(), workspaceId, memberFilter(choice)));
  const formatDate = useMemo(() => createDateFormatter(viewer.timeZone), [viewer.timeZone]);
  const [open, setOpen] = useState<{
    readonly kind: 'names' | 'role' | 'remove';
    readonly userId: string;
  } | null>(null);
  // One stable handler for all rows (TRD 8.7, D10): the row says who and what in data-* attributes.
  const onAction = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { action, userId } = event.currentTarget.dataset;
      if (action === 'message' && userId !== undefined) onMessage?.(userId);
      if ((action === 'names' || action === 'role' || action === 'remove') && userId !== undefined)
        setOpen({ kind: action, userId });
    },
    [onMessage],
  );

  const own = usePerson(workspaceId, viewer.userId);
  const items = members.data?.pages.flatMap((page) => page.items) ?? [];
  const target = items.find((m) => m.userId === open?.userId);
  return (
    <div className="flex flex-col gap-3">
      {choice !== null && (
        <SelectField
          label={t('members.show')}
          value={choice}
          options={(['ACTIVE', 'LEFT', 'REMOVED', 'ALL'] as const).map((value) => ({
            value,
            label: t(`members.filter.${value}`),
          }))}
          onChange={(event) => {
            setParams({ status: event.target.value });
          }}
        />
      )}
      {members.isPending ? (
        <p aria-busy="true">{t('members.loading')}</p>
      ) : members.isError ? (
        <InlineError
          error={members.error}
          onRetry={() => {
            void members.refetch();
          }}
        />
      ) : items.length === 0 ? (
        <p>{t('members.empty')}</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {items.map((member) => {
            const actions = rowActions(viewer, member);
            return (
              <MemberRow
                key={member.userId}
                workspaceId={workspaceId}
                member={member}
                isSelf={actions.isSelf}
                showDetails={choice !== null}
                canChangeRole={actions.canChangeRole}
                canMessage={actions.canMessage && !!onMessage}
                messagePending={messagePendingFor === member.userId}
                canRemove={actions.canRemove}
                formatDate={formatDate}
                onAction={onAction}
              />
            );
          })}
        </ul>
      )}
      {members.hasNextPage && (
        <button
          type="button"
          disabled={members.isFetchingNextPage}
          onClick={() => {
            void members.fetchNextPage();
          }}
          className="self-start rounded-md border border-line px-3 py-2"
        >
          {members.isFetchingNextPage ? t('members.loadingMore') : t('members.showMore')}
        </button>
      )}
      {own && (
        <OwnNamesDialog
          current={own}
          workspaceId={workspaceId}
          orgName={orgName}
          open={open?.kind === 'names'}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {open?.kind === 'role' && (
        <ChangeRoleDialog
          open
          userId={open.userId}
          currentRole={target?.details?.role}
          workspaceId={workspaceId}
          fallbackFocus={fallbackFocus}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {open?.kind === 'remove' && (
        <RemoveMemberDialog
          open
          orgName={orgName}
          userId={open.userId}
          workspaceId={workspaceId}
          fallbackFocus={fallbackFocus}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
