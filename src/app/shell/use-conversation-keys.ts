import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useEffect } from 'react';
import { queryKeys } from '@/shared/api';
import { type ConversationListState, neighbour, sidebarOrder } from '@/features/conversations';

export function useConversationKeys(workspaceId: string): void {
  const client = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        !event.altKey ||
        event.isComposing ||
        (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
      )
        return;
      const state = client.getQueryData<ConversationListState>(
        queryKeys.conversations(workspaceId),
      );
      const ids = sidebarOrder(state?.items ?? []); // the sidebar order: groups, then DMs (F6 Q15)
      const current =
        /^\/w\/[^/]+\/c\/([^/?#]+)/.exec(window.location.pathname)?.[1]?.toLowerCase() ?? null;
      const next = neighbour(ids, current, event.key === 'ArrowUp' ? -1 : 1);
      if (next === null) return;
      event.preventDefault();
      void navigate(`/w/${workspaceId}/c/${next}`);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [client, navigate, workspaceId]);
}
