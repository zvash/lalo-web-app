import { memo, useCallback, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import { personOfGroupMember, useApiClient, type GroupMember } from '@/shared/api';
import { Avatar, InlineError } from '@/shared/ui';
import {
  initialSource,
  memberLabel,
  MemberName,
  useLabelString,
  usePerson,
} from '@/features/members';
import { groupMembersQuery } from '../api/queries';

/**
 * GRP-15: everyone in the group, with the creator badge. Server order (user ID); "Show more" for a second page.
 * The creator sees "Remove" on every other active row (GRP-07); one handler for all rows (TRD 8.7).
 */
export function GroupMembers({
  workspaceId,
  conversationId,
  meId,
  canRemove,
  onRemove,
}: {
  readonly workspaceId: string;
  readonly conversationId: string;
  readonly meId: string;
  readonly canRemove: boolean;
  readonly onRemove: (userId: string) => void;
}) {
  const { t } = useTranslation();
  const members = useInfiniteQuery(groupMembersQuery(useApiClient(), workspaceId, conversationId));
  const onAction = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const userId = event.currentTarget.dataset.userId;
      if (userId !== undefined) onRemove(userId);
    },
    [onRemove],
  );
  if (members.isPending) return <p aria-busy="true">{t('groups.loadingMembers')}</p>;
  if (members.isError)
    return (
      <InlineError
        error={members.error}
        onRetry={() => {
          void members.refetch();
        }}
      />
    );
  const rows = members.data.pages.flatMap((page) => page.items);
  return (
    <section aria-labelledby="group-members-title" className="flex flex-col gap-2">
      <h3 id="group-members-title" className="font-semibold">
        {t('groups.membersTitle')}
      </h3>
      <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
        {rows.map((member) => (
          <GroupMemberRow
            key={member.userId}
            workspaceId={workspaceId}
            member={member}
            isMe={member.userId.toLowerCase() === meId.toLowerCase()}
            removable={canRemove && member.status === 'ACTIVE'}
            onAction={onAction}
          />
        ))}
      </ul>
      {members.hasNextPage && (
        <button
          type="button"
          disabled={members.isFetchingNextPage}
          onClick={() => {
            void members.fetchNextPage();
          }}
          className="self-start text-accent underline"
        >
          {t('groups.showMore')}
        </button>
      )}
    </section>
  );
}

const GroupMemberRow = memo(function GroupMemberRow({
  workspaceId,
  member,
  isMe,
  removable,
  onAction,
}: {
  readonly workspaceId: string;
  readonly member: GroupMember;
  readonly isMe: boolean;
  readonly removable: boolean;
  readonly onAction: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { t } = useTranslation();
  // TRD 8.11: the newest name; REMOVED (a pending organization exit) shows "Removed member".
  const person = usePerson(workspaceId, member.userId, personOfGroupMember(member));
  const name = useLabelString(person);
  return (
    <li className="flex items-center gap-2 py-1">
      <Avatar
        id={member.userId}
        name={person === undefined ? '?' : initialSource(memberLabel(person))}
      />
      <span className="min-w-0 flex-1 truncate">
        {person === undefined ? name : <MemberName person={person} />}
      </span>
      {member.role === 'CREATOR' && (
        <span className="rounded-full bg-accent-soft px-2 text-xs font-semibold text-on-accent-soft">
          {t('groups.creator')}
        </span>
      )}
      {isMe && <span className="text-xs text-ink-muted">{t('groups.you')}</span>}
      {removable && !isMe && (
        <button
          type="button"
          data-user-id={member.userId}
          onClick={onAction}
          aria-label={t('groups.removeOf', { name })}
          className="rounded border border-line px-2 py-0.5 text-sm"
        >
          {t('groups.remove')}
        </button>
      )}
    </li>
  );
});
