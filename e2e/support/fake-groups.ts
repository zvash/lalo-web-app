import type { Route } from '@playwright/test';
import { pageOf, problem, type FakeMembers } from './fake-members';
import { ME_ID } from './people';
import type { FakeConversation, FakeMessage } from './chat-data';

export type GroupRole = 'CREATOR' | 'MEMBER';
export type EndReason = 'LEFT' | 'REMOVED_BY_CREATOR' | 'LEFT_ORGANIZATION';
export interface FakeGroupMember {
  userId: string;
  role: GroupRole;
  status: 'ACTIVE' | 'ENDED';
  endReason: EndReason | null;
  joinedSeq: number;
  joinedAt: string;
}
export interface FakeSystem {
  type: string;
  actorId: string | null;
  userIds: string[];
  name: string | null;
}
/** What the group handlers need from FakeConversations (it owns the list and the message sequence). */
export interface GroupHost {
  readonly list: FakeConversation[];
  readonly members: FakeMembers;
  view(c: FakeConversation): Record<string, unknown>;
  appendSystem(c: FakeConversation, system: FakeSystem): FakeMessage;
  uuid(): string;
}
export interface GroupRequest {
  method: string;
  path: string;
  key: string | null;
  body: unknown;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const NAME_MAX = 80;

export class FakeGroups {
  /** GRP-03 (`comms.chat.groups.max-members`); a test lowers it to provoke GROUP_FULL. */
  maxMembers = 100;
  /** Every group write in order, with its Idempotency-Key (GRP-06: nothing before the warning). */
  readonly requests: GroupRequest[] = [];
  /** The next n create or add writes happen, then the answer is lost (the app retries with the same key). */
  loseNextResponses = 0;
  readonly #stored = new Map<
    string,
    {
      fingerprint: string;
      status: number;
      json: unknown;
      headers: Record<string, string>;
      groupId: string;
    }
  >();
  readonly #host: GroupHost;

  constructor(host: GroupHost) {
    this.#host = host;
  }

  /** backend TRD 8.7: a group shows only to its active members (others get 404 CONVERSATION_NOT_FOUND). */
  isMember(c: FakeConversation, userId = ME_ID): boolean {
    return c.group?.some((m) => m.userId === userId && m.status === 'ACTIVE') ?? false;
  }
  creatorOf(c: FakeConversation): string | null {
    return c.group?.find((m) => m.status === 'ACTIVE' && m.role === 'CREATOR')?.userId ?? null;
  }
  countOf(c: FakeConversation): number {
    return c.group?.filter((m) => m.status === 'ACTIVE').length ?? 0;
  }

  async create(route: Route): Promise<void> {
    const request = this.#record(route);
    if (request.key === null) return problem(route, 400, 'VALIDATION_FAILED', 'Idempotency-Key');
    if (await this.#replay(route, request)) return;
    const body = request.body;
    const name = readName(body);
    if (name === null) return problem(route, 400, 'VALIDATION_FAILED', 'name');
    const ids = readIds(body, 'memberIds');
    if (ids === null || ids.length === 0)
      return problem(route, 400, 'VALIDATION_FAILED', 'memberIds');
    if (new Set(ids).size !== ids.length || ids.includes(ME_ID))
      return problem(route, 400, 'VALIDATION_FAILED', 'memberIds');
    const inactive = this.#inactive(ids);
    if (inactive.length > 0)
      return indexed(route, 422, 'NOT_ACTIVE_MEMBERS', 'memberIds', inactive);
    if (ids.length + 1 > this.maxMembers) return problem(route, 409, 'GROUP_FULL');
    const now = new Date().toISOString();
    const c: FakeConversation = {
      id: this.#host.uuid(),
      kind: 'GROUP',
      peerId: null,
      name,
      createdAt: now,
      messages: [],
      myReadSeq: 0,
      group: [ME_ID, ...ids].map((userId, i) => ({
        userId,
        role: i === 0 ? 'CREATOR' : 'MEMBER',
        status: 'ACTIVE',
        endReason: null,
        joinedSeq: 1,
        joinedAt: now,
      })),
    };
    this.#host.list.push(c);
    this.#host.appendSystem(c, { type: 'groupCreated', actorId: ME_ID, userIds: ids, name: null });
    c.myReadSeq = 1; // the creator has read the creation message (backend TRD 8.5)
    const location = `/v1/workspaces/${route.request().url().split('/v1/workspaces/')[1]?.split('/')[0] ?? ''}/conversations/${c.id}`;
    await this.#answer(route, request, c.id, 201, this.#host.view(c), { Location: location });
  }

  async add(route: Route, c: FakeConversation): Promise<void> {
    const request = this.#record(route);
    if (request.key === null) return problem(route, 400, 'VALIDATION_FAILED', 'Idempotency-Key');
    if (await this.#replay(route, request)) return;
    const ids = readIds(request.body, 'userIds');
    if (ids === null || ids.length === 0 || ids.length > 50 || new Set(ids).size !== ids.length)
      return problem(route, 400, 'VALIDATION_FAILED', 'userIds');
    const inactive = this.#inactive(ids);
    if (inactive.length > 0) return indexed(route, 422, 'NOT_ACTIVE_MEMBERS', 'userIds', inactive);
    const rows = c.group ?? [];
    const row = (id: string) => rows.find((m) => m.userId === id);
    const blocked = ids.flatMap((id, i) =>
      row(id)?.status === 'ENDED' &&
      row(id)?.endReason === 'REMOVED_BY_CREATOR' &&
      this.creatorOf(c) !== ME_ID
        ? [i]
        : [],
    );
    if (blocked.length > 0) return indexed(route, 403, 'REMOVED_BY_CREATOR', 'userIds', blocked);
    const already = ids.filter((id) => row(id)?.status === 'ACTIVE' || id === ME_ID);
    const fresh = ids.filter((id) => !already.includes(id));
    if (fresh.length === 0)
      return this.#answer(route, request, c.id, 200, {
        added: [],
        alreadyMembers: already,
        memberCount: this.countOf(c),
        seq: null,
      });
    if (this.countOf(c) + fresh.length > this.maxMembers) return problem(route, 409, 'GROUP_FULL');
    const message = this.#host.appendSystem(c, {
      type: 'membersAdded',
      actorId: ME_ID,
      userIds: fresh,
      name: null,
    });
    for (const id of fresh) {
      const joined = {
        userId: id,
        role: 'MEMBER' as const,
        status: 'ACTIVE' as const,
        endReason: null,
        joinedSeq: message.seq,
        joinedAt: message.createdAt,
      };
      const old = row(id);
      if (old === undefined) rows.push(joined);
      else Object.assign(old, joined);
    }
    c.group = rows;
    c.myReadSeq = message.seq; // only the caller advances (backend TRD 8.6)
    await this.#answer(route, request, c.id, 200, {
      added: fresh,
      alreadyMembers: already,
      memberCount: this.countOf(c),
      seq: message.seq,
    });
  }

  async remove(route: Route, c: FakeConversation, userId: string): Promise<void> {
    this.#record(route);
    if (this.creatorOf(c) !== ME_ID) return problem(route, 403, 'NOT_GROUP_CREATOR');
    if (userId === ME_ID) return problem(route, 409, 'CANNOT_REMOVE_SELF');
    const target = c.group?.find((m) => m.userId === userId && m.status === 'ACTIVE');
    if (target === undefined) return problem(route, 404, 'NOT_A_GROUP_MEMBER');
    Object.assign(target, { status: 'ENDED', endReason: 'REMOVED_BY_CREATOR' });
    const message = this.#host.appendSystem(c, {
      type: 'memberRemoved',
      actorId: ME_ID,
      userIds: [userId],
      name: null,
    });
    c.myReadSeq = message.seq;
    await route.fulfill({ status: 204 });
  }

  async leave(route: Route, c: FakeConversation): Promise<void> {
    this.#record(route);
    this.depart(c, ME_ID, 'LEFT');
    await route.fulfill({ status: 204 });
  }

  async rename(route: Route, c: FakeConversation): Promise<void> {
    const request = this.#record(route);
    if (this.creatorOf(c) !== ME_ID) return problem(route, 403, 'NOT_GROUP_CREATOR');
    const name = readName(request.body);
    if (name === null) return problem(route, 400, 'VALIDATION_FAILED', 'name');
    if (name !== c.name) {
      c.name = name;
      const message = this.#host.appendSystem(c, {
        type: 'groupRenamed',
        actorId: ME_ID,
        userIds: [],
        name,
      });
      c.myReadSeq = message.seq;
    }
    await route.fulfill({ json: this.#host.view(c) });
  }

  /** GET …/members (backend TRD 9.2): active rows by user ID with the organization status and the group role. */
  async list(route: Route, c: FakeConversation): Promise<void> {
    const rows = (c.group ?? [])
      .filter((m) => m.status === 'ACTIVE')
      .sort((a, b) => a.userId.localeCompare(b.userId))
      .map((m) => {
        const person = this.#host.members.list.find((x) => x.userId === m.userId);
        const active = person?.status === 'ACTIVE';
        return {
          userId: m.userId,
          username: active ? person.username : null,
          nickname: active ? person.nickname : null,
          status: active ? 'ACTIVE' : 'REMOVED',
          role: m.role,
          joinedAt: m.joinedAt,
        };
      });
    await pageOf(route, rows, 100);
  }

  /**
   * Someone leaves or is removed (backend TRD 8.7), also from a test ("Sara removes me"). Appends the departure, then
   * creatorChanged for the longest member (joinedSeq, userId) when the creator left, or closes an empty group.
   * Returns the new SYSTEM messages, in order, for the test's frames.
   */
  depart(
    c: FakeConversation,
    userId: string,
    reason: EndReason,
    actorId: string | null = userId,
  ): FakeMessage[] {
    const row = c.group?.find((m) => m.userId === userId && m.status === 'ACTIVE');
    if (row === undefined) return [];
    const wasCreator = row.role === 'CREATOR';
    Object.assign(row, { status: 'ENDED', endReason: reason, role: 'MEMBER' });
    const type =
      reason === 'LEFT'
        ? 'memberLeft'
        : reason === 'REMOVED_BY_CREATOR'
          ? 'memberRemoved'
          : 'memberLeftWorkspace';
    const actor = reason === 'LEFT_ORGANIZATION' ? null : reason === 'LEFT' ? userId : actorId;
    const out = [
      this.#host.appendSystem(c, { type, actorId: actor, userIds: [userId], name: null }),
    ];
    const next = (c.group ?? [])
      .filter((m) => m.status === 'ACTIVE')
      .sort((a, b) => a.joinedSeq - b.joinedSeq || a.userId.localeCompare(b.userId))[0];
    if (wasCreator && next !== undefined) {
      next.role = 'CREATOR';
      out.push(
        this.#host.appendSystem(c, {
          type: 'creatorChanged',
          actorId: null,
          userIds: [next.userId],
          name: null,
        }),
      );
    }
    return out;
  }

  /** Another member adds people (no rules: the test is the other member). Returns the membersAdded message. */
  othersAdd(c: FakeConversation, actorId: string, userIds: string[]): FakeMessage {
    const message = this.#host.appendSystem(c, {
      type: 'membersAdded',
      actorId,
      userIds,
      name: null,
    });
    for (const userId of userIds) {
      const old = c.group?.find((m) => m.userId === userId);
      const joined = {
        userId,
        role: 'MEMBER' as const,
        status: 'ACTIVE' as const,
        endReason: null,
        joinedSeq: message.seq,
        joinedAt: message.createdAt,
      };
      if (old === undefined) c.group?.push(joined);
      else Object.assign(old, joined);
    }
    if (userIds.includes(ME_ID)) c.myReadSeq = message.seq - 1; // GRP-06: earlier messages count as read
    return message;
  }

  #record(route: Route): GroupRequest {
    const request = route.request();
    const entry: GroupRequest = {
      method: request.method(),
      path: new URL(request.url()).pathname,
      key: request.headers()['idempotency-key']?.toLowerCase() ?? null,
      body: request.postData() ? request.postDataJSON() : null,
    };
    if (entry.key !== null && !UUID.test(entry.key)) entry.key = null;
    this.requests.push(entry);
    return entry;
  }

  #inactive(ids: readonly string[]): number[] {
    return ids.flatMap((id, i) =>
      this.#host.members.list.some((m) => m.userId === id && m.status === 'ACTIVE') ? [] : [i],
    );
  }

  /** backend TRD 9.1: the same key and body → the stored answer (after an access check); another body → 422. */
  async #replay(route: Route, request: GroupRequest): Promise<boolean> {
    if (request.key === null) return false;
    const stored = this.#stored.get(request.key);
    if (stored === undefined) return false;
    const fingerprint = `${request.method} ${request.path} ${JSON.stringify(request.body)}`;
    if (stored.fingerprint !== fingerprint) {
      await problem(route, 422, 'IDEMPOTENCY_KEY_REUSED');
      return true;
    }
    const group = this.#host.list.find((c) => c.id === stored.groupId);
    if (group === undefined || !this.isMember(group)) {
      await problem(route, 404, 'CONVERSATION_NOT_FOUND');
      return true;
    }
    await route.fulfill({
      status: stored.status,
      json: stored.json,
      headers: { ...stored.headers, 'Idempotent-Replayed': 'true' },
    });
    return true;
  }

  async #answer(
    route: Route,
    request: GroupRequest,
    groupId: string,
    status: number,
    json: unknown,
    headers: Record<string, string> = {},
  ): Promise<void> {
    if (request.key !== null)
      this.#stored.set(request.key, {
        fingerprint: `${request.method} ${request.path} ${JSON.stringify(request.body)}`,
        status,
        json,
        headers,
        groupId,
      });
    if (this.loseNextResponses > 0) {
      this.loseNextResponses--;
      return route.abort('connectionreset'); // the server did the work; the browser sees a network error
    }
    await route.fulfill({ status, json, headers });
  }
}

function readName(body: unknown): string | null {
  const raw: unknown =
    body !== null && typeof body === 'object' ? Reflect.get(body, 'name') : undefined;
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').trim();
  const length = Array.from(name).length;
  return length < 1 || length > NAME_MAX || /[\u2028\u2029]/u.test(name) ? null : name;
}
function readIds(body: unknown, field: string): string[] | null {
  const raw: unknown =
    body !== null && typeof body === 'object' ? Reflect.get(body, field) : undefined;
  return Array.isArray(raw) &&
    raw.every((id): id is string => typeof id === 'string' && UUID.test(id))
    ? raw
    : null;
}
/** backend TRD 9.4: one error per rejected entry, `field[i]`, the domain code as reason. */
function indexed(route: Route, status: number, code: string, field: string, indexes: number[]) {
  return route.fulfill({
    status,
    contentType: 'application/problem+json',
    json: {
      status,
      code,
      title: 'Problem',
      errors: indexes.map((i) => ({
        field: `${field}[${String(i)}]`,
        reason: code,
        message: code,
      })),
    },
  });
}
