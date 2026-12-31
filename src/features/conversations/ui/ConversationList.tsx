import { useTranslation } from 'react-i18next';
import { useId, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InlineError } from '@/shared/ui';
import { useApiClient, type Conversation } from '@/shared/api';
import { conversationsQuery } from '../api/queries';
import { useLoadMoreConversations } from '../api/mutations';
import type { ConversationListState } from '../model/conversation-list';
import { ConversationListItem } from './ConversationListItem';

// One small select per kind: a section re-renders only when its own items change (E2). F6 shows both kinds (Q15).
const selectGroups = (s: ConversationListState) => s.items.filter((c) => c.kind === 'GROUP');
const selectDirect = (s: ConversationListState) => s.items.filter((c) => c.kind === 'DIRECT');
const selectHasMore = (s: ConversationListState) => s.nextCursor !== null;

/**
 * The sidebar list (TRD 7.5, 8.2): a Groups section above Direct messages, one cache entry for both (F4 Q1). The
 * "New group" button comes from the groups feature through `groupAction`: groups imports conversations, never the
 * reverse (TRD 6.2, Q1).
 */
export function ConversationList({
  workspaceId,
  meId,
  groupAction,
}: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly groupAction?: ReactNode;
}) {
  const { t } = useTranslation();
  const api = useApiClient();
  const groups = useQuery({ ...conversationsQuery(api, workspaceId), select: selectGroups });
  const direct = useQuery({ ...conversationsQuery(api, workspaceId), select: selectDirect }).data;
  const hasMore =
    useQuery({ ...conversationsQuery(api, workspaceId), select: selectHasMore }).data ?? false;
  const more = useLoadMoreConversations(workspaceId);
  if (groups.isPending)
    return (
      <p aria-busy="true" className="px-4 py-3 text-sm">
        {t('conversations.loading')}
      </p>
    );
  if (groups.isError)
    return (
      <div className="px-4 py-3">
        <InlineError
          error={groups.error}
          onRetry={() => {
            void groups.refetch();
          }}
        />
      </div>
    );
  return (
    <div className="min-h-0 overflow-y-auto px-2 py-3">
      <Section
        workspaceId={workspaceId}
        meId={meId}
        title={t('conversations.groupsTitle')}
        empty={t('conversations.groupsEmpty')}
        items={groups.data}
        action={groupAction}
      />
      <Section
        workspaceId={workspaceId}
        meId={meId}
        title={t('conversations.title')}
        empty={t('conversations.empty')}
        items={direct ?? []}
      />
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
    </div>
  );
}

function Section(props: {
  readonly workspaceId: string;
  readonly meId: string;
  readonly title: string;
  readonly empty: string;
  readonly items: readonly Conversation[];
  readonly action?: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="pb-3">
      <div className="flex items-center justify-between gap-2 px-2 pb-1">
        <h2
          id={headingId}
          className="text-xs font-semibold tracking-wide text-sidebar-ink-muted uppercase"
        >
          {props.title}
        </h2>
        {props.action}
      </div>
      {props.items.length === 0 ? (
        <p className="px-2 text-sm text-sidebar-ink-muted">{props.empty}</p>
      ) : (
        <ul>
          {props.items.map((c) => (
            <ConversationListItem
              key={c.id}
              workspaceId={props.workspaceId}
              meId={props.meId}
              conversation={c}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
