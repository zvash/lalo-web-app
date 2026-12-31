import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useApiClient, useSearchPause } from '@/shared/api';
import { createDateTimeFormatter } from '@/shared/lib/datetime';
import { InlineError, SelectField } from '@/shared/ui';
import { messageSearchQuery } from '../api/queries';
import { hitsOf } from '../model/results';
import type { SearchQuery, SearchSort } from '../model/search-state';
import { SearchResult } from './SearchResult';

export interface SearchResultsProps {
  readonly workspaceId: string;
  readonly meId: string;
  readonly timeZone: string;
  readonly query: SearchQuery;
  readonly onSort: (sort: SearchSort) => void;
}

/** The answer of one search (SRC-04, SRC-05). The parent renders it only when there is something to search for. */
export function SearchResults({ workspaceId, meId, timeZone, query, onSort }: SearchResultsProps) {
  const { t } = useTranslation();
  const search = useInfiniteQuery({
    ...messageSearchQuery(useApiClient(), workspaceId, query),
    placeholderData: keepPreviousData, // the old results stay while a changed search loads (K4)
  });
  const seconds = useSearchPause();
  const paused = seconds > 0 && search.isFetching;
  const formatDateTime = useMemo(() => createDateTimeFormatter(timeZone), [timeZone]);
  // Asking again failed: nobody can say that I may still see the old hits (SRC-07, F8 D-22). A failed "Show more" keeps
  // them, because nothing questioned the loaded pages.
  const hits = search.data === undefined || search.isRefetchError ? [] : hitsOf(search.data);
  const failed = search.isError && !paused;
  // No pages: lost access emptied this search, and its new answer is on the way (message-hits.ts).
  const loading =
    !failed && (search.isPending || search.isPlaceholderData || search.data?.pages.length === 0);

  const status = paused
    ? t('search.paused')
    : failed
      ? '' // the InlineError is an alert
      : loading
        ? t('search.searching')
        : hits.length === 0 && !search.hasNextPage // a page can be empty while more pages follow (backend TRD 9.2)
          ? t('search.empty')
          : t('search.shown', { count: hits.length });
  return (
    <section aria-label={t('search.results')} aria-busy={loading} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-ink-muted">
          <span role="status">{status}</span>
          {/* Not in the live region: a screen reader would read every second. */}
          {paused && <span aria-hidden="true"> {t('search.pausedFor', { seconds })}</span>}
        </p>
        {query.q !== undefined && ( // filters alone: always the newest first
          <SelectField
            label={t('search.sort')}
            value={query.sort}
            options={(['relevance', 'date'] as const).map((value) => ({
              value,
              label: t(`search.sortBy.${value}`),
            }))}
            onChange={(event) => {
              onSort(event.target.value === 'date' ? 'date' : 'relevance');
            }}
          />
        )}
      </div>
      {hits.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {hits.map((hit) => (
            <SearchResult
              key={hit.messageId}
              workspaceId={workspaceId}
              meId={meId}
              hit={hit}
              formatDateTime={formatDateTime}
            />
          ))}
        </ul>
      )}
      {failed && (
        <InlineError
          error={search.error}
          onRetry={() => {
            if (search.isFetchNextPageError) void search.fetchNextPage();
            else void search.refetch();
          }}
        />
      )}
      {search.hasNextPage && !failed && !search.isPlaceholderData && (
        <button
          type="button"
          disabled={search.isFetchingNextPage}
          onClick={() => {
            void search.fetchNextPage();
          }}
          className="self-start rounded-md border border-line px-3 py-2"
        >
          {search.isFetchingNextPage ? t('search.loadingMore') : t('search.showMore')}
        </button>
      )}
    </section>
  );
}
