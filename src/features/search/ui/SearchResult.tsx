import type { ParseKeys } from 'i18next';
import { memo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useConversationPlace } from '@/features/conversations';
import { MemberName, usePerson } from '@/features/members';
import type { MessageHit } from '@/shared/api';
import { Snippet } from './Snippet';

export interface SearchResultProps {
  readonly workspaceId: string;
  readonly meId: string;
  readonly hit: MessageHit;
  readonly formatDateTime: (iso: string) => string;
}

/**
 * One result (SRC-04): who, where, when and the snippet. The whole row is a real link to `?seq=<n>` (CHT-09, F4 Q13),
 * so the keyboard, "open in a new tab" and Back work without code. memo (TRD 8.7): `hit` is the cached object.
 */
export const SearchResult = memo(function SearchResult({
  workspaceId,
  meId,
  hit,
  formatDateTime,
}: SearchResultProps) {
  const { t } = useTranslation();
  const sender = usePerson(workspaceId, hit.senderId);
  const place = useConversationPlace(workspaceId, hit.conversationId);
  const mine = hit.senderId.toLowerCase() === meId.toLowerCase();
  return (
    <li>
      <Link
        to={`/w/${workspaceId}/c/${hit.conversationId}?seq=${String(hit.seq)}`}
        className="flex flex-col gap-1 px-4 py-3 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink-muted">
          <span className="font-semibold text-ink">
            {mine ? (
              t('people.you')
            ) : sender === undefined ? (
              t('people.removedMember')
            ) : (
              <MemberName person={sender} />
            )}
          </span>{' '}
          {place !== null && (
            <span>
              <Trans<ParseKeys>
                i18nKey={place.kind === 'GROUP' ? 'search.inGroup' : 'search.inDirect'}
                values={{ name: place.name }}
                components={{ name: <bdi /> }}
              />
            </span>
          )}{' '}
          <time dateTime={hit.createdAt}>{formatDateTime(hit.createdAt)}</time>
        </span>
        <Snippet parts={hit.snippet} />
      </Link>
    </li>
  );
});
