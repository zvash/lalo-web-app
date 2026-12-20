import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { PersonName } from '@/shared/api';
import { memberLabel } from '../model/member-label';
export const MemberName = memo(function MemberName({ person }: { readonly person: PersonName }) {
  const { t } = useTranslation();
  const label = memberLabel(person);
  if (label.kind === 'nickname')
    return (
      <span dir="auto" className="truncate">
        {label.text}
      </span>
    ); // user content, any direction
  if (label.kind === 'username')
    return (
      <span dir="ltr" className="truncate">
        @{label.text}
      </span>
    ); // ASCII
  return <span>{t(label.kind === 'deleted' ? 'people.deletedUser' : 'people.removedMember')}</span>;
});
