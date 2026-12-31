// e2e/support/fake-conversations.ts — the rules of backend TRD 8.3 and 9.2
import type { Route } from '@playwright/test';
import type { FakeOrg } from './fake-api'; // type only: fake-api imports this file
import { pageOf, problem, type FakeMembers, type Problem } from './fake-members';
import { ME_ID } from './people';
import { makeMessages, seedChats, type FakeConversation, type FakeMessage } from './chat-data';
import { FakeGroups, type FakeSystem } from './fake-groups';

/** The list preview of a message (backend TRD 9.2): no clientMessageId, plus textTruncated. */
const previewOf = (m: FakeMessage) => ({
  id: m.id,
  seq: m.seq,
  kind: m.kind,
  senderId: m.senderId,
  version: m.version,
  text: m.text,
  textTruncated: false,
  createdAt: m.createdAt,
  editedAt: m.editedAt,
  deletedAt: m.deletedAt,
  system: m.system,
});

/** A response the test releases later (E15). */
export class Hold {
  #release: () => void = () => undefined;
  readonly done = new Promise<void>((resolve) => {
    this.#release = resolve;
  });
  release(): void {
    this.#release();
  }
}

export class FakeConversations {
  list: FakeConversation[] = seedChats();
  readonly sends: { clientMessageId: string; text: string }[] = [];
  readonly reads: number[] = [];
  readonly historyQueries: URLSearchParams[] = [];
  readonly writes: { method: string; path: string }[] = [];
  pageSize = 50;
  /** The next n sends fail before the server stores them (the request never arrived). */
  abortSends = 0;
  /** The next n sends are stored, then the response is lost (CHT-07: the retry gets 200). */
  loseSendResponses = 0;
  holdNextChange: Hold | null = null;
  holdNextSend: Hold | null = null;
  holdNextHistory: Hold | null = null;
  holdNextOlder: Hold | null = null;
  /** The next PATCH, DELETE or POST /messages answers this problem. */
  problemNext: Problem | null = null;
  readonly members: FakeMembers;
  /** F6: the group routes and rules (fake-groups.ts). */
  readonly groups: FakeGroups;
  #ids = 0x100;

  constructor(members: FakeMembers) {
    this.members = members;
    this.groups = new FakeGroups({
      list: this.list,
      members,
      view: (c) => this.#view(c),
      appendSystem: (c, system) => this.appendSystem(c, system),
      uuid: () => this.#uuid(),
    });
  }

  /** F6: a SYSTEM message at the next seq (backend TRD 8.3: system messages share the sequence). */
  appendSystem(c: FakeConversation, system: FakeSystem): FakeMessage {
    const message: FakeMessage = {
      id: this.#uuid(),
      seq: (c.messages.at(-1)?.seq ?? 0) + 1,
      kind: 'SYSTEM',
      senderId: null,
      clientMessageId: null,
      text: null,
      version: 1,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
      system,
    };
    c.messages.push(message);
    return message;
  }

  /** F6: the conversation by id (tests build frames from it). */
  find(conversationId: string): FakeConversation {
    return this.#find(conversationId);
  }

  /** Replace a conversation's history with `count` generated messages (FQA-04: 10,000). */
  fill(conversationId: string, count: number): void {
    const c = this.#find(conversationId);
    c.messages = makeMessages(9, count, [c.peerId ?? ME_ID, ME_ID], '2026-01-01T08:00:00Z');
    c.myReadSeq = count;
  }

  /** Another person writes. No push in F4: the app sees it on its next history request. */
  receive(conversationId: string, text: string): FakeMessage {
    const c = this.#find(conversationId);
    return this.#append(c, c.peerId ?? ME_ID, { clientMessageId: this.#uuid(), text });
  }

  /** F5: another device edits a message (version + 1, backend TRD 8.3). Push it with messageUpdated(). */
  edit(conversationId: string, seq: number, text: string): FakeMessage {
    const m = this.#find(conversationId).messages.find((x) => x.seq === seq);
    if (m === undefined) throw new Error('Missing message fixture');
    Object.assign(m, { text, version: m.version + 1, editedAt: new Date().toISOString() });
    return m;
  }

  /** F5: the stored messages of a conversation (seq ASC), for building pushes. */
  messagesOf(conversationId: string): readonly FakeMessage[] {
    return this.#find(conversationId).messages;
  }

  async handle(route: Route, org: FakeOrg, rest: string[]): Promise<void> {
    const method = route.request().method();
    const [, id, sub, messageId] = rest; // ['conversations', id?, 'messages' | 'read'?, messageId?]
    if (org.slug !== 'acme-design') return route.fulfill({ json: { items: [], nextCursor: null } }); // chats only in Acme
    if (id === undefined) return method === 'GET' ? this.#list(route) : route.fallback();
    if (id === 'direct' && method === 'POST') return this.#direct(route, org);
    if (id === 'groups' && method === 'POST') return this.groups.create(route);
    const c = this.list.find((x) => x.id === id);
    // F6 (backend TRD 8.7): a group I am not in is "not found", like a missing one.
    if (c === undefined || (c.kind === 'GROUP' && !this.groups.isMember(c)))
      return problem(route, 404, 'CONVERSATION_NOT_FOUND');
    if (sub === undefined && method === 'PATCH') return this.groups.rename(route, c);
    if (sub === undefined) return route.fulfill({ json: this.#view(c) });
    if (sub === 'members' && c.kind === 'GROUP') {
      if (method === 'GET') return this.groups.list(route, c);
      if (method === 'POST') return this.groups.add(route, c);
      if (method === 'DELETE' && messageId !== undefined)
        return this.groups.remove(route, c, messageId);
    }
    if (sub === 'leave' && method === 'POST' && c.kind === 'GROUP')
      return this.groups.leave(route, c);
    if (sub === 'read' && method === 'PUT') return this.#read(route, c);
    if (sub === 'messages' && messageId === undefined)
      return method === 'GET' ? this.#history(route, c) : this.#send(route, c);
    if (sub === 'messages' && messageId !== undefined)
      return this.#change(route, c, messageId, method);
    return route.fallback();
  }

  #peerActive(c: FakeConversation): boolean {
    return this.members.list.some((m) => m.userId === c.peerId && m.status === 'ACTIVE');
  }

  #person(userId: string) {
    const m = this.members.list.find((x) => x.userId === userId);
    const active = m?.status === 'ACTIVE';
    return {
      userId,
      username: active ? m.username : null,
      nickname: active ? m.nickname : null,
      status: active ? 'ACTIVE' : 'REMOVED',
    };
  }

  #view(c: FakeConversation) {
    const last = c.messages.at(-1);
    const lastSeq = last?.seq ?? 0;
    return {
      id: c.id,
      kind: c.kind,
      createdAt: c.createdAt,
      creatorId: c.kind === 'DIRECT' ? null : this.groups.creatorOf(c),
      name: c.name,
      memberCount: c.kind === 'DIRECT' ? 2 : this.groups.countOf(c),
      lastSeq,
      lastMessageAt: last?.createdAt ?? null,
      lastReadSeq: c.myReadSeq,
      unreadCount: lastSeq - c.myReadSeq,
      otherUserId: c.peerId,
      otherUser: c.peerId === null ? null : this.#person(c.peerId),
      lastMessage: last === undefined ? null : previewOf(last),
    };
  }

  async #list(route: Route): Promise<void> {
    const at = (c: FakeConversation) => c.messages.at(-1)?.createdAt ?? '';
    const visible = this.list.filter((c) => c.kind === 'DIRECT' || this.groups.isMember(c));
    const sorted = [...visible].sort(
      (a, b) => at(b).localeCompare(at(a)) || b.id.localeCompare(a.id),
    );
    await pageOf(
      route,
      sorted.map((c) => this.#view(c)),
      this.pageSize,
    );
  }

  /** backend TRD 9.2: newest first without afterSeq; oldest first with it; exclusive bounds; hasMore by lookahead. */
  async #history(route: Route, c: FakeConversation): Promise<void> {
    const q = new URL(route.request().url()).searchParams;
    this.historyQueries.push(q);
    if (q.has('beforeSeq') && !q.has('afterSeq') && this.holdNextOlder) {
      const older = this.holdNextOlder;
      this.holdNextOlder = null;
      await older.done;
    }
    const hold = this.holdNextHistory;
    this.holdNextHistory = null;
    if (hold) await hold.done;
    const bound = (name: string) => (q.get(name) === null ? null : Number(q.get(name)));
    const before = bound('beforeSeq');
    const after = bound('afterSeq');
    const limit = Math.min(Number(q.get('limit') ?? '50'), 100);
    const range = c.messages.filter(
      (m) => (after === null || m.seq > after) && (before === null || m.seq < before),
    );
    const ordered = after === null ? range.reverse() : range;
    const items = ordered.slice(0, limit);
    // backend TRD 9.2: every sender, system actor and system subject, once, in response order.
    const ids = items.flatMap((m) => [
      m.senderId,
      m.system?.actorId ?? null,
      ...(m.system?.userIds ?? []),
    ]);
    const people = [...new Set(ids.filter((id): id is string => id !== null))].map((id) =>
      this.#person(id),
    );
    await route.fulfill({ json: { items, hasMore: ordered.length > limit, people } });
  }

  async #send(route: Route, c: FakeConversation): Promise<void> {
    const body = readSend(route.request().postDataJSON());
    this.sends.push(body);
    if (this.abortSends > 0) {
      this.abortSends--;
      return route.abort('connectionreset');
    }
    if (await this.#takeProblem(route)) return;
    const stored = c.messages.find(
      (m) => m.senderId === ME_ID && m.clientMessageId === body.clientMessageId,
    );
    if (stored) return route.fulfill({ status: 200, json: stored }); // CHT-07: the stored message, even with other text
    if (c.kind === 'DIRECT' && !this.#peerActive(c))
      return problem(route, 409, 'PARTICIPANT_NOT_ACTIVE');
    const message = this.#append(c, ME_ID, body);
    c.myReadSeq = message.seq; // a send advances only the sender's read position
    if (this.loseSendResponses > 0) {
      this.loseSendResponses--;
      return route.abort('connectionreset');
    }
    const hold = this.holdNextSend;
    this.holdNextSend = null;
    if (hold) await hold.done;
    await route.fulfill({ status: 201, json: message });
  }

  async #change(
    route: Route,
    c: FakeConversation,
    messageId: string,
    method: string,
  ): Promise<void> {
    const hold = this.holdNextChange;
    this.holdNextChange = null;
    if (hold) await hold.done;
    this.writes.push({ method, path: new URL(route.request().url()).pathname });
    if (await this.#takeProblem(route)) return;
    const m = c.messages.find((x) => x.id === messageId);
    if (m === undefined) return problem(route, 404, 'MESSAGE_NOT_FOUND');
    if (m.senderId !== ME_ID || m.kind !== 'USER') return problem(route, 403, 'FORBIDDEN');
    const now = new Date().toISOString();
    if (method === 'DELETE') {
      if (m.deletedAt === null)
        Object.assign(m, { text: null, deletedAt: now, version: m.version + 1 });
      return route.fulfill({ json: m });
    }
    if (m.deletedAt !== null) return problem(route, 409, 'MESSAGE_DELETED');
    const text = readText(route.request().postDataJSON());
    if (text !== m.text) Object.assign(m, { text, editedAt: now, version: m.version + 1 });
    await route.fulfill({ json: m });
  }

  async #read(route: Route, c: FakeConversation): Promise<void> {
    const lastReadSeq = readSeq(route.request().postDataJSON());
    this.reads.push(lastReadSeq);
    c.myReadSeq = Math.max(c.myReadSeq, Math.min(lastReadSeq, c.messages.at(-1)?.seq ?? 0)); // clamp, forward only
    await route.fulfill({ json: this.#view(c) });
  }

  async #direct(route: Route, org: FakeOrg): Promise<void> {
    const userId = readUserId(route.request().postDataJSON());
    if (userId === ME_ID) return problem(route, 400, 'VALIDATION_FAILED', 'userId');
    const existing = this.list.find((c) => c.kind === 'DIRECT' && c.peerId === userId);
    if (existing) return route.fulfill({ status: 200, json: this.#view(existing) });
    if (!this.members.list.some((m) => m.userId === userId && m.status === 'ACTIVE'))
      return problem(route, 422, 'NOT_ACTIVE_MEMBERS');
    const created: FakeConversation = {
      id: this.#uuid(),
      kind: 'DIRECT',
      peerId: userId,
      name: null,
      createdAt: new Date().toISOString(),
      messages: [],
      myReadSeq: 0,
    };
    this.list.push(created);
    await route.fulfill({
      status: 201,
      headers: { Location: `/v1/workspaces/${org.workspaceId}/conversations/${created.id}` },
      json: this.#view(created),
    });
  }

  #append(
    c: FakeConversation,
    senderId: string,
    body: { clientMessageId: string; text: string },
  ): FakeMessage {
    const seq = (c.messages.at(-1)?.seq ?? 0) + 1;
    const message: FakeMessage = {
      id: this.#uuid(),
      seq,
      kind: 'USER',
      senderId,
      clientMessageId: body.clientMessageId,
      text: body.text,
      version: 1,
      createdAt: new Date().toISOString(),
      editedAt: null,
      deletedAt: null,
      system: null,
    };
    c.messages.push(message);
    return message;
  }

  async #takeProblem(route: Route): Promise<boolean> {
    const p = this.problemNext;
    if (p === null) return false;
    this.problemNext = null;
    await problem(route, p.status, p.code);
    return true;
  }

  #find(id: string): FakeConversation {
    const c = this.list.find((x) => x.id === id);
    if (c === undefined) throw new Error('Missing conversation fixture');
    return c;
  }

  #uuid(): string {
    return `0193d000-0000-7000-8000-${(this.#ids++).toString(16).padStart(12, '0')}`;
  }
}
function field(body: unknown, key: string): unknown {
  if (!body || typeof body !== 'object') throw new Error('Invalid request');
  return Reflect.get(body, key);
}
function stringField(body: unknown, key: string) {
  const value = field(body, key);
  if (typeof value !== 'string') throw new Error('Invalid string');
  return value;
}
function readText(body: unknown) {
  return stringField(body, 'text');
}
function readUserId(body: unknown) {
  return stringField(body, 'userId');
}
function readSend(body: unknown) {
  return { text: readText(body), clientMessageId: stringField(body, 'clientMessageId') };
}
function readSeq(body: unknown) {
  const value = field(body, 'lastReadSeq');
  if (typeof value !== 'number' || !Number.isSafeInteger(value))
    throw new Error('Invalid sequence');
  return value;
}
