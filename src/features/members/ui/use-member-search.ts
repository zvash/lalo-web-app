import { useQuery } from '@tanstack/react-query';
import { useApiClient, type MemberHit } from '@/shared/api';
import { useDebouncedValue } from '@/shared/ui';
import { memberSearchQuery } from '../api/member-search';
import { memberSearchText, refinesSearch } from '../model/member-search';

export const SEARCH_DELAY_MS = 250;

export interface MemberSearch {
  /** The text is long enough: show this search instead of anything else. */
  readonly active: boolean;
  /** The people found, or the last ones while the next answer is on its way; undefined before the first answer. */
  readonly members: readonly MemberHit[] | undefined;
  /** The list does not belong to the typed text yet. */
  readonly pending: boolean;
  readonly error: Error | null;
  readonly retry: () => void;
}

/**
 * Member search while the person types (SRC-01): 250 ms after the last key one request goes out, and it is aborted
 * when the text changes again. While the person refines the same text, the old rows stay on screen until the new
 * answer is here (K4); for another text they would be wrong, so then the list starts empty.
 */
export function useMemberSearch(workspaceId: string, text: string): MemberSearch {
  const api = useApiClient();
  const typed = memberSearchText(text);
  const settled = useDebouncedValue(typed, SEARCH_DELAY_MS);
  const q = typed === null ? null : settled; // an emptied box stops at once, without the delay
  const search = useQuery({
    ...memberSearchQuery(api, workspaceId, q ?? ''),
    enabled: q !== null,
    placeholderData: (previous, previousQuery) =>
      previousQuery !== undefined && refinesSearch(previousQuery.queryKey[4], q ?? '')
        ? previous
        : undefined,
  });
  const active = typed !== null;
  return {
    active,
    members: active && q !== null ? search.data : undefined,
    pending: active && (typed !== settled || search.isPlaceholderData || search.isPending),
    error: active && typed === settled ? search.error : null,
    retry: () => {
      void search.refetch();
    },
  };
}
