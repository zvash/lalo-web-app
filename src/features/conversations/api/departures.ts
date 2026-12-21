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
  orgId: string,
  id: string,
  seq: number,
  source: 'event' | 'cache',
) {
  const cutoffs = departures.get(client) ?? new Map<string, Departure>();
  const key = `${orgId}:${id}`;
  const previous = cutoffs.get(key);
  if (previous && (previous.seq > seq || (previous.seq === seq && previous.confirmed))) return;
  cutoffs.set(key, { seq, confirmed: source === 'event' });
  departures.set(client, cutoffs);
}

export function predatesDeparture(client: QueryClient, orgId: string, row: Conversation) {
  const seq = departures.get(client)?.get(`${orgId}:${row.id}`)?.seq;
  return seq !== undefined && row.lastSeq <= seq;
}

// Filter at the merge boundary, including "Show more". A stale row can
// stand for a newer admission already in the list. Keep that row intact
// so reconciliation does not mistake the filtered ID for a missing group.
export function currentPage(
  client: QueryClient,
  orgId: string,
  page: ConversationPage,
  cached: ConversationListState | undefined,
): ConversationPage {
  if (!departures.has(client)) return page;
  const items = page.items.flatMap((row) => {
    if (!predatesDeparture(client, orgId, row)) return [row];
    const current = cached?.items.find((item) => item.id === row.id);
    return current && !predatesDeparture(client, orgId, current) ? [current] : [];
  });
  return { ...page, items };
}

// A local estimate alone cannot establish that the group was rejoined.
export function restoredAfterDeparture(client: QueryClient, orgId: string, row: Conversation) {
  const cutoff = departures.get(client)?.get(`${orgId}:${row.id}`);
  return cutoff?.confirmed === true && row.lastSeq > cutoff.seq;
}
