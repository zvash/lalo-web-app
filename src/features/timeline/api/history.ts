import { useWorkspaceMutation, type WorkspaceVariables } from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';
import { useQueryClient } from '@tanstack/react-query';
import {
  queryKeys,
  mutationKeys,
  useApiClient,
  queryRetryDelay,
  shouldRetryQuery,
} from '@/shared/api';
import {
  type TimelineWindow,
  prependOlder,
  appendNewer,
  jumpWindow,
  openWindow,
  JUMP_HALF,
} from '../model/timeline-window';
import { fetchHistory, type Bounds } from './history-api';

export type HistoryOp =
  | { readonly kind: 'older' }
  | { readonly kind: 'newer' }
  | { readonly kind: 'jump'; readonly seq: Seq }
  | { readonly kind: 'latest' };

/**
 * Q16: reads that write into the window run as one mutation per conversation with scope 'history:<id>': retries like
 * reads, global error handling (access loss, conversation exit), and one operation at a time, so a jump never mixes
 * with an older page that was still on its way. mutationFn reads the window when it runs (every retry too).
 */
export function useHistory(workspaceId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const key = queryKeys.timeline(workspaceId, conversationId);
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.history(workspaceId, conversationId),
    scope: { id: `history:${conversationId}` },
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
    mutationFn: async ({ workspaceId, input: op }: WorkspaceVariables<HistoryOp>) => {
      const owner = () => client.getQueryCache().find({ queryKey: key, exact: true });
      const initial = owner();
      if (!initial) return;
      const current = client.getQueryData<TimelineWindow>(key);
      const read = (bounds: Bounds) =>
        fetchHistory(api, client, workspaceId, conversationId, bounds);
      switch (op.kind) {
        case 'older': {
          const first = current?.messages[0]?.seq;
          if (current === undefined || first === undefined || !current.hasOlder) return;
          const page = await read({ beforeSeq: first });
          if (owner() !== initial) return;
          client.setQueryData<TimelineWindow>(key, (w) => w && prependOlder(w, page, first));
          return;
        }
        case 'newer': {
          const last = current?.messages.at(-1)?.seq;
          if (current === undefined || last === undefined || !current.hasNewer) return;
          const page = await read({ afterSeq: last });
          if (owner() !== initial) return;
          client.setQueryData<TimelineWindow>(key, (w) => w && appendNewer(w, page, last));
          return;
        }
        case 'jump': {
          const [before, after] = await Promise.all([
            read({ beforeSeq: op.seq + 1, limit: JUMP_HALF }),
            read({ afterSeq: op.seq, limit: JUMP_HALF }),
          ]);
          if (owner() !== initial) return;
          client.setQueryData<TimelineWindow>(key, (w) => jumpWindow(w, before, after));
          return;
        }
        case 'latest': {
          const page = await read({});
          if (owner() !== initial) return;
          client.setQueryData<TimelineWindow>(key, (w) => openWindow(page, w));
          return;
        }
      }
    },
  });
}
