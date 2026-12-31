import { useTranslation } from 'react-i18next';
import { memo } from 'react';
import { NavLink } from 'react-router';
import { Avatar, RenderProbe } from '@/shared/ui';
import { type Conversation, personName } from '@/shared/api';
import { usePerson, memberLabel, MemberName, initialSource } from '@/features/members';
import { previewLine, type PreviewLine } from '../model/preview';

/** memo (TRD 8.7): `conversation` is the cached object, which keeps its reference while unchanged (E1). */
export const ConversationListItem = memo(function ConversationListItem({
  workspaceId,
  meId,
  conversation,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly conversation: Conversation;
}) {
  const { t } = useTranslation();
  const isGroup = conversation.kind === 'GROUP';
  const peerId = conversation.otherUserId ?? '';
  const fallback = conversation.otherUser === null ? undefined : personName(conversation.otherUser);
  const peer = usePerson(workspaceId, peerId, fallback); // TRD 8.11: the newest name
  const label = peer === undefined ? null : memberLabel(peer);
  const line = previewLine(conversation.lastMessage, meId);
  // F6: a group shows its own name (user content, any direction); its avatar letter comes from that name.
  const groupName = conversation.name ?? '';
  const avatarName = isGroup ? groupName : label === null ? '?' : initialSource(label);
  const unread = conversation.unreadCount;
  return (
    <RenderProbe id={`conversation:${conversation.id}`}>
      <li>
        <NavLink
          to={`/w/${workspaceId}/c/${conversation.id}`}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-sidebar-active focus-visible:outline-2 aria-[current=page]:bg-sidebar-active"
        >
          <Avatar id={peerId || conversation.id} name={avatarName} />
          <span className="min-w-0 flex-1">
            <span className={`block truncate ${unread > 0 ? 'font-semibold' : ''}`}>
              {isGroup ? (
                <span dir="auto">{groupName}</span>
              ) : peer === undefined ? (
                t('people.removedMember')
              ) : (
                <MemberName person={peer} />
              )}
            </span>
            <PreviewText line={line} />
          </span>
          {unread > 0 && (
            <span className="shrink-0 rounded-full bg-accent-soft px-2 text-xs font-semibold text-on-accent-soft">
              <span aria-hidden="true">{unread > 99 ? t('conversations.badgeMore') : unread}</span>
              <span className="sr-only">{t('shell.unread', { count: unread })}</span>
            </span>
          )}
        </NavLink>
      </li>
    </RenderProbe>
  );
});

function PreviewText({ line }: { readonly line: PreviewLine }) {
  const { t } = useTranslation();
  const own = (line.kind === 'text' || line.kind === 'deleted') && line.own;
  return (
    <span className="block truncate text-xs text-sidebar-ink-muted">
      {own && <>{t('conversations.you')} </>}
      {line.kind === 'none' && t('conversations.noMessages')}
      {line.kind === 'system' && t(`conversations.systemPreview.${line.key}`)}
      {line.kind === 'deleted' && t('timeline.deleted')}
      {line.kind === 'text' && (
        <>
          <bdi>{line.text}</bdi>
          {line.edited && <> {t('conversations.edited')}</>}
        </>
      )}
    </span>
  );
}
