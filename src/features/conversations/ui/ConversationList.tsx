// src/features/conversations/ui/ConversationList.tsx
const selectDirect = (s: ConversationListState) => s.items.filter((c) => c.kind === 'DIRECT'); // Q1
const selectHasMore = (s: ConversationListState) => s.nextCursor !== null;

export function ConversationList({
  orgId,
  meId,
}: {
  readonly orgId: string;
  readonly meId: string;
}) {
  const { t } = useTranslation();
  const api = useApiClient();
  const headingId = useId();
  // Two small selects: the list re-renders only when the DM items or the "more" flag change (E2).
  const items = useQuery({ ...conversationsQuery(api, orgId), select: selectDirect });
  const hasMore =
    useQuery({ ...conversationsQuery(api, orgId), select: selectHasMore }).data ?? false;
  const more = useLoadMoreConversations(orgId);
  return (
    <section aria-labelledby={headingId} className="px-2 py-3">
      <h2
        id={headingId}
        className="px-2 pb-1 text-xs font-semibold tracking-wide text-sidebar-ink-muted uppercase"
      >
        {t('conversations.title')}
      </h2>
      {items.isPending ? (
        <p aria-busy="true" className="px-2 text-sm">
          {t('conversations.loading')}
        </p>
      ) : items.isError ? (
        <InlineError
          error={items.error}
          onRetry={() => {
            void items.refetch();
          }}
        />
      ) : items.data.length === 0 ? (
        <p className="px-2 text-sm text-sidebar-ink-muted">{t('conversations.empty')}</p>
      ) : (
        <ul>
          {items.data.map((c) => (
            <ConversationListItem key={c.id} orgId={orgId} meId={meId} conversation={c} />
          ))}
        </ul>
      )}
      {hasMore && (
        <button
          type="button"
          disabled={more.isPending}
          onClick={() => {
            more.mutate();
          }}
          className="px-2 py-1 hover:bg-sidebar-active focus-visible:outline-2"
        >
          {more.isPending ? t('conversations.loadingMore') : t('conversations.showMore')}
        </button>
      )}
    </section>
  );
}

import { useTranslation } from 'react-i18next';
import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InlineError } from '@/shared/ui';
import { useApiClient } from '@/shared/api';
import { conversationsQuery } from '../api/queries';
import { useLoadMoreConversations } from '../api/mutations';
import type { ConversationListState } from '../model/conversation-list';
import { ConversationListItem } from './ConversationListItem';
