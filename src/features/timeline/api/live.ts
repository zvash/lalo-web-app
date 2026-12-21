import type { Query, QueryClient } from '@tanstack/react-query';
import { type LaloApiClient, type Message, type MessageChange, queryKeys } from '@/shared/api';
import { fillGap, type GapFill } from '../model/gap-fill';
import {
  type Gap,
  type TimelineWindow,
  applyGapFill,
  applyMessageCreated,
  applyMessagePatch,
  findMessage,
  refreshRange,
} from '../model/timeline-window';
import { visibleRangeOf } from '../model/visible-range';
import { fetchHistory } from './history-api';
import { timelineQuery } from './queries';

/** "No upper bound" for a gap fill to the live end (the API takes up to 2^63 − 1). */
const NO_BOUND = Number.MAX_SAFE_INTEGER;
const RANGE_LIMIT = 100; // one request covers the < 80 rendered rows (TRD 8.6)

const entry = (client: QueryClient, orgId: string, conversationId: string) =>
  client
    .getQueryCache()
    .find<TimelineWindow>({ queryKey: queryKeys.timeline(orgId, conversationId), exact: true });
/** A timeline is on screen when a component observes it (the LRU uses the same rule, F4 Step 7.2). */
const onScreen = (query: Query<TimelineWindow> | undefined) =>
  (query?.getObserversCount() ?? 0) > 0;

/**
 * An event that arrives while the FIRST page of a timeline loads must wait for it: there is no window to change yet,
 * and the page (read before the event) would not contain it. client.query() joins the running request.
 */
async function afterFirstLoad(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
) {
  const query = entry(client, orgId, conversationId);
  if (
    query !== undefined &&
    query.state.data === undefined &&
    query.state.fetchStatus === 'fetching'
  )
    await client.query(timelineQuery(api, orgId, conversationId)).catch(() => undefined);
}

/**
 * Fill (afterSeq, beforeSeq) and insert the result, plus `message` when one revealed the gap (TRD 7.6, F4 Q4, Q5).
 * A failed or too long fill keeps the reader's place and offers "Jump to latest". Shared with the send pipeline.
 */
export async function fillThenInsert(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  gap: Gap,
  message: Message | null,
): Promise<void> {
  let fill: GapFill;
  try {
    fill = await fillGap(
      (afterSeq, beforeSeq) =>
        fetchHistory(api, client, orgId, conversationId, { afterSeq, beforeSeq }),
      gap.afterSeq,
      gap.beforeSeq,
    );
  } catch {
    fill = { kind: 'tooLarge', afterSeq: gap.afterSeq };
  }
  // Read after the last await (E1): the updater gets the window as it is now.
  client.setQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId), (w) =>
    w === undefined ? w : applyGapFill(w, fill, message),
  );
}

/** F5 message.created (TRD 7.6): append, fill a gap first, or only raise highestSeq while away from the live end. */
export async function applyLiveMessage(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  message: Message,
): Promise<void> {
  await afterFirstLoad(api, client, orgId, conversationId);
  const key = queryKeys.timeline(orgId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return; // not cached: the next open loads it
  const { window, gap } = applyMessageCreated(current, message);
  client.setQueryData<TimelineWindow>(key, (latest) => (latest === current ? window : latest));
  // A cached window that nobody looks at catches up when it opens again (F4 Q3): no requests for it now.
  if (gap !== null && onScreen(entry(client, orgId, conversationId)))
    await fillThenInsert(api, client, orgId, conversationId, gap, message);
}

/**
 * F5 message.updated / message.deleted (TRD 7.6): a higher version replaces the row. Q2: a change for a message that
 * this window does not have yet, above its end, is a gap signal: load up to and including that message over REST.
 */
export async function applyLivePatch(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  change: MessageChange,
): Promise<void> {
  await afterFirstLoad(api, client, orgId, conversationId);
  const key = queryKeys.timeline(orgId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return;
  if (findMessage(current, change.id) !== undefined) {
    client.setQueryData<TimelineWindow>(key, (w) =>
      w === undefined ? w : applyMessagePatch(w, change),
    );
    return;
  }
  const first = current.messages[0]?.seq;
  const last = current.messages.at(-1)?.seq ?? 0;
  if (current.hasNewer || (first !== undefined && change.seq < first)) return; // not this window's part
  if (!onScreen(entry(client, orgId, conversationId))) return;
  const gap = { afterSeq: Math.min(last, change.seq - 1), beforeSeq: change.seq + 1 };
  await fillThenInsert(api, client, orgId, conversationId, gap, null);
}

/**
 * TRD 7.8.5 step 4 for a timeline on screen: at the live end, fill from the last message (at most 5 pages; a longer gap
 * keeps the reader's place, Q3); then refresh the rendered rows, because edits and deletes keep their seq (Q4).
 */
export async function reconcileTimeline(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  signal?: AbortSignal,
): Promise<void> {
  const before = client.getQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId));
  if (before === undefined) return;
  if (!before.hasNewer) {
    const last = before.messages.at(-1)?.seq ?? 0;
    await fillThenInsert(
      api,
      client,
      orgId,
      conversationId,
      { afterSeq: last, beforeSeq: NO_BOUND },
      null,
    );
  }
  const range = visibleRangeOf(conversationId);
  if (range === null || signal?.aborted === true) return;
  const page = await fetchHistory(
    api,
    client,
    orgId,
    conversationId,
    { afterSeq: range.first - 1, beforeSeq: range.last + 1, limit: RANGE_LIMIT },
    signal,
  );
  client.setQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId), (w) =>
    w === undefined ? w : refreshRange(w, page.items),
  );
}
