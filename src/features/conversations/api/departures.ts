import type { QueryClient } from '@tanstack/react-query';
import type { Conversation } from '@/shared/api';
import type { ConversationListState, ConversationPage } from '../model/conversation-list';

// Ordering metadata only. Keep the cutoff after a rejoin too: an older request
// can still finish last. A new admission always has a newer SYSTEM sequence.
interface Departure {
  seq: number;
  confirmed: boolean;
}
const departures = new WeakMap<QueryClient, Map<string, Departure>>();

export function recordDeparture(
  client: QueryClient,
  workspaceId: string,
  id: string,
  seq: number,
  source: 'event' | 'cache',
) {
  const cutoffs = departures.get(client) ?? new Map<string, Departure>();
  const key = `${workspaceId}:${id}`;
  const previous = cutoffs.get(key);
  if (previous && (previous.seq > seq || (previous.seq === seq && previous.confirmed))) return;
  cutoffs.set(key, { seq, confirmed: source === 'event' });
  departures.set(client, cutoffs);
}

export function predatesDeparture(client: QueryClient, workspaceId: string, row: Conversation) {
  const seq = departures.get(client)?.get(`${workspaceId}:${row.id}`)?.seq;
  return seq !== undefined && row.lastSeq <= seq;
}

// Filter at the merge boundary, including "Show more". A stale row can
// stand for a newer admission already in the list. Keep that row intact
// so reconciliation does not mistake the filtered ID for a missing group.
export function currentPage(
  client: QueryClient,
  workspaceId: string,
  page: ConversationPage,
  cached: ConversationListState | undefined,
): ConversationPage {
  if (!departures.has(client)) return page;
  const items = page.items.flatMap((row) => {
    if (!predatesDeparture(client, workspaceId, row)) return [row];
    const current = cached?.items.find((item) => item.id === row.id);
    return current && !predatesDeparture(client, workspaceId, current) ? [current] : [];
  });
  return { ...page, items };
}

// A local estimate alone cannot establish that the group was rejoined.
export function restoredAfterDeparture(
  client: QueryClient,
  workspaceId: string,
  row: Conversation,
) {
  const cutoff = departures.get(client)?.get(`${workspaceId}:${row.id}`);
  return cutoff?.confirmed === true && row.lastSeq > cutoff.seq;
}

/**
 * Conversations that the exit removed in this session (F8 D-18, TRD 7.9). The exit also removes the cached 404, so
 * without this note a screen that only wants a name (the "In" filter of a search) would ask again on its next render,
 * get the next 404 and run the exit again. A conversation that comes back shows up in the list, which is read first.
 */
const gone = new WeakMap<QueryClient, Set<string>>();

export function markGone(client: QueryClient, workspaceId: string, id: string): void {
  const ids = gone.get(client) ?? new Set<string>();
  ids.add(`${workspaceId}:${id}`);
  gone.set(client, ids);
}

export function isGone(client: QueryClient, workspaceId: string, id: string): boolean {
  return gone.get(client)?.has(`${workspaceId}:${id}`) === true;
}
