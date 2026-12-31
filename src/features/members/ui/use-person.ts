import { useTranslation } from 'react-i18next';
import { memberLabel, labelText } from '../model/member-label';
import { useQuery } from '@tanstack/react-query';
import { peopleQuery, type PersonName } from '@/shared/api';

/** The newest names of one person (D3); `fallback` is the row's own data until the entry has the person. */
export function usePerson(
  workspaceId: string,
  userId: string,
  fallback?: PersonName,
): PersonName | undefined {
  const id = userId.toLowerCase();
  const cached = useQuery({ ...peopleQuery(workspaceId), select: (people) => people[id] }).data;
  return cached ?? fallback;
}

/** The same label as one string, for aria-labels and <Trans> values (wrapped in <bdi> by the catalog's <name>). */
export function useLabelString(person: PersonName | undefined): string {
  const { t } = useTranslation();
  if (person === undefined) return t('people.removedMember');
  const label = memberLabel(person);
  return (
    labelText(label) ?? t(label.kind === 'deleted' ? 'people.deletedUser' : 'people.removedMember')
  );
}
