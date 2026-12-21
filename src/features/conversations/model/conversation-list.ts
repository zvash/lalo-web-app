import {
  type Conversation,
  type Message,
  type MessageDeletion,
  type MessageEdit,
  type MessagePreview,
} from '@/shared/api';
import { deepEqual } from '@/shared/lib/equal';
import { compareInstants } from '@/shared/lib/instants';
import { maxSeq, type Seq } from '@/shared/lib/seq';

/** TRD 7.5: one cache entry per organization, changed only by these pure functions (E1). */
export interface ConversationListState {
  readonly items: readonly Conversation[]; // lastMessageAt DESC NULLS LAST, id DESC
  readonly nextCursor: string | null;
  /** Pages loaded so far. A reconcile keeps the cursor of page 2 and later (TRD 7.5, Step 1.1). */
  readonly pages: number;
  readonly loadedAt: number;
}
export interface ConversationPage {
  readonly items: readonly Conversation[];
  readonly nextCursor: string | null;
}

/** The server's order (backend TRD 9.2): newest message first, empty conversations last, then id DESC. */
export function compareConversations(a: Conversation, b: Conversation): number {
  if (a.lastMessageAt !== b.lastMessageAt) {
    if (a.lastMessageAt === null) return 1;
    if (b.lastMessageAt === null) return -1;
    const byTime = compareInstants(b.lastMessageAt, a.lastMessageAt);
    if (byTime !== 0) return byTime;
  }
  return a.id === b.id ? 0 : a.id < b.id ? 1 : -1; // lowercase UUIDs sort like PostgreSQL uuid (TRD 7.10)
}

const sorted = (items: readonly Conversation[]): readonly Conversation[] =>
  [...items].sort(compareConversations);

export const unreadOf = (lastSeq: Seq, lastReadSeq: Seq): number =>
  Math.max(0, lastSeq - lastReadSeq);

/**
 * TRD 7.5 upsert rule. Names, counts and the peer come from the response that arrived last (TRD 8.11). The message
 * fields come from the side with the higher lastSeq, so a late, older response never moves the list back. The read
 * position is the maximum (read state only moves forward). Equal data → the old object (E1).
 */
export function mergeConversation(old: Conversation, incoming: Conversation): Conversation {
  const newer = incoming.lastSeq >= old.lastSeq ? incoming : old;
  const keepOldPreview =
    incoming.lastSeq === old.lastSeq &&
    old.lastMessage !== null &&
    old.lastMessage.id === incoming.lastMessage?.id &&
    old.lastMessage.version > incoming.lastMessage.version; // a stale copy never brings an edited text back
  const lastReadSeq = maxSeq(old.lastReadSeq, incoming.lastReadSeq);
  const next: Conversation = {
    ...incoming,
    lastSeq: newer.lastSeq,
    lastMessageAt: newer.lastMessageAt,
    lastMessage: keepOldPreview ? old.lastMessage : newer.lastMessage,
    lastReadSeq,
    unreadCount: unreadOf(newer.lastSeq, lastReadSeq),
  };
  return deepEqual(old, next) ? old : next;
}

/** Merge many by id and sort once. Returns `items` itself when nothing changed. */
function mergeAll(
  items: readonly Conversation[],
  incoming: readonly Conversation[],
): readonly Conversation[] {
  const byId = new Map(items.map((c) => [c.id, c]));
  let changed = false;
  for (const conversation of incoming) {
    const old = byId.get(conversation.id);
    const merged = old === undefined ? conversation : mergeConversation(old, conversation);
    if (merged !== old) {
      byId.set(conversation.id, merged);
      changed = true;
    }
  }
  return changed ? sorted([...byId.values()]) : items;
}

export function firstPage(page: ConversationPage, now: number): ConversationListState {
  return { items: sorted(page.items), nextCursor: page.nextCursor, pages: 1, loadedAt: now };
}

/** "Show more": merge by id, because pages are live and overlap (backend TRD 9.2). */
export function appendPage(
  state: ConversationListState,
  page: ConversationPage,
): ConversationListState {
  return {
    ...state,
    items: mergeAll(state.items, page.items),
    nextCursor: page.nextCursor,
    pages: state.pages + 1,
  };
}

/** TRD 7.5 upsert: one conversation from any response. */
export function upsert(
  state: ConversationListState,
  incoming: Conversation,
): ConversationListState {
  const items = mergeAll(state.items, [incoming]);
  return items === state.items ? state : { ...state, items };
}

/**
 * TRD 7.5 reconcile (also the queryFn on every refetch, Step 6.1): merge page 1 by id. A cached item that page 1 does
 * not contain is gone only if it would sort inside page 1's range — or anywhere, when page 1 is the whole list.
 * Items beyond page 1 stay with the cursor that loaded them.
 */
export function reconcile(
  state: ConversationListState | undefined,
  page: ConversationPage,
  now: number,
): ConversationListState {
  if (state === undefined) return firstPage(page, now);
  const seen = new Set(page.items.map((c) => c.id));
  const last = page.items.at(-1);
  const insidePageOne = (c: Conversation) =>
    page.nextCursor === null || (last !== undefined && compareConversations(c, last) <= 0);
  const kept = state.items.filter((c) => seen.has(c.id) || !insidePageOne(c));
  return {
    items: mergeAll(kept.length === state.items.length ? state.items : kept, page.items),
    nextCursor: state.pages <= 1 ? page.nextCursor : state.nextCursor,
    pages: Math.max(1, state.pages),
    loadedAt: now,
  };
}

export function removeConversation(
  state: ConversationListState,
  conversationId: string,
): ConversationListState {
  const items = state.items.filter((c) => c.id !== conversationId);
  return items.length === state.items.length ? state : { ...state, items };
}

/** The list preview of a full message. The sidebar truncates with CSS, so the whole text is kept. */
export function previewOf(message: Message): MessagePreview {
  const { id, seq, kind, senderId, version, text, createdAt, editedAt, deletedAt, system } =
    message;
  return {
    id,
    seq,
    kind,
    senderId,
    version,
    text,
    textTruncated: false,
    createdAt,
    editedAt,
    deletedAt,
    system,
  };
}

/** One conversation after a message (TRD 7.5): also used for the cached detail (Step 6.1). */
export function conversationAfterMessage(
  item: Conversation,
  message: Message,
  meId: string,
): Conversation {
  const isNewest = message.seq >= item.lastSeq;
  const lastSeq = maxSeq(item.lastSeq, message.seq);
  // My own message is read. F6 (Q12): so is a SYSTEM message about MY change (I added, removed, renamed, created):
  // the server advances the actor's read position in the same transaction and sends no conversation.read for it
  // (backend TRD 8.5–8.7). A change without an actor (creatorChanged) stays unread for everyone (GRP-12).
  const mine = message.senderId === meId || (meId !== '' && message.system?.actorId === meId);
  const lastReadSeq = mine ? maxSeq(item.lastReadSeq, message.seq) : item.lastReadSeq;
  const replacesPreview =
    isNewest && (item.lastMessage?.id !== message.id || message.version > item.lastMessage.version);
  const next: Conversation = {
    ...item,
    lastSeq,
    lastMessageAt: isNewest ? message.createdAt : item.lastMessageAt,
    lastMessage: replacesPreview ? previewOf(message) : item.lastMessage,
    lastReadSeq,
    unreadCount: unreadOf(lastSeq, lastReadSeq),
  };
  return deepEqual(item, next) ? item : next;
}

function replaceItem(
  state: ConversationListState,
  old: Conversation,
  next: Conversation,
): ConversationListState {
  if (next === old) return state;
  return { ...state, items: sorted(state.items.map((c) => (c === old ? next : c))) };
}

/**
 * TRD 7.5: a new message moves its conversation to the top; my own message advances my read position. An unknown
 * conversation is left alone: the caller upserts its detail first (Step 6.1; F5 fetches it).
 */
export function applyMessageCreated(
  state: ConversationListState,
  conversationId: string,
  message: Message,
  meId: string,
): ConversationListState {
  const item = state.items.find((c) => c.id === conversationId);
  return item === undefined
    ? state
    : replaceItem(state, item, conversationAfterMessage(item, message, meId));
}

/** TRD 7.5: change the preview only when it shows this message and the version is newer. */
function patchPreview(
  state: ConversationListState,
  conversationId: string,
  change: { readonly id: string; readonly version: number },
  apply: (preview: MessagePreview) => MessagePreview,
): ConversationListState {
  const item = state.items.find((c) => c.id === conversationId);
  const preview = item?.lastMessage ?? null;
  if (item === undefined || preview?.id !== change.id || change.version <= preview.version)
    return state;
  return replaceItem(state, item, { ...item, lastMessage: apply(preview) });
}

export function applyMessageUpdated(
  state: ConversationListState,
  conversationId: string,
  edit: MessageEdit,
) {
  return patchPreview(state, conversationId, edit, (p) => ({
    ...p,
    version: edit.version,
    text: edit.text,
    textTruncated: false,
    editedAt: edit.editedAt,
  }));
}

export function applyMessageDeleted(
  state: ConversationListState,
  conversationId: string,
  deletion: MessageDeletion,
) {
  return patchPreview(state, conversationId, deletion, (p) => ({
    ...p,
    version: deletion.version,
    text: null,
    textTruncated: false,
    deletedAt: deletion.deletedAt,
  }));
}

/** CHT-11: one conversation (list item or cached detail) after a read position; it only moves forward. */
export function conversationAfterRead(item: Conversation, lastReadSeq: Seq): Conversation {
  if (lastReadSeq <= item.lastReadSeq) return item;
  return { ...item, lastReadSeq, unreadCount: unreadOf(item.lastSeq, lastReadSeq) };
}

/** TRD 7.5 / CHT-11: read positions only move forward (maximum). */
export function applyRead(state: ConversationListState, conversationId: string, lastReadSeq: Seq) {
  const item = state.items.find((c) => c.id === conversationId);
  return item === undefined
    ? state
    : replaceItem(state, item, conversationAfterRead(item, lastReadSeq));
}
