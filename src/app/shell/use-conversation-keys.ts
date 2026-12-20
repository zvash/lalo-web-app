// src/app/shell/use-conversation-keys.ts
export function useConversationKeys(orgId: string): void {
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
      const state = client.getQueryData<ConversationListState>(queryKeys.conversations(orgId));
      const ids = (state?.items ?? []).filter((c) => c.kind === 'DIRECT').map((c) => c.id); // the sidebar order (Q1)
      const current =
        /^\/o\/[^/]+\/c\/([^/?#]+)/.exec(window.location.pathname)?.[1]?.toLowerCase() ?? null;
      const next = neighbour(ids, current, event.key === 'ArrowUp' ? -1 : 1);
      if (next === null) return;
      event.preventDefault();
      void navigate(`/o/${orgId}/c/${next}`);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [client, navigate, orgId]);
}

import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useEffect } from 'react';
import { queryKeys } from '@/shared/api';
import { type ConversationListState, neighbour } from '@/features/conversations';
