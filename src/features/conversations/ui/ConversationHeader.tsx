// src/features/conversations/ui/ConversationHeader.tsx
export function ConversationHeader({
  orgId,
  conversation,
  headingRef,
}: {
  readonly orgId: string;
  readonly conversation: Conversation | undefined;
  readonly headingRef: Ref<HTMLHeadingElement>;
}) {
  const { t } = useTranslation();
  const peer = usePerson(
    orgId,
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
      back={{ to: `/o/${orgId}`, label: t('shell.back') }}
      headingRef={headingRef}
    />
  );
}

import { useTranslation } from 'react-i18next';
import type { Ref } from 'react';
import { PaneHeader } from '@/shared/ui';
import { type Conversation, personName } from '@/shared/api';
import { usePerson, MemberName } from '@/features/members';
