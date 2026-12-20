import type { Route } from '@playwright/test';
import type { FakeOrg } from './fake-api';
import { acmeMembers, ME_ID, type FakeMember } from './people';

export interface Problem {
  status: number;
  code: string;
  field?: string;
}
export function problem(route: Route, status: number, code: string, field?: string) {
  return route.fulfill({
    status,
    contentType: 'application/problem+json',
    json: {
      status,
      code,
      title: 'Problem',
      errors: field ? [{ field, reason: code, message: 'Invalid' }] : [],
    },
  });
}
export function pageOf(route: Route, rows: unknown[], size: number) {
  const q = new URL(route.request().url()).searchParams;
  const start = Number(q.get('cursor'));
  const end = start + Math.min(size, Number(q.get('limit') ?? 50));
  return route.fulfill({
    json: { items: rows.slice(start, end), nextCursor: end < rows.length ? String(end) : null },
  });
}
export class FakeMembers {
  readonly list = acmeMembers('OWNER');
  readonly requests: { method: string; path: string; body: unknown }[] = [];
  readonly takenUsernames = new Set<string>();
  readonly removedFrom: Set<string>;
  pageSize = 50;
  forbidNext = false;
  problemNext: Problem | null = null;
  constructor(removed: Set<string>) {
    this.removedFrom = removed;
  }
  activeEmails() {
    return new Set(this.list.filter((m) => m.status === 'ACTIVE').map((m) => m.email));
  }
  changeNicknameOf(id: string, nickname: string | null) {
    const m = this.list.find((x) => x.userId === id);
    if (m) m.nickname = nickname;
  }
  #active(id: string) {
    return this.list.find((m) => m.userId === id && m.status === 'ACTIVE');
  }
  #owners() {
    return this.list.filter((m) => m.role === 'OWNER' && m.status === 'ACTIVE').length;
  }
  #me(org: FakeOrg) {
    const me = this.#active(ME_ID);
    if (!me) throw new Error('Missing fixture');
    me.role = org.role;
    return me;
  }
  // e2e/support/fake-members.ts — the rules, as in MembershipService and MembershipRules (backend)
  #remove(route: Route, org: FakeOrg, targetId: string): Promise<void> {
    const caller = this.#me(org);
    const target = this.#active(targetId);
    if (target === undefined) return problem(route, 404, 'MEMBER_NOT_FOUND'); // checked first
    if (target.userId === caller.userId) return problem(route, 409, 'CANNOT_REMOVE_SELF');
    if (caller.role === 'MEMBER' || (target.role !== 'MEMBER' && caller.role !== 'OWNER'))
      return problem(route, 403, 'FORBIDDEN');
    if (target.role === 'OWNER' && this.#owners() <= 1) return problem(route, 409, 'LAST_OWNER');
    target.status = 'REMOVED';
    target.endedAt = new Date().toISOString();
    return route.fulfill({ status: 204 });
  }

  handle(route: Route, org: FakeOrg, rest: string[]) {
    const req = route.request(),
      method = req.method(),
      url = new URL(req.url());
    const body: unknown = req.postData() ? req.postDataJSON() : {};
    this.requests.push({ method, path: url.pathname + url.search, body });
    const me = this.#me(org);
    const row = ({ userId, username, nickname, ...details }: FakeMember) => ({
      userId,
      username,
      nickname,
      ...(org.role === 'MEMBER' ? {} : { details }),
    });
    // Backend TRD 9.2: members only see active names.
    if (method === 'GET') {
      const status = url.searchParams.get('status') ?? (org.role === 'MEMBER' ? 'ACTIVE' : null);
      if (org.role === 'MEMBER' && status !== 'ACTIVE') return problem(route, 403, 'FORBIDDEN');
      return pageOf(
        route,
        this.list
          .filter((m) => !status || m.status === status)
          .sort((a, b) => a.userId.localeCompare(b.userId))
          .map(row),
        this.pageSize,
      );
    }
    if (this.forbidNext) {
      this.forbidNext = false;
      org.role = me.role = 'MEMBER';
      return problem(route, 403, 'FORBIDDEN');
    }
    if (this.problemNext) {
      const p = this.problemNext;
      this.problemNext = null;
      return problem(route, p.status, p.code, p.field);
    }
    // MembershipRules: keep at least one active owner.
    if (rest[0] === 'leave' && method === 'POST') {
      if (me.role === 'OWNER' && this.#owners() <= 1) return problem(route, 409, 'LAST_OWNER');
      this.removedFrom.add(org.id);
      return route.fulfill({ status: 204 });
    }
    const id = rest[1] ?? '';
    if (method === 'DELETE') return this.#remove(route, org, id);
    if (method !== 'PATCH' || !body || typeof body !== 'object') return route.fallback();
    if (id === 'me') {
      const username = 'username' in body ? body.username : org.username;
      const nickname = 'nickname' in body ? body.nickname : org.nickname;
      if (
        typeof username !== 'string' ||
        username.length < 3 ||
        username.length > 32 ||
        !/^[a-z0-9]+([._-][a-z0-9]+)*$/u.test(username)
      )
        return problem(route, 400, 'VALIDATION_FAILED', 'username');
      if (
        nickname !== null &&
        nickname !== '' &&
        (typeof nickname !== 'string' ||
          Array.from(nickname).length < 2 ||
          Array.from(nickname).length > 100 ||
          /[\u2028\u2029]/u.test(nickname))
      )
        return problem(route, 400, 'VALIDATION_FAILED', 'nickname');
      if (
        this.takenUsernames.has(username) ||
        this.list.some((m) => m !== me && m.username === username)
      )
        return problem(route, 409, 'USERNAME_TAKEN');
      org.username = me.username = username;
      org.nickname = me.nickname = typeof nickname === 'string' && nickname ? nickname : null;
      return route.fulfill({ json: { userId: ME_ID, username, nickname: org.nickname } });
    }
    const target = this.#active(id);
    if (!target) return problem(route, 404, 'MEMBER_NOT_FOUND');
    if (org.role !== 'OWNER') return problem(route, 403, 'FORBIDDEN');
    const role = 'role' in body ? body.role : null;
    if (role !== 'ADMIN' && role !== 'OWNER' && role !== 'MEMBER')
      return problem(route, 400, 'VALIDATION_FAILED');
    if (target.role === 'OWNER' && role !== 'OWNER' && this.#owners() <= 1)
      return problem(route, 409, 'LAST_OWNER');
    target.role = role;
    return route.fulfill({ json: row(target) });
  }
}
