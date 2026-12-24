import type { Route } from '@playwright/test';
import type { FakeOrg } from './fake-api';
import type { FakeConversations, Hold } from './fake-conversations';
import type { FakeConversation, FakeMessage } from './chat-data';
import { problem, type FakeMembers } from './fake-members';
import { ME_ID } from './people';

interface Hit {
  conversation: FakeConversation;
  message: FakeMessage;
  ranges: { start: number; end: number }[];
}

/**
 * The two search endpoints, as backend TRD 8.9, 9.2 and 11.3 (0.3.31) describe them, in the shape of
 * src/shared/api/search-paths.ts. Compare both with the real contract when it arrives (Step 5.2).
 */
export class FakeSearch {
  /** Every search request that arrived, in order, also the ones answered with 429. */
  readonly requests: { kind: 'members' | 'messages'; params: URLSearchParams }[] = [];
  /** The next n searches answer 429 with this Retry-After. */
  tooMany = { times: 0, retryAfterSeconds: 5 };
  /** The next search answers this problem, for example 503 SEARCH_UNAVAILABLE. */
  problemNext: { status: number; code: string; field?: string } | null = null;
  /** Searches wait for this before they answer (to see an aborted or a slow request). */
  hold: Hold | null = null;
  readonly #members: FakeMembers;
  readonly #conversations: FakeConversations;

  constructor(members: FakeMembers, conversations: FakeConversations) {
    this.#members = members;
    this.#conversations = conversations;
  }

  async handle(route: Route, org: FakeOrg, kind: string | undefined): Promise<void> {
    if (kind !== 'members' && kind !== 'messages') return route.fallback();
    const params = new URL(route.request().url()).searchParams;
    this.requests.push({ kind, params });
    if (this.tooMany.times > 0) {
      this.tooMany.times--;
      return route.fulfill({
        status: 429,
        contentType: 'application/problem+json',
        headers: { 'Retry-After': String(this.tooMany.retryAfterSeconds) },
        json: { status: 429, code: 'RATE_LIMITED', title: 'Problem' },
      });
    }
    const failure = this.problemNext;
    this.problemNext = null;
    if (failure) return problem(route, failure.status, failure.code, failure.field);
    if (this.hold) await this.hold.done;
    if (kind === 'messages' && !FILTERS.some((name) => params.get(name)))
      return problem(route, 400, 'VALIDATION_FAILED', 'q');
    const answer = kind === 'members' ? this.#findMembers(params, org) : this.#findMessages(params);
    // The page may have aborted the request while this fake was waiting.
    await route.fulfill({ json: answer }).catch(() => undefined);
  }

  /** SRC-01: active members, by the start of a word of the nickname, the username or the local part of the email. */
  #findMembers(params: URLSearchParams, org: FakeOrg) {
    const q = fold(params.get('q') ?? '');
    const starts = (text: string | null) =>
      text !== null && [text, ...text.split(/[\s._-]+/u)].some((part) => fold(part).startsWith(q));
    const items = this.#members.list
      .filter((m) => m.status === 'ACTIVE')
      .filter(
        (m) => starts(m.username) || starts(m.nickname) || starts(m.email.replace(/@.*$/u, '')),
      )
      .slice(0, Number(params.get('limit') ?? '50'))
      .map(({ userId, username, nickname, email }) => ({
        userId,
        username,
        nickname,
        ...(org.role === 'MEMBER' ? {} : { email }), // ORG-07
        highlights: {}, // the app does not use them (F8 Q14)
      }));
    return { items, nextCursor: null };
  }

  /** SRC-02…SRC-05 and SRC-07: only my conversations at this moment, never SYSTEM or deleted messages. */
  #findMessages(params: URLSearchParams) {
    const words = wordsOf(params.get('q') ?? '');
    const instant = (name: string, none: number) =>
      params.has(name) ? Date.parse(params.get(name) ?? '') : none;
    const after = instant('after', -Infinity);
    const before = instant('before', Infinity);
    const mine = this.#conversations.list.filter(
      (c) =>
        (c.kind === 'DIRECT' || this.#conversations.groups.isMember(c)) &&
        (!params.has('with') || c.peerId === params.get('with')) &&
        (!params.has('conversationId') || c.id === params.get('conversationId')),
    );
    const hits = mine.flatMap((conversation) =>
      conversation.messages.flatMap((message): Hit[] => {
        const at = Date.parse(message.createdAt);
        if (message.kind !== 'USER' || message.text === null) return [];
        if (params.has('from') && message.senderId !== params.get('from')) return [];
        if (at < after || at >= before) return [];
        const ranges = rangesOf(message.text, words);
        return ranges === null ? [] : [{ conversation, message, ranges }];
      }),
    );
    const newest = (a: Hit, b: Hit) => b.message.createdAt.localeCompare(a.message.createdAt);
    hits.sort(
      params.get('sort') === 'date' || words.length === 0
        ? newest
        : (a, b) => b.ranges.length - a.ranges.length || newest(a, b),
    );
    const start = Number(params.get('cursor') ?? '0');
    const end = start + Number(params.get('limit') ?? '50');
    const page = hits.slice(start, end);
    return {
      items: page.map(({ conversation, message, ranges }) => ({
        messageId: message.id,
        conversationId: conversation.id,
        seq: message.seq,
        senderId: message.senderId,
        createdAt: message.createdAt,
        editedAt: message.editedAt,
        snippet: partsOf(message.text ?? '', ranges),
      })),
      nextCursor: end < hits.length ? String(end) : null,
      people: [...new Set(page.map((h) => h.message.senderId ?? ME_ID))].map((id) => {
        const m = this.#members.list.find((x) => x.userId === id && x.status === 'ACTIVE');
        return {
          userId: id,
          username: m?.username ?? null,
          nickname: m?.nickname ?? null,
          status: m ? 'ACTIVE' : 'REMOVED',
        };
      }),
    };
  }
}

/** One of these makes a search (backend TRD 9.2). */
const FILTERS = ['q', 'from', 'with', 'conversationId', 'after', 'before'];
const fold = (text: string) => text.normalize('NFC').toLowerCase();
/** `"release plan" date` → ['release plan', 'date']. */
const wordsOf = (q: string) =>
  [...q.matchAll(/"([^"]+)"|[^\s"]+/gu)].map((match) => fold(match[1] ?? match[0]));

/** Every place of every word in UTF-16 code units, or null when a word is missing. */
function rangesOf(text: string, words: readonly string[]) {
  const haystack = fold(text);
  const ranges: { start: number; end: number }[] = [];
  for (const word of words) {
    let at = haystack.indexOf(word);
    if (at === -1) return null;
    for (; at !== -1; at = haystack.indexOf(word, at + word.length))
      ranges.push({ start: at, end: at + word.length });
  }
  return ranges.sort((a, b) => a.start - b.start);
}

/** The text cut at the ranges, as the API sends it: `match` parts hold a search word. */
function partsOf(text: string, ranges: Hit['ranges']) {
  const parts: { text: string; match: boolean }[] = [];
  let done = 0;
  for (const { start, end } of ranges) {
    if (start < done) continue; // inside the word before it
    if (start > done) parts.push({ text: text.slice(done, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    done = end;
  }
  if (done < text.length) parts.push({ text: text.slice(done), match: false });
  return parts;
}
