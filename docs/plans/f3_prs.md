# Milestone F3 — Members and invitations: PR plan

Status: **Done · PRs 00–12 complete · 20 December 2026** — the owner answered Q1–Q19 in [section 8](#8-open-questions) on 20 December 2026 ·
Written 20 December 2026 for frontend TRD 0.3.1, backend TRD 0.3.27 and backend PRD 0.4 · Revised the same day for the
answers (frontend TRD 0.4.0, backend TRD 0.3.28, backend PRD 0.4.1): new Step 1.4 (Q5); sections 1, 2 and 4 and Steps
0.1, 1.1, 3.2, 4.2, 4.4, 5.1, 6.2, 6.3, 7.2, 8.1, 8.4, 11.2, 11.3, 12.1, 12.2 and 12.4 changed (Q5, Q6, Q11); Step 6.4
moved to F9 (Q18)

Sources read: `AGENTS.md`, `CLAUDE.md`; `docs/TRD.md` sections 1.1, 1.3, 6, 7.3, 7.4, 7.9, 8.1, 8.2, 8.4, 8.6–8.11,
9.5–9.7, 10.4, 10.5, 10.7, 10.8, 11, 12; `docs/TRD-changelog.md`; `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md`
(F3, plan file structure, prompts); `docs/plans/f2_prs.md` (structure, primer C1–C17, design, answers Q1–Q18, reports);
`docs/plans/prompts/milestone_f2.md`; `contracts/openapi.json` after a contract sync (paths `/v1/orgs/{orgId}/members`,
`/members/me`, `/members/{userId}`, `/leave`, `/invitations`, `/invitations/{id}`, `/invitations/{id}/resend`,
`/v1/invitations/{token}`, `/v1/invitations/{token}/accept`, and the schemas they use); all of `src/` that F3 touches
(`main.tsx`, `app/**`, `shared/api/**`, `shared/lib/{storage,text,ids,idempotent-attempt,notifications,datetime}.ts`,
`shared/i18n/**`, `shared/ui/**`, `features/{auth,organizations,profile}/**`, `test/**`); `e2e/**`, `e2e-integration/**`,
`eslint.config.js`, `playwright*.config.ts`, `package.json`, `public/config.json`, `config/{security-headers.ts,bundle-budget.json}`;
the installed `openapi-fetch` 0.17 (`...init` goes into `new Request`), `@tanstack/query-core` 5.108 (`client` in the query and
mutation function context) and `jsdom` 31 (`HTMLDialogElement` has no `showModal()`).
Backend: `../lalo-backend/docs/TRD-v3.md` (0.3.27) §§8.2, 8.8, 9.1, 9.2, 9.4, 9.5, 9.6, 12.7, 14.8;
`../lalo-backend/docs/PRD-v3.md` ORG-01…ORG-19, ID-11, section 8, flows F2 and F7; backend source
`organizations/internal/{membership/{MembershipService,MembershipRules,Usernames,NameChanges},invitation/InvitationAddresses,
web/{UpdateOwnNamesRequest,AcceptInvitationRequest},OrganizationsErrorCode}.java`, `shared/{Text,CodePointRange}.java`,
`notifications/internal/InvitationEmailTemplate.java`; `dev/keycloak/import/lalo-realm.json` (registration, `verifyEmail`,
SMTP to Mailpit), `compose.yaml` (Mailpit 1.35 on 8025), `dev/seed/seed.sh`, and the smoke tests
`src/test/java/smoke/{KeycloakPages,SmokeMailbox,SmokeChecks}.java` (how the backend already registers a user and reads mail).
Mailpit API: <https://mailpit.axllent.org/docs/api-v1/view.html>.

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner) (D1–D12; F2's C1–C17 still
apply). Then read [Design](#4-design) and the [open questions](#8-open-questions): nineteen points where the TRD, the PRD or
the contract was unclear, or where I suggested another design. The code in [section 6](#6-steps) implements **your
answers**; a step names the question where an answer shaped the code. The TRD already records the answers (frontend TRD
0.4.0), so PR 01 only checks it.

**The contract sync (process note).** This session could not run `npm run contracts:sync` inside your folder: the script
replaces files, and this session may not delete files there. I ran the same sync, `npm run api:generate` and
`npm run typecheck` in a scratch copy of the repository; your working tree is unchanged. The result is in
[2.4](#24-what-the-contract-sync-changes). PR 00 runs the sync for real.

---

## 1. Deliverable

From the F3 section of the development guide. Every point has a test that proves it. Test names start with the PRD
requirement ID (TRD 6.4). [Section 7](#7-deliverable--test) maps each point to its file and command.

**End-to-end, mocked** (production build, project `chromium`, axe on every new screen and state)

- **ORG-03 / ORG-04** — invite three addresses (one active member, one with a pending invitation, one new) → three
  result rows: "Already a member", "Already invited", "Invited". A lost response is retried with the **same**
  `Idempotency-Key`. Resend shows the cooldown from `Retry-After` and `INVITATION_SEND_LIMIT`; a later resend uses a new
  key. Revoke removes the row from the pending list. → `e2e/invitations/invitations.spec.ts`
- **ORG-05 / ORG-06** — preview → sign in → accept → the organization opens. The token appears in no request URL except
  `GET /v1/invitations/{token}` and `POST /v1/invitations/{token}/accept`, never in the address bar, history, a
  `Referer`, a cache key or the sign-in redirect, and local storage no longer holds it afterwards (Q5). The preview
  request has no `Authorization` header. Every error code of the token routes shows its text, and the token is cleared
  exactly on the final results (Q3). → `e2e/invitations/invite-flow.spec.ts`
- **ORG-07 … ORG-10** — an Owner changes another member's role (never their own, Q11); a refused change (`LAST_OWNER`)
  keeps the role and says why; an Admin removes a Member after a confirmation and sees no Remove button for an Owner or
  another Admin; a person leaves and lands on the organization picker; the last Owner cannot leave (`LAST_OWNER`). A
  Member never sees email addresses or status filters.
  → `e2e/members/members.spec.ts`, `e2e/members/roles.spec.ts`
- **ORG-17** — accept with a chosen username; a taken one shows `USERNAME_TAKEN` on the field and keeps the invitation
  open; change your own username in the "Your names in this organization" dialog; the client checks match backend TRD
  12.7 (no request is sent for a wrong value). → `invite-flow.spec.ts`, `e2e/members/names.spec.ts`
- **ORG-18** — set a Persian nickname: it shows with `dir="auto"` (`:dir(rtl)`) and inside `<bdi>` in sentences; clear it,
  and `@username` shows again; a nickname with fewer than two visible characters is refused before sending (Q6).
  → `names.spec.ts`
- **ORG-19** — the member list and the sidebar user area show the nickname, else `@username`; the profile full name and
  display name never appear on an organization screen; a later response with a new nickname replaces the old label
  everywhere at once. → `names.spec.ts`, `members.spec.ts`
- **Dialog** — `Tab` and `Shift+Tab` stay inside, `Esc` closes, focus returns to the opener (or to a named fallback when
  the opener is gone), the page behind is inert, axe passes. → `e2e/shared/dialog.spec.ts`

**Unit and component** (Vitest)

- `can()`: one test per row of PRD section 8 (`PRD 8: …`).
- Names: `memberLabel()` (nickname, `@username`, a nickname with fewer than two visible characters, removed, deleted), the
  own-names checks (`VISIBLE`, Q6), the people entry (merge, newest
  wins, unchanged people keep their object), username and nickname checks that mirror `Usernames.normalize`,
  `Text.singleLine` and `CodePointRange`.
- Addresses: the parser and checks mirror `InvitationAddresses.validAsciiAddress` case by case.
- Cache effects of every mutation with a real `QueryClient` and a fake `fetch` (role change writes the row, remove
  invalidates, the same `Idempotency-Key` on a retry, a new key after a success).
- The invitation outcome table (final or not, Q3), the preview request (`cache: 'no-store'`, no `Authorization`, key
  without the token), the pending token in local storage (Q5), the `Dialog` primitive (jsdom part).

**End-to-end, integration** (`npm run test:integration`, real Keycloak, backend and Mailpit)

- `PRD F2 (integration): Olivia invites a new address; the invitee registers, verifies the email and joins Acme Design`
  — reads both links (invitation and Keycloak verification) through the Mailpit API, and opens the verification link in
  a new tab (Q5).
- `ORG-19 (integration): Olivia sees احمد and @mehmet in the member list, never a profile name`
- `ORG-07 (integration): Mehmet sees no email addresses and no status filter`

---

## 2. Baseline

### 2.1 What exists in the web app (F0–F2)

| Area | What exists | F3 reuses it for |
| --- | --- | --- |
| Invitation token | `app/boot/invite-fragment-guard.ts` (first import of `main.tsx`) and `capture-invite-fragment.ts`: reads `#<token>`, removes it with `history.replaceState` **before** validation, stores `{ token, capturedAt }` in **session storage** (`lalo.invite.pending`, 30 minutes); `readPendingInvite()`, `clearPendingInvite()`; `AuthSession.signOut()` also removes the key (from its `reauth` store, which is session storage) | Step 1.4 moves the key to **local storage** (Q5); the `/invite` flow reads and clears it (PR 11) |
| `/invite` route | public route (`handle: publicRoute`); `InvitePage` shows found / invalid / missing texts only; `e2e/invite-fragment.spec.ts` proves the token leaves the URL and history | PR 11 replaces the page body; the spec stays |
| API client | `openapi-fetch` client; `PUBLIC_ROUTES` already removes `Authorization` from `GET /v1/invitations/{token}`; the bearer middleware **clones each request before sending**, so a 401 retry sends the same body and headers; `...init` of a call goes into `new Request()`, so `cache` and `referrerPolicy` can be set per call | preview and accept (PR 11) |
| Errors | `ApiError` (`status`, `code`, `traceId`, `fieldErrors`, `retryAfterMs`); `ErrorCodes` has `USERNAME_TAKEN`, the invitation codes and `MEMBER_LIMIT_REACHED`, but not `LAST_OWNER`, `CANNOT_REMOVE_SELF`, `MEMBER_NOT_FOUND`, `INVITATION_NOT_PENDING`, `INVITATION_SEND_LIMIT`, `INVITATION_BATCH_TOO_LARGE`; `en.json` already has an `errors.<CODE>` text for **every** backend code (F2 Q11) | Step 1.2 adds the missing constants |
| Error texts | `errorKey()`, `fieldErrorKey()`, `fieldErrorsOf()`, `serverFieldProblems(error, { CODE: 'field' })` | every F3 form |
| Retry rules | `shouldRetryIdempotentWrite` (network, 408, 5xx; 3 retries), `shouldRetryIdempotentPost` (+ `409 IDEMPOTENCY_KEY_IN_USE`), `writeRetryDelay` (backoff, at least `Retry-After`); queries: `shouldRetryQuery` | F3 writes (Q2) |
| One key per action | `nextAttempt(previous, body)` in `shared/lib/idempotent-attempt.ts`; `CreateOrganizationForm` keeps the attempt in a `useRef` and resets it after success | invite and resend (PR 09, 10) |
| Query keys | `queryKeys.people(orgId)`, `members(orgId, filter)`, `invitations(orgId, filter)`, `invitationPreview()` exist; `mutationKeys` has only F2 keys; no prefix helpers for "all filters" | Step 1.2 |
| Models | `Member` (`details` optional), `MemberDetails`, `Person`, `Invitation`, `InvitationPreview`; `Strict<>` is **shallow** | Step 0.1 adds the new response types |
| Organizations | `orgQuery` (`['org', orgId]`, 60 s), `orgsQuery`; `OrgSettingsForm` checks roles inline (`org.role === 'OWNER' …`); `normalizeSlug()` mirrors `Slug.normalize`, which `Usernames.normalize` reuses on the server | `can()` replaces the inline checks (Step 4.1); the username rule reuses the normalization (Step 4.2) |
| Access loss | `app/access-loss.ts`: one handler for `NOT_A_MEMBER` and `ORGANIZATION_NOT_FOUND` from the global `QueryCache`/`MutationCache` `onError`: leave the page → cancel and remove `['org', orgId]` → forget the remembered organization → invalidate `['me']`, `['orgs']` → notice | leaving reuses it (Q16) |
| Shell | `OrgLayout` (loads the organization), `AppShell`, `OrgNav` (one link: Settings), `UserMenu` shows **`me.displayName`** (must change, ORG-19), `PaneHeader` (`h1` focus target, Back below 768 px), `activePane()` | new routes, nav links, own label |
| UI primitives | `TextField`, `TextAreaField`, `SelectField` (label, hint, error, `aria-describedby`), `useFieldErrors()` (focus the first wrong field), `InlineError`, `NotificationArea` (`<Trans>` with `<name>` → `<bdi>`), `Avatar`, `FeatureErrorBoundary`. **No `Dialog`** | PR 02 adds it |
| Text rules | `normalizeSingleLine()`, `codePoints()`, `hasLineSeparator()`, `isJavaBlank()` mirror `com.lalo.shared.Text` | nickname checks |
| Auth | `SignInActions({ returnTo, register })` (Sign in, Create account with `prompt=create`) — **not exported** from `features/auth`; `safeReturnTo()`; the OIDC state keeps `returnTo` in the `oidc.*` localStorage entry, never in the URL | `/invite` sign-in (PR 11) |
| Dates | `createDayFormatter(timeZone)` in `shared/lib/datetime.ts` | join dates, expiry |
| e2e support | `FakeApi` (`/v1/me`, `/v1/orgs`, `/v1/orgs/{id}` GET/PATCH), `FakeKeycloak` (records `authorizeParams`, supports `prompt=create`), fixtures (`t()`, axe, CSP and page-error guard), test hook `cachedKeys()`. **Bug to fix first:** `FakeApi.#orgs` reads only `pathname.split('/')[3]`, so `GET /v1/orgs/{id}/members` today returns the organization detail | Step 5.1 |
| Integration | `signInOnKeycloak()`, `tokenFor()` (password grant with `lalo-dev-cli`), `profileOf()`, `orgIdBySlug()`; global setup checks Keycloak, backend and the web origin | PR 12 adds Mailpit |
| Test setup | `src/test/setup.ts` (jest-dom, i18n), `withQuery(fetch)` wrapper | jsdom has no `showModal()`: Step 2.1 adds a small stand-in |

### 2.2 What the backend offers today (contract after the sync)

All bearer routes need a verified account. `*` marks a code that backend TRD 9.5 and the backend code
(`MembershipService`, `MembershipRules`) return but **the contract does not list for that operation** (Q1). Backend
change order 2 adds them to the contract (BC-11); F3 handles them now and does not wait.

| Operation | Request | Success | Errors the UI handles |
| --- | --- | --- | --- |
| `GET /v1/orgs/{orgId}/members?cursor&limit&status` | `limit` 1–100 (default 50); `status` `ACTIVE`, `LEFT`, `REMOVED` | `CursorPage<MemberResponse>` ordered by `userId`: `userId`, `username`, `nickname` (nullable); **`details`** (`role`, `status`, `joinedAt`, `endedAt`, `email`) only for Owner and Admin (`MEMBER_DETAILS_READ`). Members get ACTIVE rows only; Owners and Admins get every status when `status` is omitted | `403 FORBIDDEN` (a Member asks for LEFT or REMOVED), `400` (cursor, status) |
| `PATCH /v1/orgs/{orgId}/members/me` | `UpdateOwnNamesRequest`: `username` (3–32, `^[a-z0-9]+([._-][a-z0-9]+)*$`), `nickname` (2–100 code points, single line; **empty or blank clears it**). Omitted and `null` fields stay unchanged | 200 `MemberNamesResponse` (`userId`, `username`, `nickname`); a no-op writes nothing | `409 USERNAME_TAKEN`, `400` (`SIZE`, `PATTERN` on `username` or `nickname`), `429 RATE_LIMITED` (`member-names`, 20 per hour, `Retry-After`), `413`, `415` |
| `PATCH /v1/orgs/{orgId}/members/{userId}` | `{ role: OWNER \| ADMIN \| MEMBER }` (`ROLE_CHANGE`: Owner) | 200 `MemberResponse` **with** `details`; an unchanged role is a no-op | `403 FORBIDDEN`, `404 MEMBER_NOT_FOUND`\*, `409 LAST_OWNER`\* (the server allows self-demotion; the UI never offers it, Q11) |
| `DELETE /v1/orgs/{orgId}/members/{userId}` | — (`MEMBER_REMOVE`; a target Admin or Owner also needs `ADMIN_REMOVE`: Owner) | 204 | `404 MEMBER_NOT_FOUND`\* (checked first), `409 CANNOT_REMOVE_SELF`\*, `403 FORBIDDEN`, `409 LAST_OWNER`\* |
| `POST /v1/orgs/{orgId}/leave` | — (`ORG_LEAVE`; `@NotIdempotent`) | 204 | `409 LAST_OWNER`\*; a repeat after success gives `403 NOT_A_MEMBER` |
| `GET /v1/orgs/{orgId}/invitations?cursor&limit&status` | `status` `PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED` (all when omitted) | `CursorPage<InvitationResponse>`, newest first: `id`, `email`, `role`, `status`, `invitedBy` (a **user ID** only), `createdAt`, `lastSentAt`, `expiresAt`, `acceptedAt`, `acceptedBy` | `403 FORBIDDEN` |
| `POST /v1/orgs/{orgId}/invitations` | header `Idempotency-Key` (required); `{ emails: 1–50 entries before deduplication, role: MEMBER \| ADMIN }` | 200 `InviteResponse`: `role`, `items` in first-occurrence order, each `email` (normalized), `result` (`INVITED`, `ALREADY_MEMBER`, `ALREADY_INVITED`), `invitationId`, `expiresAt` (both null for ALREADY_MEMBER; ALREADY_INVITED keeps the original role) | `400` (`emails[i]` `INVALID_FORMAT`, `emails` `SIZE`), `403 FORBIDDEN` (an Admin invites an Admin), `409 MEMBER_LIMIT_REACHED`, `409 IDEMPOTENCY_KEY_IN_USE` (`Retry-After: 1`), `422 INVITATION_BATCH_TOO_LARGE`, `422 IDEMPOTENCY_KEY_REUSED`, `429 RATE_LIMITED` (500 new invitations per organization per rolling 24 h; `Retry-After` until enough places free up) |
| `POST /v1/orgs/{orgId}/invitations/{id}/resend` | header `Idempotency-Key`; no body | 200 `InvitationResponse` (new `lastSentAt`, `expiresAt` + 7 days); the old link stops working | `409 INVITATION_NOT_PENDING`, `409 INVITATION_SEND_LIMIT` (5 sends including the first), `429 RATE_LIMITED` (5 minutes between sends, `Retry-After`), `403 FORBIDDEN` (an Admin resends an Admin invitation: `ADMIN_INVITE`), `404 INVITATION_NOT_FOUND` |
| `DELETE /v1/orgs/{orgId}/invitations/{id}` | — | 204, also when it was already revoked or expired | `409 INVITATION_NOT_PENDING` (accepted), `404` |
| `GET /v1/invitations/{token}` | `security: []`, token `^[A-Za-z0-9_-]{43}$`; the server ignores `Authorization` | 200 exactly `organizationName`, `inviterName` (the inviter's profile **display name**, allowed here: TRD 8.11), `expiresAt` | `404 INVITATION_NOT_FOUND`, `409 INVITATION_ALREADY_USED`, `410 INVITATION_EXPIRED`, `400`, `429` (`invitation-preview`, 30 per minute per IP, `Retry-After` required) |
| `POST /v1/invitations/{token}/accept` | bearer; optional body `{ username }` (3–32, pattern; omitted → the server keeps the stored username of an earlier membership or picks one) | 200 `OrganizationResponse` with my `role`, `username`, `nickname`. A repeat by the same, still active account returns the same 200 | `403 INVITATION_EMAIL_MISMATCH`, `403 EMAIL_NOT_VERIFIED`, `404 INVITATION_NOT_FOUND`, `409 INVITATION_ALREADY_USED`, `409 MEMBER_LIMIT_REACHED`, `409 USERNAME_TAKEN` (the invitation stays PENDING), `409 PROFILE_EMAIL_CONFLICT`, `410 INVITATION_EXPIRED`, `400`, `401`, `413` |
| `GET` / `PATCH /v1/orgs/{orgId}` | (F2) | now also my own `username` and `nickname` | (F2) |
| `GET /v1/me` | (F2) | `memberships[]` now also carry my `username` and `nickname` per organization | (F2) |

### 2.3 Server rules the client mirrors (backend TRD 12.7, 9.1, 9.6 and the Java code)

- **Username** (`Usernames.normalize` = `Slug.normalize`): trim Unicode space separators (`\p{Zs}`) at both ends, fold
  **only** A–Z to lowercase; every other character stays and fails the pattern. Then 3–32 characters (`SIZE`) and
  `^[a-z0-9]+([._-][a-z0-9]+)*$` (`PATTERN`).
- **Nickname** (`Text.singleLine`, then `NameChanges`): remove `Cc` controls, NFC, trim `\p{Zs}`; an empty result clears
  the nickname; otherwise 2–100 **code points** (`SIZE`) and no U+2028/U+2029 (`PATTERN`). Right-to-left text, emoji
  joiners and bidirectional marks survive unchanged. The server also accepts a nickname with fewer than two visible
  characters (two zero-width spaces, or one letter and a zero-width space). The app refuses such a nickname in the
  dialog and shows `@username` for a stored one (Q6, backend TRD 9.2).
- **Invitation addresses** (`InvitationAddresses`): trim ASCII spaces only; reject length > 254, a first `@` at index 0 or
  > 64, any character outside printable ASCII `[!-~]`; local part `[A-Za-z0-9!#$%&'*+/=?^_\`{|}~.-]+` without a leading or
  trailing dot or `..`; at least two domain labels, each`[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?`. Then lowercase.
  Any invalid entry rejects the **whole** request (`emails[i]`,`INVALID_FORMAT`); duplicates are removed (first wins).
- **Idempotency** (9.1): the key is scoped to the user; a completed 2xx is stored for 24 hours and replayed with
  `Idempotent-Replayed: true` **without a new email**; the same key with another body gives `422 IDEMPOTENCY_KEY_REUSED`;
  a request that is still running gives `409 IDEMPOTENCY_KEY_IN_USE` with `Retry-After: 1`; 404, 422, 429 and 5xx release
  the key. Accept and leave have no key.
- **Limits** (9.6): `member-names` 20 per hour per user; `invitation-preview` 30 per minute per IP; 500 new invitations per
  organization per rolling 24 hours; resend: 5 minutes between sends and 5 sends in total (`INVITATION_SEND_LIMIT` is
  checked before the cooldown).

### 2.4 What the contract sync changes

In the scratch copy, `npm run contracts:sync && npm run api:generate` gave a diff of about 600 lines in `lalo-api.d.ts` (new schemas
`MemberNamesResponse`, `UpdateOwnNamesRequest`, `AcceptInvitationRequest`, the group schemas of backend milestones 14–15,
`username` and `nickname` on `OrganizationResponse`, `MyMembershipResponse`, `PersonResponse`, `GroupMemberResponse`)
and the real-time schemas (new `conversation.*`, `membership.removed`, `server.shutdown`, `session.revoked`; nothing reads
them before F5). `npm run typecheck` then reports **one** error: the `Organization` fixture in
`src/features/organizations/ui/OrgSettingsForm.test.tsx` lacks `username` and `nickname`. The e2e `FakeApi` compiles but
must send the new fields (Step 0.1).

### 2.5 Seeded data for local checks (backend TRD 14.8, `dev/seed/seed.sh`)

Password `Local-dev-pass-1`. Acme Design (`acme-design`): Olivia — Owner, `@olivia`, nickname "Olivia"; Ahmed — Admin,
`@ahmed`, nickname **احمد**; Sara — Member, `@sara`, nickname "Sara"; Mehmet and Ines — Members, `@mehmet`, `@ines`, no
nickname. Globex (`globex`): Gus — Owner, `@gus`, nickname "Gus". Keycloak (`localhost:8180`) allows self-registration with first and last
name, email as username and **required email verification** (24-hour links). Mailpit: SMTP 1025, web and API
<http://localhost:8025>. Invitation mail: subject "Join Acme Design on Lalo", plain text, link
`http://127.0.0.1:3000/invite#<token>`. Keycloak's verification mail: subject "Verify email", link
`http://localhost:8180/realms/lalo/login-actions/action-token?…`.

### 2.6 What is missing

- The synced contract, the new models and error constants, `mutationKeys` for F3, prefix keys for "all filters".
- A `Dialog` primitive (and a confirmation dialog on top of it).
- `memberLabel()`, the people entry and a `<MemberName>` component; the sidebar still shows the profile display name.
- `can()`, the username and nickname checks, the address parser.
- Queries and mutations for members, own names, roles, removal, leaving, invitations, preview and accept.
- The routes `/o/:orgId/members` and `/o/:orgId/invitations`, navigation links, the real `/invite` flow.
- e2e fakes for all of this (and the sub-path bug in `FakeApi`); Mailpit support in the integration tests.

---

## 3. Concepts primer (for the owner)

Read this first. Each entry: what it is, a backend analogy, where the plan uses it, an official link. Steps refer to these
entries as **D1 … D12**. The F2 primer still applies, especially C1 (keys), C3 (invalidation versus removal), C4
(`infiniteQueryOptions`), C5 (mutations and the key in the variables), C6 (writing answers into the cache, global
callbacks), C8 (controlled forms), C11 and C15 (content direction, names inside sentences) and C12 (focus).

### D1. `useInfiniteQuery` and cursor pages

**What it is.** The member and invitation lists come in pages: each response has `items` and an opaque `nextCursor`
(`null` on the last page). `useInfiniteQuery` keeps **all loaded pages under one key** as
`{ pages: [page1, page2, …], pageParams: [null, 'c1', …] }`. You give it the first page parameter
(`initialPageParam: null`) and a rule for the next one (`getNextPageParam: (last) => last.nextCursor ?? undefined`;
`undefined` means "no more pages"). The component calls `fetchNextPage()` when the person clicks **Show more**, and reads
`hasNextPage` and `isFetchingNextPage`. The **filter is part of the key** (`['org', id, 'members', { status: 'LEFT' }]`),
so every filter is its own list with its own pages, and switching back to a filter shows its cached pages at once. One
thing to know: when an infinite query is invalidated, TanStack refetches **every loaded page, one after another**, from the
first page, because each cursor depends on the page before it. Ten loaded pages cost ten requests. That is one reason
the plan writes a server response into the pages when it can (D2).

**Backend analogy.** Keyset pagination (`WHERE user_id > :last ORDER BY user_id LIMIT 50`) with an iterator that keeps
the rows it already read. The key is the cache key of "this query with these filters".

**Where.** Steps 4.3, 7.2, 9.3, 10.2. **Docs.**
[Infinite queries](https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries) ·
[`useInfiniteQuery`](https://tanstack.com/query/latest/docs/framework/react/reference/useInfiniteQuery)

### D2. Optimistic updates versus invalidation after a mutation

**What it is.** After a write there are three ways to bring the cache up to date:

1. **Optimistic update:** change the cache *before* the server answers (`onMutate`), keep a snapshot, and roll back in
   `onError`. The screen reacts instantly, but it shows a state the server has not accepted yet. If the server says no
   (`LAST_OWNER`, `FORBIDDEN`), the row jumps back.
2. **Write the answer:** wait for the response and put it into the cache (`setQueryData`, or `setQueriesData` for every
   list that contains the row). No extra request, and the screen shows exactly what the server stored. Use it when the
   response **contains the new state**: a role change returns the member, a resend returns the invitation, the names
   dialog returns the names.
3. **Invalidate:** mark the affected lists stale; mounted lists refetch. Use it when the response **does not contain the
   new state** (`DELETE` returns 204) or when rows move between lists (a new invitation appears at the top; a removed
   member leaves the "Active" list and joins the "Removed" list).

F3 uses 2 and 3 and no optimistic updates (Q15): every F3 write is an admin action that the server can refuse for
reasons the client cannot see (another Owner, the member limit, a role that changed a second ago), the requests are fast,
and a row that jumps back is more confusing than a short "Saving…".

**Backend analogy.** 1 is write-behind caching with compensation; 2 is write-through with the authoritative result; 3 is
cache eviction after a write.

**Where.** Steps 4.4, 9.3; Q15. **Docs.**
[Optimistic updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates) ·
[Updates from mutation responses](https://tanstack.com/query/latest/docs/framework/react/guides/updates-from-mutation-responses) ·
[Invalidations from mutations](https://tanstack.com/query/latest/docs/framework/react/guides/invalidations-from-mutations)

### D3. Filling one cache entry from many responses (the people entry, TRD 8.11)

**What it is.** Inside an organization a person is named by their nickname, else `@username`, and the name must be the
**newest** one the app has seen: if Sara changes her nickname, old messages show the new one. There is no "get names"
endpoint and no push event for name changes. So the app keeps one cache entry, `['org', orgId, 'people']`, a map
`userId → { username, nickname, status }`, and **every response that names people merges into it**: member pages, the
names dialog, a role change, the organization detail (my own names), and later the history `people` list (F4), group
members (F6) and a DM's `otherUser` (F4). The entry is never fetched: its `queryFn` only returns what is already there,
and `staleTime` is `Infinity`. Rows do not read names from the page they came with; they **subscribe to one person** with
`useQuery({ ...peopleQuery(orgId), select: (people) => people[userId] })`. `select` makes a row re-render only when *its*
person changes, and the merge keeps the same object for people whose names did not change, so a page of 50 new names
re-renders only the rows whose label changed. The newest response to **arrive** wins; the backend has no version for
names, and the window for a wrong order is one round trip.

**Backend analogy.** Hibernate's identity map (the first-level cache): the same entity loaded by different queries is one
object, and the last load updates it. Or a small read model fed by several event streams.

**Where.** Steps 3.1, 3.3, 3.4, 4.3, 4.4, 6.1. **Docs.**
[`setQueryData`](https://tanstack.com/query/latest/docs/reference/QueryClient#queryclientsetquerydata) ·
[Render optimizations (`select`, structural sharing)](https://tanstack.com/query/latest/docs/framework/react/guides/render-optimizations)

### D4. The native `<dialog>` element and focus traps

**What it is.** A modal dialog must (APG): take keyboard focus inside when it opens, keep `Tab` and `Shift+Tab` inside,
close on `Esc`, make the page behind it unusable, and give focus back to the button that opened it. The browser's
`<dialog>` does most of this when you open it with **`showModal()`**: the dialog goes to the *top layer* (above every
`z-index`), gets a `::backdrop`, and **everything else becomes inert** (no clicks, no focus, hidden from screen readers).
`Esc` fires a `cancel` event, then `close`. When it closes, the browser moves focus back to the element that was focused
before. Two gaps remain, so the primitive adds two small things: (1) after the last control, `Tab` may move focus to the
browser's own toolbar instead of back to the first control; the dialog wraps `Tab` at both ends (Q9); (2) if the opener
no longer exists when the dialog closes (you removed the row whose "Remove" button opened it), focus would fall to
`<body>`; the dialog then focuses a named fallback, usually the page `h1`. React stays in charge: the `open` prop decides,
an effect calls `showModal()` or `close()`, and `cancel` is turned into an `onClose()` call. The dialog renders its
content only while open, so a form inside starts empty every time. jsdom (the fake browser of Vitest) has no
`showModal()`; component tests use a small stand-in, and the real behavior is tested in Chromium (Playwright).

**Backend analogy.** A blocking prompt in a terminal program: nothing else reacts until it is answered, and afterwards the
program continues where it was. The focus trap is the "nothing else reacts" part; focus return is "continue where it was".

**Where.** PR 02; used in Steps 6.2, 8.1–8.3, 10.1, 10.2. **Docs.**
[`<dialog>` (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog) ·
[`showModal()`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal) ·
[Dialog (Modal) Pattern (APG)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) ·
[`inert`](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/inert)

### D5. Parsing and validating many inputs in one form

**What it is.** The invite dialog has one text area where people paste up to 50 addresses, often copied from a
spreadsheet or an email (commas, semicolons, new lines). The **raw text** is the only state (a controlled text area, F2
C8). Everything else is **derived on each render** by a pure function, `parseAddresses(text)`: split into entries,
normalize each one exactly like the server, sort them into valid and invalid, remove duplicates, count. Do not copy the
parsed result into a second `useState`: two states that must agree will drift. The dialog shows a live summary ("3
addresses", "Check these: `ines@`, `bob`") but blocks only on submit, because the server rejects the **whole** request if
one entry is invalid. Errors from the server name entries by position (`emails[3]`); the dialog maps the position back to
the address it sent. After success, the server returns one result per address, and the dialog shows them in a table.

**Backend analogy.** A bulk import endpoint: parse the CSV, validate every row, report errors by row index (like Bean
Validation property paths `emails[3]`), import nothing if a row is invalid, and return a per-row report.

**Where.** Steps 9.1, 10.1; Q13. **Docs.**
[Client-side form validation (MDN)](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation) ·
[`<textarea>` in React](https://react.dev/reference/react-dom/components/textarea)

### D6. Why the UI permission check is only a hint

**What it is.** `can(role, action)` is a pure table of PRD section 8 ("Owner and Admin may remove a Member; only an
Owner may remove an Admin …"). The UI uses it to **hide or disable** controls, so nobody clicks into a certain "You cannot
do this." It is not security: the role in the cache can be a minute old (another Owner just changed it), anyone can
change JavaScript in DevTools, and the server checks the permission again on every request, under a lock (backend TRD
8.8). So the UI (1) never treats `can(...) === true` as a promise and handles every `403 FORBIDDEN` with its text and a
refresh of my role (`invalidateQueries` on the organization detail, as F2 does), and (2) never relies on `can()` to hide
data: the server already leaves out `details` and email addresses for Members.

**Backend analogy.** Client-side validation versus `@PreAuthorize`: the first is a convenience for the user, the second
is the security boundary.

**Where.** Step 4.1; used in Steps 7.1, 7.2, 8.1, 8.2, 10.1, 10.2. **Docs.**
[OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

### D7. How an end-to-end test reads email through the Mailpit API

**What it is.** Locally, the backend (invitations) and Keycloak (email verification) send mail to **Mailpit**, a fake
SMTP server with a web UI and a REST API on <http://localhost:8025>. A test does not open an inbox; it asks the API:
`GET /api/v1/search?query=to:"ines-123@acme.test"` returns message summaries (`ID`, `To`, `Subject`, …);
`GET /api/v1/message/{ID}` returns one message with its `Text` and `HTML` bodies; `DELETE /api/v1/search?query=…`
removes the test's mail afterwards. Mail is **asynchronous**: the HTTP call that triggers it returns before the mail
arrives, so the test remembers the IDs that existed before (`before`), then **polls** (`expect.poll`) until a new message
for that address with the expected subject appears, and extracts the link from `Text` with a strict pattern. The link
contains a secret (an invitation token or a Keycloak action key): the test never prints it. Playwright's `request`
fixture (`APIRequestContext`) makes these HTTP calls without a browser.

**Backend analogy.** GreenMail or a Testcontainers mail server in a Spring integration test. The backend's own smoke test
does exactly this (`SmokeMailbox.java`).

**Where.** Steps 12.1, 12.2. **Docs.** [Mailpit API v1](https://mailpit.axllent.org/docs/api-v1/view.html) ·
[Playwright API testing](https://playwright.dev/docs/api-testing) ·
[`expect.poll`](https://playwright.dev/docs/test-assertions#expectpoll)

### D8. Names, direction and isolation (`memberLabel`, `dir`, `<bdi>`)

**What it is.** `memberLabel(person)` does not return a string. It returns a small tagged value:
`{ kind: 'nickname', text }`, `{ kind: 'username', text }`, `{ kind: 'removed' }` or `{ kind: 'deleted' }`, because each
kind is **rendered differently**: a nickname is user content in any language (`dir="auto"`, so a Persian nickname is
right to left inside the English UI); a username is ASCII and shown as `@username` with `dir="ltr"`; "Removed member" and
"Deleted user" are English catalog texts. Inside a sentence ("Remove **احمد** from Acme Design?") the name sits in
`<bdi>` (bidirectional isolate), so its direction cannot reorder the English words around it. `<Trans>` from
react-i18next fills `<name>…</name>` in the catalog text with a `<bdi>` element (the pattern of F2's notices). Avatar
initials come from the same label, so a person has one identity everywhere.

**Backend analogy.** A sum type (`sealed interface` with records) instead of a formatted string: the caller decides how
to render each case, and the compiler checks that every case is handled.

**Where.** Steps 3.2, 3.3, 6.1, 7.2, 8.x. **Docs.** [`<bdi>` (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/bdi) ·
[`Trans` component](https://react.i18next.com/latest/trans-component)

### D9. Keeping a secret out of URLs, cache keys, logs and devtools (the invitation token)

**What it is.** The invitation token is a bearer secret: whoever has it can see the preview, and the right account can
join. F0 already keeps it out of the address bar and history (it lives in the **fragment**, which browsers never send to
a server, and the boot code removes it before any other code runs). F3 must not leak it on the way: it travels only in
the **path** of the two token requests (the backend keeps those paths out of its logs); those requests use
`cache: 'no-store'` (no copy in the HTTP cache) and `referrerPolicy: 'no-referrer'`; the **query key** is
`['invitation-preview']` without the token (keys appear in devtools, in the test hook and in error reports); the accept
mutation keeps the token in the hook's **closure**, not in the mutation variables (variables appear in devtools and stay
in the mutation cache); `gcTime: 0` drops the preview when the page closes; error texts never contain URLs; the token is
removed from storage on every final result and on sign-out. It waits in **local storage** for at most 30 minutes (Q5):
every tab of the app sees it, so a verification link that the mail program opens in a new tab still finds it. The extra
risk is small: the token lets only the invited, verified address join, and a script that can read local storage can
already act with the session (FR-01).

**Backend analogy.** A password-reset token: store only its hash, never log it, strip it from access logs, and delete it
after use. The backend does all of these for this token (backend TRD 12.7).

**Where.** Steps 1.4, 11.1–11.3; Q3, Q5. **Docs.** [`Request.cache`](https://developer.mozilla.org/en-US/docs/Web/API/Request/cache) ·
[`localStorage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

### D10. One mutation, many rows: pending rows, cooldowns and keys per row

**What it is.** The member list has one "Remove" mutation and many rows. `useMutation` tracks one call at a time:
`mutation.isPending` plus `mutation.variables?.userId` tell which row is busy. State that belongs to **one row** but must
survive re-renders lives in a map keyed by ID: the `Idempotency-Key` attempt of each invitation's resend (a `useRef`, no
re-render needed) and each invitation's resend cooldown (a `useState`, because the button must re-render). A cooldown is
"disabled until time T"; one `setTimeout` re-enables the button, and its effect cleans the timer up when the row goes away.
Rows stay `memo` components with stable props (TRD 8.7): the list passes one stable handler and the row reports its ID
through `data-*` attributes instead of a new arrow function per row. Tests control time with `vi.useFakeTimers()` and
Playwright's `page.clock`.

**Backend analogy.** Per-key state in a worker (a `ConcurrentHashMap<id, Backoff>`), and a scheduler that re-enables a key
after its rate-limit window.

**Where.** Steps 7.2, 8.2, 10.2. **Docs.**
[`useMutation`](https://tanstack.com/query/latest/docs/framework/react/reference/useMutation) ·
[`memo`](https://react.dev/reference/react/memo) · [Playwright clock](https://playwright.dev/docs/clock)

### D11. URL search parameters as UI state (the status filters)

**What it is.** The status filter of a list is kept in the URL: `/o/:orgId/members?status=LEFT`. `useSearchParams()`
reads and writes it. The Back button then restores the previous filter, a reload keeps it, and a link can point to it.
The value is **validated on read**: an unknown value (or a filter a Member may not use) falls back to the default, so a
hand-edited URL cannot create a request the server would reject. Writing it uses `replace: true`, so each filter change
does not add a history entry.

**Backend analogy.** Query parameters of a REST list endpoint, validated by the controller, with a default when missing.

**Where.** Steps 7.2, 10.2; Q10. **Docs.** [`useSearchParams`](https://reactrouter.com/api/hooks/useSearchParams)

### D12. Two people in one test: browser contexts and REST set-up

**What it is.** A Playwright **browser context** is a separate browser profile: its own cookies, local storage and
session storage. The PRD F2 integration test uses one context for Olivia (she invites) and a **fresh** context for the
invitee (never signed in). Set-up and clean-up that are not the subject of the test go through REST with the `request`
fixture and a token (`tokenFor()` from F1/F2), which is faster and less fragile than clicking. Inside one context, pages
share local storage and Keycloak's cookies, so the invitee can open Keycloak's verification link in a **new page** (a new
tab) and still find the pending invitation token there (Q5); a different context would not.

**Backend analogy.** Two independent HTTP clients with their own cookie jars, plus direct repository calls for test
fixtures.

**Where.** Step 12.2. **Docs.** [Browser contexts](https://playwright.dev/docs/browser-contexts)

---

## 4. Design

### 4.1 Route tree (new parts in bold)

```text
/                                  RootLayout (auth gate, F1)
├── (index), orgs, orgs/new, settings/profile                                        F2, unchanged
├── o/:orgId                       OrgLayout: loads the organization, AppShell        F2
│   ├── (index, id org-home)       OrgHomePage                                        F2
│   ├── settings                   OrgSettingsPage + "Leave this organization"        F2, F3 (Step 8.3, Q12)
│   ├── members                    MembersPage (lazy): member list, role, remove      F3 (Steps 7.1, 8.x)
│   └── invitations                InvitationsPage (lazy): Owner and Admin            F3 (Step 10.2)
├── invite                         InvitePage (public) → InvitationFlow               F0 capture, F3 flow (PR 11)
└── callback, signed-out, dev/preview, *                                              unchanged
```

On a phone (< 768 px) `members` and `invitations` are child pages: main pane with Back (F2 `activePane()`), no change
needed. The sidebar navigation gets **Members** (everyone) and **Invitations** (Owner and Admin, `can()`, D6).

### 4.2 Screens

```text
Members (Owner or Admin)                                      Members (Member)
┌─────────────────────────────────────────────────────────┐   ┌───────────────────────────────────────┐
│ ← Members                                [Invite people] │   │ ← Members                             │
│ Show [Active ▾]                                          │   │ 🅞 Olivia          @olivia            │
│ 🅞 Olivia (you)              Owner  [Edit your names]    │   │ 🅐 احمد            @ahmed              │
│    @olivia · olivia@acme.test · Joined 1 Dec 2026        │   │ 🅜 @mehmet (you)  [Edit your names]   │
│ 🅐 احمد                            Admin  [Change role]   │   │ 🅢 Sara            @sara               │
│    @ahmed · ahmed@acme.test · Joined 2 Dec 2026 [Remove] │   │ [Show more]                           │
│ [Show more]                                              │   └───────────────────────────────────────┘
└─────────────────────────────────────────────────────────┘   no emails, roles, dates or status filter (ORG-07)

Invitations (Owner or Admin)                                  Invite dialog → results
┌─────────────────────────────────────────────────────────┐   ┌───────────────────────────────────────┐
│ ← Invitations                            [Invite people] │   │ Invite people to Acme Design          │
│ Show [Pending ▾]                                         │   │ Email addresses                        │
│ ines.k@acme.test  Member  Expires 27 Dec 2026            │   │ [ines@acme.test, bob@acme.test …    ] │
│                                     [Resend] [Revoke]    │   │ 3 addresses. 1 duplicate removed.      │
│   You can send it again in about 4 minutes.              │   │ Role [Member ▾]   [Cancel] [Invite]    │
└─────────────────────────────────────────────────────────┘   │ → ines@… Invited · bob@… Already a member│
                                                              └───────────────────────────────────────┘
/invite (signed out)                     /invite (signed in)                    /invite (final error)
"Olivia invited you to join Acme Design" same + Username (optional) [______]    "This invitation has expired.
"The invitation works until 27 Dec …"    [Join Acme Design]                      Ask for a new invitation."
[Sign in] [Create account]                                                       (EMAIL_MISMATCH: + [Sign out])
```

An Owner's own row has no "Change role" (Q11); every row of another active member has it for an Owner. Names follow
TRD 8.11 everywhere: the primary label is `memberLabel()` (D8); the Owner and Admin view adds `@username`
(when the label is a nickname), the email address, the role, the join date and, for people who left or were removed,
the status and end date (Q7). User content (`احمد`, organization names) has `dir="auto"`; usernames and email addresses
have `dir="ltr"`; names inside sentences sit in `<bdi>`.

### 4.3 Files per module

| Module | File | Purpose | Step |
| --- | --- | --- | --- |
| contract | `contracts/**`, `src/shared/api/generated/lalo-api.d.ts` | synced and generated, never edited by hand | 0.1 |
| `shared/api` | `models.ts` | `MemberNames`, `InviteResult`, `InvitationResultItem`, `InviteRole`, `MemberStatus`, `InvitationStatus`; `Member.details` strict | 0.1 |
| | `problem.ts` | the six missing `ErrorCodes` | 1.2 |
| | `query-keys.ts` (+ test) | `membersAll`, `invitationsAll`; F3 `mutationKeys` | 1.2 |
| | `people.ts` (+ test) | `PersonName`, `mergePeople()`, `peopleQuery()`, `writePeople()`, `personOfMember()` (D3, Q8) | 3.1 |
| | `pages.ts` (+ test) | `replaceInPages()`: put one changed item into every loaded page | 3.1 |
| `shared/lib` | `text.ts` (+ test) | `trimAndFoldAscii()` (moved from `slug.ts`) | 4.2 |
| | `username.ts` (+ test) | `normalizeUsername()`, `checkUsername()` (one rule for names and accept; F9 reuses it on create, Q18) | 4.2 |
| | `datetime.ts` (+ test) | `createDateFormatter()`, `createDateTimeFormatter()` | 1.2 |
| `shared/ui` | `Dialog.tsx`, `ConfirmDialog.tsx` (+ tests), `form-fields.tsx` (`RadioGroupField`) | the primitives | 2.1, 2.2, 8.1 |
| `src/test` | `setup.ts` | a jsdom stand-in for `showModal()` and `close()` | 2.1 |
| `app/boot` | `invite-fragment-guard.ts`, `capture-invite-fragment.ts` (+ test) | the pending token in local storage; an expired value is removed at start (Q5) | 1.4 |
| `shared/i18n` | `locales/en.json` | `fields.username.*`, `fields.nickname.*`, `fields.emails.*` and every F3 screen | 1.2, UI steps |
| `features/organizations` | `model/permissions.ts` (+ test) | `can(role, action)` (D6, Q8) | 4.1 |
| | `ui/OrgSettingsForm.tsx`, `model/slug.ts` | use `can()`; use `trimAndFoldAscii()` | 4.1, 4.2 |
| | `api/queries.ts` (+ test) | `orgQuery` writes my own names into the people entry | 3.4 |
| `features/members` (new) | `index.ts` | public API | 3.2 → |
| | `model/member-label.ts` (+ test) | `memberLabel()`, `visibleCount()`, `hasVisibleNickname()`, `labelText()` (D8, Q6) | 3.2 |
| | `model/own-names.ts` (+ test) | username and nickname rules, `toNamesPatch()` | 4.2 |
| | `model/member-actions.ts` (+ test) | which buttons a row shows (`can()` + "is it me" + target role) | 7.2 |
| | `api/queries.ts`, `api/mutations.ts` (+ tests) | `membersQuery`; names, role, remove, leave | 4.3, 4.4 |
| | `ui/use-person.ts`, `ui/MemberName.tsx` (+ test) | read one person; render a label | 3.3 |
| | `ui/OwnNamesDialog.tsx` (+ test) | "Your names in this organization" | 6.2 |
| | `ui/MemberList.tsx`, `ui/MemberRow.tsx` (+ test) | the list | 7.2 |
| | `ui/ChangeRoleDialog.tsx`, `ui/RemoveMemberDialog.tsx`, `ui/LeaveOrganizationSection.tsx` (+ tests) | role, remove, leave | 8.1–8.3 |
| `features/invitations` (new) | `model/addresses.ts` (+ test) | parse and check pasted addresses (D5, Q13) | 9.1 |
| | `model/invite-outcome.ts`, `model/cooldown.ts` (+ tests) | final or not (Q3); resend cooldown (Q14) | 9.2 |
| | `api/queries.ts`, `api/mutations.ts` (+ tests) | list, invite, resend, revoke; preview and accept | 9.3, 11.1 |
| | `ui/InviteDialog.tsx`, `ui/InviteButton.tsx` (+ test) | invite and results | 10.1 |
| | `ui/InvitationList.tsx`, `ui/InvitationRow.tsx` (+ test) | list, resend, revoke | 10.2 |
| | `ui/InvitationFlow.tsx` (+ test) | the `/invite` flow without routing or storage | 11.2 |
| `features/auth` | `model/auth-session.ts` (+ test), `transport/create-auth-session.ts` | sign-out removes the pending token from local storage (Q5) | 1.4 |
| | `index.ts` | export `SignInActions` | 11.2 |
| `app` | `router.tsx`, `routes/{MembersPage,InvitationsPage}.tsx`, `routes/InvitePage.tsx` (rewritten), `routes/OrgSettingsPage.tsx` | routes and composition | 7.1, 8.3, 10.2, 11.2 |
| | `shell/OrgNav.tsx`, `shell/UserMenu.tsx`, `routes/OrgLayout.tsx` | links by role; my own label | 6.1, 7.1 |
| | `access-loss.ts` (+ test), `org-exit.tsx`, `providers/AppProviders.tsx`, `main.tsx` | leaving reuses the cleanup (Q16) | 8.3 |
| | `routes/ShellPreviewPage.tsx` | a sample dialog for the Dialog e2e test | 2.3 |
| `e2e` | `support/fake-api.ts` (sub-path fix), `support/fake-members.ts`, `support/fake-invitations.ts`, `support/people.ts` | fakes | PR 05 |
| | `shared/dialog.spec.ts`, `members/{names,members,roles}.spec.ts`, `invitations/{invitations,invite-flow}.spec.ts`, `invite-fragment.spec.ts` | tests | 2.3, 6.3, 7.3, 8.4, 10.3, 11.3 |
| `e2e-integration` | `support/{mailpit,keycloak,global-setup}.ts`, `invite.spec.ts`, `members.spec.ts` | integration | PR 12 |
| docs | `docs/TRD.md`, `docs/TRD-changelog.md` (0.4.0, written during planning), the guide, this plan | decisions (checked), reports | 1.1, 12.4 |

**Boundaries (AGENTS.md, TRD 6.2).** Feature imports go one way: `members → organizations` and
`invitations → organizations` (for `can()` and `orgQuery`); `organizations` imports neither. The people entry and the
page helper are cache plumbing in `shared/api`, so `organizations` can write my own names without importing `members`
(Q8). The app layer composes features (`MembersPage` shows the members list **and** the invitations feature's "Invite
people" button; `InvitePage` passes the auth feature's sign-in buttons into `InvitationFlow`). `model/` files stay pure.
Storage only through `shared/lib/storage.ts`, and the token only through `app/boot`. No new HTML sink, origin or
dependency.

### 4.4 Cache keys read and written

| Key | staleTime | Read by | Written by | Invalidated or removed by |
| --- | --- | --- | --- | --- |
| `['org', id]` | 60 s | `OrgLayout`, pages (my role), `UserMenu` (fallback for my names) | accept → `setQueryData`; names → my `username`/`nickname` merged in | `exact` invalidation after `403 FORBIDDEN` on any F3 write; prefix **removed** on access loss and leave |
| `['org', id, 'people']` | ∞, never fetched (D3) | `MemberName` rows (`select` one person), `UserMenu` | `orgQuery` (me), member pages, names, role change, remove (status) | removed with the prefix |
| `['org', id, 'members', { status? }]` (infinite) | 30 s | `MemberList` | role change → `replaceInPages()` | **all filters** (`membersAll`) invalidated after a removal and after a `403 FORBIDDEN` on a member write (details may appear or go) |
| `['org', id, 'invitations', { status? }]` (infinite) | 30 s | `InvitationList` | resend → `replaceInPages()` | all filters invalidated after invite and revoke |
| `['invitation-preview']` | 0, `gcTime: 0` | `InvitationFlow` | — | dropped when the page closes; **never** contains the token |
| `['me']` | 60 s | (F2) | — | invalidated after names, accept, leave and a `403 FORBIDDEN` on a member write |
| `['orgs']` | 60 s | (F2) | — | invalidated after accept, leave |

Mutation keys (the access-loss handler reads the organization from them, F2 C6): `['org', id, 'names', 'update']`,
`['org', id, 'role', 'update']`, `['org', id, 'member', 'remove']`, `['org', id, 'leave']`,
`['org', id, 'invitations', 'create' | 'resend' | 'revoke']`, and `['invitation', 'accept']` (no organization and no
token).

### 4.5 Flows

**The invitation link, signed out** (D9, Q3, Q4)

```mermaid
sequenceDiagram
    actor P as Invitee
    participant G as invite-fragment-guard (first module)
    participant S as localStorage (≤ 30 min, every tab)
    participant F as InvitationFlow
    participant API as /v1
    participant K as Keycloak
    P->>G: open /invite#TOKEN from the email
    G->>G: history.replaceState('/invite') — the fragment is gone
    G->>S: lalo.invite.pending = { token, capturedAt }
    F->>API: GET /v1/invitations/TOKEN (no Authorization, cache no-store)
    API-->>F: organizationName, inviterName, expiresAt
    P->>F: Sign in (or Create account, prompt=create)
    F->>K: authorize; returnTo=/invite stays in the oidc.* entry
    K-->>F: /callback → /invite (this tab or a new one: the token is in local storage)
    F->>API: GET preview again (key ['invitation-preview'])
    P->>F: optional username, Join
    F->>API: POST /v1/invitations/TOKEN/accept { username }
    alt 200
        API-->>F: organization with my role and names
        F->>S: remove lalo.invite.pending
        F->>F: navigate /o/{orgId} (replace)
    else 409 USERNAME_TAKEN or 400 on username
        F->>F: error on the username field, token kept
    else final error (Q3)
        F->>S: remove lalo.invite.pending
        F->>F: show the text (EMAIL_MISMATCH: with Sign out)
    end
```

**Names: many writers, one entry** (D3)

```mermaid
flowchart LR
    A["GET /members page"] -->|writePeople| P[("people entry: org, id, people")]
    B["PATCH /members/me"] -->|writePeople| P
    C["PATCH /members/userId (role)"] -->|writePeople| P
    D["GET /v1/orgs/id (my names)"] -->|writePeople| P
    E["F4/F6: history people, otherUser, group members"] -.->|writePeople| P
    P -->|select one person| R1["MemberRow"]
    P -->|select one person| R2["UserMenu"]
    P -.->|select one person| R3["F4: message sender"]
```

**Leaving** (Q16)

```mermaid
sequenceDiagram
    actor P as Person
    participant S as Settings: Leave section
    participant M as useLeaveOrganizationMutation
    participant API as POST /v1/orgs/{id}/leave
    participant X as app org exit (access-loss.ts)
    P->>S: Leave this organization → confirm
    S->>M: mutate()
    M->>API: POST (no automatic retry, Q2)
    alt 204
        M-->>S: onSuccess
        S->>X: exit(orgId, 'LEFT')
        X->>X: navigate /orgs (replace) → cancel + remove ['org', id] → forget the remembered org → invalidate ['me'], ['orgs'] → "You left Acme Design."
    else 409 LAST_OWNER
        M-->>S: text in the dialog; nothing changes
    end
```

### 4.6 Storage

No new key. `lalo.invite.pending` moves from session storage to **local storage** (Q5, Step 1.4): at most 30 minutes,
an expired value is removed at start, and it is cleared on sign-out and on every final result of the token routes (Q3).
TRD 10.7 has the new row. Nothing else stores names, addresses or tokens.

### 4.7 Error texts

All `errors.<CODE>` texts exist (F2 Q11). F3 adds field texts and a few action texts:

| Key | Text |
| --- | --- |
| `fields.username.SIZE` | Use 3 to 32 characters. |
| `fields.username.PATTERN` | Use lowercase English letters and digits. Put a dot, hyphen or underscore only between them, for example sara.k |
| `fields.username.USERNAME_TAKEN` | This username is already in use. Try another one. |
| `fields.nickname.SIZE` | Use 2 to 100 characters, or leave it empty. |
| `fields.nickname.PATTERN` | Write the nickname on one line. |
| `fields.nickname.VISIBLE` | Use at least 2 visible characters, or leave it empty. (Q6; a client rule, the server does not send it) |
| `fields.emails.NOT_BLANK` | Enter at least one email address. |
| `fields.emails.SIZE` | Invite at most 50 people at a time. |
| `fields.emails.INVALID_FORMAT` | Check these addresses: {{addresses}} |
| `access.left` | You left <name>{{org}}</name>. |

---

## 5. PR order

Each PR is one branch (`mf3/pr<NN>`), about 400 changed lines or fewer (generated files, locale JSON and docs excluded),
and ends with `npm run verify` green and a report in section 9. After PR 01, PRs 02, 03 and 05 can run in parallel; PR 09
can start after PR 04, beside PRs 06–08.

| PR | Title | Main files | Est. lines | Depends on | Status |
| --- | --- | --- | --- | --- | --- |
| 00 | Contract sync | `contracts/**`, generated types, `shared/api/models.ts`, `OrgSettingsForm.test.tsx`, `e2e/support/fake-api.ts` | 60 + generated | — | Done |
| 01 | Decisions check, keys, error codes, write rules, the pending token in local storage | the guide's F3 row, `shared/api/{query-keys,problem}.ts` (+ tests), `shared/api/retry-policy.test.ts`, `en.json`, `app/boot/{invite-fragment-guard,capture-invite-fragment}.ts` (+ test), `features/auth/{model/auth-session,transport/create-auth-session}.ts` (+ test), `e2e/invite-fragment.spec.ts` | 220 | 00 | Done |
| 02 | The Dialog primitive | `shared/ui/{Dialog,ConfirmDialog}.tsx` (+ tests), `src/test/setup.ts`, `app/routes/ShellPreviewPage.tsx`, `e2e/shared/dialog.spec.ts` | 380 | 01 | Done |
| 03 | Names inside an organization | `shared/api/{people,pages}.ts` (+ tests), `features/members/{model/member-label,ui/MemberName,ui/use-person,index}`, `features/organizations/api/queries.ts` | 380 | 01 | Done |
| 04 | Permissions and the members API | `features/organizations/model/permissions.ts`, `OrgSettingsForm.tsx`, `shared/lib/text.ts`, `slug.ts`, `features/members/{model/own-names,api/*}` | 420 | 03 | Done |
| 05 | e2e support for members and invitations | `e2e/support/{fake-api,fake-members,fake-invitations,people}.ts` | 420 | 00 | Done |
| 06 | My own names: sidebar and dialog | `app/shell/UserMenu.tsx`, `app/routes/OrgLayout.tsx`, `features/members/ui/OwnNamesDialog.tsx`, `e2e/members/names.spec.ts` | 380 | 02, 04, 05 | Done |
| 07 | Member list | `app/router.tsx`, `app/shell/OrgNav.tsx`, `app/routes/MembersPage.tsx`, `features/members/{model/member-actions,ui/MemberList,ui/MemberRow}`, `e2e/members/members.spec.ts` | 430 | 06 | Done |
| 08 | Role change, remove, leave | `features/members/ui/{ChangeRoleDialog,RemoveMemberDialog,LeaveOrganizationSection}`, `shared/ui/form-fields.tsx`, `app/{access-loss,org-exit}.tsx`, `AppProviders.tsx`, `main.tsx`, `OrgSettingsPage.tsx`, `e2e/members/roles.spec.ts` | 450 | 07 | Done |
| 09 | Invitations: model and API | `features/invitations/{model/{addresses,invite-outcome,cooldown},api/*}` (+ tests) | 400 | 04 | Done |
| 10 | Invitations UI | `features/invitations/ui/{InviteDialog,InviteButton,InvitationList,InvitationRow}`, `app/routes/{InvitationsPage,MembersPage}.tsx`, `app/router.tsx`, `e2e/invitations/invitations.spec.ts` | 450 | 08, 09 | Done |
| 11 | The `/invite` flow | `features/invitations/ui/InvitationFlow.tsx`, `features/invitations/api/*` (preview, accept), `app/routes/InvitePage.tsx`, `features/auth/index.ts`, `e2e/invitations/invite-flow.spec.ts`, `e2e/invite-fragment.spec.ts` | 440 | 05, 09 | Done |
| 12 | Integration tests and milestone close | `e2e-integration/{support/{mailpit,keycloak,global-setup},invite.spec,members.spec}.ts`, guide, `README.md`, this plan | 300 | 10, 11 | Done |

---

## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR ends with `npm run verify` green and a report in section 9. The
code implements **your answers** in section 8; a step names the question where an answer shaped the code. Code that is only styling (long class lists) is shortened; logic is complete.

**How to run the app against the local backend** (used in many "How to check it yourself" parts): in `../lalo-backend`
run `make up`, `make run`, then `make seed` in a second terminal; here run `npm run dev` and open <http://127.0.0.1:3000>.
Sign in as `olivia@acme.test` (Owner), `ahmed@acme.test` (Admin), `mehmet@acme.test` (Member) or `gus@globex.test`,
password `Local-dev-pass-1`. Mail goes to Mailpit: <http://localhost:8025> (web UI) and <http://localhost:8025/api>. The
TanStack Query Devtools button is at the bottom start corner in `npm run dev` (never in production builds). To try the
invitation link, invite an address such as `you-1@acme.test`, open the mail in Mailpit, and open the link in a **private
window** (a fresh profile, D12).

### PR 00 — Contract sync (`mf3/pr00`)

#### Step 0.1 — Sync the contract and regenerate the types

**Why.** Backend change order 1 is merged: memberships have `username` and `nickname`, `PATCH /members/me` exists, and
accept takes an optional username. Our contract copy is older (it also lacks the group paths of backend milestones 14–15,
F2 Q15). The web app never guesses a field (TRD 1.3), so F3 starts from the synced contract. If backend change order 2
is merged by then, the sync also brings its documented error codes and `nickname` descriptions (error responses and
descriptions only); F3 does not wait for it.

**Concepts.** TRD 7.3 (generated types; `models.ts` makes always-present fields required). One new detail: `Strict<>` is
shallow, and `Member.details` is a nested object. When `details` is present the backend sends all its fields (backend TRD
9.2), so the model makes the nested object strict too, and `unwrapModel()`/`unwrapPage()` accept a **deeply** partial
generated type (the documented FE-ADR-015 assumption, now one level deeper).

**Files.** `contracts/openapi.json`, `contracts/realtime/**`, `src/shared/api/generated/lalo-api.d.ts` (generated);
`src/shared/api/models.ts`, `src/shared/api/client.ts`; `src/features/organizations/ui/OrgSettingsForm.test.tsx`;
`e2e/support/fake-api.ts`.

**Key code.**

```bash
git checkout -b mf3/pr00
git -C ../lalo-backend log -1 --oneline   # main, after "Merge pull request #56 from zvash/co1/pr07" or later
npm run contracts:sync                    # prints "openapi.json CHANGED."
npm run api:generate
npm run typecheck                         # one error: OrgSettingsForm.test.tsx needs username and nickname
```

```ts
// src/shared/api/models.ts — changes and additions
export type MemberDetails = Strict<Schemas['MemberDetailsResponse']>;
/** `details` is omitted without MEMBER_DETAILS_READ (backend TRD 9.2). When present, every field is there. */
export type Member = Strict<Omit<Schemas['MemberResponse'], 'details'>> & {
  readonly details?: MemberDetails;
};
export type MemberStatus = MemberDetails['status']; // ACTIVE | LEFT | REMOVED
export type MemberNames = Strict<Schemas['MemberNamesResponse']>;
export type InvitationStatus = Invitation['status']; // PENDING | ACCEPTED | REVOKED | EXPIRED
export type InviteRole = Schemas['InviteRequest']['role']; // MEMBER | ADMIN
export type InvitationResultItem = Strict<Schemas['InvitationResultItem']>;
export interface InviteResult {
  readonly role: InviteRole;
  readonly items: readonly InvitationResultItem[];
}
```

```ts
// src/shared/api/client.ts — the generated types are optional at every level (FQ-03)
/** Every property optional, also inside nested objects and arrays. */
type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export async function unwrapModel<M>(call: Promise<FetchResult<DeepPartial<M>>>): Promise<M> {
  return (await unwrap(call)) as M; // FE-ADR-015: the documented trust in REST responses (unchanged)
}
export async function unwrapPage<T>(
  call: Promise<FetchResult<{ items?: DeepPartial<T>[]; nextCursor?: string | null }>>,
): Promise<CursorPage<T>> {
  const page = await unwrap(call);
  return { items: (page.items ?? []) as T[], nextCursor: page.nextCursor ?? null };
}
```

In `OrgSettingsForm.test.tsx` add `username: 'olivia', nickname: null` to the fixture. In `e2e/support/fake-api.ts` give
`FakeOrg` the fields `username` and `nickname` (default `'mehmet'` and `null`, the fake profile is Mehmet), send them in
`detail()` and in every `memberships[]` item.

**Tests.** No new test. `npm run api:check` proves that the generated file matches `openapi.json`; the existing unit and
e2e tests prove nothing else changed.

**How to check it yourself.** `git diff --stat contracts src/shared/api/generated` shows the changed files. Search the
generated file for `"/v1/orgs/{orgId}/members/me"` and `AcceptInvitationRequest`. `npm run verify` is green.

**Common mistakes.** Editing the generated file by hand (the next `api:generate` undoes it, and `api:check` fails);
committing `contracts/` without the generated file; silencing the fixture error with `as Organization` instead of adding
the two fields; syncing from a backend branch that is not `main`.

**Review checklist.** Only contracts, the generated file, `models.ts`, `client.ts` (two signatures), one test fixture and
the fake change. The `as` casts stay inside `unwrapModel`/`unwrapPage` only.

### PR 01 — Decisions check, keys, error codes, write rules and the pending token (`mf3/pr01`)

#### Step 1.1 — Check the recorded answers

**Why.** The TRD wins over the plan (AGENTS.md). Your answers were written into the TRD during planning (frontend TRD
0.4.0, 20 December 2026), together with the backend documents (backend TRD 0.3.28, PRD 0.4.1 and backend change order
2). This step makes sure that nothing drifted before code depends on it, and marks F3 as started.

**Concepts.** None (documents).

**Files.** The guide's "At a glance" row for F3 ("In progress"). `docs/TRD.md` and `docs/TRD-changelog.md` only if the
check finds a difference (then raise the version to 0.4.1 and add a changelog entry).

**What the TRD now says** (check each line against section 8 of this plan):

- 1.1: F3 covers ORG-03…ORG-10 and ORG-17…ORG-19; the username on "Create organization" is in F9 (Q18).
- 1.3: CO1 is done; backend change order 2 documents BC-09–BC-12, and F3 does not wait for it.
- 6.1, 6.2: the people entry and the page helper in `shared/api`, the username rule in `shared/lib`; `members` and
  `invitations` may import `organizations`, never the other way round (Q8).
- 7.3: the F3 write rows of Step 1.3 (Q2).
- 7.4: the people entry is never fetched (its `queryFn` returns the cached value), the response that arrives last wins,
  `membersAll`/`invitationsAll` are the prefixes for "every filter", F3 writes have no optimistic updates (Q15), and
  the F3 mutation keys.
- 7.9: leaving runs the same organization exit with "You left {org}." (Q16).
- 8.1: Members (an Owner changes roles only on other members' rows, Q11), Invitations (Owner and Admin), Settings with
  "Leave this organization" for everyone (Q12); the lists start on Active and Pending (Q10).
- 8.7: member and invitation lists use Show more and memo rows, not virtualization (Q10).
- 8.8: dialogs wrap `Tab` at both ends and return focus to a named fallback when the opener is gone (Q9).
- 8.11: the "two visible characters" rule (Q6) and the Owner and Admin list rule for people who left (Q7).
- 9.4: Mailpit in the integration setup, and integration tests that write data and clean up (Q19).
- 10.5: the token in local storage (Q5), a Join button with an optional username (Q4), and the outcome table of Q3.
- 10.7: `lalo.invite.pending` in local storage (Q5).
- 11: BC-11 (Q1) and BC-12 (Q6) are new; BC-09 and BC-10 are planned in backend change order 2.

**Tests.** None.

**How to check it yourself.** Read each listed TRD section next to section 8 of this plan. `git diff` shows only the
guide row, unless you found a difference.

**Common mistakes.** Editing the backend TRD from this repository (it belongs to `lalo-backend`: write a BC row
instead); changing a decision here without a changelog entry.

**Review checklist.** The TRD text and this plan's section 8 say the same.

#### Step 1.2 — Keys, error codes, field texts and date formats

**Why.** Every F3 cache key and mutation key comes from the factory (TRD 7.4); the access-loss handler finds the
organization in a mutation key, so every F3 mutation key starts with `['org', orgId]` — except accept, where the person is
not a member yet. Six backend codes have no constant yet, and the F3 forms need field texts. Lists need a plain date
("1 December 2026") and the invitation page a date with time.

**Concepts.** F2 C1, C6.

**Files.** `src/shared/api/query-keys.ts` (+ test), `src/shared/api/problem.ts`, `src/shared/i18n/locales/en.json`,
`src/shared/lib/datetime.ts` (+ test).

**Key code.**

```ts
// src/shared/api/query-keys.ts — additions to queryKeys
  /** Every filter of the member list: `members(orgId, filter)` starts with it. */
  membersAll: (orgId: string) => ['org', orgId, 'members'] as const,
  invitationsAll: (orgId: string) => ['org', orgId, 'invitations'] as const,

// additions to mutationKeys
  updateOwnNames: (orgId: string) => ['org', orgId, 'names', 'update'] as const,
  changeRole: (orgId: string) => ['org', orgId, 'role', 'update'] as const,
  removeMember: (orgId: string) => ['org', orgId, 'member', 'remove'] as const,
  leaveOrg: (orgId: string) => ['org', orgId, 'leave'] as const,
  invite: (orgId: string) => ['org', orgId, 'invitations', 'create'] as const,
  resendInvitation: (orgId: string) => ['org', orgId, 'invitations', 'resend'] as const,
  revokeInvitation: (orgId: string) => ['org', orgId, 'invitations', 'revoke'] as const,
  /** Not an organization key (the person is not a member yet) and never the token (TRD 7.4, D9). */
  acceptInvitation: () => ['invitation', 'accept'] as const,
```

```ts
// src/shared/api/problem.ts — additions to ErrorCodes (backend TRD 9.5)
  CANNOT_REMOVE_SELF: 'CANNOT_REMOVE_SELF',
  MEMBER_NOT_FOUND: 'MEMBER_NOT_FOUND',
  LAST_OWNER: 'LAST_OWNER',
  INVITATION_NOT_PENDING: 'INVITATION_NOT_PENDING',
  INVITATION_SEND_LIMIT: 'INVITATION_SEND_LIMIT',
  INVITATION_BATCH_TOO_LARGE: 'INVITATION_BATCH_TOO_LARGE',
```

```ts
// src/shared/lib/datetime.ts — additions (same DISPLAY_LOCALE 'en', TRD 7.11)
/** "1 December 2026" for join dates and expiry in lists. */
export function createDateFormatter(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    day: 'numeric', month: 'long', year: 'numeric', ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}
/** "27 December 2026 at 10:00" for the invitation expiry on /invite. */
export function createDateTimeFormatter(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}
```

`en.json`: the `fields.username.*`, `fields.nickname.*`, `fields.emails.*` and `access.left` texts of section 4.7.

**Tests:** `TRD 7.4: every F3 mutation key except accept starts with ['org', orgId]`,
`TRD 7.4: members(orgId, filter) starts with membersAll(orgId)` (and the same for invitations),
`D9: the invitation keys are constants without a token`, `TRD 7.11: the date formatter uses English month names in the
given time zone`. The existing `locales.test.ts` checks the new texts and their `{{variables}}`.

**How to check it yourself.** `npx vitest run src/shared/api/query-keys.test.ts src/shared/lib/datetime.test.ts`.

**Common mistakes.** A mutation key without the organization (access loss then cannot clean up after a 403 on that
mutation); putting the token or an email address into any key.

**Review checklist.** Keys are `as const` tuples; no key holds personal data.

#### Step 1.3 — Write rules for the F3 requests

**Why.** TRD 7.3 has no rows for the F3 writes (Q2). Each mutation must choose a rule; a wrong one either duplicates work
(retrying a non-idempotent call) or hides a clear error behind three slow retries.

**Concepts.** F2 C5.

**Files.** `src/shared/api/retry-policy.test.ts` (the functions exist; this step adds the cases F3 relies on).

**Key code** (the table each later mutation follows):

| Request | `retry` | Why |
| --- | --- | --- |
| `PATCH /members/me`, `PATCH /members/{userId}` | `shouldRetryIdempotentWrite` | the same body twice gives the same result; an unchanged role or name is a no-op on the server |
| `DELETE /members/{userId}`, `DELETE /invitations/{id}` | `shouldRetryIdempotentWrite` | repeating has the same effect; after a lost response, `404 MEMBER_NOT_FOUND` means "already removed" (Step 4.4) and a repeated revoke is a 204 |
| `POST /invitations`, `POST /invitations/{id}/resend` | `shouldRetryIdempotentPost` | `Idempotency-Key`; also waits out `409 IDEMPOTENCY_KEY_IN_USE` |
| `POST /v1/invitations/{token}/accept` | `shouldRetryIdempotentWrite` | no key, but a repeat by the same account returns the same 200 (backend TRD 9.2) |
| `POST /leave` | `false` | not idempotent: a repeat after a lost success gives `403 NOT_A_MEMBER`, which the access-loss handler turns into the picker anyway |

**Tests:** `TRD 7.3: LAST_OWNER, CANNOT_REMOVE_SELF, MEMBER_NOT_FOUND, USERNAME_TAKEN, MEMBER_LIMIT_REACHED and
INVITATION_SEND_LIMIT are never retried`, `TRD 7.3: a 429 on a write is never retried (the resend cooldown is shown, not
waited out)`.

**How to check it yourself.** `npx vitest run src/shared/api/retry-policy.test.ts`.

**Common mistakes.** `retry: 3` (retries every error, including `LAST_OWNER`); retrying leave.

**Review checklist.** The table is in TRD 7.3 (Step 1.1).

#### Step 1.4 — The pending invitation token moves to local storage (Q5)

**Why.** Many mail programs open a link in a new tab. Keycloak's verification link then finishes the sign-in in that new
tab, and the app returns to `/invite` there. With session storage the token stays in the first tab, so the new tab
shows "No invitation found". Local storage is shared by every tab of the app, so the new tab finds the token. The
30-minute limit stays. Local storage also survives a browser restart, so the start removes a value that is older than
30 minutes.

**Concepts.** **Web Storage:** `localStorage` belongs to the origin, every tab of the app shares it, and it survives a
browser restart; `sessionStorage` belongs to one tab and ends with it. Only `shared/lib/storage.ts` touches either
(AGENTS.md); `localStore` and `sessionStore` are its typed wrappers
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API)). **Backend analogy:** a request attribute
(session storage) versus a short-lived entry with a TTL in a shared cache (local storage).

**Files.** `src/app/boot/capture-invite-fragment.ts` (+ test), `src/app/boot/invite-fragment-guard.ts`,
`src/features/auth/model/auth-session.ts` (+ test), `src/features/auth/transport/create-auth-session.ts`, the tests that
build an `AuthSession` (`RootLayout.test.tsx`, `AuthSessionContext.test.tsx`), `e2e/invite-fragment.spec.ts`,
`docs/Lalo_frontend_local_development_environment_setup.md` (the DevTools hint).

**Key code.**

```ts
// src/app/boot/capture-invite-fragment.ts — addition (the doc comment's point 3 now says "local storage, every tab")
/** The boot step (TRD 10.5): capture a fragment, or drop an expired pending token (Q5: local storage outlives the tab). */
export function captureAtStart(env: CaptureEnvironment): InviteCapture {
  const capture = captureInviteFragment(env);
  if (capture.kind === 'none') readPendingInvite(env); // removes a value older than 30 minutes; keeps a fresh one
  return capture;
}
```

```ts
// src/app/boot/invite-fragment-guard.ts
import { localStore } from '@/shared/lib/storage';
import { captureAtStart, type InviteCapture } from './capture-invite-fragment';

export const initialInviteCapture: InviteCapture = captureAtStart({
  location: window.location,
  history: window.history,
  store: localStore, // Q5: every tab of the app sees the pending token
  now: () => Date.now(),
});
```

```ts
// src/features/auth/model/auth-session.ts — a new dependency, and sign-out uses it
export interface AuthSessionDeps {
  // … unchanged …
  /** localStore in the app: the pending invitation token is shared by all tabs (TRD 10.7, F3 Q5). */
  readonly invites: KeyValueStore;
}
// in signOut(), instead of this.#deps.reauth.remove(StorageKeys.pendingInvite):
this.#deps.invites.remove(StorageKeys.pendingInvite);

// src/features/auth/transport/create-auth-session.ts
invites: localStore,
```

**Tests:** `capture-invite-fragment.test.ts` now uses `localStore` and clears `localStorage` before each case, and adds
`Q5: the start keeps a fresh pending token and drops one older than 30 minutes` and `Q5: the start drops a damaged
pending value`; `auth-session.test.ts` — `ID-04: sign-out removes the pending invitation token from local storage`;
`e2e/invite-fragment.spec.ts` reads `localStorage` instead of `sessionStorage` and adds `Q5: a second tab of the same
browser finds the pending token` (open `/invite#TOKEN` in one page, then `/invite` in `context.newPage()`: the second
page shows the "found" state, and neither URL contains the token).

**How to check it yourself.** `npx vitest run src/app/boot src/features/auth/model`. In `npm run dev`, open an invitation
link from Mailpit: DevTools → Application → **Local Storage** holds `lalo.invite.pending`; open
<http://127.0.0.1:3000/invite> in a second tab: it finds the invitation too. Sign out: the key is gone.

**Common mistakes.** `window.localStorage` outside `storage.ts` (ESLint blocks it; use `localStore`); forgetting
sign-out (the token would wait for the next person on a shared computer); dropping the 30-minute check because "local
storage is fine".

**Review checklist.** The key is used only in `StorageKeys`, `app/boot`, the `/invite` page (PR 11) and
`AuthSession.signOut`; TRD 10.7 says local storage.

### PR 02 — The Dialog primitive (`mf3/pr02`)

#### Step 2.1 — `Dialog` on the native `<dialog>` element

**Why.** F3 needs six dialogs (names, role, remove, leave, invite, revoke). TRD 8.8: "dialogs trap focus and return it",
`Esc` closes them. Getting this right once, in `shared/ui`, keeps every later dialog accessible by construction.

**Concepts.** D4. **React effects** (an effect runs after React has updated the page; here it calls the browser's
`showModal()`/`close()` so the DOM follows the `open` prop; this is "syncing with an external system", the allowed use of
effects). **Refs** (`useRef` holds the `<dialog>` element and the opener between renders without causing re-renders).

**Files.** `src/shared/ui/Dialog.tsx`, `src/shared/ui/Dialog.test.tsx`, `src/shared/ui/index.ts`, `src/test/setup.ts`.

**Key code.**

```tsx
// src/shared/ui/Dialog.tsx
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  readonly open: boolean;
  /** Esc, a Cancel button or the browser closed it. The parent then sets `open` to false. */
  readonly onClose: () => void;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  /** While a request runs, Esc does not close the dialog. */
  readonly busy?: boolean;
  /** The element to focus when the dialog opens (default: the browser picks the first control). */
  readonly initialFocus?: RefObject<HTMLElement | null>;
  /** Where focus goes when the opener no longer exists (for example its row was removed). */
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
  readonly children: ReactNode;
}

/**
 * A modal dialog (TRD 8.8, D4). showModal() puts it in the top layer, makes the page behind inert and closes it on
 * Esc. This component adds: the `open` prop decides; Tab wraps at both ends (Q9); focus goes back to the opener or to
 * `fallbackFocus`. The content renders only while open, so a form inside starts fresh each time.
 */
export function Dialog(props: DialogProps) {
  const { open, onClose, busy = false, initialFocus, fallbackFocus } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal(); // the browser focuses the first control …
      initialFocus?.current?.focus(); // … unless the caller named one
    } else if (!open && dialog.open) {
      dialog.close(); // fires `close` → restoreFocus()
    }
  }, [open, initialFocus]); // a ref object from useRef never changes, so this runs when `open` changes

  function restoreFocus(): void {
    const target = opener.current?.isConnected === true ? opener.current : fallbackFocus?.current;
    opener.current = null;
    target?.focus();
  }

  function wrapTab(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key !== 'Tab' || ref.current === null) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.checkVisibility());
    const first = items[0];
    const last = items.at(-1);
    if (first === undefined || last === undefined) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={props.description === undefined ? undefined : descriptionId}
      onCancel={(event) => {
        event.preventDefault(); // React decides: the parent sets open=false
        if (!busy) onClose();
      }}
      onClose={() => {
        restoreFocus();
        if (open) onClose(); // the browser closed it on its own (see Common mistakes): tell the parent
      }}
      onKeyDown={wrapTab}
      className="w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      {open && (
        <div className="flex flex-col gap-4 p-5">
          <h2 id={titleId} className="text-lg font-semibold">
            {props.title}
          </h2>
          {props.description !== undefined && (
            <div id={descriptionId} className="text-ink-muted">
              {props.description}
            </div>
          )}
          {props.children}
        </div>
      )}
    </dialog>
  );
}
```

```ts
// src/test/setup.ts — addition. jsdom 31 has <dialog> and its `open` attribute, but no showModal()/close()
// and no checkVisibility(). The stand-in only toggles `open` and fires `close`; inertness, the Tab wrap and
// Esc are tested in Chromium (Step 2.3).
if (!('showModal' in HTMLDialogElement.prototype)) {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      if (!this.open) return;
      this.open = false;
      this.dispatchEvent(new Event('close'));
    },
  });
}
if (!('checkVisibility' in Element.prototype)) {
  Object.assign(Element.prototype, { checkVisibility: () => true });
}
```

**Tests** (`Dialog.test.tsx`; Esc is simulated with `fireEvent(dialog, new Event('cancel', { cancelable: true }))`,
because jsdom has no native Esc handling):

- `TRD 8.8: opens as a dialog named by its title` — `getByRole('dialog', { name: 'Remove member' })`.
- `TRD 8.8: Esc calls onClose, but not while busy`.
- `TRD 8.8: the content renders only while open, so a form starts empty again`.
- `TRD 8.8: initialFocus receives focus when the dialog opens`.
- `TRD 8.8: focus returns to the opener, or to fallbackFocus when the opener was removed`.

**How to check it yourself.** `npx vitest run src/shared/ui/Dialog.test.tsx`. Real behavior: Step 2.3.

**Common mistakes.** Rendering `<dialog open>` (that is a **non-modal** dialog: the page behind stays usable and Esc does
nothing); calling `showModal()` during render instead of in an effect; forgetting `event.preventDefault()` in
`onCancel` (the browser closes the dialog while React still thinks it is open). Chrome lets a page refuse `Esc` only once
in a row; a second `Esc` closes the dialog anyway. That is why `onClose` tells the parent; a request that is still running
then finishes in the background and reports through a notice (Step 8.x).

**Review checklist.** No `role="dialog"` or `aria-modal` added by hand (the element has them); one `h2` names the dialog;
no `eslint-disable`.

#### Step 2.2 — `ConfirmDialog`

**Why.** Remove, leave and revoke are three yes/no questions with the same shape: a question, a short explanation, a
destructive button, Cancel, an error line and a pending state. APG: in a destructive dialog, focus starts on the least
destructive action.

**Concepts.** D4.

**Files.** `src/shared/ui/ConfirmDialog.tsx` (+ test), `src/shared/ui/index.ts`.

**Key code.**

```tsx
// src/shared/ui/ConfirmDialog.tsx
export function ConfirmDialog(props: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: ReactNode;
  readonly children?: ReactNode; // the explanation
  readonly confirmLabel: string;
  readonly pendingLabel: string;
  readonly onConfirm: () => void;
  readonly pending: boolean;
  readonly error?: string | undefined; // already translated
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={props.title}
      description={props.children}
      busy={props.pending}
      initialFocus={cancel} // APG: the least destructive action first
      fallbackFocus={props.fallbackFocus}
    >
      {props.error !== undefined && (
        <p role="alert" className="text-danger">
          {props.error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button ref={cancel} type="button" disabled={props.pending} onClick={props.onClose} className="…">
          {t('common.cancel')}
        </button>
        <button type="button" disabled={props.pending} onClick={props.onConfirm} className="… bg-danger text-on-accent">
          {props.pending ? props.pendingLabel : props.confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
```

**Tests:** `TRD 8.8: Cancel has focus first in a confirmation`, `TRD 8.8: both buttons are disabled while pending`,
`TRD 8.8: the error is announced (role alert)`.

**How to check it yourself.** `npx vitest run src/shared/ui/ConfirmDialog.test.tsx`.

**Common mistakes.** Focusing the destructive button first (an Enter press removes someone); putting a server `title`
into `error` instead of a catalog text.

**Review checklist.** `bg-danger` with `text-on-accent` (contrast 6.5:1); no raw colors.

#### Step 2.3 — End-to-end: the dialog in a real browser

**Why.** jsdom cannot show inertness, the top layer or real keyboard focus. The deliverable ("Tab stays inside, Esc
closes, focus returns, axe passes") needs Chromium.

**Concepts.** D4. F2 C16 (Playwright).

**Files.** `src/app/routes/ShellPreviewPage.tsx` (a "Open a sample dialog" button with a text field and two buttons, only
on `/dev/preview`), `e2e/shared/dialog.spec.ts`, `en.json` (`preview.dialog*`).

**Key code.**

```ts
// e2e/shared/dialog.spec.ts
test('TRD 8.8: Tab stays inside, Esc closes and focus returns to the opener', async ({ page, t, expectNoA11yViolations }) => {
  await page.goto('/dev/preview');
  const opener = page.getByRole('button', { name: t('preview.dialogOpen') });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: t('preview.dialogTitle') });
  await expect(dialog).toBeVisible();
  await expectNoA11yViolations(page);

  // three focusable controls: 6 presses forward and 6 backward never leave the dialog
  for (const key of [...Array<string>(6).fill('Tab'), ...Array<string>(6).fill('Shift+Tab')]) {
    await page.keyboard.press(key);
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('TRD 8.8: the page behind an open dialog cannot be used', async ({ page, t }) => {
  await page.goto('/dev/preview');
  const opener = page.getByRole('button', { name: t('preview.dialogOpen') });
  const box = await opener.boundingBox();
  if (box === null) throw new Error('The opener has no box.');
  await opener.click();
  // showModal() was used (not a non-modal <dialog open>) …
  expect(await page.locator('dialog').evaluate((node) => node.matches(':modal'))).toBe(true);
  // … and a click where the opener is lands on the dialog or its backdrop, never on the page behind.
  const blocked = await page.evaluate(
    ({ x, y }) => (document.elementFromPoint(x, y)?.closest('dialog') ?? null) !== null,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(blocked).toBe(true);
});
```

**Tests:** the two above.

**How to check it yourself.** `npm run test:e2e -- e2e/shared/dialog.spec.ts`. In `npm run dev` open
<http://127.0.0.1:3000/dev/preview>, open the sample dialog, press Tab many times (focus cycles inside), Esc (focus is
back on the button). DevTools → Elements shows `#top-layer` next to the `<dialog>`; Elements → Accessibility shows the
page behind as ignored.

**Common mistakes.** Asserting focus with a fixed number of Tabs that matches the controls exactly (a wrap bug would pass);
using `waitForTimeout` after Esc (use `toBeHidden()`).

**Review checklist.** The sample dialog exists only on the preview route (`features.devPreview`).

### PR 03 — Names inside an organization (`mf3/pr03`)

#### Step 3.1 — The people entry and the page helper

**Why.** TRD 8.11: names are read fresh from one entry that every response with names updates (D3). The entry and the
"replace one item in every loaded page" helper are cache plumbing that `organizations`, `members` and later
`conversations` and `groups` all need, so they live in `shared/api` (Q8).

**Concepts.** D3, D2, F2 C1.

**Files.** `src/shared/api/people.ts` (+ test), `src/shared/api/pages.ts` (+ test), `src/shared/api/index.ts`.

**Key code.**

```ts
// src/shared/api/people.ts
import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { Member } from './models';
import { queryKeys } from './query-keys';

/** How a person appears inside one organization (TRD 8.11). Never profile names. */
export interface PersonName {
  readonly userId: string;
  readonly username: string | null; // null for people who left (history, F4)
  readonly nickname: string | null;
  /** ACTIVE or REMOVED; DELETED from backend milestone 20. Clients accept new values. */
  readonly status: string;
}
export type People = Readonly<Record<string, PersonName>>;
export const NO_PEOPLE: People = Object.freeze({});

/**
 * The response that arrived last wins (D3). Unchanged people keep their object, and the result is `current` itself
 * when nothing changed, so `select` in the rows sees no change and nothing re-renders (TRD 8.7).
 */
export function mergePeople(current: People, incoming: readonly PersonName[]): People {
  let next: Record<string, PersonName> | null = null;
  for (const person of incoming) {
    const userId = person.userId.toLowerCase(); // TRD 7.10
    const old = (next ?? current)[userId];
    if (old?.username === person.username && old.nickname === person.nickname && old.status === person.status) continue;
    next ??= { ...current };
    next[userId] = { ...person, userId };
  }
  return next ?? current;
}

/** The entry is never fetched. If someone invalidates the ['org', orgId] prefix, it keeps what it has. */
export function peopleQuery(orgId: string) {
  return queryOptions({
    queryKey: queryKeys.people(orgId),
    queryFn: ({ client, queryKey }) => client.getQueryData<People>(queryKey) ?? NO_PEOPLE,
    staleTime: Infinity,
  });
}

export function writePeople(client: QueryClient, orgId: string, incoming: readonly PersonName[]): void {
  if (incoming.length === 0) return;
  client.setQueryData<People>(queryKeys.people(orgId), (current) => mergePeople(current ?? NO_PEOPLE, incoming));
}

/** After a removal: keep the names, change the status (rows then show "Removed member", TRD 8.11). */
export function markRemoved(client: QueryClient, orgId: string, userId: string): void {
  const current = client.getQueryData<People>(queryKeys.people(orgId))?.[userId.toLowerCase()];
  writePeople(client, orgId, [{ userId, username: current?.username ?? null, nickname: current?.nickname ?? null, status: 'REMOVED' }]);
}

/** A member row as a person: LEFT and REMOVED are both "not active" (TRD 8.11). Members see ACTIVE rows only. */
export function personOfMember(member: Member): PersonName {
  const status = member.details === undefined || member.details.status === 'ACTIVE' ? 'ACTIVE' : 'REMOVED';
  return { userId: member.userId, username: member.username, nickname: member.nickname, status };
}
```

```ts
// src/shared/api/pages.ts
import type { InfiniteData } from '@tanstack/react-query';
import type { CursorPage } from './models';

/**
 * Write a server answer into every loaded page of an infinite query (D2). Returns `data` itself when no item
 * matched, so TanStack sees no change.
 */
export function replaceInPages<T, P>(
  data: InfiniteData<CursorPage<T>, P> | undefined,
  same: (item: T) => boolean,
  next: T,
): InfiniteData<CursorPage<T>, P> | undefined {
  if (data === undefined) return undefined;
  let changed = false;
  const pages = data.pages.map((page) => {
    if (!page.items.some(same)) return page;
    changed = true;
    return { ...page, items: page.items.map((item) => (same(item) ? next : item)) };
  });
  return changed ? { ...data, pages } : data;
}
```

**Tests:** `ORG-19: the response that arrived last wins`, `TRD 8.7: unchanged people keep their object and an unchanged
batch returns the same map`, `TRD 7.10: user IDs are compared in lowercase`, `TRD 7.4: invalidating the organization
prefix keeps the people entry` (real `QueryClient`, `fetchQuery(peopleQuery)` after `invalidateQueries`), `TRD 8.11: a
member who left is stored as REMOVED`, `D2: replaceInPages replaces the item in every page and returns the same object
when nothing matched`.

**How to check it yourself.** `npx vitest run src/shared/api/people.test.ts src/shared/api/pages.test.ts`.

**Common mistakes.** A `queryFn` that returns `{}` (an invalidation of `['org', id]` would wipe every name); replacing the
whole map on every write (every row re-renders); keys with mixed-case IDs.

**Review checklist.** `people.ts` imports no feature; no personal data in logs.

#### Step 3.2 — `memberLabel()`

**Why.** TRD 8.11 wants **one** helper for every screen that names a member. It must handle a visible nickname, a missing
nickname or one with fewer than two visible characters (Q6), people who left and deleted accounts.

**Concepts.** D8. **Unicode property escapes**: in a regular expression with the `u` flag, `\p{…}` matches a Unicode
category or property, for example `\p{White_Space}` or `\p{Default_Ignorable_Code_Point}` (zero-width spaces, joiners,
the Hangul filler) ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Unicode_character_class_escape)).
With the `g` flag, `text.match(regex)` returns every match, so its length counts the matching code points.

**Files.** `src/features/members/model/member-label.ts` (+ test), `src/features/members/index.ts`.

**Key code.**

```ts
// src/features/members/model/member-label.ts
import type { PersonName } from '@/shared/api';

/**
 * Q6 (backend TRD 9.2, the same rule for every app): a visible character is a code point that is not white space, not
 * a default-ignorable code point (zero-width spaces and joiners, the Hangul filler, variation selectors), not a
 * control, format or surrogate character, not a combining mark and not the Braille blank U+2800. Letters, digits,
 * punctuation, symbols, emoji and private-use characters are visible.
 */
const VISIBLE = /[^\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Cs}\p{M}\u2800]/gu;
export const NICKNAME_MIN_VISIBLE = 2;

export function visibleCount(text: string): number {
  return text.match(VISIBLE)?.length ?? 0;
}

/** Q6: a nickname shows only with at least two visible characters; otherwise the label is @username. */
export function hasVisibleNickname(nickname: string | null): nickname is string {
  return nickname !== null && visibleCount(nickname) >= NICKNAME_MIN_VISIBLE;
}

export type MemberLabel =
  | { readonly kind: 'nickname'; readonly text: string }
  | { readonly kind: 'username'; readonly text: string } // without '@'
  | { readonly kind: 'removed' }
  | { readonly kind: 'deleted' };

/** TRD 8.11: the nickname, else @username; never profile names. Not ACTIVE → "Removed member" / "Deleted user". */
export function memberLabel(person: Pick<PersonName, 'username' | 'nickname' | 'status'>): MemberLabel {
  if (person.status === 'DELETED') return { kind: 'deleted' };
  if (person.status !== 'ACTIVE') return { kind: 'removed' }; // REMOVED, LEFT and any future exit status
  if (hasVisibleNickname(person.nickname)) return { kind: 'nickname', text: person.nickname };
  if (person.username !== null) return { kind: 'username', text: person.username };
  return { kind: 'removed' }; // an active member always has a username; never show an empty label
}

/** A plain string for aria-labels and sentence values; null for removed and deleted people (use the catalog text). */
export function labelText(label: MemberLabel): string | null {
  if (label.kind === 'nickname') return label.text;
  if (label.kind === 'username') return `@${label.text}`;
  return null;
}

/** The avatar initial comes from the same label (TRD 8.11): the nickname, or the username without '@'. */
export function initialSource(label: MemberLabel): string {
  return label.kind === 'nickname' || label.kind === 'username' ? label.text : '?';
}
```

**Tests:** `ORG-19: a visible nickname is the label`, `ORG-19: without a nickname the label is the username`,
`ORG-18: a Persian nickname is kept exactly` (`احمد`, and a mixed `Sara سارا`), `Q6: a nickname with fewer than two
visible characters falls back to the username` (`'\u200B\u200B'`, `'\u200C\u200D'`, `'\u2800\u2800'`,
`'\u3164\u3164'`, `'\u0301\u0301'`, `'\u202E\u202C'`, `'A\u200B'`, `'❤\uFE0F'`), `Q6: two visible characters are
enough` (`'Al'`, `'👩‍💻'` — two emoji joined by U+200D, `'e\u0301x'`),
`TRD 8.11: people who left or were removed are "removed", deleted accounts "deleted"`, `TRD 8.11: an unknown status never
shows names` (`'SUSPENDED'`).

**How to check it yourself.** `npx vitest run src/features/members/model/member-label.test.ts`.

**Common mistakes.** `nickname.trim().length >= 2` (counts zero-width spaces and joiners as characters); `nickname.length`
(UTF-16 units: one emoji counts 2); returning a ready string (then the caller cannot set `dir` correctly, D8); showing
the names of a REMOVED person in a timeline.

**Review checklist.** The rule matches TRD 8.11 and backend TRD 9.2 (BC-12).

#### Step 3.3 — `usePerson()` and `<MemberName>`

**Why.** Rows must read the **current** name from the people entry, re-render only when their person changes (TRD 8.7),
and render each label kind with the right direction (D8).

**Concepts.** D3 (`select`), D8, F2 C11.

**Files.** `src/features/members/ui/use-person.ts`, `src/features/members/ui/MemberName.tsx` (+ test),
`src/features/members/index.ts`, `en.json` (`people.removedMember`, `people.deletedUser`).

**Key code.**

```ts
// src/features/members/ui/use-person.ts
import { useQuery } from '@tanstack/react-query';
import { peopleQuery, type PersonName } from '@/shared/api';

/** The newest names of one person (D3); `fallback` is the row's own data until the entry has the person. */
export function usePerson(orgId: string, userId: string, fallback?: PersonName): PersonName | undefined {
  const id = userId.toLowerCase();
  const cached = useQuery({ ...peopleQuery(orgId), select: (people) => people[id] }).data;
  return cached ?? fallback;
}
```

```tsx
// src/features/members/ui/MemberName.tsx
export const MemberName = memo(function MemberName({ person }: { readonly person: PersonName }) {
  const { t } = useTranslation();
  const label = memberLabel(person);
  if (label.kind === 'nickname')
    return <span dir="auto" className="truncate">{label.text}</span>; // user content, any direction
  if (label.kind === 'username')
    return <span dir="ltr" className="truncate">@{label.text}</span>; // ASCII
  return <span>{t(label.kind === 'deleted' ? 'people.deletedUser' : 'people.removedMember')}</span>;
});

/** The same label as one string, for aria-labels and <Trans> values (wrapped in <bdi> by the catalog's <name>). */
export function useLabelString(person: PersonName | undefined): string {
  const { t } = useTranslation();
  if (person === undefined) return t('people.removedMember');
  const label = memberLabel(person);
  return labelText(label) ?? t(label.kind === 'deleted' ? 'people.deletedUser' : 'people.removedMember');
}
```

**Tests:** `ORG-18: a nickname renders with dir="auto"`, `ORG-19: a username renders as @username with dir="ltr"`,
`ORG-19: a later response with a new nickname updates every MemberName of that person` (two components with `usePerson`,
then `writePeople`), `TRD 8.7: a write for another person does not re-render this name` (a render counter via
`React.Profiler`).

**How to check it yourself.** `npx vitest run src/features/members/ui/MemberName.test.tsx`.

**Common mistakes.** `dir="auto"` on the `@username` span (an `@` followed by a Persian word would turn right to left;
usernames are ASCII anyway, so fix it to `ltr`); passing a new `fallback` object on every render to a memo row.

**Review checklist.** No `fullName` or `displayName` anywhere in `features/members`.

#### Step 3.4 — The organization detail writes my own names

**Why.** `GET /v1/orgs/{orgId}` now carries my own `username` and `nickname`. The sidebar (Step 6.1) must show the newest
of them, so this response also writes into the people entry (D3).

**Concepts.** D3. **The query function context**: TanStack passes `{ signal, client, queryKey, … }` to every `queryFn`;
`client` is the `QueryClient`, so a query can write other entries without a React hook.

**Files.** `src/features/organizations/api/queries.ts` (+ test).

**Key code.**

```ts
// src/features/organizations/api/queries.ts — orgQuery
queryFn: async ({ signal, client }) => {
  const org = await unwrapModel<Organization>(
    api.GET('/v1/orgs/{orgId}', { params: { path: { orgId } }, signal }),
  );
  // My names here are people data too (D3). ['me'] is always loaded before an organization page (SignedInGate).
  const userId = client.getQueryData<Me>(queryKeys.me())?.userId;
  if (userId !== undefined)
    writePeople(client, orgId, [{ userId, username: org.username, nickname: org.nickname, status: 'ACTIVE' }]);
  return org;
},
```

**Tests:** `ORG-19: loading the organization stores my own names in the people entry`.

**How to check it yourself.** `npx vitest run src/features/organizations/api/queries.test.ts`. In `npm run dev` as
Ahmed: Query Devtools → `["org", "<id>", "people"]` holds Ahmed's ID with `nickname: "احمد"`.

**Common mistakes.** Importing `features/members` into `organizations` (a cycle; the plumbing is in `shared/api`).

**Review checklist.** The write happens only after a successful response.

### PR 04 — Permissions and the members API (`mf3/pr04`)

#### Step 4.1 — `can(role, action)`

**Why.** PRD section 8 says who may do what. Many F3 screens hide or disable controls by role; one pure table keeps them
consistent and testable. It is a hint only (D6).

**Concepts.** D6.

**Files.** `src/features/organizations/model/permissions.ts` (+ test), `src/features/organizations/index.ts`,
`src/features/organizations/ui/OrgSettingsForm.tsx` (use `can()` instead of the inline role checks).

**Key code.**

```ts
// src/features/organizations/model/permissions.ts
import type { OrgRole } from '@/shared/api';

const ALL: readonly OrgRole[] = ['OWNER', 'ADMIN', 'MEMBER'];
const MANAGERS: readonly OrgRole[] = ['OWNER', 'ADMIN'];
const OWNERS: readonly OrgRole[] = ['OWNER'];

/** PRD section 8, plus the backend's ADMIN_INVITE rule for resending an Admin invitation (backend TRD 9.2). */
const MATRIX = {
  'org.update': MANAGERS, // name and description (ORG-02)
  'org.updateSlug': OWNERS,
  'org.leave': ALL, // the last Owner is refused by the server (LAST_OWNER)
  'members.read': ALL,
  'members.readDetails': MANAGERS, // email, role, status, dates, status filter (ORG-07)
  'members.changeRole': OWNERS, // Member ↔ Admin and "make Owner" (ORG-08)
  'members.removeMember': MANAGERS, // target role MEMBER (ORG-09)
  'members.removeAdminOrOwner': OWNERS,
  'members.updateOwnNames': ALL, // ORG-17, ORG-18
  'invitations.inviteMember': MANAGERS, // ORG-03
  'invitations.inviteAdmin': OWNERS,
  'invitations.manage': MANAGERS, // list, revoke, resend a Member invitation (ORG-04)
  'invitations.resendAdmin': OWNERS,
  'auditLog.read': MANAGERS, // F9
} as const satisfies Record<string, readonly OrgRole[]>;

export type OrgAction = keyof typeof MATRIX;

/** A hint for the UI only (D6): the server decides, and every 403 is handled. */
export function can(role: OrgRole | null | undefined, action: OrgAction): boolean {
  if (role === null || role === undefined) return false;
  const allowed: readonly OrgRole[] = MATRIX[action];
  return allowed.includes(role);
}

/** PRD 8 has two remove rows; the target's role picks one. */
export function removeAction(targetRole: OrgRole): OrgAction {
  return targetRole === 'MEMBER' ? 'members.removeMember' : 'members.removeAdminOrOwner';
}
```

**Tests:** one per PRD 8 row, written as the table in the PRD: `PRD 8: everyone reads the member list`, `PRD 8: only
Owners and Admins see email addresses`, `PRD 8: only an Owner changes roles and makes Owners`, `PRD 8: Owners and Admins
remove a Member`, `PRD 8: only an Owner removes an Admin or an Owner`, `PRD 8: Owners and Admins invite a Member; only an
Owner invites an Admin`, `PRD 8: Owners and Admins revoke and resend`, `PRD 8: everyone changes their own names and may
leave`, `D6: no role means no right`. The existing `OrgSettingsForm` tests stay green.

**How to check it yourself.** `npx vitest run src/features/organizations/model/permissions.test.ts`.

**Common mistakes.** Using `can()` to decide whether to *request* data a role cannot see anyway (fine as an
optimization, but never as the only guard); a `switch` without a default that silently returns `true`.

**Review checklist.** Every PRD 8 row that F3 touches has a matrix entry and a test.

#### Step 4.2 — Username and nickname rules

**Why.** ORG-17 and ORG-18: the client checks must match backend TRD 12.7 exactly, so a wrong value never leaves the
browser and a right one is never refused by the client. One documented exception (Q6, backend TRD 9.2): the client
also refuses a nickname with fewer than two visible characters. The server would store it, but no app would show it.

**Concepts.** F2 C8 (controlled forms, field errors). **Mirroring server normalization**: the client sends the value the
server would store (trimmed, folded), so the "is it changed?" comparison and the length count agree with the server.

**Files.** `src/shared/lib/text.ts` (+ test) gains `trimAndFoldAscii()`; `src/features/organizations/model/slug.ts` uses
it; `src/shared/lib/username.ts` (+ test: the username rule, shared by members and invitations now, and by
organizations in F9, Q18); `src/features/members/model/own-names.ts` (+ test); `src/features/members/index.ts`.

**Key code.**

```ts
// src/shared/lib/text.ts — moved from organizations/model/slug.ts
/** Slug.normalize and Usernames.normalize: trim space separators, lowercase only A–Z. Others stay and fail PATTERN. */
export function trimAndFoldAscii(raw: string): string {
  return raw.replace(EDGE_SPACE_SEPARATORS, '').replace(/[A-Z]/g, (c) => c.toLowerCase());
}
```

```ts
// src/shared/lib/username.ts — ORG-17, backend TRD 12.7 (`Usernames`)
import { trimAndFoldAscii } from './text';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
const USERNAME_PATTERN = /^[a-z0-9]+([._-][a-z0-9]+)*$/;

/** Usernames.normalize. */
export const normalizeUsername = trimAndFoldAscii;

/** The first rule a normalized username breaks, or null. */
export function checkUsername(username: string): 'SIZE' | 'PATTERN' | null {
  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) return 'SIZE';
  return USERNAME_PATTERN.test(username) ? null : 'PATTERN';
}
```

```ts
// src/features/members/model/own-names.ts
import { codePoints, hasLineSeparator, normalizeSingleLine } from '@/shared/lib/text';
import { checkUsername, normalizeUsername } from '@/shared/lib/username';
import { NICKNAME_MIN_VISIBLE, visibleCount } from './member-label';

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 100;

export interface FieldProblem {
  readonly field: string;
  readonly reason: string;
}

/** Text.singleLine; an empty result clears the nickname (ORG-18). */
export function normalizeNickname(raw: string): string {
  return normalizeSingleLine(raw);
}

export function checkNickname(nickname: string): 'SIZE' | 'PATTERN' | 'VISIBLE' | null {
  if (nickname === '') return null; // clears it
  if (hasLineSeparator(nickname)) return 'PATTERN';
  const length = codePoints(nickname); // the server counts code points after NFC
  if (length < NICKNAME_MIN || length > NICKNAME_MAX) return 'SIZE';
  // Q6: a client rule (backend TRD 9.2). The server would store it, but every app shows @username instead.
  return visibleCount(nickname) < NICKNAME_MIN_VISIBLE ? 'VISIBLE' : null;
}

export interface OwnNames {
  readonly username: string;
  readonly nickname: string | null;
}
export interface NamesFormValues {
  readonly username: string;
  readonly nickname: string;
}
/** Only changed fields (omitted fields stay, backend TRD 9.2). `nickname: ''` clears it. */
export interface NamesPatch {
  readonly username?: string;
  readonly nickname?: string;
}

export function toNamesPatch(current: OwnNames, values: NamesFormValues): NamesPatch {
  const username = normalizeUsername(values.username);
  const nickname = normalizeNickname(values.nickname);
  return {
    ...(username !== current.username ? { username } : {}),
    ...(nickname !== (current.nickname ?? '') ? { nickname } : {}),
  };
}

export function checkNames(patch: NamesPatch): FieldProblem[] {
  const problems: FieldProblem[] = [];
  const username = patch.username === undefined ? null : checkUsername(patch.username);
  if (username !== null) problems.push({ field: 'username', reason: username });
  const nickname = patch.nickname === undefined ? null : checkNickname(patch.nickname);
  if (nickname !== null) problems.push({ field: 'nickname', reason: nickname });
  return problems;
}
```

**Tests:** `ORG-17: the username is trimmed and only A–Z are folded` (`'  Sara.K '` → `'sara.k'`, `'\u00A0ines\u00A0'` →
`'ines'`, `'ÉLODIE'` → `'Élodie'` → PATTERN), `ORG-17: username sizes and separators follow backend TRD 12.7` (`'ab'`
SIZE, 33 letters SIZE, `'sara..k'`, `'.sara'`, `'sara-'`, `'sara k'` PATTERN, `'sara_k-2'` valid),
`ORG-18: an empty or blank nickname clears it` (`''`, `'   '`, `'\u3000'`), `ORG-18: nickname length counts code points
after NFC` (`'S'` SIZE, `'e\u0301'` → one code point → SIZE, `'👩‍💻'` three code points → valid, 101 letters SIZE),
`ORG-18: a line separator is refused` (`'ab\u2028cd'`), `Q6: a nickname with fewer than two visible characters is
refused with VISIBLE` (`'A\u200B'`, `'\u200B\u200B'`, `'❤\uFE0F'`), `Q6: SIZE comes before VISIBLE` (`'\u200B'`),
`ORG-17: the patch holds only changed fields`. The slug tests stay green.

**How to check it yourself.** `npx vitest run src/shared/lib/username.test.ts src/features/members/model/own-names.test.ts src/shared/lib/text.test.ts`.

**Common mistakes.** `toLowerCase()` on the whole username (folds `İ` and `É`, which the server refuses: the client would
send a value the person did not type); counting `nickname.length` (UTF-16 units: one emoji is 2).

**Review checklist.** Every rule names its backend source; `VISIBLE` names Q6 and backend TRD 9.2.

#### Step 4.3 — Member queries

**Why.** ORG-07: the list comes in cursor pages, with an optional status filter for Owners and Admins, and every page
updates the people entry (D3).

**Concepts.** D1, D3.

**Files.** `src/features/members/api/queries.ts` (+ test), `src/features/members/index.ts`.

**Key code.**

```ts
// src/features/members/api/queries.ts
const PAGE_SIZE = 50;
const FIRST_PAGE: string | null = null;

/** `{}` means "the server's default" (Members: ACTIVE; Owners and Admins: all statuses). */
export type MemberFilter = Readonly<{ status?: MemberStatus }>;

export function membersQuery(api: LaloApiClient, orgId: string, filter: MemberFilter) {
  return infiniteQueryOptions({
    queryKey: queryKeys.members(orgId, filter),
    queryFn: async ({ pageParam, signal, client }) => {
      const page = await unwrapPage<Member>(
        api.GET('/v1/orgs/{orgId}/members', {
          params: {
            path: { orgId },
            query: {
              limit: PAGE_SIZE,
              ...(pageParam === null ? {} : { cursor: pageParam }),
              ...(filter.status === undefined ? {} : { status: filter.status }),
            },
          },
          signal,
        }),
      );
      writePeople(client, orgId, page.items.map(personOfMember)); // D3
      return page;
    },
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
```

**Tests:** `ORG-07: the status filter goes into the request and into the key`, `ORG-07: every filter is its own list`,
`TRD 8.11: each member page fills the people entry`, `ORG-07: the next page uses nextCursor and the last page has none`.

**How to check it yourself.** `npx vitest run src/features/members/api/queries.test.ts`.

**Common mistakes.** `{ status: undefined }` in one place and `{}` in another (same hash, but confusing; build the filter
in one function, Step 7.2); writing names only from the first page.

**Review checklist.** Key from the factory; `unwrapPage` used; no `useEffect`.

#### Step 4.4 — Member mutations: names, role, remove, leave

**Why.** ORG-08 (role), ORG-09 (remove), ORG-10 (leave), ORG-17/18 (own names). Each mutation applies the right cache rule
(D2) and the write rule of Step 1.3.

**Concepts.** D2, D3, D6, F2 C5, C6.

**Files.** `src/features/members/api/mutations.ts` (+ test), `src/features/members/index.ts`.

**Key code.**

```ts
// src/features/members/api/mutations.ts
type MemberPages = InfiniteData<CursorPage<Member>, string | null>;
const sameUser = (a: string, b: string | undefined) => b !== undefined && a.toLowerCase() === b.toLowerCase();

/** My role may have changed (D6): load the organization detail and the lists again. */
function refreshMyRole(client: QueryClient, orgId: string): void {
  void client.invalidateQueries({ queryKey: queryKeys.org(orgId), exact: true });
  void client.invalidateQueries({ queryKey: queryKeys.me() });
  void client.invalidateQueries({ queryKey: queryKeys.membersAll(orgId) }); // details may appear or go away
}
const onForbidden = (client: QueryClient, orgId: string) => (error: unknown) => {
  if (isApiError(error) && error.is(ErrorCodes.FORBIDDEN)) refreshMyRole(client, orgId);
};

export function useUpdateOwnNamesMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.updateOwnNames(orgId),
    scope: { id: `names:${orgId}` }, // two quick saves run one after another (F2 C5)
    mutationFn: (patch: NamesPatch) =>
      unwrapModel<MemberNames>(api.PATCH('/v1/orgs/{orgId}/members/me', { params: { path: { orgId } }, body: patch })),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (names) => {
      writePeople(queryClient, orgId, [{ ...names, status: 'ACTIVE' }]); // every label of mine updates (D3)
      queryClient.setQueryData<Organization>(queryKeys.org(orgId), (org) =>
        org === undefined ? undefined : { ...org, username: names.username, nickname: names.nickname },
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() }); // memberships carry my names
    },
  });
}

export interface RoleChange {
  readonly userId: string;
  readonly role: OrgRole;
}

export function useChangeRoleMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.changeRole(orgId),
    mutationFn: ({ userId, role }: RoleChange) =>
      unwrapModel<Member>(
        api.PATCH('/v1/orgs/{orgId}/members/{userId}', { params: { path: { orgId, userId } }, body: { role } }),
      ),
    retry: shouldRetryIdempotentWrite, // the same role twice is a no-op (backend TRD 8.8)
    retryDelay: writeRetryDelay,
    onSuccess: (member) => {
      // D2: the answer holds the new state → write it; no list refetch.
      writePeople(queryClient, orgId, [personOfMember(member)]);
      queryClient.setQueriesData<MemberPages>({ queryKey: queryKeys.membersAll(orgId) }, (data) =>
        replaceInPages(data, (item) => sameUser(item.userId, member.userId), member),
      );
      // Q11: the UI never changes my own role, so my role is refreshed only after a 403 (onForbidden).
    },
    onError: onForbidden(queryClient, orgId),
  });
}

export function useRemoveMemberMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const afterRemoval = (userId: string) => {
    markRemoved(queryClient, orgId, userId); // labels elsewhere become "Removed member" (TRD 8.11)
    // D2: 204 has no body and the row moves between filters → invalidate every filter.
    void queryClient.invalidateQueries({ queryKey: queryKeys.membersAll(orgId) });
  };
  return useMutation({
    mutationKey: mutationKeys.removeMember(orgId),
    mutationFn: ({ userId }: { readonly userId: string }) =>
      unwrap(api.DELETE('/v1/orgs/{orgId}/members/{userId}', { params: { path: { orgId, userId } } })),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (_data, { userId }) => {
      afterRemoval(userId);
    },
    onError: (error, { userId }) => {
      // Q2: after a lost 204 the retry finds no active member; someone else may also have removed them.
      if (isApiError(error) && error.is(ErrorCodes.MEMBER_NOT_FOUND)) afterRemoval(userId);
      onForbidden(queryClient, orgId)(error);
    },
  });
}

export function useLeaveOrganizationMutation(orgId: string) {
  const api = useApiClient();
  return useMutation({
    mutationKey: mutationKeys.leaveOrg(orgId),
    mutationFn: () => unwrap(api.POST('/v1/orgs/{orgId}/leave', { params: { path: { orgId } } })),
    retry: false, // Q2: not idempotent; the caller runs the organization exit on success (Step 8.3)
  });
}
```

**Tests** (real `QueryClient`, fake `fetch` through `withQuery()`):
`ORG-17: saving names sends only the changed fields and updates the people entry and the organization detail`,
`ORG-08: a role change writes the returned member into every loaded member list without a refetch`,
`ORG-09: a removal invalidates every member list and marks the person
removed`, `ORG-09: MEMBER_NOT_FOUND counts as already removed`, `D6: a 403 FORBIDDEN refreshes my role`,
`ORG-10: leave is not retried after a network error`.

**How to check it yourself.** `npx vitest run src/features/members/api/mutations.test.ts`. Later (PR 08), in the browser:
change a role and watch DevTools Network — one `PATCH` and **no** `GET …/members`.

**Common mistakes.** `await queryClient.invalidateQueries(...)` inside `onSuccess` (the dialog stays "Saving…" until every
list is refetched, F2 C6); writing an optimistic role into the row (Q15).

**Review checklist.** Each mutation names its write rule (Step 1.3) and its cache rule (D2).

### PR 05 — e2e support for members and invitations (`mf3/pr05`)

#### Step 5.1 — Route sub-paths, and fake members

**Why.** The F3 browser tests need a fake server that follows the backend rules: who sees `details`, the status filter,
the Owner and Admin rules, `LAST_OWNER`, `CANNOT_REMOVE_SELF`, `USERNAME_TAKEN`. First, a bug: `FakeApi.#orgs` reads only
`pathname.split('/')[3]`, so `GET /v1/orgs/{id}/members` returns the organization detail today.

**Concepts.** F2 C16 (`page.route()`, the fake **is** the server). The fakes follow backend TRD 8.8, 9.2 and 9.5 exactly,
so a UI that passes against them is right against the backend (TRD 1.3).

**Files.** `e2e/support/fake-api.ts`, `e2e/support/fake-members.ts` (new), `e2e/support/people.ts` (new).

**Key code.**

```ts
// e2e/support/people.ts — the fake Acme Design follows the seed (section 2.5)
export type MemberStatus = 'ACTIVE' | 'LEFT' | 'REMOVED';
export interface FakeMember {
  userId: string; username: string; nickname: string | null; role: Role; status: MemberStatus;
  email: string; joinedAt: string; endedAt: string | null;
}
export const ME_ID = '00000000-0000-4000-8000-100000000004'; // the FakeApi profile (Mehmet)
export function acmeMembers(myRole: Role): FakeMember[] {
  const member = (n: number, username: string, nickname: string | null, role: Role, status: MemberStatus = 'ACTIVE'): FakeMember => ({
    userId: `00000000-0000-4000-8000-10000000000${String(n)}`, username, nickname, role, status,
    email: `${username}@acme.test`, joinedAt: `2026-12-0${String(n)}T09:00:00Z`,
    endedAt: status === 'ACTIVE' ? null : '2026-12-10T09:00:00Z',
  });
  return [
    member(1, 'olivia', 'Olivia', 'OWNER'),
    member(2, 'ahmed', 'احمد', 'ADMIN'),
    member(3, 'sara', 'Sara', 'MEMBER'),
    member(4, 'mehmet', null, myRole), // me
    member(5, 'ines', null, 'MEMBER', 'LEFT'),
  ];
}
```

```ts
// e2e/support/fake-api.ts — route by the whole path
async #orgs(route: Route): Promise<void> {
  const url = new URL(route.request().url());
  const [, , , orgId, ...rest] = url.pathname.split('/'); // '', 'v1', 'orgs', id, …rest
  if (orgId === undefined) { /* list and create, unchanged */ }
  if (this.removedFrom.has(orgId)) return this.#problem(route, { status: 403, code: 'NOT_A_MEMBER' });
  const org = this.orgs.find((candidate) => candidate.id === orgId);
  if (org === undefined) return this.#problem(route, { status: 404, code: 'ORGANIZATION_NOT_FOUND' });
  if (rest.length === 0) { /* GET and PATCH detail, unchanged */ }
  if (rest[0] === 'members' || rest[0] === 'leave') return this.members.handle(route, org, rest);
  if (rest[0] === 'invitations') return this.invitations.handle(route, org, rest);
  return route.fallback();
}
```

```ts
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
```

The class also serves: `GET …/members` (sorted by `userId`, cursor = index, `pageSize`; for a Member caller only ACTIVE
rows and no `details`, and `status=LEFT|REMOVED` → 403 FORBIDDEN; for Owner and Admin all statuses by default),
`PATCH …/members/me` (the server's checks only: SIZE and PATTERN, never the client-only `VISIBLE` rule of Q6;
`takenUsernames` → 409 `USERNAME_TAKEN`; `''` clears the nickname),
`PATCH …/members/{id}` (Owner only, 404 for an inactive target, `LAST_OWNER` for the last Owner, returns the member with
`details`), `POST …/leave` (`LAST_OWNER`; on success the organization joins `removedFrom`, so later requests get
`403 NOT_A_MEMBER` like the backend). Every request is recorded (`requests: { method, path, body }[]`) for assertions.
Switches for tests: `forbidNext` (answer the next write with 403 and change my role to MEMBER, D6), `problemNext`
(answer the next member write with the given problem, for refusals the UI cannot cause, such as `LAST_OWNER` on a role
change, Q11),
`changeNicknameOf(userId, nickname)` (server-side change that only a later response reveals, ORG-19).

**Tests.** The fakes are exercised by the specs of PRs 06–08.

**How to check it yourself.** `npm run test:e2e` stays green (F2 specs). A small sanity spec is not needed; PR 06 is the
first user.

**Common mistakes.** A fake that is more forgiving than the backend (for example no `LAST_OWNER`): the UI then never
shows the error path; sharing fake state between tests (create a new `FakeApi` per test).

**Review checklist.** Each rule names its backend source in a comment.

#### Step 5.2 — Fake invitations and the token routes

**Why.** The invitation tests need: per-address results, idempotency (same key → replay, another body → 422), a lost
response, the resend cooldown and send limit, revoke, and the two public token routes with every error code.

**Concepts.** F2 C16; backend TRD 9.1 (replay), 9.6 (limits).

**Files.** `e2e/support/fake-invitations.ts` (new), `e2e/support/fake-api.ts` (install the token routes).

**Key code.**

```ts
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
  if (role === 'ADMIN' && this.#myRole(org) !== 'OWNER') return problem(route, 403, 'FORBIDDEN');
  const items = emails.map((email) => {
    if (this.members.activeEmails().has(email)) return { email, result: 'ALREADY_MEMBER', invitationId: null, expiresAt: null };
    const pending = this.list.find((i) => i.email === email && i.status === 'PENDING');
    if (pending) return { email, result: 'ALREADY_INVITED', invitationId: pending.id, expiresAt: pending.expiresAt };
    const created = this.#create(email, role);
    return { email, result: 'INVITED', invitationId: created.id, expiresAt: created.expiresAt };
  });
  const response = { role, items };
  this.#stored.set(key, { body: raw, response });
  if (this.loseNextInviteResponse) { this.loseNextInviteResponse = false; return route.abort('connectionreset'); }
  return route.fulfill({ json: response });
}
```

Also: `GET …/invitations` (newest first, `status` filter), `POST …/{id}/resend` (`resendRetryAfterSeconds` → 429 with
`Retry-After`; `sendCount >= 5` → 409 `INVITATION_SEND_LIMIT`, checked first; not PENDING → 409 `INVITATION_NOT_PENDING`;
replay by key as above; `resendKeys` records each key), `DELETE …/{id}` (PENDING → REVOKED, REVOKED and EXPIRED → 204
unchanged, ACCEPTED → 409). Token routes: `TOKEN` (a valid 43-character constant), `previewProblem` and `acceptProblem`
switches (`{ status, code, field? }`), `takenUsernames`; preview records whether an `Authorization` header came; a
successful accept adds the organization to `FakeApi.orgs` (with the role, `username` and `nickname`) and returns its
detail.

**Tests.** Exercised by PRs 10 and 11.

**How to check it yourself.** `npm run test:e2e` stays green.

**Common mistakes.** A replay that creates new invitations (the backend never does); a preview fake that accepts a
bearer token without recording it (the ORG-06 test must see that none came).

**Review checklist.** The fake never logs the token.

#### Step 5.3 — Fixtures: open the app as a role

**Why.** Most F3 specs start "as an Owner (Admin, Member), open page X". One helper keeps them short.

**Files.** `e2e/support/auth-flow.ts`, `e2e/support/fake-api.ts` (`setMyRole(orgId, role)`: changes the organization
detail, `me.memberships` and my row in the fake member list together).

**Key code.**

```ts
// e2e/support/auth-flow.ts — addition
/** Sign in with the fakes, as `role` in Acme Design, and open `path` (for example '/members'). */
export async function openAcmeAs(page: Page, api: FakeApi, t: Translate, role: Role, path = ''): Promise<void> {
  api.setMyRole(ACME.id, role); // the detail, me.memberships and the member list agree
  await signIn(page, t);
  await page.goto(`/o/${ACME.id}${path}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
```

**Tests.** None of its own.

**How to check it yourself.** Used from PR 06 on.

**Common mistakes.** Navigating with `page.goto` before the sign-in finished (the start redirect then wins).

**Review checklist.** The helper waits for a visible result, never for a timeout.

### PR 06 — My own names: sidebar and dialog (`mf3/pr06`)

#### Step 6.1 — The sidebar user area shows my label

**Why.** ORG-19: inside an organization nobody is named by profile names, me included. Today `UserMenu` shows
`me.displayName`.

**Concepts.** D3, D8.

**Files.** `src/app/shell/UserMenu.tsx`, `src/app/routes/OrgLayout.tsx` (passes the organization), `en.json`
(`names.open`).

**Key code.**

```tsx
// src/app/shell/UserMenu.tsx
export function UserMenu({ org }: { readonly org: Organization }) {
  const { t } = useTranslation();
  const me = useQuery(meQuery(useApiClient())).data;
  const [namesOpen, setNamesOpen] = useState(false);
  const fallback: PersonName | undefined =
    me === undefined ? undefined : { userId: me.userId, username: org.username, nickname: org.nickname, status: 'ACTIVE' };
  const own = usePerson(org.id, me?.userId ?? '', fallback); // the people entry first (D3), then the detail
  if (me === undefined || own === undefined) return null;
  return (
    <div className="mt-auto flex items-center gap-3 border-t border-sidebar-line px-4 py-3">
      <Avatar id={me.userId} name={initialSource(memberLabel(own))} />
      <div className="min-w-0 flex-1">
        <span className="block truncate">
          <MemberName person={own} />
        </span>
        <button type="button" className="text-sm underline" onClick={() => { setNamesOpen(true); }}>
          {t('names.open')}
        </button>
        {' · '}
        <Link className="text-sm underline" to="/settings/profile">{t('shell.profile')}</Link>
      </div>
      <SignOutButton />
      <OwnNamesDialog orgId={org.id} orgName={org.name} current={own} open={namesOpen} onClose={() => { setNamesOpen(false); }} />
    </div>
  );
}
```

**Tests.** Covered by `names.spec.ts` (Step 6.3).

**How to check it yourself.** In `npm run dev` sign in as Ahmed: the sidebar shows **احمد** (right to left), not
"Ahmed Local". As Mehmet: **@mehmet**. Elements panel: `<span dir="auto">احمد</span>`, `<span dir="ltr">@mehmet</span>`.

**Common mistakes.** Reading the label from `me.memberships` (it is refreshed less often than the people entry).

**Review checklist.** No `displayName` or `fullName` left in `app/shell` or `app/routes/Org*`.

#### Step 6.2 — The "Your names in this organization" dialog

**Why.** ORG-17 and ORG-18: a member changes their own username and nickname per organization. The checks of Step 4.2
run before sending; `USERNAME_TAKEN` lands on the field.

**Concepts.** D4, D8, F2 C8 (controlled form, field errors), F2 C12 (focus the first wrong field).

**Files.** `src/features/members/ui/OwnNamesDialog.tsx` (+ test), `src/features/members/index.ts`, `en.json` (`names.*`).

**Key code.**

```tsx
// src/features/members/ui/OwnNamesDialog.tsx
export function OwnNamesDialog(props: {
  readonly orgId: string;
  readonly orgName: string;
  readonly current: PersonName; // my newest names (usePerson)
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useUpdateOwnNamesMutation(props.orgId);
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      busy={save.isPending}
      title={<Trans i18nKey="names.title" values={{ org: props.orgName }} components={{ name: <bdi /> }} />}
    >
      <OwnNamesForm {...props} save={save} />
    </Dialog>
  );
}

function OwnNamesForm({ current, onClose, save }: …) {
  const { t } = useTranslation();
  // Starts from my names ONCE: the dialog renders this only while open (D4).
  const [values, setValues] = useState({ username: current.username ?? '', nickname: current.nickname ?? '' });
  const { formRef, errors, show } = useFieldErrors();
  const own: OwnNames = { username: current.username ?? '', nickname: current.nickname };
  const preview: PersonName = { ...current, username: normalizeUsername(values.username), nickname: normalizeNickname(values.nickname) || null };

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    const patch = toNamesPatch(own, values);
    if (Object.keys(patch).length === 0) { onClose(); return; } // nothing changed: no request
    const problems = checkNames(patch);
    show(problems); // focuses the first wrong field
    if (problems.length > 0) return;
    save.mutate(patch, {
      onSuccess: () => { notify({ kind: 'success', key: 'names.saved' }); onClose(); },
      onError: (error) => { show(serverFieldProblems(error, { USERNAME_TAKEN: 'username' })); },
    });
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField name="username" label={t('names.username')} dir="ltr" autoComplete="off" spellCheck={false}
        hint={t('names.usernameHint')} value={values.username} error={errors.username && t(errors.username)}
        onChange={(event) => { setValues({ ...values, username: event.target.value }); }} />
      <TextField name="nickname" label={t('names.nickname')} dir="auto"
        hint={t('names.nicknameHint')} value={values.nickname} error={errors.nickname && t(errors.nickname)}
        onChange={(event) => { setValues({ ...values, nickname: event.target.value }); }} />
      <p className="text-sm text-ink-muted">
        {t('names.preview')} <MemberName person={preview} /> {/* @username while the nickname has < 2 visible characters (Q6) */}
      </p>
      {save.isError && Object.keys(errors).length === 0 && <p role="alert" className="text-danger">{t(errorKey(save.error))}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} disabled={save.isPending}>{t('common.cancel')}</button>
        <button type="submit" disabled={save.isPending}>{save.isPending ? t('names.saving') : t('names.save')}</button>
      </div>
    </form>
  );
}
```

Texts (`en.json`): `names.open` "Your names", `names.title` "Your names in <name>{{org}}</name>", `names.username`
"Username", `names.usernameHint` "3 to 32 lowercase English letters and digits. Use a dot, hyphen or underscore only
between them.", `names.nickname` "Nickname (optional)", `names.nicknameHint` "2 to 100 characters in any language, at least
2 of them visible. Leave it empty to show your username.", `names.preview` "Others see you as:", `names.save` "Save", `names.saving` "Saving…",
`names.saved` "Your names are saved.".

**Tests** (`OwnNamesDialog.test.tsx`): `ORG-17: a wrong username shows the field error and sends nothing`,
`ORG-17: USERNAME_TAKEN shows on the username field`, `ORG-18: an emptied nickname sends nickname ""`,
`ORG-17: an unchanged form closes without a request`, `Q6: a nickname with fewer than two visible characters shows the
VISIBLE text and sends nothing`, `Q6: the preview shows @username while the nickname has fewer than two visible
characters`.

**How to check it yourself.** As Mehmet in `npm run dev`: Your names → type `Sara` as username → Save → "This username
is already in use." under the field (Network: one `PATCH … 409`). Type a Persian nickname → the preview turns right to
left → Save → the sidebar shows it. Empty the nickname → Save → `@mehmet` again; Network shows `{"nickname":""}`.

**Common mistakes.** Sending `nickname: null` to clear it (the server ignores `null`, backend TRD 9.2); initializing the
form from props in an effect (it resets while the person types).

**Review checklist.** `dir="ltr"` on the username input, `dir="auto"` on the nickname input (TRD 8.4).

#### Step 6.3 — End-to-end: ORG-17, ORG-18, ORG-19 for my own names

**Why.** The deliverable proves the name rules in a real browser, including direction.

**Concepts.** F2 C11 (`:dir()` checks), D8.

**Files.** `e2e/members/names.spec.ts`.

**Key code.**

```ts
test('ORG-19: the sidebar shows the nickname, else @username, never the profile names', async ({ page, context, t, expectNoA11yViolations }) => {
  const api = new FakeApi();
  api.profile.displayName = 'Display Only Name';
  api.profile.fullName = 'Full Only Name';
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  const sidebar = page.getByRole('navigation', { name: t('shell.navigation') });
  await expect(sidebar.getByText('@mehmet')).toBeVisible();
  for (const path of ['', '/settings', '/members']) {
    await page.goto(`/o/${ACME.id}${path}`);
    await expect(page.locator('body')).not.toContainText('Display Only Name');
    await expect(page.locator('body')).not.toContainText('Full Only Name');
  }
  await expectNoA11yViolations(page);
});

test('ORG-18: a Persian nickname keeps its own direction; clearing it shows @username again', async ({ page, context, t }) => {
  // … open "Your names", fill 'مهمت', Save
  const label = page.getByRole('navigation', { name: t('shell.navigation') }).getByText('مهمت');
  expect(await label.evaluate((el) => el.matches(':dir(rtl)'))).toBe(true);
  // … open again, clear the nickname, Save
  expect(api.members.requests.at(-1)?.body).toEqual({ nickname: '' });
  await expect(page.getByRole('navigation', { name: t('shell.navigation') }).getByText('@mehmet')).toBeVisible();
});
```

**Tests:** the two above, plus `ORG-17: changes my username` (body exactly `{ "username": "mehmet.k" }`, the sidebar
shows `@mehmet.k`), `ORG-17: USERNAME_TAKEN shows on the username field`, `ORG-17: the client checks match backend TRD
12.7` (`Me` → the SIZE text; `me..k` → the PATTERN text; no `PATCH` request at all), `Q6: a nickname of one letter and a
zero-width space is refused before sending` (the VISIBLE text; no `PATCH`), axe with the dialog open and with a field
error.

**How to check it yourself.** `npm run test:e2e -- e2e/members/names.spec.ts`.

**Common mistakes.** Checking direction with `getAttribute('dir')` only (that proves the attribute, not the result;
`:dir(rtl)` proves what the browser computed).

**Review checklist.** Every test name starts with its requirement ID; no hard-coded English strings (use `t()`).

#### Step 6.4 — Moved to F9 (Q18 = B)

The optional "Your username" field on "Create organization" (ORG-01, ORG-17, PRD flow F1 step 7) is part of milestone
F9 (see the guide, F9 scope). It reuses `normalizeUsername()` and `checkUsername()` from `shared/lib/username.ts`
(Step 4.2), so F3 already builds the rule. Until F9 the server chooses the creator's username, and the creator can
change it in "Your names" (Step 6.2).

### PR 07 — Member list (`mf3/pr07`)

#### Step 7.1 — Route, navigation and the page

**Why.** ORG-07: everyone reads the member list at `/o/:orgId/members` (TRD 8.1). Owners and Admins also get an
Invitations link (PR 10 adds the page).

**Concepts.** F2 C7 (nested and lazy routes), D6.

**Files.** `src/app/router.tsx`, `src/app/shell/OrgNav.tsx`, `src/app/routes/OrgLayout.tsx` (passes the role),
`src/app/routes/MembersPage.tsx`, `src/shared/ui/PaneHeader.tsx` (optional `headingRef`), `en.json` (`shell.members`,
`shell.invitations`, `members.title`).

**Key code.**

```tsx
// src/app/router.tsx — inside o/:orgId
{ path: 'members', lazy: async () => ({ Component: (await import('./routes/MembersPage')).MembersPage }) },

// src/app/shell/OrgNav.tsx
export function OrgNav({ orgId, role }: { readonly orgId: string; readonly role: OrgRole }) {
  const { t } = useTranslation();
  const links = [
    { to: `/o/${orgId}/members`, label: t('shell.members') },
    ...(can(role, 'invitations.manage') ? [{ to: `/o/${orgId}/invitations`, label: t('shell.invitations') }] : []),
    { to: `/o/${orgId}/settings`, label: t('shell.settings') },
  ];
  return <ul className="flex flex-col gap-1 p-2">{links.map((link) => <li key={link.to}><NavLink to={link.to} className="…">{link.label}</NavLink></li>)}</ul>;
}

// src/app/routes/MembersPage.tsx
export function MembersPage() {
  const { orgId = '' } = useParams();
  const { t } = useTranslation();
  const api = useApiClient();
  const org = useQuery(orgQuery(api, orgId)).data; // loaded by OrgLayout
  const me = useQuery(meQuery(api)).data; // loaded by SignedInGate
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <PaneHeader title={t('members.title')} back={{ to: `/o/${orgId}`, label: t('shell.back') }} headingRef={heading} />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {org && me && <MemberList orgId={orgId} orgName={org.name} viewer={{ userId: me.userId, role: org.role, timeZone: me.timeZone }} fallbackFocus={heading} />}
      </div>
    </>
  );
}
```

`PaneHeader` gets an optional `headingRef` (the fallback focus target after a removal, D4).

**Tests.** Covered by Step 7.3.

**How to check it yourself.** As Mehmet the sidebar shows Members and Settings; as Ahmed also Invitations. On a phone
width (DevTools device toolbar, 390 × 844) Members opens as a child page with Back.

**Common mistakes.** Fetching the organization again in the page (it is cached by `OrgLayout`; `useQuery` reads it).

**Review checklist.** The new route is `lazy` (bundle budget).

#### Step 7.2 — `MemberList` and `MemberRow`

**Why.** ORG-07 and ORG-19: pages of members, the label from the people entry, details for Owners and Admins only, a
status filter for them, and row buttons by role. TRD 8.7: rows are `memo` components with stable props.

**Concepts.** D1, D3, D6, D10, D11.

**Files.** `src/features/members/model/member-actions.ts` (+ test), `src/features/members/model/member-filter.ts`
(+ test), `src/features/members/ui/MemberList.tsx`, `src/features/members/ui/MemberRow.tsx` (+ test),
`src/features/members/index.ts`, `en.json` (`members.*`).

**Key code.**

```ts
// src/features/members/model/member-filter.ts — the URL value → the query filter (D11, Q10)
export type StatusChoice = 'ACTIVE' | 'LEFT' | 'REMOVED' | 'ALL';
const CHOICES: readonly StatusChoice[] = ['ACTIVE', 'LEFT', 'REMOVED', 'ALL'];

/** Members cannot filter (the server would answer 403): always the server default. Others: ACTIVE by default. */
export function statusChoice(param: string | null, canFilter: boolean): StatusChoice | null {
  if (!canFilter) return null;
  return CHOICES.find((choice) => choice === param) ?? 'ACTIVE';
}
export function memberFilter(choice: StatusChoice | null): MemberFilter {
  return choice === null || choice === 'ALL' ? {} : { status: choice };
}
```

```ts
// src/features/members/model/member-actions.ts — which buttons a row shows (a hint, D6)
export interface RowActions {
  readonly isSelf: boolean;
  readonly canChangeRole: boolean;
  readonly canRemove: boolean;
}
export function rowActions(viewer: { readonly userId: string; readonly role: OrgRole }, member: Member): RowActions {
  const isSelf = member.userId.toLowerCase() === viewer.userId.toLowerCase();
  const details = member.details;
  if (details === undefined || details.status !== 'ACTIVE') return { isSelf, canChangeRole: false, canRemove: false };
  return {
    isSelf,
    canChangeRole: !isSelf && can(viewer.role, 'members.changeRole'), // never on my own row (Q11)
    canRemove: !isSelf && can(viewer.role, removeAction(details.role)), // self: use Leave (CANNOT_REMOVE_SELF)
  };
}
```

```tsx
// src/features/members/ui/MemberList.tsx
export function MemberList({ orgId, orgName, viewer, fallbackFocus }: MemberListProps) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const choice = statusChoice(params.get('status'), can(viewer.role, 'members.readDetails'));
  const members = useInfiniteQuery(membersQuery(useApiClient(), orgId, memberFilter(choice)));
  const formatDate = useMemo(() => createDateFormatter(viewer.timeZone), [viewer.timeZone]);
  const [open, setOpen] = useState<{ readonly kind: 'names' | 'role' | 'remove'; readonly userId: string } | null>(null);
  // One stable handler for all rows (TRD 8.7, D10): the row says who and what in data-* attributes.
  const onAction = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const { action, userId } = event.currentTarget.dataset;
    if ((action === 'names' || action === 'role' || action === 'remove') && userId !== undefined) setOpen({ kind: action, userId });
  }, []);

  if (members.isPending) return <p aria-busy="true">{t('members.loading')}</p>;
  if (members.isError) return <InlineError error={members.error} onRetry={() => { void members.refetch(); }} />;
  const items = members.data.pages.flatMap((page) => page.items);
  return (
    <div className="flex flex-col gap-3">
      {choice !== null && (
        <SelectField label={t('members.show')} value={choice}
          options={(['ACTIVE', 'LEFT', 'REMOVED', 'ALL'] as const).map((value) => ({ value, label: t(`members.filter.${value}`) }))}
          onChange={(event) => { setParams({ status: event.target.value }, { replace: true }); }} />
      )}
      {items.length === 0 ? <p>{t('members.empty')}</p> : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {items.map((member) => {
            const actions = rowActions(viewer, member);
            return <MemberRow key={member.userId} orgId={orgId} member={member} isSelf={actions.isSelf}
              canChangeRole={actions.canChangeRole} canRemove={actions.canRemove} formatDate={formatDate} onAction={onAction} />;
          })}
        </ul>
      )}
      {members.hasNextPage && (
        <button type="button" disabled={members.isFetchingNextPage} onClick={() => { void members.fetchNextPage(); }} className="self-start …">
          {members.isFetchingNextPage ? t('members.loadingMore') : t('members.showMore')}
        </button>
      )}
      {/* This step: OwnNamesDialog for 'names' (Step 6.2). PR 08 adds ChangeRoleDialog and RemoveMemberDialog,
          each given `fallbackFocus`, for the member whose ID is in `open`. */}
    </div>
  );
}
```

```tsx
// src/features/members/ui/MemberRow.tsx — memo, primitive or cached props only (TRD 8.7)
export const MemberRow = memo(function MemberRow(props: MemberRowProps) {
  const { t } = useTranslation();
  const { member, orgId } = props;
  const details = member.details;
  const gone = details !== undefined && details.status !== 'ACTIVE';
  const newest = usePerson(orgId, member.userId, personOfMember(member));
  // Q7: Owners and Admins see who left by their names (from the row) with the status; everyone else is ACTIVE.
  const person: PersonName = gone || newest === undefined ? { ...personOfMember(member), status: 'ACTIVE' } : newest;
  const label = memberLabel(person);
  const name = labelText(label) ?? '';
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Avatar id={member.userId} name={initialSource(label)} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-medium">
          <MemberName person={person} />
          {props.isSelf && <span className="text-sm text-ink-muted">{t('members.you')}</span>}
        </p>
        <p className="text-sm text-ink-muted">
          {label.kind === 'nickname' && <span dir="ltr">@{person.username}</span>}
          {details !== undefined && (
            <>
              {' · '}<span dir="ltr">{details.email}</span>
              {' · '}{t('members.joined', { date: props.formatDate(details.joinedAt) })}
              {gone && details.endedAt !== null && <>{' · '}{t(`members.ended.${details.status}`, { date: props.formatDate(details.endedAt) })}</>}
            </>
          )}
        </p>
      </div>
      {details !== undefined && <span className="text-sm">{t(`roles.${details.role}`)}</span>}
      {props.isSelf && (
        <button type="button" data-action="names" data-user-id={member.userId} onClick={props.onAction}>{t('members.editOwnNames')}</button>
      )}
      {props.canChangeRole && (
        <button type="button" data-action="role" data-user-id={member.userId} onClick={props.onAction}
          aria-label={t('members.changeRoleOf', { name })}>{t('members.changeRole')}</button>
      )}
      {props.canRemove && (
        <button type="button" data-action="remove" data-user-id={member.userId} onClick={props.onAction}
          aria-label={t('members.removeOf', { name })}>{t('members.remove')}</button>
      )}
    </li>
  );
});
```

Texts: `members.title` "Members", `members.show` "Show", `members.filter.ACTIVE|LEFT|REMOVED|ALL` "Active members", "People
who left", "Removed people", "Everyone", `members.empty` "Nobody matches this filter.", `members.you` "(you)",
`members.joined` "Joined {{date}}", `members.ended.LEFT` "Left {{date}}", `members.ended.REMOVED` "Removed {{date}}",
`members.changeRole` "Change role", `members.changeRoleOf` "Change the role of {{name}}", `members.remove` "Remove",
`members.removeOf` "Remove {{name}}", `members.editOwnNames` "Edit your names", `members.showMore`, `members.loading`,
`members.loadingMore`.

**Tests:** `member-actions.test.ts` — `PRD 8: an Admin sees Remove only on Member rows`, `PRD 8: only an Owner sees
Change role`, `Q11: an Owner sees no Change role on their own row`, `ORG-10: nobody sees Remove on their own row`, `ORG-07: rows of people who left have no buttons`;
`member-filter.test.ts` — `ORG-07: a Member never gets a status filter`, `D11: an unknown value falls back to Active`;
`MemberRow.test.tsx` — `ORG-07: a row without details shows no email, role or date`, `TRD 8.7: the row does not
re-render when another person's names change`.

**How to check it yourself.** As Olivia: Members shows five rows with emails and roles; Show → "People who left" changes
the URL to `?status=LEFT`, Back returns to "Active". Query Devtools: one `["org", id, "members", { … }]` entry per filter.
React DevTools → Profiler: record, change Sara's nickname through Your names (as Sara in another browser) and reload the
list: only Sara's row re-renders. As Mehmet: no emails, no Show select; Network: `GET …/members?limit=50` without
`status`.

**Common mistakes.** An inline arrow `onClick={() => open(member)}` per row (a new function every render defeats `memo`);
computing `rowActions` inside the row from a new `viewer` object (pass booleans); rendering `details.email` without
`dir="ltr"` (an address next to a Persian nickname can reorder).

**Review checklist.** No profile names; `MemberRow` props are primitives, cached objects or stable functions.

#### Step 7.3 — End-to-end: ORG-07 and the names in the list

**Why.** The deliverable: Owners and Admins see details; a Member never sees email addresses or status filters; names
follow TRD 8.11 with their own direction.

**Files.** `e2e/members/members.spec.ts`.

**Key code.**

```ts
test('ORG-07: a Member never sees email addresses or status filters', async ({ page, context, t, expectNoA11yViolations }) => {
  const api = new FakeApi();
  await api.install(context);
  const memberRequests: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/members')) memberRequests.push(request.url()); });
  await openAcmeAs(page, api, t, 'MEMBER', '/members');
  await expect(page.getByRole('listitem')).toHaveCount(4); // active people only
  await expect(page.locator('main')).not.toContainText('@acme.test');
  await expect(page.getByRole('combobox', { name: t('members.show') })).toHaveCount(0);
  await expect(page.getByRole('button', { name: t('members.remove') })).toHaveCount(0);
  expect(memberRequests.every((url) => !new URL(url).searchParams.has('status'))).toBe(true);
  await expectNoA11yViolations(page);
});
```

**Tests:** the one above, `ORG-07: an Owner sees role, status, join date and email`, `ORG-07: Show more loads the next
page` (`api.members.pageSize = 2`), `ORG-07: the filter lists people who left, with names and the end date` (Q7; URL
`?status=LEFT`; Back restores Active), `ORG-19: احمد is right to left and @mehmet left to right in the list`
(`:dir(rtl)`, `:dir(ltr)`), `ORG-19: a later response with a new nickname replaces Sara's label at once` (as Owner, the
Active list shows "Sara"; `api.members.changeNicknameOf(sara, 'Sara K')` changes it on the server only; choosing
"Everyone" loads a new list whose response carries "Sara K"; choosing "Active" again shows the **cached** Active page —
no new request — and Sara's row now says "Sara K", because rows read the people entry, not their page). PR 08 adds the
same check through a role change response.

**How to check it yourself.** `npm run test:e2e -- e2e/members/members.spec.ts`.

**Common mistakes.** `not.toContainText('@')` (the `@username` labels contain `@`; check for the email domain).

**Review checklist.** axe after each new state (filter changed, Show more).

### PR 08 — Role change, remove, leave (`mf3/pr08`)

#### Step 8.1 — `ChangeRoleDialog`

**Why.** ORG-08: an Owner sets Member, Admin or Owner for another member, never for themselves (Q11). A refusal such
as `LAST_OWNER` (possible after a change in another tab) must keep the role and explain why.

**Concepts.** D2 (write the answer), D4, D6. **Radio groups**: a `fieldset` with a `legend` and one `input type="radio"`
per choice is the accessible way to pick one of a few options; arrow keys move between them.

**Files.** `src/shared/ui/form-fields.tsx` (+ `RadioGroupField`), `src/features/members/ui/ChangeRoleDialog.tsx`
(+ test), `src/features/members/ui/MemberList.tsx` (opens it), `en.json` (`members.role*`).

**Key code.**

```tsx
// src/features/members/ui/ChangeRoleDialog.tsx
export function ChangeRoleDialog(props: {
  readonly orgId: string; readonly member: Member & { details: MemberDetails }; // never my own row (Q11)
  readonly open: boolean; readonly onClose: () => void; readonly fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const change = useChangeRoleMutation(props.orgId);
  const name = useLabelString(usePerson(props.orgId, props.member.userId, personOfMember(props.member)));
  return (
    <Dialog open={props.open} onClose={props.onClose} busy={change.isPending} fallbackFocus={props.fallbackFocus}
      title={<Trans i18nKey="members.roleTitle" values={{ name }} components={{ name: <bdi /> }} />}>
      <RoleForm {...props} change={change} name={name} />
    </Dialog>
  );
}

function RoleForm({ member, onClose, change, name }: …) {
  const { t } = useTranslation();
  const [role, setRole] = useState<OrgRole>(member.details.role);
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (change.isPending) return;
    if (role === member.details.role) { onClose(); return; }
    change.mutate({ userId: member.userId, role }, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'members.roleChanged', values: { name, role: t(`roles.${role}`) } });
        onClose();
      },
    });
  }
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <RadioGroupField legend={t('members.roleLegend')} name="role" value={role}
        options={(['MEMBER', 'ADMIN', 'OWNER'] as const).map((value) => ({ value, label: t(`roles.${value}`), hint: t(`members.roleHint.${value}`) }))}
        onChange={(value) => { setRole(value); }} />
      {change.isError && <p role="alert" className="text-danger">{t(errorKey(change.error))}</p>} {/* LAST_OWNER, FORBIDDEN … */}
      <div className="flex justify-end gap-3">…Cancel… <button type="submit">{change.isPending ? t('members.roleSaving') : t('members.roleSave')}</button></div>
    </form>
  );
}
```

Texts: `members.roleTitle` "Change the role of <name>{{name}}</name>", `members.roleLegend` "Role", `members.roleHint.OWNER`
"Can do everything, including changing roles and the short name.", `…ADMIN` "Can invite and remove Members and edit the
organization.", `…MEMBER` "Can chat and see the member list.", `members.roleSave` "Save role", `members.roleChanged` "<name>{{name}}</name> is now {{role}}.".

**Tests:** `ORG-08: saving sends only the role and closes`, `ORG-08: LAST_OWNER is shown and the dialog stays open`,
`ORG-08: an unchanged role closes without a request`.

**How to check it yourself.** As Olivia: Members → Change role on Ahmed → Member → Save. Network: one `PATCH` with
`{"role":"MEMBER"}` and **no** `GET …/members` afterwards (D2). Your own row has no Change role button (Q11).

**Common mistakes.** Updating the row before the answer (optimistic, Q15); a `<select>` that saves on change (one wrong
arrow key changes a role).

**Review checklist.** Only Owners can open it, never on their own row (`rowActions`, Q11); the server answer is the only
source of the new role.

#### Step 8.2 — Remove a member

**Why.** ORG-09: Owners and Admins remove Members after a confirmation; only Owners remove Admins and Owners. The removed
row disappears from the Active list; focus must not fall to `<body>`.

**Concepts.** D2 (invalidate after a 204), D4 (fallback focus), D8 (`<bdi>` in the sentence), D10.

**Files.** `src/features/members/ui/RemoveMemberDialog.tsx` (+ test), `MemberList.tsx` (opens it), `en.json`.

**Key code.**

```tsx
// src/features/members/ui/RemoveMemberDialog.tsx
export function RemoveMemberDialog({ orgId, orgName, member, open, onClose, fallbackFocus }: Props) {
  const { t } = useTranslation();
  const remove = useRemoveMemberMutation(orgId);
  const name = useLabelString(usePerson(orgId, member.userId, personOfMember(member)));
  const error = remove.isError && !(isApiError(remove.error) && remove.error.is(ErrorCodes.MEMBER_NOT_FOUND))
    ? t(errorKey(remove.error)) : undefined;
  return (
    <ConfirmDialog open={open} onClose={onClose} pending={remove.isPending} error={error} fallbackFocus={fallbackFocus}
      title={<Trans i18nKey="members.removeTitle" values={{ name, org: orgName }} components={{ name: <bdi />, org: <bdi /> }} />}
      confirmLabel={t('members.removeConfirm')} pendingLabel={t('members.removing')}
      onConfirm={() => {
        remove.mutate({ userId: member.userId }, {
          onSuccess: () => { notify({ kind: 'success', key: 'members.removed', values: { name } }); onClose(); },
          onError: (failure) => {
            if (isApiError(failure) && failure.is(ErrorCodes.MEMBER_NOT_FOUND)) { // Q2: already gone
              notify({ kind: 'info', key: 'members.alreadyGone', values: { name } });
              onClose();
            }
          },
        });
      }}>
      {t('members.removeBody')}
    </ConfirmDialog>
  );
}
```

Texts: `members.removeTitle` "Remove <name>{{name}}</name> from <org>{{org}}</org>?", `members.removeBody` "They lose
access at once and leave all groups of this organization. Their old messages stay, shown as Removed member.",
`members.removeConfirm` "Remove", `members.removing` "Removing…", `members.removed` "<name>{{name}}</name> was removed.",
`members.alreadyGone` "<name>{{name}}</name> is no longer a member.".

**Tests:** `ORG-09: Cancel has focus first and Remove sends DELETE`, `ORG-09: MEMBER_NOT_FOUND closes with a notice`,
`ORG-09: FORBIDDEN stays open with its text`, `ORG-18: the name sits in <bdi> in the question`.

**How to check it yourself.** As Ahmed: Members → Remove on Mehmet → Cancel is focused → Remove. Network: one `DELETE`
(204) and then `GET …/members` (D2: invalidation). The row is gone, focus is on the "Members" heading, a notice says
"@mehmet was removed." Undo locally with `make seed`.

**Common mistakes.** Closing the dialog before the request ends (the error has nowhere to show); no fallback focus (after
the row disappears, the next Tab starts at the top of the page).

**Review checklist.** The destructive button is never the first focus.

#### Step 8.3 — Leave the organization

**Why.** ORG-10: everyone may leave, except the last Owner (`LAST_OWNER`). After leaving, the person must not see the
organization's data any more (ID-11), exactly like a lost membership, but with a friendly notice (Q16).

**Concepts.** F2 C3 (removal order), D2, D4. **React context** (a value provided once near the root and read with
`use()` anywhere below, here the app's exit function; F1 C8 used the same for the auth session).

**Files.** `src/app/access-loss.ts` (+ test: `createAccessLossHandler` becomes `createOrgExit` with `exit()` and
`onApiError()`), `src/app/org-exit.tsx` (context and `useOrgExit()`), `src/app/providers/AppProviders.tsx`,
`src/main.tsx`, `src/features/members/ui/LeaveOrganizationSection.tsx` (+ test), `src/app/routes/OrgSettingsPage.tsx`,
`en.json` (`leave.*`, `access.left`, `access.leftUnnamed`).

**Key code.**

```ts
// src/app/access-loss.ts — the F2 handler, split so that leaving can use the same steps
export type ExitReason = AccessLossReason | 'LEFT';

export function createOrgExit(deps: AccessLossDeps) {
  const running = new Set<string>();
  async function exit(orgId: string, reason: ExitReason): Promise<void> {
    if (running.has(orgId)) return;
    running.add(orgId);
    try {
      const { queryClient } = deps;
      const name = knownOrgName(orgId, { /* unchanged */ });
      if (orgIdInPath(deps.currentPath()) === orgId) await deps.navigate('/orgs');
      await queryClient.cancelQueries({ queryKey: queryKeys.org(orgId) });
      queryClient.removeQueries({ queryKey: queryKeys.org(orgId) });
      deps.forgetLastOrg(orgId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      deps.notify(exitNotice(reason, name));
    } finally {
      running.delete(orgId);
    }
  }
  return {
    exit,
    /** The QueryCache and MutationCache onError (TRD 7.9), as in F2. */
    onApiError: (error: unknown, key: readonly unknown[] | undefined) => {
      const loss = accessLossOf(isApiError(error) ? error : null, orgIdOfKey(key));
      if (loss !== null) void exit(loss.orgId, loss.reason);
    },
  };
}

function exitNotice(reason: ExitReason, name: string | null): NoticeInput {
  if (reason === 'LEFT')
    return name === null ? { kind: 'success', key: 'access.leftUnnamed' } : { kind: 'success', key: 'access.left', values: { org: name } };
  if (name === null) return { kind: 'error', key: `errors.${reason}` };
  return { kind: 'error', key: reason === 'NOT_A_MEMBER' ? 'access.lost' : 'access.gone', values: { org: name } };
}
```

```tsx
// src/app/routes/OrgSettingsPage.tsx — below the form
const exit = useOrgExit();
{org && <LeaveOrganizationSection orgId={org.id} orgName={org.name} onLeft={() => { void exit(org.id, 'LEFT'); }} />}
```

```tsx
// src/features/members/ui/LeaveOrganizationSection.tsx
export function LeaveOrganizationSection({ orgId, orgName, onLeft }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const leave = useLeaveOrganizationMutation(orgId);
  return (
    <section aria-labelledby="leave-title" className="mt-8 border-t border-line pt-6">
      <h2 id="leave-title" className="font-semibold">{t('leave.title')}</h2>
      <p className="text-ink-muted">{t('leave.body')}</p>
      <button type="button" onClick={() => { setOpen(true); }} className="… border-danger text-danger">{t('leave.open')}</button>
      <ConfirmDialog open={open} onClose={() => { setOpen(false); }} pending={leave.isPending}
        error={leave.isError ? t(errorKey(leave.error)) : undefined}
        title={<Trans i18nKey="leave.confirmTitle" values={{ org: orgName }} components={{ org: <bdi /> }} />}
        confirmLabel={t('leave.confirm')} pendingLabel={t('leave.leaving')}
        onConfirm={() => { leave.mutate(undefined, { onSuccess: onLeft }); }}>
        {t('leave.confirmBody')}
      </ConfirmDialog>
    </section>
  );
}
```

Texts: `leave.title` "Leave this organization", `leave.body` "You lose access to its conversations and groups. To come
back, you need a new invitation.", `leave.open` "Leave organization", `leave.confirmTitle` "Leave <org>{{org}}</org>?",
`leave.confirm` "Leave", `leave.leaving` "Leaving…", `access.left` "You left <name>{{org}}</name>.",
`access.leftUnnamed` "You left the organization.".

**Tests:** `app/access-loss.test.ts` keeps the F2 cases (renamed) and adds `ORG-10: exit after leaving shows "You left"
and removes the organization's data`, `ID-11: an exit for an organization that is already exiting runs once`;
`LeaveOrganizationSection.test.tsx` — `ORG-10: LAST_OWNER is shown in the dialog and onLeft is not called`.

**How to check it yourself.** As Ines (`make seed` restores her): Settings → Leave organization → Leave. The URL becomes
`/orgs`, a notice says "You left Acme Design.", Back does not return to Acme, Query Devtools shows no `["org", "<acme>"…]`
entry. As Olivia (the only Owner): Leave → "An organization needs at least one Owner. Make another member an Owner first."

**Common mistakes.** Removing the queries before navigating away (the mounted page refetches them at once and gets 403,
F2 C3); retrying leave (Q2); calling `onLeft` from `onSettled` (it would also run after an error).

**Review checklist.** One cleanup path for access loss and leaving; the F2 access-loss tests still pass.

#### Step 8.4 — End-to-end: ORG-08, ORG-09, ORG-10

**Files.** `e2e/members/roles.spec.ts`.

**Key code.**

```ts
test('ORG-09: an Admin removes a Member after confirming; focus goes to the heading', async ({ page, context, t, expectNoA11yViolations }) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'ADMIN', '/members');
  await page.getByRole('button', { name: t('members.removeOf', { name: 'Sara' }) }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: t('common.cancel') })).toBeFocused();
  const bdi = dialog.locator('h2 bdi').first();
  await expect(bdi).toHaveText('Sara');
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: t('members.removeConfirm') }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('listitem').filter({ hasText: 'Sara' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: t('members.title') })).toBeFocused();
});
```

**Tests:** the one above; `ORG-08: an Owner makes Ahmed a Member` (body `{ "role": "MEMBER" }`, no member-list `GET`
afterwards, the row says Member, a notice); `ORG-08: a refused change (LAST_OWNER) keeps the role and says why`
(`api.members.problemNext`); `Q11: an Owner has no Change role on their own row`; `ORG-08: an Owner makes a
member an Owner`; `ORG-09: an Admin sees no Remove on an Owner or another Admin and no Change role at all`;
`ORG-09: a FORBIDDEN on remove shows its text and the buttons follow my new role` (`api.members.forbidNext`);
`ORG-18: احمد in the confirmation sits in <bdi> and is right to left`; `ORG-10: a Member leaves and lands on the picker
with a notice`; `ORG-10: the last Owner cannot leave`; `ID-11: after leaving, no cached data of the organization remains`
(test hook: no key starts with `['org', ACME.id]`). axe in every dialog state.

**How to check it yourself.** `npm run test:e2e -- e2e/members/roles.spec.ts`.

**Common mistakes.** Asserting the notice with a hard-coded English string (use `t()`); forgetting that after leaving the
fake answers `403 NOT_A_MEMBER` (a test that goes back to Acme sees the access-loss notice, which is correct).

**Review checklist.** Every PRD 8 rule used in F3 has a browser test or a `can()` unit test.

### PR 09 — Invitations: model and API (`mf3/pr09`)

#### Step 9.1 — Parse and check pasted addresses

**Why.** ORG-03: up to 50 addresses per request, and the server rejects the **whole** request when one is invalid. The
client mirrors `InvitationAddresses` exactly, so the person fixes every problem before sending, and the request holds the
values the server would store.

**Concepts.** D5.

**Files.** `src/features/invitations/model/addresses.ts` (+ test), `src/features/invitations/index.ts`.

**Key code.**

```ts
// src/features/invitations/model/addresses.ts
export const MAX_INVITES = 50;

/** Q13: between entries: commas, semicolons (also the Arabic ، and ؛) and new lines. */
const LIST_SEPARATORS = /[,;\n\r\u060C\u061B]+/u;
const ANGLE = /<([^<>]*)>/u; // "Ines Ivanova <ines@acme.test>"
const PRINTABLE_ASCII = /^[!-~]+$/;
const LOCAL = /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~.-]+$/;
const LABEL = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

/** InvitationAddresses.validAsciiAddress (backend), in the same order. */
export function isValidAddress(value: string): boolean {
  const at = value.indexOf('@');
  if (value.length > 254 || at < 1 || at > 64 || !PRINTABLE_ASCII.test(value)) return false;
  const local = value.slice(0, at);
  if (!LOCAL.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = value.slice(at + 1).split('.');
  return labels.length >= 2 && labels.every((label) => LABEL.test(label)); // a second '@' fails LABEL
}

/** The entries a person meant, in order: "a@x.test b@y.test" and "Bob <b@y.test>" both work. */
function entriesOf(text: string): string[] {
  return text
    .split(LIST_SEPARATORS)
    .flatMap((chunk) => {
      const inside = ANGLE.exec(chunk);
      return inside === null ? chunk.split(/\s+/u) : [inside[1] ?? ''];
    })
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}

export interface ParsedAddresses {
  readonly valid: readonly string[]; // lowercased, first occurrence order, no duplicates
  readonly invalid: readonly string[]; // as typed, first occurrence order, no duplicates
  readonly duplicates: number;
}

export function parseAddresses(text: string): ParsedAddresses {
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (const entry of entriesOf(text)) {
    if (!isValidAddress(entry)) {
      if (!invalid.includes(entry)) invalid.push(entry);
      continue;
    }
    const address = entry.toLowerCase(); // ASCII only here, like Locale.ROOT
    if (seen.has(address)) duplicates += 1;
    else {
      seen.add(address);
      valid.push(address);
    }
  }
  return { valid, invalid, duplicates };
}

/** One problem for the text area, in the server's terms (field `emails`). */
export function checkAddresses(parsed: ParsedAddresses): 'NOT_BLANK' | 'SIZE' | 'INVALID_FORMAT' | null {
  if (parsed.invalid.length > 0) return 'INVALID_FORMAT';
  if (parsed.valid.length === 0) return 'NOT_BLANK';
  return parsed.valid.length > MAX_INVITES ? 'SIZE' : null;
}

/** 400 VALIDATION_FAILED names entries by position (`emails[3]`): map them back to what was sent (D5). */
export function addressesAt(fieldErrors: readonly { readonly field: string }[], sent: readonly string[]): string[] {
  return fieldErrors.flatMap(({ field }) => {
    const index = /^emails\[(\d+)\]$/.exec(field)?.[1];
    const address = index === undefined ? undefined : sent[Number(index)];
    return address === undefined ? [] : [address];
  });
}
```

**Tests** (each case named after the backend rule): `ORG-03: a normal address is valid and lowercased`,
`ORG-03: the local part follows the dot-atom rule` (`.a@b.test`, `a.@b.test`, `a..b@c.test` invalid; `o'neil+x@b.test`
valid), `ORG-03: the domain needs two labels without edge hyphens` (`a@b`, `a@-b.test`, `a@b-.test`, `a@b..test`
invalid), `ORG-03: length limits` (local 64 valid, 65 invalid; total 254 valid, 255 invalid; label 63 valid, 64
invalid), `ORG-03: non-ASCII and a second @ are invalid` (`é@b.test`, `a@b@c.test`), `Q13: commas, semicolons, the
Arabic comma, new lines and spaces separate entries`, `Q13: "Name <address>" takes the address`, `Q13: duplicates are
counted and removed, first occurrence wins`, `Q13: 51 unique addresses are too many, 55 with 5 duplicates are fine`,
`D5: a server error on emails[2] maps back to the third address sent`.

**How to check it yourself.** `npx vitest run src/features/invitations/model/addresses.test.ts`.

**Common mistakes.** A "simple" email regex from the internet (it accepts or refuses other things than the server);
`toLowerCase()` before validation (`É` becomes `é`, still invalid, but the error then shows a value the person did not
type); trimming with `trim()` before the ASCII check (the server keeps a no-break space and refuses it; here the
separators already split on all white space, which is what the person meant).

**Review checklist.** Each regular expression has a comment with its backend source.

#### Step 9.2 — The invitation outcome table and the resend cooldown

**Why.** The `/invite` page must know for each error whether the invitation is over (clear the token, Q3) or the person
can fix or retry it. The resend cooldown comes from the server's `Retry-After` (Q14). Both are pure rules: test them as
tables.

**Concepts.** D9, D10.

**Files.** `src/features/invitations/model/invite-outcome.ts` (+ test), `src/features/invitations/model/cooldown.ts`
(+ test).

**Key code.**

```ts
// src/features/invitations/model/invite-outcome.ts — Q3
import { ErrorCodes } from '@/shared/api';

export type InviteOutcome =
  /** The invitation is over for this tab: clear the token and show the text. */
  | { readonly kind: 'final'; readonly signOut: boolean; readonly openLalo: boolean }
  /** The username is the problem: keep the token, show the error on the field. */
  | { readonly kind: 'username' }
  /** Something temporary: keep the token, offer "Try again". */
  | { readonly kind: 'retry' };

const FINAL = { kind: 'final', signOut: false, openLalo: false } as const;

export function inviteOutcome(
  step: 'preview' | 'accept',
  error: { readonly code: string; readonly fieldErrors: readonly { readonly field: string }[] },
): InviteOutcome {
  switch (error.code) {
    case ErrorCodes.INVITATION_NOT_FOUND:
    case ErrorCodes.INVITATION_EXPIRED:
    case ErrorCodes.MEMBER_LIMIT_REACHED:
    case ErrorCodes.PROFILE_EMAIL_CONFLICT:
      return FINAL;
    case ErrorCodes.INVITATION_ALREADY_USED:
      return { ...FINAL, openLalo: true };
    case ErrorCodes.INVITATION_EMAIL_MISMATCH:
      return { ...FINAL, signOut: true }; // TRD 10.5: "Sign in with the email address that got the invitation" + Sign out
    case ErrorCodes.USERNAME_TAKEN:
      return { kind: 'username' };
    case ErrorCodes.VALIDATION_FAILED: // on accept: the username; otherwise the token itself is bad
      return step === 'accept' && error.fieldErrors.some(({ field }) => field === 'username') ? { kind: 'username' } : FINAL;
    default:
      return { kind: 'retry' }; // network, 401, EMAIL_NOT_VERIFIED, 413, 429, 5xx and codes we do not know yet
  }
}
```

```ts
// src/features/invitations/model/cooldown.ts — Q14
/** Until when Resend stays disabled, from the server's Retry-After; null when the server sent none. */
export function cooldownUntil(now: number, retryAfterMs: number | null): number | null {
  return retryAfterMs === null ? null : now + retryAfterMs;
}
/** Whole minutes for the text "about N minutes": rounded up, at least 1. */
export function minutesLeft(until: number, now: number): number {
  return Math.max(1, Math.ceil((until - now) / 60_000));
}
```

**Tests:** `invite-outcome.test.ts` — one row per code of the Q3 table, named `ORG-05: <step> <CODE> is <final|kept>`,
plus `ORG-05: an unknown code keeps the token`; `cooldown.test.ts` — `ORG-04: 240 s of Retry-After is "about 4
minutes"`, `ORG-04: 30 s is "about 1 minute"`, `ORG-04: no Retry-After means no cooldown`.

**How to check it yourself.** `npx vitest run src/features/invitations/model`.

**Common mistakes.** Treating every 4xx as final (a 429 or an unverified email would throw the invitation away);
treating `USERNAME_TAKEN` as final (ORG-17 says the invitation stays open).

**Review checklist.** The table equals TRD 10.5 after Step 1.1.

#### Step 9.3 — Invitation queries and mutations

**Why.** ORG-03 and ORG-04: list with a status filter, invite, resend and revoke, with one `Idempotency-Key` per user
action for invite and resend (backend TRD 9.1), and the right cache rule each (D2).

**Concepts.** D1, D2, F2 C5 (the key in the variables).

**Files.** `src/features/invitations/api/queries.ts`, `src/features/invitations/api/mutations.ts` (+ tests),
`src/features/invitations/index.ts`.

**Key code.**

```ts
// src/features/invitations/api/queries.ts
export type InvitationFilter = Readonly<{ status?: InvitationStatus }>;

export function invitationsQuery(api: LaloApiClient, orgId: string, filter: InvitationFilter) {
  return infiniteQueryOptions({
    queryKey: queryKeys.invitations(orgId, filter),
    queryFn: ({ pageParam, signal }) =>
      unwrapPage<Invitation>(
        api.GET('/v1/orgs/{orgId}/invitations', {
          params: {
            path: { orgId },
            query: {
              limit: PAGE_SIZE,
              ...(pageParam === null ? {} : { cursor: pageParam }),
              ...(filter.status === undefined ? {} : { status: filter.status }),
            },
          },
          signal,
        }),
      ),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
```

```ts
// src/features/invitations/api/mutations.ts
type InvitationPages = InfiniteData<CursorPage<Invitation>, string | null>;
export interface InviteBody {
  readonly emails: readonly string[];
  readonly role: InviteRole;
}

export function useInviteMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.invite(orgId),
    // The key comes from the VARIABLES: a retry sends the same one (F2 C5).
    mutationFn: ({ key, body }: IdempotentAttempt<InviteBody>) =>
      unwrapModel<InviteResult>(
        api.POST('/v1/orgs/{orgId}/invitations', {
          params: { path: { orgId }, header: { 'Idempotency-Key': key } },
          body: { emails: [...body.emails], role: body.role },
        }),
      ),
    retry: shouldRetryIdempotentPost,
    retryDelay: writeRetryDelay,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invitationsAll(orgId) }); // D2: new rows at the top
    },
    onError: (error) => {
      if (isApiError(error) && error.is(ErrorCodes.FORBIDDEN))
        void queryClient.invalidateQueries({ queryKey: queryKeys.org(orgId), exact: true }); // D6
    },
  });
}

export function useResendInvitationMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.resendInvitation(orgId),
    mutationFn: ({ key, body }: IdempotentAttempt<{ readonly id: string }>) =>
      unwrapModel<Invitation>(
        api.POST('/v1/orgs/{orgId}/invitations/{id}/resend', {
          params: { path: { orgId, id: body.id }, header: { 'Idempotency-Key': key } },
        }),
      ),
    retry: shouldRetryIdempotentPost, // never 429: the cooldown is shown (Q14)
    retryDelay: writeRetryDelay,
    onSuccess: (invitation) => {
      // D2: the answer holds the new expiry and lastSentAt → write it into every loaded page.
      queryClient.setQueriesData<InvitationPages>({ queryKey: queryKeys.invitationsAll(orgId) }, (data) =>
        replaceInPages(data, (item) => item.id === invitation.id, invitation),
      );
    },
  });
}

export function useRevokeInvitationMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryKeys.invitationsAll(orgId) });
  return useMutation({
    mutationKey: mutationKeys.revokeInvitation(orgId),
    mutationFn: ({ id }: { readonly id: string }) =>
      unwrap(api.DELETE('/v1/orgs/{orgId}/invitations/{id}', { params: { path: { orgId, id } } })),
    retry: shouldRetryIdempotentWrite, // a repeated revoke is a 204
    retryDelay: writeRetryDelay,
    onSuccess: refresh, // D2: 204, and the row leaves the Pending list
    onError: (error) => {
      if (isApiError(error) && error.is(ErrorCodes.INVITATION_NOT_PENDING)) refresh(); // it was accepted meanwhile
    },
  });
}
```

**Tests:** `ORG-03: a retried invite sends the same Idempotency-Key` (the fake `fetch` fails once with a network error,
then answers 200; both requests carry the same header), `ORG-03: a successful invite invalidates every invitation list`,
`ORG-03: MEMBER_LIMIT_REACHED and INVITATION_BATCH_TOO_LARGE are not retried`, `ORG-04: a resend writes the returned
invitation into the loaded lists without a refetch`, `ORG-04: a 429 on resend is not retried and keeps retryAfterMs`,
`ORG-04: revoke invalidates the lists, also after INVITATION_NOT_PENDING`.

**How to check it yourself.** `npx vitest run src/features/invitations/api`.

**Common mistakes.** Creating the key inside `mutationFn` (F2 C5); keeping a resend attempt after a success (a resend five
minutes later would reuse the key, the server would **replay** the old answer for 24 hours, and no mail would go out —
Step 10.2 resets it).

**Review checklist.** No `retry: true`; every key from the factory.

### PR 10 — Invitations UI (`mf3/pr10`)

#### Step 10.1 — The invite dialog

**Why.** ORG-03: Owners and Admins paste up to 50 addresses, choose Member (or Admin, Owners only) and see one result per
address.

**Concepts.** D4, D5, D6, F2 C5 (`nextAttempt`).

**Files.** `src/features/invitations/ui/InviteDialog.tsx` (+ test), `src/features/invitations/ui/InviteButton.tsx`,
`src/features/invitations/index.ts`, `src/app/routes/MembersPage.tsx` (the button in the header),
`src/shared/ui/form-fields.tsx` (`TextField` and `TextAreaField` accept a `ref` prop and pass it to the control),
`en.json` (`invite.*`).

**Key code.**

```tsx
// src/features/invitations/ui/InviteDialog.tsx — the form part
function InviteForm({ orgId, myRole, onResult }: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [role, setRole] = useState<InviteRole>('MEMBER');
  const parsed = parseAddresses(text); // derived on every render, never stored (D5)
  const [shownProblem, setShownProblem] = useState<{ readonly reason: string; readonly addresses: string } | null>(null);
  const attempt = useRef<IdempotentAttempt<InviteBody> | null>(null); // one key per action (F2 C5)
  const invite = useInviteMutation(orgId);
  const area = useRef<HTMLTextAreaElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invite.isPending) return;
    const reason = checkAddresses(parsed);
    if (reason !== null) {
      setShownProblem({ reason, addresses: parsed.invalid.join(', ') });
      area.current?.focus();
      return;
    }
    setShownProblem(null);
    attempt.current = nextAttempt(attempt.current, { emails: parsed.valid, role });
    invite.mutate(attempt.current, {
      onSuccess: (result) => {
        attempt.current = null;
        onResult(result); // the dialog switches to the results table
      },
      onError: (error) => {
        const bad = isApiError(error) ? addressesAt(error.fieldErrors, attempt.current?.body.emails ?? []) : [];
        if (bad.length > 0) setShownProblem({ reason: 'INVALID_FORMAT', addresses: bad.join(', ') });
      },
    });
  }

  const summary = t('invite.summary', { count: parsed.valid.length }) +
    (parsed.duplicates > 0 ? ` ${t('invite.duplicates', { count: parsed.duplicates })}` : '');
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextAreaField ref={area} name="emails" label={t('invite.addresses')} dir="ltr" rows={5} spellCheck={false}
        autoComplete="off" hint={t('invite.addressesHint')} value={text}
        error={shownProblem === null ? undefined : t(`fields.emails.${shownProblem.reason}`, { addresses: shownProblem.addresses })}
        onChange={(event) => { setText(event.target.value); }} />
      <p className="text-sm text-ink-muted" aria-live="polite">{summary}</p>
      {can(myRole, 'invitations.inviteAdmin') ? (
        <SelectField label={t('invite.role')} value={role}
          options={[{ value: 'MEMBER', label: t('roles.MEMBER') }, { value: 'ADMIN', label: t('roles.ADMIN') }]}
          onChange={(event) => { setRole(event.target.value === 'ADMIN' ? 'ADMIN' : 'MEMBER'); }} />
      ) : (
        <p className="text-sm text-ink-muted">{t('invite.memberOnly')}</p> // PRD 8: only an Owner invites an Admin
      )}
      {invite.isError && shownProblem === null && <p role="alert" className="text-danger">{t(errorKey(invite.error))}</p>}
      <div className="flex justify-end gap-3">…Cancel… <button type="submit">{invite.isPending ? t('invite.sending') : t('invite.send')}</button></div>
    </form>
  );
}
```

In React 19 `ref` is a normal prop of a function component, so `TextAreaField` only needs
`ref?: Ref<HTMLTextAreaElement>` in its props and `ref={ref}` on the `<textarea>` (no `forwardRef`, AGENTS.md). The results part is a
`<table>` with a caption and two column headers (Address, Result); each address cell has `dir="ltr"`; result texts:
`invite.result.INVITED` "Invited. The link works until {{date}}.", `invite.result.ALREADY_MEMBER` "Already a member.",
`invite.result.ALREADY_INVITED` "Already invited. The invitation works until {{date}}."; buttons "Invite more" (back to an
empty form) and "Done". Other texts: `invite.open` "Invite people", `invite.title` "Invite people to <name>{{org}}</name>",
`invite.addresses` "Email addresses", `invite.addressesHint` "Up to 50. Separate them with commas, spaces or new lines.",
`invite.summary_one` "1 address.", `invite.summary_other` "{{count}} addresses.", `invite.duplicates_one` "1 duplicate
removed.", `invite.duplicates_other` "{{count}} duplicates removed.", `invite.role` "Role", `invite.memberOnly` "They join
as Members. Only an Owner can invite Admins.", `invite.send` "Send invitations", `invite.sending` "Sending…".

**Tests** (`InviteDialog.test.tsx`): `ORG-03: invalid addresses are listed and nothing is sent`, `ORG-03: more than 50
addresses are refused before sending`, `ORG-03: an Admin sees no Admin role`, `ORG-03: a second click after an error
sends the same Idempotency-Key`, `ORG-03: one result row per address`.

**How to check it yourself.** As Olivia: Members → Invite people → paste
`sara@acme.test, Ines New <ines.new@acme.test>; bob@` → "1 address." and the error lists `bob@`. Fix it → Send. Network:
one `POST` with an `Idempotency-Key` header and `{"emails":["sara@acme.test","ines.new@acme.test",…],"role":"MEMBER"}`;
the table shows "Already a member." and "Invited…". Mailpit shows one mail per new address.

**Common mistakes.** A `useState` for the parsed list that is updated in `onChange` (D5: it drifts from the text); a new
key on every click (a lost response then creates invitations twice; the server would also send the mail twice);
`dir="auto"` on the text area (it follows the first strong character; addresses are ASCII, `ltr`).

**Review checklist.** The role choice follows `can()`; the server's `403 FORBIDDEN` is still handled.

#### Step 10.2 — The invitations page: list, resend, revoke

**Why.** ORG-04: Owners and Admins see invitations by status, resend a pending one (with the server's cooldown and send
limit) and revoke it.

**Concepts.** D1, D2, D6, D10, D11.

**Files.** `src/app/router.tsx` (`invitations` route, lazy), `src/app/routes/InvitationsPage.tsx`,
`src/features/invitations/ui/InvitationList.tsx`, `src/features/invitations/ui/InvitationRow.tsx` (+ test),
`en.json` (`invitations.*`).

**Key code.**

```tsx
// src/app/routes/InvitationsPage.tsx
export function InvitationsPage() {
  // … org, me, heading ref as in MembersPage
  if (!can(org.role, 'invitations.manage')) return <Notice text={t('invitations.ownersAndAdmins')} />; // no request (D6)
  return (
    <>
      <PaneHeader title={t('invitations.title')} back={…} headingRef={heading}>
        <InviteButton orgId={org.id} orgName={org.name} myRole={org.role} />
      </PaneHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <InvitationList orgId={org.id} myRole={org.role} timeZone={me.timeZone} fallbackFocus={heading} />
      </div>
    </>
  );
}
```

```tsx
// src/features/invitations/ui/InvitationList.tsx — per-row state (D10)
const { mutate: resend } = useResendInvitationMutation(orgId); // `mutate` is stable
const attempts = useRef(new Map<string, IdempotentAttempt<{ readonly id: string }>>()); // no re-render needed
const [cooldowns, setCooldowns] = useState<Readonly<Record<string, { readonly until: number; readonly minutes: number }>>>({});
const [limited, setLimited] = useState<ReadonlySet<string>>(new Set());

const onResend = useCallback((id: string) => {
  const attempt = nextAttempt(attempts.current.get(id) ?? null, { id }); // same invitation, same key until success
  attempts.current.set(id, attempt);
  resend(attempt, {
    onSuccess: (invitation) => {
      attempts.current.delete(id); // the NEXT resend must get a new key, or the server replays this one (Step 9.3)
      notify({ kind: 'success', key: 'invitations.resent', values: { email: invitation.email } });
    },
    onError: (error) => {
      if (!isApiError(error)) return;
      const now = Date.now(); // in an event handler, not during render
      const until = error.is(ErrorCodes.RATE_LIMITED) ? cooldownUntil(now, error.retryAfterMs) : null;
      if (until !== null) setCooldowns((all) => ({ ...all, [id]: { until, minutes: minutesLeft(until, now) } }));
      else if (error.is(ErrorCodes.INVITATION_SEND_LIMIT)) setLimited((all) => new Set(all).add(id));
      else notify({ kind: 'error', key: errorKey(error) });
    },
  });
}, [resend]);

// One timer for the earliest cooldown; each run removes the cooldowns that are over (D10).
useEffect(() => {
  const ends = Object.values(cooldowns).map((entry) => entry.until);
  if (ends.length === 0) return;
  const timer = setTimeout(() => {
    const now = Date.now();
    setCooldowns((all) => Object.fromEntries(Object.entries(all).filter(([, entry]) => entry.until > now)));
  }, Math.max(0, Math.min(...ends) - Date.now()));
  return () => { clearTimeout(timer); };
}, [cooldowns]);
```

Each `InvitationRow` (memo) gets the invitation (a cached object), `cooldownMinutes` (number or null), `sendLimit`
(boolean), `canResend` (`PENDING` and `can(myRole, invitation.role === 'ADMIN' ? 'invitations.resendAdmin' :
'invitations.manage')`), `canRevoke` (`PENDING`), the date formatter and two stable handlers that read `data-id`. A row
shows the address (`dir="ltr"`), the role, "Sent {{date}}" and "Works until {{date}}" (or the status and its date for
other statuses), the buttons, and below them `invitations.cooldown` "You can send it again in about {{count}} minutes."
(plural keys) or `invitations.sendLimit` "This invitation was sent 5 times. Revoke it and invite again.". Revoke opens a
`ConfirmDialog`: "Revoke the invitation for <name>{{email}}</name>?" / "The link in the email stops working." The status
filter works like the member filter (D11), default **Pending** (Q10). There is no "Invited by" column (Q17).

Texts: `invitations.title` "Invitations", `invitations.ownersAndAdmins` "Only Owners and Admins can see invitations.",
`invitations.show` "Show", `invitations.filter.PENDING|ACCEPTED|REVOKED|EXPIRED|ALL` "Pending", "Accepted", "Revoked",
"Expired", "All", `invitations.empty` "No invitations here.", `invitations.sent` "Sent {{date}}", `invitations.worksUntil`
"Works until {{date}}", `invitations.acceptedOn` "Accepted {{date}}", `invitations.resend` "Resend",
`invitations.resent` "A new link was sent to <name>{{email}}</name>.", `invitations.cooldown_one` "You can send it again
in about 1 minute.", `invitations.cooldown_other` "You can send it again in about {{count}} minutes.",
`invitations.sendLimit` (above), `invitations.revoke` "Revoke", `invitations.revokeTitle`, `invitations.revokeBody`,
`invitations.revoking` "Revoking…", `invitations.revoked` "The invitation was revoked.". The Resend and Revoke buttons
have accessible names with the address ("Resend the invitation for <ines@acme.test>"), like the member rows.

**Tests** (`InvitationRow.test.tsx`): `ORG-04: a pending row has Resend and Revoke; other statuses have none`,
`PRD 8: an Admin has no Resend on an Admin invitation`, `ORG-04: a cooldown disables Resend and says how long`.

**How to check it yourself.** As Ahmed: Invitations → Resend on a fresh invitation → "You can send it again in about 5
minutes." (Network: `429` with `Retry-After`). Wait or not: the button comes back after the time. Revoke → the row leaves
the Pending list (Network: `DELETE` 204, then `GET …/invitations?…status=PENDING`).

**Common mistakes.** `Date.now()` during render (the result changes on every render and React's purity rule flags it);
a `setInterval` per row (hundreds of timers); keeping the resend attempt after success (Step 9.3).

**Review checklist.** The page makes no request for a Member; the timer effect cleans up.

#### Step 10.3 — End-to-end: ORG-03 and ORG-04

**Files.** `e2e/invitations/invitations.spec.ts`.

**Key code.**

```ts
test('ORG-04: resend shows the cooldown from Retry-After', async ({ page, context, t, expectNoA11yViolations }) => {
  const api = new FakeApi();
  await api.install(context);
  api.invitations.resendRetryAfterSeconds = 240;
  await page.clock.install();
  await openAcmeAs(page, api, t, 'OWNER', '/invitations');
  const row = page.getByRole('listitem').filter({ hasText: 'pending@acme.test' });
  await row.getByRole('button', { name: t('invitations.resend') }).click();
  await expect(row.getByText(t('invitations.cooldown_other', { count: 4 }))).toBeVisible();
  await expect(row.getByRole('button', { name: t('invitations.resend') })).toBeDisabled();
  await expectNoA11yViolations(page);
  api.invitations.resendRetryAfterSeconds = null;
  await page.clock.runFor(240_000);
  await expect(row.getByRole('button', { name: t('invitations.resend') })).toBeEnabled();
});
```

**Tests:** the one above; `ORG-03: invites three addresses and shows one result per address` (an active member, a pending
invitation, a new address → "Already a member.", "Already invited…", "Invited…"; the request body holds the three
lowercased addresses and `MEMBER`; after Done the Pending list shows the new row); `ORG-03: an Admin cannot choose the
Admin role`; `ORG-03: wrong and too many addresses are caught before sending` (no `POST`); `ORG-03: a lost response is
retried with the same Idempotency-Key and the results show once` (`loseNextInviteResponse`; two requests, one key, the
fake creates one invitation); `ORG-04: INVITATION_SEND_LIMIT disables Resend for that invitation`; `ORG-04: a second
resend after a success uses a new Idempotency-Key`; `ORG-04: revoke removes the pending row` (and the Revoked filter shows
it). axe in each dialog state and on the list.

**How to check it yourself.** `npm run test:e2e -- e2e/invitations/invitations.spec.ts`.

**Common mistakes.** Waiting for the cooldown with real time (use `page.clock`); asserting English text instead of `t()`.

**Review checklist.** The retry test proves both "same key" and "created once".

### PR 11 — The `/invite` flow (`mf3/pr11`)

#### Step 11.1 — Preview and accept

**Why.** ORG-05 and ORG-06: the preview is public and must not carry `Authorization` (TRD 10.5 step 4); accept needs the
session and an optional username. Both must keep the token out of every place except the two request paths (D9).

**Concepts.** D9, F2 C4, C5.

**Files.** `src/features/invitations/api/queries.ts`, `src/features/invitations/api/mutations.ts` (+ tests).

**Key code.**

```ts
// src/features/invitations/api/queries.ts — addition
/** TRD 10.5 step 4. The key is a constant: the token never enters a key (D9). The client drops Authorization. */
export function invitationPreviewQuery(api: LaloApiClient, token: string) {
  return queryOptions({
    queryKey: queryKeys.invitationPreview(),
    queryFn: ({ signal }) =>
      unwrapModel<InvitationPreview>(
        api.GET('/v1/invitations/{token}', {
          params: { path: { token } },
          cache: 'no-store', // no copy in the HTTP cache
          referrerPolicy: 'no-referrer', // already the page policy; kept here on purpose
          signal,
        }),
      ),
    staleTime: 0,
    gcTime: 0, // dropped as soon as the page closes
  });
}
```

```ts
// src/features/invitations/api/mutations.ts — addition
/** The token stays in this closure: mutation variables appear in the devtools and the mutation cache (D9). */
export function useAcceptInvitationMutation(token: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.acceptInvitation(),
    mutationFn: (body: { readonly username?: string }) =>
      unwrapModel<Organization>(
        api.POST('/v1/invitations/{token}/accept', {
          params: { path: { token } },
          body,
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
        }),
      ),
    retry: shouldRetryIdempotentWrite, // Q2: the same account gets the same 200 again
    retryDelay: writeRetryDelay,
    onSuccess: (org) => {
      queryClient.setQueryData(queryKeys.org(org.id), org); // the organization opens without a GET
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() }); // a new membership
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
    },
  });
}
```

**Tests:** `ORG-06: the preview request has no Authorization header, cache no-store and no-referrer` (an API client
**with** a token source and a fake `fetch` that records the `Request`), `D9: the preview key is ['invitation-preview']`,
`ORG-05: accept keeps the token out of the mutation variables and the mutation key` (`getMutationCache().getAll()`
holds `{ username: 'ines.k' }` only), `ORG-05: accept writes the organization detail and refreshes me and orgs`.

**How to check it yourself.** `npx vitest run src/features/invitations/api`. Later, in the browser: Network → the preview
request has no `Authorization` header and "Cache-Control" shows it was not served from the cache.

**Common mistakes.** `mutate({ token, username })` (the token lands in the variables); a query key with the token "only
for this one" (keys appear in the test hook and in error reports).

**Review checklist.** `PUBLIC_ROUTES` in `client.ts` still lists the preview route; no other route was added there.

#### Step 11.2 — `InvitationFlow` and the `/invite` page

**Why.** The page joins everything: the captured token, the preview, sign-in or registration with `returnTo=/invite`, the
Join button with an optional username (Q4), the outcome table (Q3) and clearing the token. The feature component knows
no routing and no storage; the app page does (AGENTS.md: the token belongs to `app/boot`).

**Concepts.** D8 (`<bdi>` for the inviter and the organization), D9, F1 C8 (the auth snapshot).

**Files.** `src/features/invitations/ui/InvitationFlow.tsx` (+ test), `src/features/invitations/index.ts`,
`src/features/auth/index.ts` (export `SignInActions`), `src/app/routes/InvitePage.tsx`, `en.json` (`invite.*`; the F0
`invite.found*` texts go).

**Key code.**

```tsx
// src/app/routes/InvitePage.tsx
export function InvitePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const auth = useAuthSession();
  const signedIn = useAuthSnapshot().status === 'signedIn';
  // Read once (the token does not change while the page is open). Later clearing only touches storage.
  const [token] = useState(() =>
    initialInviteCapture.kind === 'invalid' ? null : readPendingInvite({ store: localStore, now: () => Date.now() }),
  );
  const clear = useCallback(() => { clearPendingInvite({ store: localStore }); }, []); // Q5: local storage

  if (initialInviteCapture.kind === 'invalid') return <InviteMessage title={t('invite.invalidTitle')} body={t('invite.invalidBody')} />;
  if (token === null)
    return <InviteMessage title={t('invite.missingTitle')} body={t(signedIn ? 'invite.missingSignedIn' : 'invite.missingBody')} />; // Q5
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <InvitationFlow
        token={token}
        signedIn={signedIn}
        signIn={<SignInActions returnTo="/invite" register />}
        onFinal={clear}
        onJoined={(org) => { clear(); void navigate(`/o/${org.id}`, { replace: true }); }}
        onSignOut={() => { void auth.signOut(); }}
      />
    </main>
  );
}
```

```tsx
// src/features/invitations/ui/InvitationFlow.tsx
export function InvitationFlow({ token, signedIn, signIn, onFinal, onJoined, onSignOut }: Props) {
  const { t } = useTranslation();
  const preview = useQuery(invitationPreviewQuery(useApiClient(), token));
  const formatExpiry = useMemo(() => createDateTimeFormatter(), []); // the browser's time zone: no profile yet
  const previewOutcome = isApiError(preview.error) ? inviteOutcome('preview', preview.error) : null;
  const previewFinal = previewOutcome?.kind === 'final';
  useEffect(() => {
    if (previewFinal) onFinal(); // syncing with storage, once per final result
  }, [previewFinal, onFinal]);

  if (preview.isPending) return <p aria-busy="true">{t('invite.loading')}</p>;
  if (preview.isError) {
    return previewOutcome?.kind === 'final'
      ? <FinalMessage error={preview.error} outcome={previewOutcome} signedIn={signedIn} onSignOut={onSignOut} />
      : <InlineError error={preview.error} onRetry={() => { void preview.refetch(); }} />;
  }
  const { organizationName, inviterName, expiresAt } = preview.data;
  return (
    <section aria-labelledby="invite-title" className="flex flex-col gap-4">
      <h1 id="invite-title" className="text-2xl font-semibold">
        <Trans i18nKey="invite.title" values={{ inviter: inviterName, org: organizationName }}
          components={{ inviter: <bdi />, org: <bdi /> }} />
      </h1>
      <p className="text-ink-muted">{t('invite.expires', { date: formatExpiry(expiresAt) })}</p>
      {signedIn
        ? <JoinForm token={token} orgName={organizationName} onFinal={onFinal} onJoined={onJoined} onSignOut={onSignOut} />
        : <><p>{t('invite.signInHint')}</p>{signIn}</>}
    </section>
  );
}

function JoinForm({ token, orgName, onFinal, onJoined, onSignOut }: JoinProps) {
  const { t } = useTranslation();
  const accept = useAcceptInvitationMutation(token);
  const [username, setUsername] = useState('');
  const [final, setFinal] = useState<{ readonly error: unknown; readonly outcome: InviteOutcome } | null>(null);
  const { formRef, errors, show } = useFieldErrors();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (accept.isPending) return;
    const normalized = normalizeUsername(username); // '@/shared/lib/username' (Step 4.2)
    const body = normalized === '' ? {} : { username: normalized }; // ORG-17: empty → the server keeps or picks one
    const reason = body.username === undefined ? null : checkUsername(body.username);
    show(reason === null ? [] : [{ field: 'username', reason }]);
    if (reason !== null) return;
    accept.mutate(body, {
      onSuccess: onJoined,
      onError: (error) => {
        if (!isApiError(error)) return;
        const outcome = inviteOutcome('accept', error);
        if (outcome.kind === 'username') show(serverFieldProblems(error, { USERNAME_TAKEN: 'username' }));
        if (outcome.kind === 'final') { onFinal(); setFinal({ error, outcome }); }
      },
    });
  }

  if (final !== null && final.outcome.kind === 'final')
    return <FinalMessage error={final.error} outcome={final.outcome} signedIn onSignOut={onSignOut} />;
  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField name="username" label={t('invite.username')} dir="ltr" autoComplete="off" spellCheck={false}
        hint={t('invite.usernameHint')} value={username} error={errors.username && t(errors.username)}
        onChange={(event) => { setUsername(event.target.value); }} />
      {accept.isError && Object.keys(errors).length === 0 && final === null && (
        <p role="alert" className="text-danger">{t(errorKey(accept.error))}</p> // retry kind: the button works again
      )}
      <button type="submit" disabled={accept.isPending} className="…">
        <Trans i18nKey={accept.isPending ? 'invite.joining' : 'invite.join'} values={{ org: orgName }} components={{ org: <bdi /> }} />
      </button>
    </form>
  );
}
```

`FinalMessage` shows `t(errorKey(error))` in a `role="alert"` paragraph, a **Sign out** button when
`outcome.signOut` (with the text "Sign out, then open the invitation link again and sign in with the right email
address."), and a link "Go to your organizations" (`/`) when `outcome.openLalo` and the person is signed in.

Texts: `invite.loading` "Loading the invitation…", `invite.title` "<inviter>{{inviter}}</inviter> invited you to join
<org>{{org}}</org>", `invite.expires` "The invitation works until {{date}}.", `invite.signInHint` "Sign in or create an
account with the email address that got the invitation.", `invite.username` "Username (optional)",
`invite.usernameHint` "3 to 32 lowercase English letters and digits. Leave it empty and we choose one; you can change it
later.", `invite.join` "Join <org>{{org}}</org>", `invite.joining` "Joining…", `invite.missingSignedIn` "You are signed
in. Open the link in your invitation email again to join.", `invite.signOutHint` (above), `invite.openLalo` "Go to your
organizations".

**Tests** (`InvitationFlow.test.tsx`): `ORG-06: shows the organization, the inviter and the expiry, names in <bdi>`,
`ORG-05: signed out shows the sign-in slot, signed in shows Join`, `ORG-17: a wrong username is refused before
sending`, `ORG-17: an empty username sends no username field`, `ORG-05: a final accept error calls onFinal once and shows Sign out for INVITATION_EMAIL_MISMATCH`.

**How to check it yourself.** Invite `you-1@acme.test` as Olivia; in a private window open the Mailpit link: the address
bar shows `/invite` without `#…`; Application → Local Storage holds `lalo.invite.pending`. Create account → register →
open the verification link from Mailpit **in a new tab** (Q5: check this once by hand) → that tab returns to `/invite`
with a Join button → type `you-1` → Join → Acme Design opens; Local Storage no longer holds the key. In Network, filter
by the token's first characters: only the two token requests match.

**Common mistakes.** Reading the token again after `clear()` (the page would jump to "No invitation found" and hide the
final message); auto-accepting in an effect (Q4); formatting the expiry with the profile time zone (the person may have no
profile yet).

**Review checklist.** `InvitationFlow` imports nothing from `app/` or `shared/lib/storage`.

#### Step 11.3 — End-to-end: the token never leaks; every error code

**Why.** The deliverable: "the token never appears in a request URL except the two token routes, never in the address
bar, and is gone from local storage afterwards (Q5). Every error code shows its message."

**Concepts.** D9, F2 C16.

**Files.** `e2e/invitations/invite-flow.spec.ts`, `e2e/invite-fragment.spec.ts` (its "no request may contain the token
until F3" assertion becomes "only the preview path contains it").

**Key code.**

```ts
test('ORG-05: preview → sign in → accept opens the organization; the token never leaks', async ({ page, context, t }) => {
  const keycloak = new FakeKeycloak();
  const api = new FakeApi();
  await enableTestHooks(context);
  await keycloak.install(context);
  await api.install(context);
  const seen: { path: string; url: string; referer: string; auth: boolean }[] = [];
  page.on('request', (request) => {
    const headers = request.headers();
    seen.push({ url: request.url(), path: new URL(request.url()).pathname, referer: headers.referer ?? '', auth: 'authorization' in headers });
  });

  await page.goto(`/invite#${TOKEN}`);
  await expect(page.getByRole('heading', { name: t('invite.title', { inviter: 'Olivia', org: INVITED_ORG.name }) })).toBeVisible();
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(page).toHaveURL(/\/invite$/); // returnTo, through the fake Keycloak and /callback
  await page.getByRole('button', { name: t('invite.join', { org: INVITED_ORG.name }) }).click();
  await expect(page).toHaveURL(new RegExp(`/o/${INVITED_ORG.id}$`));

  const withToken = new Set(seen.filter((r) => r.url.includes(TOKEN)).map((r) => r.path));
  expect(withToken).toEqual(new Set([`/v1/invitations/${TOKEN}`, `/v1/invitations/${TOKEN}/accept`]));
  expect(seen.filter((r) => r.path === `/v1/invitations/${TOKEN}`).every((r) => !r.auth)).toBe(true);
  expect(seen.some((r) => r.referer.includes(TOKEN))).toBe(false);
  expect(page.url()).not.toContain(TOKEN);
  expect(keycloak.authorizeParams?.toString() ?? '').not.toContain(TOKEN);
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(storage).not.toContain(TOKEN);
  expect(storage).not.toContain('lalo.invite.pending');
  expect(JSON.stringify(await cachedKeys(page))).not.toContain(TOKEN);
});

const ACCEPT_ERRORS = [
  { status: 403, code: 'INVITATION_EMAIL_MISMATCH', final: true },
  { status: 404, code: 'INVITATION_NOT_FOUND', final: true },
  { status: 409, code: 'INVITATION_ALREADY_USED', final: true },
  { status: 409, code: 'MEMBER_LIMIT_REACHED', final: true },
  { status: 409, code: 'PROFILE_EMAIL_CONFLICT', final: true },
  { status: 410, code: 'INVITATION_EXPIRED', final: true },
  { status: 403, code: 'EMAIL_NOT_VERIFIED', final: false },
  { status: 500, code: 'INTERNAL_ERROR', final: false },
] as const;
for (const { status, code, final } of ACCEPT_ERRORS) {
  test(`ORG-05: accept ${code} shows its text and ${final ? 'clears' : 'keeps'} the token`, async ({ page, context, t, expectNoA11yViolations }) => {
    // … signed in, on /invite; api.invitations.acceptProblem = { status, code }; click Join
    await expect(page.getByRole('alert')).toHaveText(t(`errors.${code}`));
    const kept = await page.evaluate(() => localStorage.getItem('lalo.invite.pending') !== null);
    expect(kept).toBe(!final);
    await expectNoA11yViolations(page);
  });
}
```

**Tests:** the two above (the second runs 8 cases); the same table for the preview (`INVITATION_NOT_FOUND`,
`INVITATION_EXPIRED`, `INVITATION_ALREADY_USED` final; `RATE_LIMITED` kept — with `page.clock` so the read retries do not
take real seconds); `ORG-05: INVITATION_EMAIL_MISMATCH offers Sign out`; `ORG-17: accept with a chosen username` (body
`{ "username": "ines.k" }`, the sidebar shows `@ines.k`); `ORG-17: USERNAME_TAKEN keeps the invitation open and a second
username works`; `ORG-05: Create account opens the registration (prompt=create) and returns to /invite`;
`Q5: a signed-in person without a token sees how to continue`.

**How to check it yourself.** `npm run test:e2e -- e2e/invitations/invite-flow.spec.ts e2e/invite-fragment.spec.ts`.

**Common mistakes.** Collecting requests only after `goto` (the preview request may already be gone; attach
`page.on('request')` first); checking only `page.url()` (the token could still be in storage or a cache key).

**Review checklist.** The test file never prints `TOKEN` in a failure message (use `toContain` on booleans or sets).

### PR 12 — Integration tests and milestone close (`mf3/pr12`)

#### Step 12.1 — Mailpit and registration support

**Why.** PRD flow F2 needs two mails (the invitation and Keycloak's verification) and the real registration page.

**Concepts.** D7, D12.

**Files.** `e2e-integration/support/mailpit.ts` (new), `e2e-integration/support/keycloak.ts` (`registerOnKeycloak`,
`finishVerification`), `e2e-integration/support/backend.ts` (`removeMember`), `e2e-integration/support/global-setup.ts`
(Mailpit check).

**Key code.**

```ts
// e2e-integration/support/mailpit.ts
import { expect, type APIRequestContext } from '@playwright/test';

const MAILPIT = process.env.LALO_MAILPIT_URL ?? 'http://localhost:8025'; // Q19
export const INVITE_LINK = /http:\/\/127\.0\.0\.1:3000\/invite#[A-Za-z0-9_-]{43}(?=\s|$)/;
export const VERIFY_LINK = /http:\/\/localhost:8180\/realms\/lalo\/login-actions\/action-token\?[^\s<>]+/;

interface Summary { readonly id: string; readonly to: string; readonly subject: string }
function summaries(body: unknown): Summary[] {
  if (typeof body !== 'object' || body === null || !('messages' in body) || !Array.isArray(body.messages))
    throw new Error('Invalid Mailpit search result.');
  const list: unknown[] = body.messages;
  return list.flatMap((message) => {
    if (typeof message !== 'object' || message === null) return [];
    const id = 'ID' in message && typeof message.ID === 'string' ? message.ID : null;
    const to = 'To' in message && Array.isArray(message.To) ? (message.To as unknown[])[0] : null;
    const address = typeof to === 'object' && to !== null && 'Address' in to && typeof to.Address === 'string' ? to.Address : null;
    const subject = 'Subject' in message && typeof message.Subject === 'string' ? message.Subject : '';
    return id === null || address === null ? [] : [{ id, to: address, subject }];
  });
}

/** IDs of the mail to `address` now. Take them BEFORE the action that sends the mail (D7). */
export async function mailIds(request: APIRequestContext, address: string): Promise<Set<string>> {
  const response = await request.get(`${MAILPIT}/api/v1/search`, { params: { query: `to:"${address}"` } });
  if (!response.ok()) throw new Error('Mailpit search failed.');
  return new Set(summaries(await response.json()).filter((m) => m.to === address).map((m) => m.id));
}

/** Wait for one new mail with `subject` and return the first match of `pattern` in its text. Never log the link. */
export async function waitForLink(
  request: APIRequestContext,
  options: { readonly address: string; readonly subject: string; readonly before: ReadonlySet<string>; readonly pattern: RegExp },
): Promise<string> {
  let link: string | null = null;
  await expect
    .poll(async () => {
      const response = await request.get(`${MAILPIT}/api/v1/search`, { params: { query: `to:"${options.address}"` } });
      const fresh = summaries(await response.json()).filter(
        (m) => m.to === options.address && m.subject === options.subject && !options.before.has(m.id),
      );
      const first = fresh[0];
      if (first === undefined) return false;
      const message: unknown = await (await request.get(`${MAILPIT}/api/v1/message/${encodeURIComponent(first.id)}`)).json();
      const text = typeof message === 'object' && message !== null && 'Text' in message && typeof message.Text === 'string' ? message.Text : '';
      link = options.pattern.exec(text)?.[0] ?? null;
      return link !== null;
    }, { message: `no "${options.subject}" mail arrived`, timeout: 30_000, intervals: [250, 500, 1_000] })
    .toBe(true);
  if (link === null) throw new Error('No link in the mail.');
  return link;
}

export async function deleteMailTo(request: APIRequestContext, address: string): Promise<void> {
  await request.delete(`${MAILPIT}/api/v1/search`, { params: { query: `to:"${address}"` } });
}
```

```ts
// e2e-integration/support/keycloak.ts — additions (check the labels with `npx playwright codegen` after a Keycloak upgrade)
export async function registerOnKeycloak(page: Page, person: { email: string; firstName: string; lastName: string }) {
  const form = page.locator('#kc-register-form');
  await expect(form).toBeVisible();
  await form.getByLabel('First name').fill(person.firstName);
  await form.getByLabel('Last name').fill(person.lastName);
  await form.getByLabel('Email').fill(person.email);
  await form.getByLabel('Password', { exact: true }).fill(LOCAL_PASSWORD);
  await form.getByLabel('Confirm password').fill(LOCAL_PASSWORD);
  await form.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByText(/verify your email/i).first()).toBeVisible();
}

/** After the verification link: Keycloak either continues to the app or shows a page with a link back (theme). */
export async function finishVerification(page: Page, t: Translate): Promise<void> {
  await page.waitForURL(/^http:\/\/(127\.0\.0\.1:3000|localhost:8180)\//);
  if (new URL(page.url()).port === '8180') {
    await page.getByRole('link', { name: /back to application|proceed/i }).click();
  }
  if (new URL(page.url()).pathname !== '/invite') {
    // Verified but not signed in: local storage still holds the token for this context (D12, Q5), so /invite shows Sign in.
    await page.goto('/invite');
    await page.getByRole('button', { name: t('home.signIn') }).click();
    // … fill email and password on the Keycloak sign-in page, as signInOnKeycloak does
  }
  await expect(page).toHaveURL(/\/invite$/);
}
```

The global setup adds `['Mailpit',`${MAILPIT}/api/v1/info`, 200]` to its checks.

**Tests.** Used by Step 12.2.

**How to check it yourself.** With the stack running: `curl -s 'http://localhost:8025/api/v1/search?query=to:%22ines@acme.test%22' | jq '.messages[].Subject'`
lists the seed's invitation mails.

**Common mistakes.** Reading "the latest message" (another test or the seed can send mail at the same time: filter by
address, subject and the `before` set); printing the mail text in an error message (it holds the secret).

**Review checklist.** No admin credentials; no link in any log or failure message.

#### Step 12.2 — Integration: PRD flow F2

**Why.** The deliverable: the real invite mail, the real registration and verification, the real accept.

**Concepts.** D7, D12; Q19 (clean-up).

**Files.** `e2e-integration/invite.spec.ts`.

**Key code.**

```ts
test('PRD F2 (integration): Olivia invites a new address; the invitee registers, verifies the email and joins Acme Design', async ({ browser, request, t }) => {
  const run = Date.now().toString(36);
  const address = `invitee-${run}@acme.test`;
  const username = `invitee-${run}`;
  const acme = await orgIdBySlug(request, 'olivia@acme.test', 'acme-design');
  const olivia = await profileOf(request, 'olivia@acme.test');

  // 1. Olivia invites, in her own browser context.
  const oliviaContext = await browser.newContext();
  const oliviaPage = await oliviaContext.newPage();
  await signInOnKeycloak(oliviaPage, t, 'olivia@acme.test');
  const beforeInvite = await mailIds(request, address);
  await oliviaPage.goto(`/o/${acme}/invitations`);
  await oliviaPage.getByRole('button', { name: t('invite.open') }).click();
  await oliviaPage.getByLabel(t('invite.addresses')).fill(address);
  await oliviaPage.getByRole('button', { name: t('invite.send') }).click();
  await expect(oliviaPage.getByRole('cell', { name: address })).toBeVisible();
  const link = await waitForLink(request, { address, subject: 'Join Acme Design on Lalo', before: beforeInvite, pattern: INVITE_LINK });

  // 2. The invitee, in a fresh context (never signed in).
  const guest = await browser.newContext();
  const page = await guest.newPage();
  await page.goto(link);
  await expect(page).toHaveURL('http://127.0.0.1:3000/invite'); // the fragment is gone
  await expect(page.getByRole('heading', { name: t('invite.title', { inviter: olivia.displayName, org: 'Acme Design' }) })).toBeVisible();
  const beforeVerify = await mailIds(request, address);
  await page.getByRole('button', { name: t('home.createAccount') }).click();
  await registerOnKeycloak(page, { email: address, firstName: 'Fiona', lastName: 'Invitee' });
  const verify = await waitForLink(request, { address, subject: 'Verify email', before: beforeVerify, pattern: VERIFY_LINK });
  const tab = await guest.newPage(); // Q5: a NEW tab, as many mail programs open the link; local storage is shared
  await tab.goto(verify);
  await finishVerification(tab, t);
  await tab.getByLabel(t('invite.username')).fill(username);
  await tab.getByRole('button', { name: t('invite.join', { org: 'Acme Design' }) }).click();
  await expect(tab).toHaveURL(new RegExp(`/o/${acme}$`));
  await expect(tab.getByRole('navigation', { name: t('shell.navigation') }).getByText(`@${username}`)).toBeVisible();
  expect(await tab.evaluate(() => localStorage.getItem('lalo.invite.pending'))).toBeNull();

  // 3. Clean-up (Q19): Olivia removes the new member, and the test's mail goes.
  const invitee = await profileOf(request, address);
  await removeMember(request, 'olivia@acme.test', acme, invitee.userId);
  await deleteMailTo(request, address);
  await oliviaContext.close();
  await guest.close();
});
```

**Tests:** the one above.

**How to check it yourself.** `make reset && make up && make run && make seed` in `../lalo-backend`, then
`npm run test:integration -- e2e-integration/invite.spec.ts`. While it runs, Mailpit's web UI shows the two mails arrive.

**Common mistakes.** Opening the verification link in a new browser **context** (another profile has neither the token
nor Keycloak's cookies; a new tab of the same context is right, Q5); a fixed address (the second run finds an existing
account; Q19); waiting with `waitForTimeout` for the mail (use the poll).

**Review checklist.** The test leaves Acme Design's active member list as it found it.

#### Step 12.3 — Integration: names and the Member view (read-only)

**Files.** `e2e-integration/members.spec.ts`.

**Tests:** `ORG-19 (integration): Olivia sees احمد and @mehmet in the member list, never a profile name` (احمد is
`:dir(rtl)`, `@mehmet` is `:dir(ltr)`; the page contains neither Ahmed's nor Mehmet's profile display or full name —
read with `profileOf()`, extended with `fullName`); `ORG-07 (integration): Mehmet sees no email addresses and no status
filter`.

**How to check it yourself.** `npm run test:integration -- e2e-integration/members.spec.ts`.

**Common mistakes.** Asserting seeded profile names from memory (read them through the API).

**Review checklist.** Nothing is written.

#### Step 12.4 — Close the milestone

**Files.** The guide ("At a glance": F3 **Done** with the date), `docs/TRD.md` 1.3 (F3 used CO1; say whether backend
change order 2 was merged and synced), this plan (status, section 9), `README.md` (`LALO_MAILPIT_URL` and Mailpit for
`npm run test:integration`).

**How to check it yourself.** Every row of section 7 passes; `npm run verify` passes; `npm run test:integration` passes
against a clean local stack.

---

## 7. Deliverable → test

| Deliverable point | Test file → test name | Command |
| --- | --- | --- |
| ORG-03: three addresses → three correct results | `e2e/invitations/invitations.spec.ts` → `ORG-03: invites three addresses and shows one result per address` | `npm run test:e2e` |
| ORG-03: one `Idempotency-Key` per action | `invitations.spec.ts` → `ORG-03: a lost response is retried with the same Idempotency-Key…`; `features/invitations/api/mutations.test.ts` → `ORG-03: a retried invite sends the same Idempotency-Key`; `InviteDialog.test.tsx` → `ORG-03: a second click after an error sends the same Idempotency-Key` | `npm run test:e2e`, `npm test` |
| ORG-03: client checks, Admin role for Owners only | `invitations.spec.ts` → `ORG-03: wrong and too many addresses…`, `ORG-03: an Admin cannot choose the Admin role`; `addresses.test.ts` (all cases) | both |
| ORG-04: resend cooldown from `Retry-After`; send limit; new key after success | `invitations.spec.ts` → `ORG-04: resend shows the cooldown from Retry-After`, `ORG-04: INVITATION_SEND_LIMIT…`, `ORG-04: a second resend after a success uses a new Idempotency-Key` | `npm run test:e2e` |
| ORG-04: revoke removes the pending row | `invitations.spec.ts` → `ORG-04: revoke removes the pending row` | `npm run test:e2e` |
| ORG-05/06: mocked flow; the token never leaks | `e2e/invitations/invite-flow.spec.ts` → `ORG-05: preview → sign in → accept opens the organization; the token never leaks`; `e2e/invite-fragment.spec.ts` | `npm run test:e2e` |
| Q5: the pending token in local storage (every tab, 30 minutes, cleared on sign-out) | `capture-invite-fragment.test.ts` → `Q5: …`; `auth-session.test.ts` → `ID-04: sign-out removes the pending invitation token…`; `invite-fragment.spec.ts` → `Q5: a second tab of the same browser finds the pending token`; `e2e-integration/invite.spec.ts` (verification link in a new tab) | all three |
| ORG-06: preview without `Authorization`, `no-store`, key without the token | `features/invitations/api/invitation-token.test.ts` → `ORG-06: preview is public, never cached by HTTP and has a constant key` | `npm test` |
| ORG-05: every error code shows its text; token cleared exactly on final results | `invite-flow.spec.ts` → `ORG-05: accept <CODE> shows its text and clears or keeps the token` (and the preview table); `invite-outcome.test.ts` | both |
| ORG-07: Owners and Admins see details; a Member never sees emails or status filters | `e2e/members/members.spec.ts` → `ORG-07: an Owner sees role, status, join date and email`, `ORG-07: a Member never sees email addresses or status filters`; `member-filter.test.ts` | both |
| ORG-08: role change (never one's own, Q11), a refused change | `e2e/members/roles.spec.ts` → `ORG-08: an Owner makes Ahmed a Member`, `ORG-08: a refused change (LAST_OWNER) keeps the role and says why`, `Q11: an Owner has no Change role on their own row`; `member-actions.test.ts`; `features/members/api/mutations.test.ts` | both |
| ORG-09: remove with confirmation; Admin rules | `roles.spec.ts` → `ORG-09: an Admin removes a Member after confirming…`, `ORG-09: an Admin sees no Remove on an Owner…`; `permissions.test.ts`, `member-actions.test.ts` | both |
| ORG-10: leave; the last Owner cannot leave | `roles.spec.ts` → `ORG-10: a Member leaves…`, `ORG-10: the last Owner cannot leave`; `app/access-loss.test.ts` | both |
| ID-11: no data after leaving | `roles.spec.ts` → `ID-11: after leaving, no cached data of the organization remains` | `npm run test:e2e` |
| ORG-17: accept with a chosen username; `USERNAME_TAKEN` keeps the invitation | `invite-flow.spec.ts` → `ORG-17: accept with a chosen username`, `ORG-17: USERNAME_TAKEN keeps the invitation open…` | `npm run test:e2e` |
| ORG-17: change my own username; client checks = backend TRD 12.7 | `e2e/members/names.spec.ts` → `ORG-17: changes my username`, `ORG-17: the client checks match backend TRD 12.7`; `own-names.test.ts` | both |
| ORG-18: Persian nickname with `dir="auto"` and in `<bdi>`; clear it; fewer than two visible characters refused (Q6) | `names.spec.ts` → `ORG-18: a Persian nickname keeps its own direction…`, `Q6: a nickname of one letter and a zero-width space is refused before sending`; `roles.spec.ts` → `ORG-18: احمد in the confirmation sits in <bdi>…`; `MemberName.test.tsx`, `member-label.test.ts`, `own-names.test.ts` | both |
| ORG-19: nickname else `@username` in the list and the sidebar; no profile names; newest label everywhere | `names.spec.ts` → `ORG-19: the sidebar shows the nickname, else @username, never the profile names`; `members.spec.ts` → `ORG-19: …`; `people.test.ts`, `member-label.test.ts`, `MemberName.test.tsx` | both |
| PRD 8 matrix (the hint) | `features/organizations/model/permissions.test.ts` → `PRD 8: …` | `npm test` |
| Dialog: Tab stays inside, Esc, focus returns, axe | `e2e/shared/dialog.spec.ts`; `shared/ui/Dialog.test.tsx`, `ConfirmDialog.test.tsx` | both |
| Integration: PRD flow F2 with Mailpit and the Keycloak pages | `e2e-integration/invite.spec.ts` → `PRD F2 (integration): …` | `npm run test:integration` |
| Integration: names and the Member view | `e2e-integration/members.spec.ts` → `ORG-19 (integration): …`, `ORG-07 (integration): …` | `npm run test:integration` |

---

## 8. Open questions

The owner answered Q1–Q19 on 20 December 2026. The plan implements every answer: the recommended option where the owner
chose it, and the owner's own answers to Q5, Q6, Q11 and Q18. The "Applied" line under each question says where the
answer is recorded and which steps it changed. Four follow-up decisions were taken in the planning session the same day:

- **Q6:** "two characters" means two **visible** characters (the definition of option A). The names dialog refuses a
  shorter nickname; the server does not change (it still accepts 2–100 code points).
- **Q18:** the optional username on "Create organization" moves to milestone **F9**.
- **Q5 follow-up:** `GET /v1/me/invitations` stays an open question (backend PRD Q14, frontend FQ-13). Nothing is
  planned yet.
- **Backend change order 2** ([`co2_prs.md`](../../../lalo-backend/docs/co2_prs.md)) documents BC-11 and BC-12, and
  also the older BC-09 and BC-10. F3 does not wait for it.

### Q1 — `LAST_OWNER`, `CANNOT_REMOVE_SELF` and `MEMBER_NOT_FOUND` are missing from the contract (Contract missing)

The backend returns them (`MembershipService`, `MembershipRules`, backend TRD 9.5: `MEMBER_NOT_FOUND` 404 for role change
and removal, `CANNOT_REMOVE_SELF` 409 for removal, `LAST_OWNER` 409 for role change, removal and leave). But
`contracts/openapi.json` lists for `DELETE /members/{userId}` and `PATCH /members/{userId}` only 403, 404
`ORGANIZATION_NOT_FOUND` and 409 `PROFILE_EMAIL_CONFLICT`, and for `POST /leave` only 409 `PROFILE_EMAIL_CONFLICT`. Same
kind of gap as F2 Q7 (BC-10).

- **A (recommended):** handle all three as backend TRD 9.5 describes (the code proves them), and add **BC-11**: document
  them on each of the three operations.
- **B:** handle only what the contract lists; the three show the generic "We could not do this." until the contract
  changes.

Effect: A — as written. B — Steps 4.4 and 8.1–8.3 lose the specific texts and the `MEMBER_NOT_FOUND` = "already removed"
rule; the `LAST_OWNER` tests assert the generic text.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §11 (BC-11); backend change order 2, PR 1 documents the three codes.
Steps 1.2, 4.4 and 8.1–8.3 handle them now, from backend TRD 9.5.

### Q2 — Retry rules for the F3 writes (TRD unclear)

TRD 7.3 has no rows for the F3 writes. Proposal (Step 1.3): PATCH names and role, DELETE member and invitation, and
accept use the PATCH rule (network, 408, 5xx; 3 retries); invite and resend use the `Idempotency-Key` rule; leave is
never retried automatically; `404 MEMBER_NOT_FOUND` after a remove counts as "already removed".

- **A (recommended):** the table of Step 1.3.
- **B:** no automatic retries for any F3 write except invite and resend; the person clicks again.
- **C:** as A, and also retry leave after a network error (a lost success then ends with the access-loss notice "You are
  no longer a member of …" instead of "You left …").

Effect: Step 1.3 and the `retry` options in Steps 4.4, 9.3, 11.1; B drops the retry tests of accept and remove.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §7.3 has the F3 rows of Step 1.3.

### Q3 — `/invite`: which results clear the token, and their texts (TRD unclear)

TRD 10.5 step 7 lists five codes and says "clear the token on every final error" without saying which errors are final.
The contract adds `EMAIL_NOT_VERIFIED`, `USERNAME_TAKEN`, `PROFILE_EMAIL_CONFLICT`, `VALIDATION_FAILED`, `RATE_LIMITED`
(preview), `UNAUTHENTICATED` and `PAYLOAD_TOO_LARGE`. Proposal:

| Step | Result | Final (clear the token)? | The page shows |
| --- | --- | --- | --- |
| preview | 404 `INVITATION_NOT_FOUND`, 410 `INVITATION_EXPIRED`, 400 (bad token) | yes | the code's text |
| preview | 409 `INVITATION_ALREADY_USED` | yes | the text, and "Go to your organizations" when signed in |
| preview | 429, network, 5xx | no | the text and Try again (reads already retry 3 times) |
| accept | 200 | yes | the organization opens |
| accept | `INVITATION_NOT_FOUND`, `INVITATION_EXPIRED`, `MEMBER_LIMIT_REACHED`, `PROFILE_EMAIL_CONFLICT` | yes | the text |
| accept | `INVITATION_ALREADY_USED` | yes | the text and "Go to your organizations" |
| accept | 403 `INVITATION_EMAIL_MISMATCH` | yes | the text and a **Sign out** button ("…then open the invitation link again") |
| accept | 409 `USERNAME_TAKEN`, 400 on `username` | no | the error on the username field |
| accept | 403 `EMAIL_NOT_VERIFIED`, 401, 413, 429, network, 5xx, an unknown code | no | the text; Join works again |

- **A (recommended):** the table.
- **B:** every non-2xx is final except `USERNAME_TAKEN` and a username validation error (simpler; a network error then
  forces the person to open the email link again).
- **C:** nothing is final except 200; the token simply expires after 30 minutes.

Effect: Step 9.2 (the table), Steps 11.2 and 11.3, TRD 10.5.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §10.5 step 7 is the table above (Step 9.2).

### Q4 — Accept automatically after sign-in, or with a Join button? (TRD unclear)

TRD 10.5 step 6 ("Signed in: POST accept → 200 → …") reads like an automatic accept. ORG-05 and ORG-17 want an optional
username at accept time, and joining an organization is a decision the person should see.

- **A (recommended):** signed in → the preview, an optional username field and a "Join Acme Design" button.
- **B:** accept automatically after sign-in, without a username (the server picks one); the person changes it later in
  "Your names".
- **C:** accept automatically, then open the names dialog once.

Effect: A — Steps 11.2 and 11.3 as written. B and C — one click fewer; ORG-17's "choose when joining" is then met only
through the later dialog (B) or an extra step (C); the ORG-17 accept tests change.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §10.5 step 6 (a Join button with an optional username; no automatic
accept).

### Q5 — The token lives in one tab; a verification link opened in another tab loses it (TRD unclear)

Keycloak requires email verification (PRD flow F2 step 4). Many mail programs open the verification link in a **new**
tab. Keycloak can finish the sign-in there (the OIDC state is in local storage, so `/callback` works) and the app returns
to `/invite` — but the token is in the first tab's session storage, so the new tab shows "No invitation found".

- **A (recommended):** keep session storage (TRD 10.5, 10.7). When signed in, the "missing" text says "You are signed in.
  Open the link in your invitation email again to join." One more click; no secret in storage that every tab shares.
- **B:** local storage with the same 30-minute limit (every tab sees it; cleared on sign-out and on final results).
  Smoother, but the token is in every tab of the app and survives a browser restart within the 30 minutes.
- **C:** ask other open tabs for the token over a `BroadcastChannel` (complex; fails when the first tab was closed).

Effect: A — one text (Step 11.2). B — `storage.ts`, `capture-invite-fragment.ts`, the F0 tests, TRD 10.5 and 10.7.

Answer: **B**

- Keep Keycloak's own verification link. Opened in a new tab of the same browser, it verifies the email and finishes the
  sign-in (the tabs share Keycloak's session cookie). The tab goes to `/callback`, then to `returnTo=/invite`, and now finds
  the token: the Join screen of Q4 A. Check this once by hand: register through `/invite`, then open the Mailpit link in a
  new tab.
- Local storage under `lalo.invite.pending`, with the same 30-minute limit. Clear it on sign-out and on every final result
  (Q3). The extra risk is small: the token lets only the invited, verified address join, and the preview shows only the
  organization, the inviter and the expiry. A script that can read local storage can already act with the session.
- Not chosen: magic links (`p2-inc/keycloak-magic-link`). They do not fix this question, because the new tab still lacks
  the token. They also turn the verification mail into a sign-in without password or MFA (by default reusable for one
  day), need a `manage-users` service account or custom Keycloak Java code, and use the Elastic License 2.0, which the
  license policy (backend TRD 3.4, TC-02) does not allow without an ADR. Cost: about 7–12 days, plus a check on every
  Keycloak upgrade.
- Follow-up (not F3): `GET /v1/me/invitations` lists pending invitations for the signed-in person's verified address, and
  the app joins by invitation ID (the server already checks the address on accept). Then `/invite` needs no token after
  sign-in, and verification works on another device or after 30 minutes. Contract change; about 2–3 days.

Applied (20 December 2026): new Step 1.4 moves the pending token to local storage (`localStore`), removes an expired
value at start, and makes sign-out clear it there. Steps 11.2, 11.3, 12.1 and 12.2 read local storage; the PRD F2
integration test now opens the verification link in a **new tab** of the same browser context, so it also proves this
answer. The "missing" text of option A stays for a person who comes back after 30 minutes or on another device.
Frontend TRD 0.4.0 §§4.3, 7.1, 10.5, 10.7 and FR-01. The follow-up is recorded as backend PRD Q14 and frontend FQ-13
(open, not planned).

### Q6 — When is a nickname "visible"? (Contract unclear)

The contract says "Use @username when nothing is visible", and the server accepts a nickname of two zero-width spaces
(2 code points, `Text.singleLine` trims only space separators). Nothing defines "visible".

- **A (recommended):** the rule of Step 3.2: the nickname needs one character that is not white space, not a
  default-ignorable code point, not a control or format character, not a lone combining mark and not U+2800.
  **BC-12** asks the backend to write the same rule into backend TRD 9.2, so the mobile apps agree.
- **B:** only `trim() === ''` counts as empty; zero-width nicknames show as an empty label.
- **C:** ask the backend to refuse such nicknames with `400` (the client rule then only gives early feedback).

Effect: Step 3.2 and its tests; the BC row.

Answer: **A**, with one change: the nickname needs at least two characters that are not white space.

Clarified on 20 December 2026: "not white space" means **visible** in the sense of option A (so two zero-width spaces
still do not count), and the names dialog refuses a nickname with fewer than two visible characters before sending
(field reason `VISIBLE`). The server keeps accepting 2–100 code points and stores the value unchanged (backend CO1 Q5).

Applied (20 December 2026): Steps 3.2 (`visibleCount()`, `hasVisibleNickname()`), 4.2 (`checkNickname()` returns
`VISIBLE`), 1.2 and 6.2 (texts), 6.3 (test). Frontend TRD 0.4.0 §8.11 and BC-12; backend TRD 0.3.28 §9.2 and PRD 0.4.1
ORG-18 and ORG-19 define the rule for every app; backend change order 2, PR 3 writes it into the OpenAPI `nickname`
descriptions.

### Q7 — Names of people who left or were removed, in the Owner/Admin member list (TRD unclear)

TRD 8.11: "People who left or were removed show 'Removed member'." But Owners and Admins can list exactly those people
(ORG-07: status filter), and a page of identical "Removed member" rows is useless. The member list sends their
`username` and `nickname`.

- **A (recommended):** in the Owner/Admin member list only, show their names with the status and the end date ("Left
  10 December 2026"); everywhere else (timelines, DMs, groups, search) "Removed member".
- **B:** "Removed member" everywhere; Owners and Admins tell them apart by the email address only.

Effect: Step 7.2 (`MemberRow`) and the TRD 8.11 text.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §8.11.

### Q8 — Where the shared pieces live (Suggestion)

TRD 6.1 has `features/members` and `features/invitations`, but no place for code that several features share.

- **A (recommended):** the people entry and the page helper in `shared/api` (cache plumbing beside the key factory);
  `can()` in `features/organizations` (members and invitations import it; organizations imports neither); `memberLabel()`
  and `<MemberName>` in `features/members` (F4 and F6 import them).
- **B:** a new `features/people` for the people entry, `memberLabel()` and `<MemberName>` (TRD 6.1 change).
- **C:** everything in `features/members`; then `organizations` cannot write my own names, and the sidebar reads only the
  organization detail.

Effect: file paths and imports only.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §§6.1 and 6.2.

### Q9 — Dialog: wrap `Tab` at both ends in addition to `showModal()` (Suggestion)

`showModal()` makes the page inert; after the last control, Chromium moves focus to the browser's toolbar and then back
into the dialog. APG: `Tab` does not move focus outside a modal dialog.

- **A (recommended):** the small wrap of Step 2.1; the e2e test asserts that focus never leaves the dialog.
- **B:** rely on the browser; the e2e test then accepts `<body>` (focus in the toolbar) between cycles.

Effect: about 15 lines in Step 2.1 and one assertion in Step 2.3.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §8.8.

### Q10 — Lists: "Show more" without virtualization, and the default filters (Suggestion)

AGENTS.md says "long lists use `@tanstack/react-virtual`"; TRD 8.6 sets its rules for the timeline only. The member list
loads 50 rows per click; 10 clicks are 500 light rows.

- **A (recommended):** no virtualization in F3: `memo` rows and Show more. F8 member search is how people find someone in a
  large organization; F10 measures with 2,000 rows. Default filters: Members → **Active**, Invitations → **Pending**.
- **B:** virtualize the member list now (`useVirtualizer`, the next page near the end, `aria-setsize`/`aria-posinset`).
- **C:** as A, with **Everyone** as the default member filter for Owners and Admins (the server's default).

Effect: B adds about 150 lines to PR 07 and an e2e test for the number of rows in the DOM; C changes `member-filter.ts`.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §§8.1 and 8.7, `AGENTS.md` (performance rule) and the guide's rules
table now say that the timeline is virtualized and that member and invitation lists use Show more.

### Q11 — Changing roles: a dialog, and an Owner's own role (PRD unclear)

The backend lets an Owner demote themselves when another Owner remains (backend TRD 8.8).

- **A (recommended):** "Change role" opens a dialog with three radio options; an Owner sees it on their own row too,
  with a warning when they give up Owner.
- **B:** as A, but never on the own row (an Owner who wants to step down asks another Owner, or leaves).
- **C:** an inline `<select>` in the row that saves on change.

Effect: `rowActions()` and `ChangeRoleDialog`; C removes the dialog (and makes a wrong arrow key change a role).

Answer: **B**. The UI does not need to offer self-demotion.

Applied (20 December 2026): `rowActions()` never offers Change role on the viewer's own row (Step 7.2);
`ChangeRoleDialog` has no own-row warning (Step 8.1); the mutation no longer refreshes "my own role" after a role
change (Step 4.4). An Owner who wants to step down makes another member an Owner and asks them, or leaves. A role change
can still fail with `LAST_OWNER` (for example after a change in another tab), so the dialog keeps that text
(Step 8.4). Frontend TRD 0.4.0 §8.1.

### Q12 — Where "Leave" and "Your names" live (Suggestion)

- **A (recommended):** Leave in organization Settings, as a "Leave this organization" section (everyone can open
  Settings, F2 Q8); "Your names" from the sidebar user area and from the own row of the member list.
- **B:** both in the sidebar user area.
- **C:** Leave on the own row of the member list; names only in the sidebar.

Effect: Steps 6.1, 7.2, 8.3 and TRD 8.1.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §8.1.

### Q13 — Pasted addresses: separators, "Name <address>", duplicates and the 50 limit (TRD unclear)

The backend counts 1–50 entries **before** removing duplicates and accepts only plain addresses.

- **A (recommended):** commas, semicolons, the Arabic comma and semicolon, and white space separate entries; "Name
  <address>" takes the address inside `< >`; the client removes duplicates and sends at most 50 unique addresses (so 55
  pasted lines with 5 duplicates are fine); any invalid entry blocks sending and is listed.
- **B:** as A, without "Name <address>".
- **C:** one address per line only.

Effect: Step 9.1 only.

Answer: **A**

Applied (20 December 2026): Step 9.1 as written.

### Q14 — Resend cooldown: where does the waiting time come from? (Suggestion)

- **A (recommended):** only from the server: a `429` with `Retry-After` disables that invitation's Resend with "You can
  send it again in about N minutes." Nothing is computed from `lastSentAt` (no clock skew, no copy of the 5-minute rule).
- **B:** also disable Resend in advance when `lastSentAt` is less than 5 minutes ago (fewer 429s; the rule is copied into
  the client and drifts if the backend changes it).

Effect: Steps 9.2 and 10.2.

Answer: **A**

Applied (20 December 2026): Steps 9.2 and 10.2 as written.

### Q15 — No optimistic updates in F3 (Suggestion)

See D2.

- **A (recommended):** write the server's answer (role change, resend, names) or invalidate (remove, revoke, invite);
  show pending states.
- **B:** optimistic role change and revoke, with rollback.

Effect: B adds `onMutate` and rollback code and tests to Steps 4.4 and 9.3.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §7.4.

### Q16 — Leaving reuses the access-loss cleanup (Suggestion)

TRD 7.9 defines the cleanup for a lost membership; leaving needs the same order-sensitive steps with a friendly notice.

- **A (recommended):** `createOrgExit()` with `exit(orgId, 'LEFT')` for both; notice "You left {org}."; features reach it
  through a small app context.
- **B:** the leave mutation cleans up by itself inside `features/members` (navigate, remove, forget, notify).

Effect: Step 8.3; B repeats the order-sensitive steps in a second place.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §7.9.

### Q17 — "Invited by" in the invitation list (Contract missing)

`InvitationResponse.invitedBy` is a user ID only.

- **A (recommended):** no "Invited by" column in F3.
- **B:** show the inviter's label when the people entry knows that person (after the member list loaded), else nothing.
  Inconsistent from visit to visit.
- **C:** A now, and **BC-13**: ask the backend for the inviter's `username` and `nickname` in the list.

Effect: Step 10.2 only (C adds a BC row).

Answer: **A**

Applied (20 December 2026): Step 10.2 as written; no BC-13.

### Q18 — An optional username when creating an organization (Scope)

PRD ORG-01 and ORG-17 now let the creator choose a username (`CreateOrganizationRequest.username`), but the F3 scope
list does not mention it.

- **A (recommended):** add an optional "Your username" field to the create form in F3, as **Step 6.4** (about 60 lines:
  the field, the same `normalizeUsername()`/`checkUsername()` from `shared/lib/username.ts`, and one e2e test
  `ORG-17: create an organization with a chosen username`).
- **B:** leave it for later; the server picks a username and the person changes it in "Your names".

Effect: A adds Step 6.4 to PR 06 and `username` to `CreateOrgBody` (F2's `org-form.ts`).

Answer: **B**

Applied (20 December 2026): Step 6.4 now only points to F9; milestone **F9** adds the field (guide, F9 scope and
deliverable). Frontend TRD 0.4.0 §1.1 maps the username on create (ORG-01, ORG-17, PRD flow F1 step 7) to F9. Until
then the creator gets a server-chosen username and can change it in "Your names".

### Q19 — Integration tests that write data; the Mailpit address (Process)

F2 Q16 kept integration tests read-only. PRD flow F2 creates a Keycloak account, an invitation and a membership in Acme
Design on every run.

- **A (recommended):** a unique address per run (`invitee-<time>@acme.test`); at the end Olivia removes the new member
  through the API and the test deletes its mail; the Keycloak account and the accepted invitation row stay until
  `make reset`. Mailpit's address comes from `LALO_MAILPIT_URL` (default `http://localhost:8025`), and the global setup
  checks `/api/v1/info`.
- **B:** no clean-up (`make reset` clears everything).
- **C:** a fixed address; skip the test when the account already exists.

Effect: Steps 12.1 and 12.2.

Answer: **A**

Applied (20 December 2026): frontend TRD 0.4.0 §9.4 (Mailpit check, tests that write data and clean up).

---

## 9. Reports

Filled after each PR: what changed, the `npm run verify` table, follow-ups.

### PR 00 — Done

Synced the backend contracts and generated types. Memberships now carry usernames and nicknames. Member responses can omit private details. Updated the settings fixture and fake API. Prettier aligned the AGENTS.md table. All 266 unit tests and 46 browser tests passed.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 2.9 |
| typecheck | passed | 4.1 |
| lint | passed | 13.9 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.5 |
| licenses | passed | 0.6 |
| unit-tests | passed | 11.5 |
| build | passed | 1.0 |
| bundle-size | passed | 0.1 |
| e2e | passed | 13.1 |

### PR 01 — Done

Checked the recorded decisions. Added keys for finding related cached data, error texts, date formatting and retry tests. Pending invitations now survive a new tab and clear on expiry at startup or sign-out. The cross-tab Chromium test passed.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.2 |
| typecheck | passed | 2.0 |
| lint | passed | 5.6 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 5.1 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 8.4 |

### PR 02 — Done

Added reusable native dialogs. Confirmations focus Cancel first and block actions during a request. Tests cover fresh forms, focus recovery when the opener disappears, keyboard navigation, blocked background clicks and accessibility.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.4 |
| typecheck | passed | 2.1 |
| lint | passed | 6.3 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 6.8 |
| build | passed | 0.7 |
| bundle-size | passed | 0.0 |
| e2e | passed | 10.3 |

### PR 03 — Done

Added a shared record of names per organization. The last response wins, and only views of a changed person update. Tests cover invisible characters, Persian names, removed people, page updates and organization loading. Updated the layout fixtures to include the membership fields.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.6 |
| typecheck | passed | 2.3 |
| lint | passed | 6.5 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.7 |
| licenses | passed | 0.4 |
| unit-tests | passed | 6.6 |
| build | passed | 0.6 |
| bundle-size | passed | 0.1 |
| e2e | passed | 8.8 |

### PR 04 — Done

Centralized permissions and name checks. Added paged member requests and writes. Tests verify that role changes replace loaded rows, removal refreshes all filters, a refusal reloads permissions, and leaving never retries.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.3 |
| typecheck | passed | 2.3 |
| lint | passed | 7.7 |
| rtl-classes | passed | 0.1 |
| api-types | passed | 0.5 |
| licenses | passed | 0.4 |
| unit-tests | passed | 7.3 |
| build | passed | 0.6 |
| bundle-size | passed | 0.0 |
| e2e | passed | 9.6 |

### PR 05 — Done

The browser tests can now open Acme with a chosen role and simulate member and invitation requests, including failures and repeated requests. The existing browser suite passed. PRs 06–11 exercise these new test helpers.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.3 |
| typecheck | passed | 2.0 |
| lint | passed | 5.9 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 6.7 |
| build | passed | 0.5 |
| bundle-size | passed | 0.1 |
| e2e | passed | 9.2 |

### PR 06 — Done

The sidebar uses the organization nickname or @username. The names dialog previews changes, checks both fields, and submits changed values only. Updated earlier browser assertions for profile privacy. Loading the organization layout on demand keeps the initial download within budget. All 52 browser tests passed.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.3 |
| typecheck | passed | 2.5 |
| lint | passed | 6.6 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.4 |
| licenses | passed | 0.4 |
| unit-tests | passed | 6.8 |
| build | passed | 0.6 |
| bundle-size | passed | 0.0 |
| e2e | passed | 10.0 |

### PR 07 — Done

Added the member list with pagination, role-based details, and an edit button for your own names. Changing the status adds a history entry so Back restores the previous filter. Tests confirmed privacy, both text directions and updated labels on cached pages. All 55 browser tests passed.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.3 |
| typecheck | passed | 2.2 |
| lint | passed | 6.0 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.4 |
| unit-tests | passed | 7.0 |
| build | passed | 0.6 |
| bundle-size | passed | 0.0 |
| e2e | passed | 10.5 |

### PR 08 — Done

Owners can change other roles. Managers can remove eligible members, and everyone can leave through Settings. Leaving and losing access share one cleanup path. Dialogs keep the target ID while permissions reload, so a refusal stays visible and private details disappear. All 60 browser tests passed.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.4 |
| typecheck | passed | 2.2 |
| lint | passed | 6.8 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 7.9 |
| build | passed | 0.6 |
| bundle-size | passed | 0.0 |
| e2e | passed | 12.6 |

### PR 09 — Done

Added address parsing, invitation requests, resend timing, and rules for keeping or clearing a link. Tests verify that retries reuse one key, a rate limit is shown immediately, and each server response updates the affected lists. Mixed pasted addresses keep their order.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.4 |
| typecheck | passed | 2.2 |
| lint | passed | 6.5 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.4 |
| unit-tests | passed | 7.0 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 11.8 |

### PR 10 — Done

Owners and Admins can invite people, check each result, filter invitations, resend and revoke. The browser tests cover lost responses, role limits, cooldowns and accessibility. Loading page code on demand keeps the first download within budget. All 65 browser tests passed.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.4 |
| typecheck | passed | 2.2 |
| lint | passed | 7.0 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 6.9 |
| build | passed | 0.5 |
| bundle-size | passed | 0.1 |
| e2e | passed | 13.3 |

### PR 11 — Done

The invitation page shows who invited you, the organization and the expiry. After sign-in or registration, you can choose a username and join. Temporary errors keep the link available. Final results clear only the matching stored link. Tests cover token privacy, mixed text direction, accessibility and error recovery. All 359 unit and component tests and 80 browser tests passed.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.7 |
| typecheck | passed | 2.7 |
| lint | passed | 12.9 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 7.8 |
| build | passed | 0.6 |
| bundle-size | passed | 0.0 |
| e2e | passed | 14.9 |

### PR 12 — Done

The real invitation test checks both emails, registration, verification in a new tab, joining with a chosen username and cleanup. Two member tests check name direction and privacy. The sign-in and two-tab tests now expect the membership username.

`npm run test:integration` passed twice with all 14 tests. The last run took 18.6 seconds. We seeded fresh, isolated PostgreSQL and Valkey services and reused the local Keycloak and Mailpit services to preserve existing data. The test removes the member and mail. Test accounts and invitation records remain as agreed in Q19.

We synced the CO2 OpenAPI contract from the local backend branch `co2/pr03` and regenerated the TypeScript API types. TRD 0.4.2 marks BC-09 through BC-12 as done. The contract now documents when a 404 can occur, which errors organization and member actions can return, and when to show `@username` instead of a nickname. The app already follows these rules.

`npm run verify` passed with 359 unit and component tests and 80 browser tests.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 1.5 |
| typecheck | passed | 2.3 |
| lint | passed | 7.5 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 7.0 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 16.4 |

**Milestone done when:** every row of section 7 passes; `npm run verify` passes on the last PR;
`npm run test:integration` passes against a clean local stack (`make reset && make up && make run && make seed`);
the TRD and the changelog reflect the answers; the guide's "At a glance" row for F3 says **Done**.
