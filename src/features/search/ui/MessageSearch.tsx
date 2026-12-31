import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { queryKeys } from '@/shared/api';
import {
  isSearch,
  parseSearch,
  toApiQuery,
  toUrlParams,
  type SearchState,
} from '../model/search-state';
import { SearchForm } from './SearchForm';
import { SearchResults } from './SearchResults';

/**
 * Message search (SRC-02…SRC-05, TRD 8.1). The address bar is the only place that holds the search that runs (K3): the
 * form writes it, the results read it. So reload, Back, Forward and a copied link all work.
 */
export function MessageSearch({
  workspaceId,
  meId,
  timeZone,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly timeZone: string;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseSearch(params), [params]);
  const query = useMemo(() => toApiQuery(state, timeZone), [state, timeZone]);
  const onSearch = useCallback(
    (next: SearchState) => {
      const address = toUrlParams(next);
      if (address.toString() !== toUrlParams(state).toString()) setParams(address);
      // The same search again means "look again": start over from page 1.
      else if (isSearch(next))
        void client.resetQueries({
          queryKey: queryKeys.messageSearch(workspaceId, query),
          exact: true,
        });
    },
    [client, workspaceId, query, setParams, state],
  );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <SearchForm workspaceId={workspaceId} meId={meId} state={state} onSearch={onSearch} />
      {!isSearch(state) ? (
        <p className="text-ink-muted">{t('search.start')}</p>
      ) : (
        <SearchResults
          workspaceId={workspaceId}
          meId={meId}
          timeZone={timeZone}
          query={query}
          onSort={(sort) => {
            onSearch({ ...state, sort });
          }}
        />
      )}
    </div>
  );
}
