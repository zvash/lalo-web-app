import { useTranslation } from 'react-i18next';
import { memberLabel } from '../model/member-label';
import { usePerson } from './use-person';

/**
 * A person inside an English UI sentence (TRD 8.4, 8.11, F6 Q2): the text for a <Trans> value and the direction of
 * the <bdi> around it. Nickname → its own direction (auto); @username → ltr; the signed-in person → "You"/"you";
 * a person the cache does not know yet → "Someone"; a former member → "A removed member" (never their old name).
 * `start` picks the capital form for the first word of a sentence.
 */
export interface SentenceName {
  readonly text: string;
  readonly dir: 'auto' | 'ltr' | undefined;
}

export function useSentenceName(
  workspaceId: string,
  meId: string,
  userId: string | null,
  start: boolean,
): SentenceName {
  const { t } = useTranslation();
  const person = usePerson(workspaceId, userId ?? ''); // always called: the rules of hooks
  if (userId?.toLowerCase() === meId.toLowerCase())
    return { text: t(start ? 'people.you' : 'people.youLower'), dir: undefined };
  if (userId === null || person === undefined)
    return { text: t(start ? 'people.someone' : 'people.someoneLower'), dir: undefined };
  const label = memberLabel(person);
  switch (label.kind) {
    case 'nickname':
      return { text: label.text, dir: 'auto' };
    case 'username':
      return { text: `@${label.text}`, dir: 'ltr' };
    case 'deleted':
      return {
        text: t(start ? 'people.aDeletedUser' : 'people.aDeletedUserLower'),
        dir: undefined,
      };
    case 'removed':
      return {
        text: t(start ? 'people.aRemovedMember' : 'people.aRemovedMemberLower'),
        dir: undefined,
      };
  }
}
