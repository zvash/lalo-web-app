import { memo, type MouseEventHandler } from 'react';
import { useTranslation } from 'react-i18next';
import { personOfMember, type PersonName, type Member } from '@/shared/api';
import { Avatar } from '@/shared/ui';
import { initialSource, labelText, memberLabel } from '../model/member-label';
import { usePerson } from './use-person';
import { MemberName } from './MemberName';
interface MemberRowProps {
  workspaceId: string;
  member: Member;
  isSelf: boolean;
  showDetails: boolean;
  canMessage: boolean;
  messagePending: boolean;
  canRemove: boolean;
  canChangeRole: boolean;
  formatDate: (iso: string) => string;
  onAction: MouseEventHandler<HTMLButtonElement>;
}
export const MemberRow = memo(function MemberRow(props: MemberRowProps) {
  const { t } = useTranslation();
  const { member, workspaceId } = props;
  const details = props.showDetails ? member.details : undefined;
  const gone = details !== undefined && details.status !== 'ACTIVE';
  const newest = usePerson(workspaceId, member.userId, personOfMember(member));
  // Q7: Owners and Admins see who left by their names (from the row) with the status; everyone else is ACTIVE.
  const person: PersonName =
    gone || newest === undefined ? { ...personOfMember(member), status: 'ACTIVE' } : newest;
  const label = memberLabel(person);
  const name = labelText(label) ?? '';
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Avatar id={member.userId} name={initialSource(label)} />
      <div className="min-w-40 flex-1 wrap-anywhere">
        <p className="flex items-center gap-2 font-medium">
          <MemberName person={person} />
          {props.isSelf && <span className="text-sm text-ink-muted">{t('members.you')}</span>}
        </p>
        <p className="text-sm text-ink-muted">
          {label.kind === 'nickname' && <span dir="ltr">@{person.username}</span>}
          {details !== undefined && (
            <>
              {label.kind === 'nickname' && ' · '}
              <span dir="auto">{details.email}</span>
              {' · '}
              {t(`members.filter.${details.status}`)}
              {' · '}
              {t('members.joined', { date: props.formatDate(details.joinedAt) })}
              {details.status !== 'ACTIVE' && details.endedAt !== null && (
                <>
                  {' · '}
                  {t(`members.ended.${details.status}`, {
                    date: props.formatDate(details.endedAt),
                  })}
                </>
              )}
            </>
          )}
        </p>
      </div>
      {details !== undefined && <span className="text-sm">{t(`roles.${details.role}`)}</span>}
      {props.isSelf && (
        <button
          className="rounded px-2 py-1 text-sm font-medium text-accent hover:underline"
          type="button"
          data-action="names"
          data-user-id={member.userId}
          onClick={props.onAction}
        >
          {t('members.editOwnNames')}
        </button>
      )}
      {props.canChangeRole && (
        <button
          className="rounded px-2 py-1 text-sm font-medium text-accent hover:underline"
          type="button"
          data-action="role"
          data-user-id={member.userId}
          onClick={props.onAction}
          aria-label={t('members.changeRoleOf', { name })}
        >
          {t('members.changeRole')}
        </button>
      )}
      {props.canMessage && (
        <button
          type="button"
          className="rounded px-2 py-1 text-sm font-medium text-accent hover:underline disabled:opacity-60"
          data-action="message"
          data-user-id={member.userId}
          disabled={props.messagePending}
          onClick={props.onAction}
          aria-label={t('members.messageTo', { name })}
        >
          {t('members.message')}
        </button>
      )}
      {props.canRemove && (
        <button
          className="rounded px-2 py-1 text-sm font-medium text-accent hover:underline"
          type="button"
          data-action="remove"
          data-user-id={member.userId}
          onClick={props.onAction}
          aria-label={t('members.removeOf', { name })}
        >
          {t('members.remove')}
        </button>
      )}
    </li>
  );
});
