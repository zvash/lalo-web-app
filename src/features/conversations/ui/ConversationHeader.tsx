import { useTranslation } from 'react-i18next';
import type { ReactNode, Ref } from 'react';
import { PaneHeader } from '@/shared/ui';
import { type Conversation, personName } from '@/shared/api';
import { usePerson, MemberName } from '@/features/members';

export function ConversationHeader({
  workspaceId,
  conversation,
  headingRef,
  actions,
}: {
  readonly workspaceId: string;
  readonly conversation: Conversation | undefined;
  readonly headingRef: Ref<HTMLHeadingElement>;
  /** F6: the group details button (from the groups feature, passed in by the page, TRD 6.2). */
  readonly actions?: ReactNode;
}) {
  const { t } = useTranslation();
  const peer = usePerson(
    workspaceId,
    conversation?.otherUserId ?? '',
    conversation?.otherUser ? personName(conversation.otherUser) : undefined,
  );
  const title =
    conversation === undefined ? (
      ''
    ) : conversation.kind === 'GROUP' ? (
      <span dir="auto">{conversation.name}</span>
    ) : peer === undefined ? (
      t('people.removedMember')
    ) : (
      <MemberName person={peer} />
    );
  return (
    <PaneHeader
      title={title}
      back={{ to: `/o/${workspaceId}`, label: t('shell.back') }}
      headingRef={headingRef}
    >
      {actions}
    </PaneHeader>
  );
}
