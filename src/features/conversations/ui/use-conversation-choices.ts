import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { NO_PEOPLE, peopleQuery, personName, useApiClient, type Conversation } from '@/shared/api';
import { labelText, memberLabel } from '@/features/members';
import { conversationsQuery } from '../api/queries';

export interface ConversationChoice {
  readonly id: string;
  readonly kind: Conversation['kind'];
  readonly otherUserId: string | null;
  readonly name: string;
}

const NONE: readonly Conversation[] = [];

/** The conversations of the sidebar as plain choices, for a <select>: groups first, then direct messages (F6 Q15). */
export function useConversationChoices(workspaceId: string): readonly ConversationChoice[] {
  const { t } = useTranslation();
  const api = useApiClient();
  const items =
    useQuery({ ...conversationsQuery(api, workspaceId), select: (s) => s.items }).data ?? NONE;
  const people = useQuery(peopleQuery(workspaceId)).data ?? NO_PEOPLE;
  const nameOf = (c: Conversation) => {
    if (c.kind === 'GROUP') return c.name ?? '';
    const person =
      people[c.otherUserId ?? ''] ?? (c.otherUser === null ? undefined : personName(c.otherUser));
    if (person === undefined) return t('people.removedMember');
    const label = memberLabel(person);
    return (
      labelText(label) ??
      t(label.kind === 'deleted' ? 'people.deletedUser' : 'people.removedMember')
    );
  };
  const choice = (c: Conversation): ConversationChoice => ({
    id: c.id,
    kind: c.kind,
    otherUserId: c.otherUserId,
    name: nameOf(c),
  });
  return [
    ...items.filter((c) => c.kind === 'GROUP').map(choice),
    ...items.filter((c) => c.kind === 'DIRECT').map(choice),
  ];
}
