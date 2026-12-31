import { FakeInvitations } from './fake-invitations';
import { FakeMembers } from './fake-members';
import { ME_ID } from './people';
import type { BrowserContext, Route } from '@playwright/test';
import { FakeConversations } from './fake-conversations';
import { FakeRealtime } from './fake-realtime';
import { FakeSearch } from './fake-search';

export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';
export interface FakeOrg {
  workspaceId: string;
  id: string;
  name: string;
  slug: string;
  description: string | null;
  role: Role;
  username: string;
  nickname: string | null;
  createdAt: string;
  joinedAt: string;
}
export const ACME: Readonly<FakeOrg> = {
  id: '0193a2c4-0000-7000-8000-00000000a001',
  workspaceId: '0193a2c4-0000-7000-8000-00000000b001',
  name: 'Acme Design',
  slug: 'acme-design',
  description: null,
  role: 'OWNER',
  username: 'mehmet',
  nickname: null,
  createdAt: '2026-12-01T09:00:00Z',
  joinedAt: '2026-12-01T09:00:00Z',
};
export const GLOBEX: Readonly<FakeOrg> = {
  id: '0193a2c4-0000-7000-8000-00000000a002',
  workspaceId: '0193a2c4-0000-7000-8000-00000000b002',
  name: 'Globex',
  slug: 'globex',
  description: 'Second team',
  role: 'MEMBER',
  username: 'mehmet',
  nickname: null,
  createdAt: '2026-12-02T09:00:00Z',
  joinedAt: '2026-12-02T09:00:00Z',
};
interface Problem {
  status: number;
  code: string;
}
interface FakeProfile {
  userId: string;
  email: string;
  fullName: string;
  displayName: string;
  timeZone: string;
  locale: string;
}

export class FakeApi {
  readonly meRequests: { status: number; token: string }[] = [];
  rejectAll = false;
  rejectFirstToken = false;
  problem: Problem | null = null;
  lastTokens(n: number) {
    return this.meRequests.slice(-n).map((r) => r.token);
  }

  profile: FakeProfile;
  orgs: FakeOrg[] = [{ ...ACME }, { ...GLOBEX }];
  pageSize = 50;
  /** From now on these organizations answer 403 NOT_A_MEMBER and leave the lists (ID-11). */
  readonly removedFrom = new Set<string>();
  /** The server creates the organization, then the response is lost (ORG-01). */
  loseNextCreateResponses = 0;
  readonly createRequests: { key: string; body: unknown }[] = [];
  readonly orgPatches: { orgId: string; body: unknown }[] = [];
  readonly mePatches: unknown[] = [];
  readonly #stored = new Map<string, { body: string; org: FakeOrg }>();

  readonly members = new FakeMembers(this.removedFrom);
  readonly conversations = new FakeConversations(this.members);
  /** F8: GET …/search/members and …/search/messages. */
  readonly search = new FakeSearch(this.members, this.conversations);
  readonly invitations = new FakeInvitations(this.members, () => this.orgs);
  /** F5: tickets and the WebSocket; session.ready lists the organizations visible at that moment. */
  readonly realtime = new FakeRealtime(() => this.#visible().map((org) => org.workspaceId));
  setMyRole(id: string, role: Role) {
    const org = this.orgs.find((o) => o.id === id);
    const me = this.members.list.find((m) => m.userId === ME_ID);
    if (!org || !me) throw new Error('Missing fixture');
    org.role = me.role = role;
  }
  constructor() {
    this.profile = {
      userId: ME_ID,
      email: 'mehmet@acme.test',
      fullName: 'Mehmet Test',
      displayName: 'Mehmet',
      timeZone: 'UTC',
      locale: 'en', // contract field; the app ignores it (Q1)
    };
  }

  async install(context: BrowserContext): Promise<void> {
    await this.realtime.install(context);
    await context.route('**/v1/me/workspaces', (route) =>
      route.fulfill({
        json: this.#visible().map(({ workspaceId, id, name, slug, role, username }) => ({
          workspaceId,
          orgId: id,
          name,
          organizationName: name,
          slug,
          role,
          organizationRole: role,
          username,
          fullName: this.profile.fullName,
          displayName: this.profile.displayName,
        })),
      }),
    );
    await context.route('**/v1/workspaces/**', (route) => {
      const [, , , workspaceId, ...rest] = new URL(route.request().url()).pathname.split('/');
      const org = this.orgs.find((row) => row.workspaceId === workspaceId);
      if (!org) return this.#problem(route, { status: 404, code: 'ORGANIZATION_NOT_FOUND' });
      if (this.removedFrom.has(org.id))
        return this.#problem(route, { status: 403, code: 'NOT_A_MEMBER' });
      if (rest[0] === 'conversations') return this.conversations.handle(route, org, rest);
      if (rest[0] === 'search') return this.search.handle(route, org, rest[1]);
      if (rest[0] === 'members' || rest[0] === 'leave')
        return this.members.handle(route, org, rest);
      return route.fallback();
    });
    await context.route('**/v1/invitations/**', (route) => this.invitations.token(route));
    await context.route('**/v1/me', (route) => this.#me(route));
    await context.route(
      (url) => url.pathname === '/v1/orgs' || url.pathname.startsWith('/v1/orgs/'),
      (route) => this.#orgs(route),
    );
  }

  #visible(): FakeOrg[] {
    return this.orgs.filter((org) => !this.removedFrom.has(org.id));
  }

  async #me(route: Route): Promise<void> {
    if (route.request().method() === 'PATCH') {
      const body: unknown = route.request().postDataJSON();
      this.mePatches.push(body);
      if (typeof body === 'object' && body !== null) {
        for (const field of ['fullName', 'displayName', 'timeZone'] as const) {
          const value: unknown = Reflect.get(body, field);
          if (typeof value === 'string') this.profile[field] = value;
        }
      }
      await route.fulfill({ json: this.#meBody() });
      return;
    }
    const token =
      route
        .request()
        .headers()
        .authorization?.replace(/^Bearer /, '') ?? '';
    const first = !this.meRequests.length || this.meRequests[0]?.token === token;
    const problem =
      !token || this.rejectAll || (this.rejectFirstToken && first)
        ? { status: 401, code: 'UNAUTHENTICATED' }
        : first
          ? this.problem
          : null;
    this.meRequests.push({ status: problem?.status ?? 200, token });
    if (problem) {
      await route.fulfill({
        status: problem.status,
        contentType: 'application/problem+json',
        json: { ...problem, type: 'about:blank', title: 'Problem', traceId: 'a'.repeat(32) },
      });
      return;
    }
    await route.fulfill({ json: this.#meBody() });
  }

  #meBody() {
    return {
      ...this.profile,
      memberships: this.#visible().map(({ id, name, slug, role, username, nickname }) => ({
        orgId: id,
        name,
        slug,
        role,
        username,
        nickname,
      })),
    };
  }

  async #orgs(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const [, , , orgId, ...rest] = url.pathname.split('/'); // /v1/orgs/{orgId}
    if (orgId === undefined) {
      if (request.method() === 'GET') return this.#list(route, url);
      if (request.method() === 'POST') return this.#create(route);
    } else if (this.removedFrom.has(orgId)) {
      return this.#problem(route, { status: 403, code: 'NOT_A_MEMBER' });
    } else {
      const org = this.orgs.find((candidate) => candidate.id === orgId);
      if (org === undefined)
        return this.#problem(route, { status: 404, code: 'ORGANIZATION_NOT_FOUND' });
      if (rest[0] === 'invitations') return this.invitations.handle(route, org, rest);
      if (rest.length) return route.fallback();
      if (request.method() === 'GET') return route.fulfill({ json: detail(org) });
      if (request.method() === 'PATCH') return this.#patch(route, org);
    }
    return route.fallback();
  }

  async #list(route: Route, url: URL): Promise<void> {
    const visible = this.#visible();
    const start = Number(url.searchParams.get('cursor') ?? '0');
    const limit = Number(url.searchParams.get('limit') ?? String(this.pageSize));
    const items = visible
      .slice(start, start + Math.min(limit, this.pageSize))
      .map(({ id, name, slug, role, joinedAt }) => ({ id, name, slug, role, joinedAt }));
    const end = start + items.length;
    await route.fulfill({ json: { items, nextCursor: end < visible.length ? String(end) : null } });
  }

  async #create(route: Route): Promise<void> {
    const request = route.request();
    const key = (request.headers()['idempotency-key'] ?? '').toLowerCase();
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/u.test(key))
      return this.#problem(route, { status: 400, code: 'VALIDATION_FAILED' });
    const raw = request.postData() ?? '';
    const body: unknown = request.postDataJSON();
    this.createRequests.push({ key, body });
    const stored = this.#stored.get(key);
    let org: FakeOrg;
    if (stored !== undefined) {
      if (stored.body !== raw)
        return this.#problem(route, { status: 422, code: 'IDEMPOTENCY_KEY_REUSED' });
      if (this.removedFrom.has(stored.org.id))
        return this.#problem(route, { status: 403, code: 'NOT_A_MEMBER' });
      if (!this.orgs.some((item) => item.id === stored.org.id))
        return this.#problem(route, { status: 404, code: 'ORGANIZATION_NOT_FOUND' });
      org = stored.org; // replay (backend TRD 9.1)
    } else {
      const { name, slug, description } = parseCreate(body);
      if (this.orgs.some((existing) => existing.slug === slug)) {
        return this.#problem(route, { status: 409, code: 'SLUG_TAKEN' });
      }
      const now = new Date().toISOString();
      org = {
        workspaceId: `0193a2c4-0001-7000-8000-${String(this.orgs.length + 1).padStart(12, '0')}`,
        id: `0193a2c4-0000-7000-8000-${String(this.orgs.length + 1).padStart(12, '0')}`,
        name,
        slug,
        description,
        role: 'OWNER',
        username: 'mehmet',
        nickname: null,
        createdAt: now,
        joinedAt: now,
      };
      this.orgs.push(org);
      this.#stored.set(key, { body: raw, org: { ...org } });
    }
    if (this.loseNextCreateResponses > 0) {
      this.loseNextCreateResponses -= 1;
      return route.abort('connectionreset'); // the server did the work; the browser sees a network error
    }
    await route.fulfill({
      status: 201,
      headers: {
        Location: `/v1/orgs/${org.id}`,
        ...(stored ? { 'Idempotent-Replayed': 'true' } : {}),
      },
      json: detail(org),
    });
  }

  async #patch(route: Route, org: FakeOrg): Promise<void> {
    const body: unknown = route.request().postDataJSON();
    this.orgPatches.push({ orgId: org.id, body });
    const patch = parsePatch(body);
    if (
      org.role === 'MEMBER' ||
      (patch.slug !== undefined && patch.slug !== org.slug && org.role !== 'OWNER')
    )
      return this.#problem(route, { status: 403, code: 'FORBIDDEN' });
    if (
      patch.slug !== undefined &&
      this.orgs.some((o) => o.id !== org.id && o.slug === patch.slug)
    ) {
      return this.#problem(route, { status: 409, code: 'SLUG_TAKEN' });
    }
    if (patch.name !== undefined) org.name = patch.name;
    if (patch.slug !== undefined) org.slug = patch.slug;
    if (patch.description !== undefined)
      org.description = patch.description === '' ? null : patch.description;
    await route.fulfill({ json: detail(org) });
  }

  async #problem(route: Route, problem: Problem): Promise<void> {
    await route.fulfill({
      status: problem.status,
      contentType: 'application/problem+json',
      json: { ...problem, type: 'about:blank', title: 'Problem', traceId: 'c'.repeat(32) },
    });
  }
}

function detail({ id, name, slug, description, role, username, nickname, createdAt }: FakeOrg) {
  return { id, name, slug, description, role, username, nickname, createdAt };
}

function parsePatch(body: unknown) {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new Error('Invalid organization body');
  const name = 'name' in body ? body.name : undefined;
  const slug = 'slug' in body ? body.slug : undefined;
  const description = 'description' in body ? body.description : undefined;
  if (
    name !== null &&
    name !== undefined &&
    (typeof name !== 'string' ||
      !name.trim() ||
      Array.from(name).length > 100 ||
      /[\r\n\u2028\u2029]/u.test(name))
  )
    throw new Error('Invalid organization name');
  if (
    slug !== null &&
    slug !== undefined &&
    (typeof slug !== 'string' ||
      slug.length < 3 ||
      slug.length > 40 ||
      !/^[a-z0-9]+(-[a-z0-9]+)*$/u.test(slug))
  )
    throw new Error('Invalid slug');
  if (
    description !== null &&
    description !== undefined &&
    (typeof description !== 'string' || Array.from(description).length > 500)
  )
    throw new Error('Invalid description');
  return {
    name: name ?? undefined,
    slug: slug ?? undefined,
    description: description ?? undefined,
  };
}
function parseCreate(body: unknown) {
  const { name, slug, description } = parsePatch(body);
  if (name === undefined || slug === undefined) throw new Error('Missing organization fields');
  return { name, slug, description: description ?? null };
}
