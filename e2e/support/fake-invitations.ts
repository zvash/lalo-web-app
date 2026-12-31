import type { Route } from '@playwright/test';
import type { FakeOrg } from './fake-api';
import { problem, pageOf, type Problem, type FakeMembers } from './fake-members';
import { ME_ID } from './people';
export const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde';
type InviteRole = 'MEMBER' | 'ADMIN';
interface RecordRow {
  id: string;
  email: string;
  role: InviteRole;
  status: 'PENDING' | 'REVOKED' | 'EXPIRED' | 'ACCEPTED';
  invitedBy: string;
  createdAt: string;
  lastSentAt: string;
  expiresAt: string;
  acceptedAt: null;
  acceptedBy: null;
}
function parseInvite(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    !('emails' in value) ||
    !Array.isArray(value.emails) ||
    !('role' in value) ||
    (value.role !== 'MEMBER' && value.role !== 'ADMIN')
  )
    throw new Error('Invalid invitation');
  const emails: string[] = value.emails.filter((x: unknown) => typeof x === 'string');
  const role: InviteRole = value.role;
  return { emails, role };
}
const expiry = () => new Date(Date.now() + 7 * 86400000).toISOString();
export class FakeInvitations {
  readonly members: FakeMembers;
  readonly orgs: () => FakeOrg[];
  constructor(members: FakeMembers, orgs: () => FakeOrg[]) {
    this.members = members;
    this.orgs = orgs;
  }
  readonly list: RecordRow[] = [];
  readonly sendCount = new Map<string, number>();
  readonly #stored = new Map<string, { body: string; response: unknown }>();
  readonly inviteKeys: string[] = [];
  readonly resendKeys: string[] = [];
  readonly takenUsernames = new Set<string>();
  previewProblem: Problem | null = null;
  acceptProblem: Problem | null = null;
  previewAuth: boolean[] = [];
  acceptBodies: unknown[] = [];
  loseNextInviteResponse = false;
  resendRetryAfterSeconds = 0;
  pageSize = 50;
  requests = 0;
  create(email: string, role: InviteRole = 'MEMBER') {
    const now = new Date().toISOString();
    const row: RecordRow = {
      id: crypto.randomUUID(),
      email,
      role,
      status: 'PENDING',
      createdAt: now,
      lastSentAt: now,
      expiresAt: expiry(),
      invitedBy: ME_ID,
      acceptedAt: null,
      acceptedBy: null,
    };
    this.list.unshift(row);
    this.sendCount.set(row.id, 1);
    return row;
  }
  // e2e/support/fake-invitations.ts — invite, as in backend TRD 8.2 and 9.2
  #invite(route: Route, org: FakeOrg): Promise<void> {
    const key = (route.request().headers()['idempotency-key'] ?? '').toLowerCase();
    const raw = route.request().postData() ?? '';
    this.inviteKeys.push(key);
    const stored = this.#stored.get(key);
    if (stored !== undefined) {
      if (stored.body !== raw) return problem(route, 422, 'IDEMPOTENCY_KEY_REUSED');
      return route.fulfill({ headers: { 'Idempotent-Replayed': 'true' }, json: stored.response }); // no new mail
    }
    const { emails, role } = parseInvite(route.request().postDataJSON());
    if (role === 'ADMIN' && org.role !== 'OWNER') return problem(route, 403, 'FORBIDDEN');
    const items = emails.map((email) => {
      if (this.members.activeEmails().has(email))
        return { email, result: 'ALREADY_MEMBER', invitationId: null, expiresAt: null };
      const pending = this.list.find((i) => i.email === email && i.status === 'PENDING');
      if (pending)
        return {
          email,
          result: 'ALREADY_INVITED',
          invitationId: pending.id,
          expiresAt: pending.expiresAt,
        };
      const created = this.create(email, role);
      return { email, result: 'INVITED', invitationId: created.id, expiresAt: created.expiresAt };
    });
    const response = { role, items };
    this.#stored.set(key, { body: raw, response });
    if (this.loseNextInviteResponse) {
      this.loseNextInviteResponse = false;
      return route.abort('connectionreset');
    }
    return route.fulfill({ json: response });
  }

  handle(route: Route, org: FakeOrg, rest: string[]) {
    this.requests++;
    const req = route.request();
    if (org.role === 'MEMBER') return problem(route, 403, 'FORBIDDEN');
    if (req.method() === 'GET') {
      const status = new URL(req.url()).searchParams.get('status');
      return pageOf(
        route,
        this.list.filter((i) => !status || i.status === status),
        this.pageSize,
      );
    }
    if (req.method() === 'POST' && !req.headers()['idempotency-key'])
      return problem(route, 400, 'VALIDATION_FAILED');
    if (rest.length === 1) return this.#invite(route, org);
    const row = this.list.find((r) => r.id === rest[1]);
    if (!row) return problem(route, 404, 'INVITATION_NOT_FOUND');
    if (req.method() === 'DELETE') {
      if (row.status === 'ACCEPTED') return problem(route, 409, 'INVITATION_NOT_PENDING');
      if (row.status === 'PENDING') row.status = 'REVOKED';
      return route.fulfill({ status: 204 });
    }
    // TRD 9.1, 9.6: replay without sending a second message.
    if (row.role === 'ADMIN' && org.role !== 'OWNER') return problem(route, 403, 'FORBIDDEN');
    const key = req.headers()['idempotency-key'] ?? '';
    this.resendKeys.push(key);
    const stored = this.#stored.get(key);
    if (stored)
      return stored.body === row.id
        ? route.fulfill({ json: stored.response })
        : problem(route, 422, 'IDEMPOTENCY_KEY_REUSED');
    if (row.status !== 'PENDING') return problem(route, 409, 'INVITATION_NOT_PENDING');
    const count = this.sendCount.get(row.id) ?? 1;
    if (count >= 5) return problem(route, 409, 'INVITATION_SEND_LIMIT');
    if (this.resendRetryAfterSeconds)
      return route.fulfill({
        status: 429,
        headers: { 'Retry-After': String(this.resendRetryAfterSeconds) },
        json: { code: 'RATE_LIMITED' },
      });
    this.sendCount.set(row.id, count + 1);
    row.lastSentAt = new Date().toISOString();
    row.expiresAt = expiry();
    this.#stored.set(key, { body: row.id, response: { ...row } });
    return route.fulfill({ json: row });
  }
  token(route: Route) {
    const req = route.request();
    const preview = req.method() === 'GET';
    if (new URL(req.url()).pathname !== '/v1/invitations/' + TOKEN + (preview ? '' : '/accept'))
      return problem(route, 404, 'INVITATION_NOT_FOUND');
    const body: unknown = req.postData() ? req.postDataJSON() : {};
    if (preview) this.previewAuth.push(Boolean(req.headers().authorization));
    else this.acceptBodies.push(body);
    const p = preview ? this.previewProblem : this.acceptProblem;
    if (p) return problem(route, p.status, p.code, p.field);
    const name = 'تیم نمونه';
    if (preview)
      return route.fulfill({
        json: { organizationName: name, inviterName: 'Olivia', expiresAt: expiry() },
      });
    const username =
      body && typeof body === 'object' && 'username' in body && typeof body.username === 'string'
        ? body.username
        : 'mehmet';
    if (this.takenUsernames.has(username)) return problem(route, 409, 'USERNAME_TAKEN');
    const now = new Date().toISOString();
    const org: FakeOrg = {
      workspaceId: '0193a2c4-0000-7000-8000-00000000b003',
      id: '0193a2c4-0000-7000-8000-00000000a003',
      role: 'MEMBER',
      name,
      slug: 'team',
      description: null,
      createdAt: now,
      joinedAt: now,
      username,
      nickname: null,
    };
    if (!this.orgs().some((o) => o.id === org.id)) this.orgs().push(org);
    return route.fulfill({ json: org });
  }
}
