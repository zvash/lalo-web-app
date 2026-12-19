# Milestone F2 — App shell, organizations and profile: PR plan

Status: **Done** (20 December 2026) — the owner answered Q1–Q18 in [section 8](#8-open-questions) on 19 December 2026 ·
Written 19 December 2026 for frontend TRD 0.2.1 · Revised the same day for the English-only UI (Q1, Q11, Q16;
backend PRD 0.4 Q12; frontend TRD 0.3.0): new PR 00, and Steps 1.1, 1.4, 2.1, 3.5, 6.1, 8.1, 8.6, PR 11 and 12.1 changed

Sources read: `AGENTS.md`, `CLAUDE.md`, `README.md`; `docs/TRD.md` sections 1.3, 4, 6, 7.1, 7.3, 7.4, 7.9,
8.1, 8.2, 8.3, 8.4, 8.7, 8.8, 8.9, 8.10, 9.1–9.8, 10.2, 10.7, 10.8, 11, 12, FE-ADR-011/013/014/015 and Appendix A;
`docs/TRD-changelog.md`; `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (F2, plan file structure,
prompts, learning path); `docs/plans/f1_prs.md` (structure, design, answers, reports);
`docs/plans/prompts/milestone_f1.md`; `contracts/openapi.json` (`/v1/me`, `/v1/orgs`, `/v1/orgs/{orgId}`,
`MeResponse`, `UpdateMeRequest`, `MyMembershipResponse`, `CursorPageMyOrganizationResponse`,
`MyOrganizationResponse`, `OrganizationResponse`, `CreateOrganizationRequest`, `UpdateOrganizationRequest`,
`Problem`, `ValidationProblem`, `FieldViolation`, the shared responses); all of `src/` that F2 touches
(`main.tsx`, `app/**`, `shared/api/**`, `shared/config/runtime-config.ts`, `shared/lib/{storage,ids,datetime}.ts`,
`shared/i18n/**`, `shared/ui/Avatar.tsx`, `features/{auth,profile,preferences,composer}/**`,
`mocks/sample-data.ts`, `styles/app.css`); `e2e/**`, `e2e-integration/**`; `eslint.config.js`,
`playwright*.config.ts`, `vite.config.ts`, `vitest.config.ts`, `tsconfig*.json`, `config/bundle-budget.json`,
`public/config.json`, `scripts/{verify,check-rtl-classes}.mjs`, `package.json`; installed type definitions of
`@tanstack/query-core` 5.108 (`QueryCacheConfig`, `MutationCacheConfig`) and `react-router` 8.5 (`router.navigate`).
Backend: `../lalo-backend/docs/TRD-v3.md` (now 0.3.25) §§8.1, 9.1, 9.2, 9.4, 9.5, 9.6, 12.7, 14.8;
`../lalo-backend/docs/PRD-v3.md` ID-01…ID-19, USR-01…USR-08, ORG-01…ORG-16, section 8 and flow F1;
`../lalo-backend/api/openapi.json` (compared with our copy); backend source `shared/Text.java`,
`organizations/.../Slug.java`, `CreateOrganizationRequest.java`, `OrganizationService.java` (to mirror the
normalization exactly and to confirm `SLUG_TAKEN` on PATCH); `dev/seed/seed.sh` and TRD 14.8 (seeded accounts).

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner). Then read
[Design](#4-design) and the [open questions](#8-open-questions): eighteen points where the TRD, the PRD or the
contract is unclear, or where I suggest another design. The code in [section 6](#6-steps) implements **your
answers**: the recommended option for Q2–Q15, Q17 and Q18, and your own answers to Q1, Q11 and Q16 (an English,
left-to-right UI; user content keeps its own direction). [PR 00](#pr-00--english-only-ui-mf2pr00) removes the
Persian UI that F0 and F1 built. Usernames and nicknames (backend PRD ORG-17–ORG-19) are not part of F2: F3 adds
them after backend change order 1.

---

## 1. Deliverable

From the F2 section of the development guide. Every point has a test that proves it. Test names start with
the PRD requirement ID (TRD 6.4). [Section 7](#7-deliverable--test) maps each point to its file and command.

**End-to-end, mocked** (production build, one English project `chromium`, axe in every test)

- **English-only UI (Q1)** — every page has `<html lang="en" dir="ltr">`; there is no language picker; a stored
  `lalo.ui.locale` is removed at start; the sign-in redirect has no `ui_locales`. A Persian paragraph and an
  English paragraph keep their own direction in the English UI. → `Q1: the UI is English and left to right on
  every page`, `Q1: the sign-in redirect sends no ui_locales`, `TRD 8.4: Persian and English messages keep their
  own direction in the English UI`

- **ORG-01** — create an organization; the first attempt fails on the network (the fake server creates the
  organization, then the response is lost), the automatic retry sends the **same** `Idempotency-Key`, the
  server replays the stored 201, and the new organization opens. Exactly one organization is created.
  → `ORG-01: a retried create sends the same Idempotency-Key and opens the new organization`
- **ORG-01** — a taken short name shows a field error. → `ORG-01: SLUG_TAKEN shows an error on the short name`
- **ORG-02** — an Admin renames the organization; the short name (slug) field is read-only for the Admin and
  editable for an Owner. → `ORG-02: an Admin renames the organization and cannot edit the short name`,
  `ORG-02: an Owner can change the short name`
- **USR-02** — edit the profile: the names and the time zone are saved with `PATCH /v1/me`, which carries exactly
  the changed fields (never `locale`, Q1); a Persian display name keeps its own direction in the form.
  → `USR-02: saves the names and the time zone`, `USR-02: a Persian display name keeps its own direction`
- **ID-11 (client)** — a `403 NOT_A_MEMBER` on an organization request removes every `['org', orgId, …]` cache
  entry (checked with the test hook of Q2) and shows the organization picker with a notice. Two paths: a query
  and a mutation. → `ID-11: a 403 NOT_A_MEMBER on a query removes the organization's cache and opens the picker
  with a notice`, `ID-11: a 403 NOT_A_MEMBER on save does the same`
- **Responsive** — at 390 × 844 the app shows one pane, with a back button at the start (left) edge whose arrow
  points left. → `shell: at 390 × 844 shows one pane with a back button that points to the start`
- **axe** — zero violations on every new screen and state: picker (list, empty, notice),
  create (empty, field errors), shell (desktop, switcher open, phone list pane, phone main pane), settings
  (Owner, Admin, Member, saved), profile (form, saved).

**Unit and component** (Vitest)

- Key factory: `TRD 7.4: every organization key starts with ['org', orgId]`,
  `TRD 7.9: removing the organization prefix removes only that organization`.
- One key per action: `ORG-01: a second click with the same body reuses the Idempotency-Key`,
  `ORG-01: the create mutation retries a lost response with the same Idempotency-Key`.
- Access loss: `ID-11: NOT_A_MEMBER removes every key of that organization and keeps the others`,
  `ID-11: the open organization is left before its data is removed`.
- English UI: `Q1: a stored lalo.ui.locale is removed at start`.
- Error map: `TRD 8.10: every known error code has an English text`,
  `TRD 8.10: an unknown code falls back to the text of its status family`.
- Lint rule: `TRD 6.2: a model file cannot import React` (runs the real `eslint.config.js`).

**End-to-end, integration** (`npm run test:integration`, real Keycloak and backend, read-only)

- `USR-04 (integration): Olivia lands in Acme Design`
- `ID-10 (integration): Gus sees only Globex` (tenant isolation visible in the UI)
- `ID-10 (integration): an Acme link shows Gus the picker with a notice`
- `ORG-02 (integration): the short name is editable for Olivia and read-only for Ahmed` (nothing is saved)

---

## 2. Baseline

### 2.1 What exists in the web app (F0 and F1)

| Area | What exists | F2 reuses it for |
| --- | --- | --- |
| Query client | `app/query-client.ts`: `staleTime` 30 s, `gcTime` 5 min, `refetchOnWindowFocus: false`, read retries (`shouldRetryQuery`), `mutations.retry: false` | adds `QueryCache`/`MutationCache` `onError` (access loss, Step 5.2) |
| Query keys | `shared/api/query-keys.ts` has only `me()` | the full TRD 7.4 factory (Step 1.2) |
| Profile query | `features/profile/api/queries.ts`: `meQuery(api)` (`['me']`, 60 s) | memberships for `/`, display name, the profile form |
| API client | `shared/api/client.ts`: one openapi-fetch client; bearer middleware that **clones each request before it is sent** and retries once after a 401 with the same headers (so the same `Idempotency-Key`); 20 s timeout | every F2 request |
| Errors | `ApiError` (`status`, `code`, `traceId`, `fieldErrors`, `retryAfterMs`), `unwrap()`, `unwrapModel()`, `ErrorCodes` (no `SLUG_TAKEN`, `IDEMPOTENCY_KEY_REUSED`, `PAYLOAD_TOO_LARGE`, `NETWORK_ERROR` yet) | forms, error texts |
| Models | `shared/api/models.ts`: `Me`, `MyMembership`, `MyOrganization`, `Organization`, `OrgRole`, `CursorPage<T>`. `Strict<>` is **shallow**: `Me['memberships']` items keep optional fields | org pages need `unwrapPage()` (Step 4.2) |
| IDs | `shared/lib/ids.ts`: `newIdempotencyKey()` (UUIDv7, branded type), `isUuid()` | one key per action, URL checks |
| Storage | `shared/lib/storage.ts`: `StorageKeys`, `localStore` (with `watch`), `sessionStore` | `lalo.ui.lastOrg.v1` (Q4) |
| i18n | `shared/i18n`: `changeUiLocale()` (stores `lalo.ui.locale`, sets `<html lang dir>`), `resolveUiLocale()`, `SUPPORTED_LOCALES` (`en`, `fa`), `directionOf()`; typed keys; `locales.test.ts` checks equal keys and `{{variables}}` | PR 00 keeps only English (Q1); error texts |
| Language picker | `features/preferences/ui/LanguageSelect.tsx` (local only), used by `StartPage` and the design preview | PR 00 deletes it (Q1) |
| RTL test setup | Playwright projects `chromium-ltr`, `chromium-rtl`, `firefox-ltr`, `webkit-rtl`, `mobile-chromium-rtl`, `integration-ltr`, `integration-rtl`; `isRtl` fixture; `smoke.spec.ts` language switch; `sign-in.spec.ts` checks `ui_locales`; `preview-shell.spec.ts` sidebar side; the Composer's send icon `rtl:-scale-x-100` | PR 00: one English project per browser; content direction checks stay |
| Routes | `app/router.tsx`: `/` → `HomePage` (F1 "You are signed in"), `/callback`, `/signed-out`, `/invite`, `/dev/preview`, `*`; `RootLayout` (auth gate by route `handle`); `SignedInGate` (loads `['me']`, account screens, `key={userId}`) | F2 replaces `HomePage` with the start redirect (Step 7.2) |
| Error screens | `RouteErrorPage`, `RootErrorBoundary`, private `reportError()` in `app/errors/ErrorScreens.tsx` | `reportError` moves to `shared/lib` (Step 2.3) |
| Design preview | `app/routes/ShellPreviewPage.tsx`: `flex h-dvh`, skip link, `nav` sidebar `hidden w-72 md:flex bg-sidebar`, `main#main`; sidebar tokens | the real shell copies this layout (Step 8.2) |
| UI primitives | `shared/ui/Avatar.tsx` (initials, color from ID) | user area of the sidebar |
| e2e support | `fixtures.ts` (`t()`, `isRtl` until PR 00, axe, CSP and page-error guard), `FakeKeycloak`, `FakeApi` (only `GET /v1/me`), `signIn()` waits for "You are signed in", `preview-shell.spec.ts` (sidebar side check by bounding boxes) | `FakeApi` grows (Step 6.1); F1 specs wait for the organization page (Step 7.5) |
| Integration | `e2e-integration/` with `signInOnKeycloak()` (waits for "You are signed in"), `displayNameOf()` (token from `lalo-dev-cli`) | Step 12.1 |
| ESLint | module boundaries, single owners of `fetch`, storage, WebSocket, HTML; **no rule for `model/` yet**. Today no `model/` file imports React or uses `window`/`document` (checked) | Step 1.3 |

### 2.2 What the backend offers today

Our `contracts/openapi.json` and `../lalo-backend/api/openapi.json` are identical for the three F2 paths (only an
`operationId` differs). The backend copy also has the group paths of backend milestones 14–15; F6 needs them
(Q15).

| Operation | Request | Success | Errors the UI handles |
| --- | --- | --- | --- |
| `GET /v1/me` | — | `MeResponse`: `userId`, `email`, `fullName`, `displayName`, `timeZone`, `locale`, `memberships[]` (`orgId`, `name`, `slug`, `role`; ACTIVE only, ordered like `GET /v1/orgs`, `[]` when empty) | F1 screens; `404 NOT_FOUND` still undocumented (BC-09, Q18) |
| `PATCH /v1/me` | `UpdateMeRequest`: `fullName`, `displayName` (1–100 code points, single line), `timeZone` (`UTC` or an IANA region in the JDK), `locale` (BCP 47, ≤ 35; F2 never sends it, Q1). Missing, `null` and unknown fields are ignored | 200 `MeResponse` (the whole profile) | `400 VALIDATION_FAILED` (`NOT_BLANK`, `SIZE`, `PATTERN`, `INVALID_FORMAT` for time zone and locale), `413` |
| `GET /v1/orgs?cursor&limit` | `limit` 1–100, default 50; opaque `cursor` | `CursorPage<MyOrganizationResponse>`: `id`, `name`, `slug`, `role`, `joinedAt`; sorted `joinedAt ASC, id ASC`; `nextCursor: null` at the end | `400` on a bad cursor |
| `POST /v1/orgs` | header `Idempotency-Key` (UUID, required); `CreateOrganizationRequest`: `name` (1–100), `slug` (3–40, `^[a-z0-9]+(-[a-z0-9]+)*$`), `description` (≤ 500, optional) | 201, `Location: /v1/orgs/{id}`, `OrganizationResponse` (`id`, `name`, `slug`, `description` or `null`, `createdAt`, `role` = OWNER) | `409 SLUG_TAKEN`, `409 IDEMPOTENCY_KEY_IN_USE` (`Retry-After: 1`), `422 IDEMPOTENCY_KEY_REUSED`, `429 RATE_LIMITED` (`org-create`: 10 per hour per user), `400` |
| `GET /v1/orgs/{orgId}` | — (needs `ORG_READ`: every role) | `OrganizationResponse` with **my** role | `403 NOT_A_MEMBER` (left or removed), `404 ORGANIZATION_NOT_FOUND` (unknown, hidden, never a member), `400` (malformed ID) |
| `PATCH /v1/orgs/{orgId}` | `UpdateOrganizationRequest`: `name`, `slug`, `description`; missing and `null` are ignored; **an explicit blank `description` clears it**; blank name or slug is rejected. Needs `ORG_UPDATE` (Owner, Admin); a slug change also needs `ORG_UPDATE_SLUG` (Owner). A denied patch is rejected in full | 200 `OrganizationResponse` | `403 FORBIDDEN`, `403 NOT_A_MEMBER`, `404 ORGANIZATION_NOT_FOUND`, `400`, **`409 SLUG_TAKEN`** (returned by `OrganizationService.update`, but missing in the contract: Q7) |

**Normalization on the server** (backend TRD 12.7 and its source; the client mirrors it, Step 3.1):

- Names (`Text.singleLine`): remove every Unicode `Cc` control, normalize to NFC, trim **space separators**
  (`\p{Zs}`, which includes the no-break space) at both ends. Then: not blank, 1–100 **code points**, no U+2028
  or U+2029.
- Short name (`Slug.normalize`): trim space separators, lowercase **only A–Z**. Other characters stay and fail
  the pattern (so `ACMÉ` becomes `acmÉ` and is rejected).
- Description (`Text.multiLine`): CRLF and CR → LF, remove `Cc` controls except LF and TAB, NFC; up to 500
  code points. On create a blank description becomes `null`.

**Idempotency** (backend TRD 9.1): the key is scoped to the user. The server stores a completed 2xx for 24 hours
and returns it again with `Idempotent-Replayed: true`. The same key with a different body gives `422
IDEMPOTENCY_KEY_REUSED`. A request with the same key that is still running gives `409 IDEMPOTENCY_KEY_IN_USE`
with `Retry-After: 1`. All other errors (except a deterministic 400) release the key.

**Seeded local accounts** (backend TRD 14.8, password `Local-dev-pass-1`): Olivia — Owner of Acme Design
(`acme-design`); Ahmed — Admin of Acme Design; Sara, Mehmet, Ines — Members of Acme Design; Gus — Owner of
Globex (`globex`).

### 2.3 What is missing

- The query key factory, `queryOptions()` helpers for organizations, the mutations, and retry rules for writes.
- The routes `/orgs`, `/orgs/new`, `/o/:orgId`, `/o/:orgId/settings`, `/settings/profile`, and the `/` redirect.
- The app shell with real data, the organization switcher, the phone layout, focus management.
- Access-loss handling, the notification area, the error-code texts, the feature error boundary.
- The profile form and the `PATCH /v1/me` call.
- The Persian UI of F0 and F1 is still in the code: catalog, picker, stored language, `ui_locales`, RTL projects (Q1).
- The `model/` lint rule, the storage key for the remembered organization, a way for e2e tests to see the cache.
- e2e fakes for organizations; F1 tests still expect the F1 "You are signed in" page at `/`.

---

## 3. Concepts primer (for the owner)

Read this first. Each entry: what it is, a backend analogy, where the plan uses it, one official link.
Steps refer to these entries as **C1 … C17**. F1's primer (C8 `useSyncExternalStore`, C9 data mode, C10 error
elements, C12 clearing the cache, C13–C14 Playwright) still applies.

### C1. TanStack Query keys and the key factory

**What it is.** TanStack Query is a cache that sits between React components and the API. Every cached
response has a **key**: an array such as `['org', '0193…a001']` or `['org', '0193…a001', 'members', {}]`. Two
components that ask for the same key share **one** request and **one** cached value. Keys are compared by
value, and they are **hierarchical**: most cache operations match by **prefix**, so
`removeQueries({ queryKey: ['org', id] })` hits the organization detail **and** every key that starts with
`['org', id]`. That is why TRD 7.4 makes every organization key start with `['org', orgId]`. A **key factory**
is one module of small functions that build every key, so no component types an array by hand and a typo cannot
create a second, never-invalidated cache entry.

**Backend analogy.** Redis keys with a naming scheme (`org:{id}:members:{filter}`) and a `SCAN org:{id}:*` to
delete one tenant's entries. The factory is the one class that builds those key strings.

**Where.** Steps 1.2, 4.2, 4.3, 5.2. **Docs.** [Query keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)

### C2. `staleTime` and `gcTime`

**What it is.** Two different clocks. **`staleTime`** says how long a cached value counts as fresh. While it is
fresh, a component that mounts gets it at once and **no request** is made. After it, the value is *stale*:
the component still shows it at once, and TanStack fetches a new one in the background ("stale while
revalidate"). **`gcTime`** (garbage collection) says how long a value stays in memory after the **last**
component that uses it unmounts; then it is deleted. TRD 7.4: `['me']`, `['orgs']` and `['org', id]` are fresh
for 60 s; everything is dropped 5 minutes after its last user leaves. `refetchOnWindowFocus` is off (F5 events
keep data fresh).

**Backend analogy.** `staleTime` is a cache TTL after which you serve the old value and refresh asynchronously
(like `stale-while-revalidate` in HTTP caching). `gcTime` is an eviction policy for entries with zero
references.

**Where.** Steps 4.2, 8.6 (the access-loss test makes the organization stale on purpose). **Docs.**
[Important defaults](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults) ·
[Caching examples](https://tanstack.com/query/latest/docs/framework/react/guides/caching)

### C3. Invalidation versus removal

**What it is.** **Invalidating** a key marks it stale and refetches it now if a component shows it: the old
value stays on screen until the new one arrives. Use it when the data *changed* (you created an organization,
so the list `['orgs']` is out of date). **Removing** a key deletes the value from memory: nothing is shown, and
the next component that asks starts from "loading". Use it when the person **must not see the data any more**
(they lost access, ID-11). Order matters for removal: if a mounted component still observes a removed key, it
asks for it again at once, gets 403 again, and you have a loop. So the app first **leaves** the organization's
pages, then removes. Because `['org', id]` is both the detail key and the prefix, invalidate **only** the detail
with `{ exact: true }`.

**Backend analogy.** Invalidation is "mark the cache entry dirty, refresh on next read". Removal is `DEL` on all
keys of a tenant after their access was revoked; you stop the workers that read them first.

**Where.** Steps 1.2, 4.3, 5.2, 10.1. **Docs.**
[Query invalidation](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation) ·
[`removeQueries`](https://tanstack.com/query/latest/docs/reference/QueryClient#queryclientremovequeries)

### C4. `queryOptions()`, `infiniteQueryOptions()` and cursor pages

**What it is.** `queryOptions({ queryKey, queryFn, staleTime })` puts the key, the fetch function and the cache
rules of one query in one object. Components call `useQuery(orgQuery(api, orgId))`; tests call
`queryClient.fetchQuery(orgQuery(api, orgId))`; the access-loss handler reads `queryKeys.org(orgId)`. All use the
same definition, and TypeScript knows the data type of the key. `infiniteQueryOptions()` does the same for a list
in pages: TanStack keeps `{ pages: [page1, page2, …], pageParams: [null, 'c1', …] }` under **one** key; you tell
it the first page parameter (`initialPageParam: null`) and how to find the next one
(`getNextPageParam: (page) => page.nextCursor ?? undefined`; `undefined` means "no more pages").
`fetchNextPage()` loads the next page and `hasNextPage` says whether there is one.

**Backend analogy.** `queryOptions` is a repository method with its cache annotation (`@Cacheable(key=…)`)
declared once. The infinite query is a keyset-pagination iterator that keeps the pages it already read.

**Where.** Steps 4.2, 7.3, 8.3. **Docs.**
[Query options](https://tanstack.com/query/latest/docs/framework/react/guides/query-options) ·
[Infinite queries](https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries)

### C5. Mutations, retries, and why the Idempotency-Key lives in the mutation variables

**What it is.** A **mutation** is a write: `useMutation({ mutationFn, retry, onSuccess })` gives you
`mutate(variables)` plus `isPending`, `isError`, `error`. When the call fails and the `retry` rule says "again",
TanStack waits (`retryDelay`) and calls **`mutationFn(variables)` again with the same variables object**. So the
`Idempotency-Key` must be **inside the variables**: `mutate({ key, body })`. If `mutationFn` created the key
itself (`newIdempotencyKey()` inside the function), every retry would send a **new** key, the server would see a
new request, and a retry after a lost response would create a **second** organization. The key is created once
per user action, in the click handler (`nextAttempt()`, Step 3.4), and kept for a manual retry of the same
body. Mutations with the same `scope.id` run one after another (useful for two quick `PATCH /v1/me` calls).
Mutations do not retry by default in this app; each one declares its rule (Q6).

**Backend analogy.** The client side of an idempotent consumer: the message ID is generated by the producer
once and travels with every redelivery. Generating it in the retry loop would defeat deduplication.

**Where.** Steps 3.4, 4.1, 4.3, 9.3. **Docs.**
[Mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations) ·
[`useMutation` (retry, scope)](https://tanstack.com/query/latest/docs/framework/react/reference/useMutation)

### C6. Writing answers into the cache, and global cache callbacks

**What it is.** A write usually returns the new state. `queryClient.setQueryData(key, value)` puts it into the
cache directly, so the page updates without another GET (`PATCH /v1/me` returns the whole profile, so `['me']`
is replaced). Data that the response does not contain (the organization list) is **invalidated** instead (C3).
Do not `await` that invalidation inside `onSuccess`: an awaited promise keeps the mutation pending until the
refetch ends, and the page waits for it. Besides per-query callbacks, the `QueryCache` and the `MutationCache`
accept **global** `onError` callbacks that run for **every** failed query and mutation, with its key. F2 uses
them as the "one place" for access loss (TRD 7.9): no component has to remember to check for `NOT_A_MEMBER`.

**Backend analogy.** `setQueryData` is a write-through cache. The global callbacks are a servlet filter or a
`@ControllerAdvice`: one handler that sees every error of a certain kind.

**Where.** Steps 4.3, 5.2. **Docs.**
[Updates from mutation responses](https://tanstack.com/query/latest/docs/framework/react/guides/updates-from-mutation-responses) ·
[`QueryCache`](https://tanstack.com/query/latest/docs/reference/QueryCache) ·
[`MutationCache`](https://tanstack.com/query/latest/docs/reference/MutationCache)

### C7. Nested routes, layouts and index routes in React Router

**What it is.** A route can have **children**. The parent renders the parts that stay (the shell: sidebar and
main frame) and an `<Outlet />` where the matching child renders. `/o/:orgId` is a layout route; its **index**
child (`index: true`) renders at exactly `/o/:orgId`, and `settings` renders at `/o/:orgId/settings` inside the
same shell. `useParams()` reads `:orgId`. `<Navigate to="…" replace />` redirects during render; `replace`
swaps the history entry, so Back does not bounce. `lazy` loads a route's code only when the route is first
visited (small first download). `useMatches()` lists the matched routes from the root to the deepest, with their
`id` and `handle`: F1 reads `handle.access`; F2 reads the deepest route `id` to choose the visible pane on a
phone. Outside React, the data router object has `router.navigate(to, { replace })` and `router.state.location`;
the access-loss handler uses them.

**Backend analogy.** Nested routes are a template with an inherited layout (Thymeleaf layout dialect, JSP
includes): the outer template stays and the inner block changes. The route tree is like `@RequestMapping` on the
class plus on the methods.

**Where.** Steps 7.2, 7.4, 8.1, 8.5. **Docs.** [Routing (data mode)](https://reactrouter.com/start/data/routing) ·
[`Outlet`](https://reactrouter.com/api/components/Outlet) · [`Navigate`](https://reactrouter.com/api/components/Navigate) ·
[Route object `lazy`](https://reactrouter.com/start/data/route-object#lazy)

### C8. Controlled forms, derived state, and field errors from Problem Details

**What it is.** In a **controlled** input, React state holds the value and the input shows it:
`<input value={name} onChange={(e) => setName(e.target.value)} />`. Every key press updates the state and
renders again, so the code always knows the current values. Values that can be **computed** from state are not
stored: the suggested short name is `slugEdited ? slug : suggestSlug(name)`, calculated during render. Storing it
and syncing it with `useEffect` would lag one render and cause bugs. A form that edits server data starts from
that data **once** (`useState(org.name)`); to start again from new data, the parent gives the form a new `key`,
which makes React create a fresh component. Errors come from two places with **one shape** (field + reason):
the client checks (Step 3.3) and the server's Problem Details: `400 VALIDATION_FAILED` has
`errors: [{ field, reason, message }]`, and a few codes belong to one field (`409 SLUG_TAKEN` → `slug`). The UI
shows a catalog text per `field.reason` (never the server's `message`), marks the input
`aria-invalid`, links the text with `aria-describedby`, and focuses the first wrong field.

**Backend analogy.** Bean Validation on both sides of the wire: the same constraint names (`NOT_BLANK`, `SIZE`,
`PATTERN`) on the client DTO and the server DTO, and a `@ControllerAdvice` that turns violations into a field
list. The client check is a convenience; the server stays the authority.

**Where.** Steps 3.3, 9.2, 9.3, 10.1, 11.1. **Docs.**
[Controlling an input with state](https://react.dev/reference/react-dom/components/input#controlling-an-input-with-a-state-variable) ·
[You might not need an effect](https://react.dev/learn/you-might-not-need-an-effect) ·
[Resetting state with a key](https://react.dev/learn/preserving-and-resetting-state#option-2-resetting-state-with-a-key) ·
[RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)

### C9. Error boundaries: route level and feature level

**What it is.** An **error boundary** is a component that catches errors thrown while its children **render**
and shows a fallback instead of a blank page. React still needs a class component for it
(`getDerivedStateFromError`, `componentDidCatch`). F1 has two levels: the root boundary and the router's
`errorElement`. F2 adds `FeatureErrorBoundary` around the sidebar and the main pane: a bug in the switcher shows
"This part could not load. Try again." there, and the rest of the shell keeps working. A boundary does **not**
catch errors in event handlers or promises (a failed request): the code handles those with state (`isError`).
A boundary resets when its `resetKey` (the route) changes or when the person clicks Try again.

**Backend analogy.** A bulkhead: a failure in one compartment (one feature) does not sink the ship (the page).
Like a per-module exception handler that returns a degraded response instead of a 500 for the whole page.

**Where.** Step 2.3, 8.5. **Docs.**
[Catching rendering errors with an error boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary) ·
[`QueryErrorResetBoundary`](https://tanstack.com/query/latest/docs/framework/react/reference/QueryErrorResetBoundary)

### C10. Responsive layout with Tailwind breakpoints

**What it is.** Tailwind is **mobile first**: a class without a prefix applies at every width; `md:` applies from
48 rem (768 px) up. So `hidden md:flex` means "hidden on a phone, a flex box from 768 px". The shell uses this to
show **one pane** below 768 px and two from 768 px (TRD 8.2). Which pane is visible on a phone depends on the
route (the organization home shows the list; a page shows the main pane with Back). `h-dvh` is "100 % of the
dynamic viewport height": on phones it shrinks when the keyboard opens, so the bottom of the page stays
visible. Tests set the viewport (`390 × 844`) and check what is visible, not pixels.

**Backend analogy.** A response that depends on a request header (the viewport width) through rules declared up
front, not through `if` statements in every handler.

**Where.** Steps 8.1, 8.2, 8.6. **Docs.** [Responsive design](https://tailwindcss.com/docs/responsive-design) ·
[`dvh` units](https://developer.mozilla.org/en-US/docs/Web/CSS/length#dynamic_viewport_units)

### C11. Logical properties and content direction in an English UI

**What it is.** The UI is English and left to right (Q1): `<html lang="en" dir="ltr">` never changes, the
sidebar is on the left, and no icon is mirrored. User content is different: a message, an organization name or a
display name can be Persian, English or both. `dir="auto"` on its element lets the browser pick the direction
from the first strong letter, and `unicode-bidi: plaintext` does it per line (TRD 8.4). **Logical** CSS says
*start* and *end* instead of *left* and *right*: `ms-2` (margin-inline-start), `ps-4`, `text-start`, `end-4`.
Start follows the direction of the element itself, so a Persian paragraph with `dir="auto"` aligns right while
the English UI around it stays left. That is why the logical-only rule and `npm run check:rtl` stay, even with
an LTR UI (FE-ADR-007). No `rtl:` or `ltr:` variants in Phase 1.

**Backend analogy.** Storing text as UTF-8 with no assumption about its language: the column does not care, and
neither does the layout around a message.

**Where.** PR 00, Steps 2.2, 7.3, 8.1, 8.2, 8.6, 11.1. **Docs.**
[CSS logical properties](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_logical_properties_and_values) ·
[`dir` attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/dir)

### C12. Focus management on route changes and in forms

**What it is.** A single-page app changes the page without a page load, so the browser does not move the
keyboard focus or tell a screen reader that a new page appeared. TRD 8.8: after a navigation inside the shell,
focus moves to the new page's `h1` (it gets `tabIndex={-1}` so a script may focus it, but Tab does not stop
there). A screen reader then reads the heading. Not on the first page load: there the browser starts at the top,
and the first Tab reaches "Skip to main content". The same idea elsewhere: a closed disclosure returns focus to
its button (C14), and a form with errors focuses the first wrong field (C8).

**Backend analogy.** After a redirect, the server sends the client to an anchor (`#content`) instead of the top
of the page.

**Where.** Steps 8.1, 8.5, 9.3. **Docs.**
[WCAG 2.2 Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) ·
[`tabindex`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/tabindex)

### C13. Live regions and the notification area

**What it is.** A **live region** (`role="status"`, which implies `aria-live="polite"`) is an element whose
changes a screen reader announces when it is idle. The region must exist **before** the text is added, so the
notification area is always in the page, empty most of the time, and notices are added inside it. The notices
live in a small store outside React (like `AuthSession`); React reads it with `useSyncExternalStore` (F1 C8).
A notice keeps an i18n key and values, not a finished sentence, so the text stays in the catalog and a name in it
stays isolated in `<bdi>` (C15). Short success
notices disappear after 8 s; errors stay until the person closes them (WCAG 2.2.1, Q12).

**Backend analogy.** A message queue with one consumer (the notification area) and many producers (the
access-loss handler, forms).

**Where.** Steps 2.2, 5.2, 10.1, 11.1. **Docs.**
[`status` role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role) ·
[ARIA live regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions)

### C14. The disclosure pattern (organization switcher)

**What it is.** A **disclosure** is a button that shows or hides a block below it: `aria-expanded` says whether
it is open, `aria-controls` names the block. Inside are ordinary links. It is simpler and more robust than an
ARIA `menu` (which needs arrow-key handling and a focus trap) and works the same on phones. Escape closes it and
returns focus to the button. The current organization's link has `aria-current="page"`.

**Backend analogy.** None needed: it is a collapsible list with two attributes that describe its state.

**Where.** Step 8.3. **Docs.** [WAI-ARIA disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)

### C15. Sentences that contain user content

**What it is.** "You are no longer a member of {org}." mixes English UI text with user content (an organization
name in any script). Two rules (TRD 8.4): never build the sentence with `+`; let the catalog string place the
name (a later language may need another word order); and isolate the name with `<bdi>`, so a Persian name in an
English sentence does not reorder the punctuation around it. react-i18next's
`<Trans>` maps a tag in the translation (`<name>{{org}}</name>`) to a React element (`<bdi />`). React escapes
the value, so a name cannot inject HTML. i18next keys are **typed**: `t('errors.' + code)` does not compile, so
the error map checks the code against the catalog with a type guard first (Step 2.1).

**Backend analogy.** `MessageFormat` with arguments instead of string concatenation, plus escaping of the
arguments.

**Where.** Steps 2.1, 2.2, 5.2. **Docs.** [`Trans` component](https://react.i18next.com/latest/trans-component) ·
[`<bdi>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/bdi)

### C16. Playwright: viewport, request assertions, aborted responses, routed config

**What it is.** `test.use({ viewport: { width: 390, height: 844 } })` runs the tests of a `describe` block at
phone size. `page.waitForRequest(predicate)` or `context.on('request')`
captures requests, and `request.headers()['idempotency-key']` and `request.postDataJSON()` let the test assert
exactly what the app sent. `route.abort('connectionreset')` makes a request fail like a dropped connection; the
fake server can first record the request (the server "did the work") and then abort, which is the case
idempotency keys exist for. `context.route('**/config.json', …)` with `route.fetch()` changes the real config on
its way to the page (the test turns on the test hook, Q2).

**Backend analogy.** WireMock stubs with request verification (`verify(postRequestedFor(...).withHeader(...))`)
and fault injection (`Fault.CONNECTION_RESET_BY_PEER`).

**Where.** Steps 6.1, 6.2, 8.6, 9.4, 10.2, 11.2. **Docs.** [Emulation: viewport](https://playwright.dev/docs/emulation#viewport) ·
[Network](https://playwright.dev/docs/network) · [`Route`](https://playwright.dev/docs/api/class-route)

### C17. ESLint flat config: per-folder rules and testing a rule

**What it is.** `eslint.config.js` is an array of config objects. Each object can target files with a glob
(`files: ['src/features/*/model/**/*.{ts,tsx}']`). For the same rule, a **later** object that matches a file
**replaces** the rule's options of an earlier one; it does not merge them. So the `model/` block must repeat the
base import patterns and add the React ones, and it must come **after** the test block to apply to `model/`
tests too. A config is code, so it gets a test: ESLint's Node API computes the effective config for a path
(`calculateConfigForFile`), and a `Linter` runs that rule on a one-line snippet.

**Backend analogy.** ArchUnit rules (`noClasses().that().resideInAPackage("..model..").should().dependOnClassesThat()…`)
with a test that proves the rule fires.

**Where.** Step 1.3. **Docs.** [`no-restricted-imports`](https://eslint.org/docs/latest/rules/no-restricted-imports) ·
[Configuration files](https://eslint.org/docs/latest/use/configure/configuration-files) ·
[Node.js API](https://eslint.org/docs/latest/integrate/nodejs-api)

---

## 4. Design

### 4.1 Route tree

```text
/                              RootLayout (auth gate, F1)
├── (index)                    RootRedirect → /o/:lastOrg | /o/:firstOrg | /orgs                 F2 (Q3, Q4)
├── orgs                       OrgsPage: my organizations in pages, empty state, Create            F2 (Q3)
├── orgs/new                   CreateOrganizationPage (lazy)                                       F2
├── o/:orgId                   OrgLayout: loads the organization, AppShell (sidebar + main)        F2
│   ├── (index, id org-home)   OrgHomePage: empty state (F4 adds conversations)                    F2
│   └── settings               OrgSettingsPage (lazy)                                              F2 (Q8)
├── settings/profile           ProfilePage (lazy, standalone page)                                 F2 (Q9)
└── callback, signed-out, invite, dev/preview, *                                                   F0/F1, unchanged
```

URLs use IDs (TRD 8.1). An `:orgId` that is not a UUID shows the not-found page without a request.

### 4.2 The shell and the panes

```text
≥ 768 px                                         < 768 px, /o/:orgId        < 768 px, /o/:orgId/settings
┌──────────────┬───────────────────────────┐     ┌──────────────────┐       ┌──────────────────┐
│ [Acme ▾]     │ (connection status, F5)   │     │ [Acme ▾]         │       │ ← Organization   │
│ Settings     ├───────────────────────────┤     │ Settings         │       │   settings       │
│ (F4: convs)  │ <h1> page heading         │     │                  │       │ form …           │
│              │ page content (Outlet)     │     │                  │       │                  │
│ 🅜 Mehmet     │                           │     │ 🅜 Mehmet         │       │                  │
│ Profile · ⎋  │                           │     │ Profile · ⎋      │       │                  │
└──────────────┴───────────────────────────┘     └──────────────────┘       └──────────────────┘
 nav (sidebar)   main                              list pane only             main pane only, Back
```

| Width | Route | `nav` (sidebar) | `main` | Focus after navigation (C12) |
| --- | --- | --- | --- | --- |
| ≥ 768 px | any page in the shell | visible | visible | `h1` of the main pane |
| < 768 px | `/o/:orgId` (route id `org-home`) | visible | hidden | the switcher button |
| < 768 px | every child page (`settings`; F3–F9 add more) | hidden | visible, with Back | `h1` of the main pane |

The UI is left to right (Q1): the sidebar is on the left and the Back arrow points left; nothing is mirrored.
Names inside panes are user content (`dir="auto"`). The picker, the create page and the profile page are
standalone pages (one column at every width).

### 4.3 Files per module

| Module | File | Purpose | Step |
| --- | --- | --- | --- |
| PR 00 | `shared/i18n/{i18n,direction,index}.ts`, `locales.test.ts`, `direction.test.ts`; `locales/fa.json` (deleted); `features/preferences/**` (deleted); `features/auth/ui/StartPage.tsx`, `features/auth/transport/oidc-protocol.ts`; `app/routes/ShellPreviewPage.tsx`; `features/composer/ui/Composer.tsx`; `shared/lib/{storage,datetime}.ts`; `main.tsx`; `styles/app.css` | English only, retired storage key, no mirroring | 0.1–0.3 |
| PR 00 | `playwright.config.ts`, `playwright.integration.config.ts`, `package.json`, `scripts/verify.mjs`; `e2e/support/fixtures.ts`, `e2e/{smoke,preview-shell}.spec.ts`, `e2e/auth/sign-in.spec.ts`; `e2e-integration/support/keycloak.ts` | one English project per browser; content direction checks | 0.4 |
| `shared/api` | `query-keys.ts` (+ test) | full TRD 7.4 factory, `mutationKeys`, `orgIdOfKey()` | 1.2 |
| | `problem.ts` | new `ErrorCodes` | 1.4 |
| | `retry-policy.ts` (+ test) | `shouldRetryIdempotentWrite`, `shouldRetryIdempotentPost`, `writeRetryDelay` | 4.1 |
| | `client.ts` (+ test) | `unwrapPage()` | 4.2 |
| `shared/lib` | `storage.ts` | `StorageKeys.lastOrg` | 1.4 |
| | `notifications.ts` (+ test) | notice store | 2.2 |
| | `report-error.ts` | the one safe error log (moved from `app/errors`) | 2.3 |
| | `text.ts` (+ test) | server text normalization mirrors | 3.1 |
| | `idempotent-attempt.ts` (+ test) | `nextAttempt()`: one key per user action | 3.4 |
| `shared/i18n` | `error-text.ts` (+ test) | `errorKey()`, `fieldErrorKey()`, `fieldErrorsOf()`, `serverFieldProblems()` | 2.1, 9.2 |
| | `locales/en.json` | `errors.*`, `errorFallback.*`, `fields.*` and the F2 screens (the only catalog, Q11) | 2.1, each UI step |
| `shared/ui` | `NotificationArea.tsx` (+ test) | the live region | 2.2 |
| | `FeatureErrorBoundary.tsx` (+ test), `InlineError.tsx` | feature fallback; inline error with Try again | 2.3 |
| | `PaneHeader.tsx`, `icons.tsx` | pane title with Back; Back and chevron icons | 8.1 |
| | `form-fields.tsx` (+ test) | `TextField`, `TextAreaField`, `SelectField` | 9.1 |
| `shared/config` | `runtime-config.ts` (+ test) | `features.testHooks` (Q2) | 5.3 |
| `features/organizations` | `index.ts` | public API | 4.2 → |
| | `model/slug.ts`, `model/org-form.ts` (+ tests) | short name rules and suggestion; bodies and checks | 3.2, 3.3 |
| | `model/access-loss.ts` (+ test) | is this error access loss? which name to show? | 5.1 |
| | `model/last-org.ts`, `model/start-path.ts` (+ tests) | remembered organization; where `/` goes | 7.1 |
| | `transport/last-org-store.ts` | read, remember, forget (`localStore`) | 7.1 |
| | `api/queries.ts`, `api/mutations.ts` (+ tests) | `orgQuery`, `orgsQuery`, create and update mutations | 4.2, 4.3 |
| | `ui/OrgList.tsx`, `ui/OrgSwitcher.tsx`, `ui/CreateOrganizationForm.tsx`, `ui/OrgSettingsForm.tsx` (+ tests) | screens | 7.3, 8.3, 9.3, 10.1 |
| `features/profile` | `model/profile-form.ts`, `model/time-zones.ts` (+ tests) | patch and checks; time zone list | 3.5 |
| | `api/mutations.ts` (+ test) | `useUpdateMeMutation` | 4.3 |
| | `ui/ProfileForm.tsx` (+ test) | the profile form (names, time zone) | 11.1 |
| `app` | `query-client.ts` (+ test), `access-loss.ts` (+ test), `test-hooks.ts`, `main.tsx` | global error callbacks; the handler; test hook; wiring | 5.2, 5.3 |
| | `router.tsx`, `routes/{RootRedirect,OrgsPage,OrgLayout,OrgHomePage,CreateOrganizationPage,OrgSettingsPage,ProfilePage}.tsx` | routes; `HomePage.tsx` is deleted | 7.2–7.4, 9.3, 10.1, 11.2 |
| | `shell/{AppShell,UserMenu,OrgNav}.tsx`, `shell/panes.ts` (+ test), `shell/use-route-focus.ts` | the shell | 8.1–8.5 |
| `e2e` | `support/{fake-api,test-hooks,fixtures,auth-flow}.ts`; `orgs/{start,access-loss,create,settings}.spec.ts`, `shell/shell.spec.ts`, `profile/profile.spec.ts` | fakes and tests | 6, 7.5, 8.6, 9.4, 10.2, 11.2 |
| `e2e-integration` | `support/backend.ts`, `support/keycloak.ts`, `orgs.spec.ts` | integration | 12.1 |
| config | `eslint.config.js`, `scripts/eslint-guardrails.test.mjs` | the `model/` rule and its test | 1.3 |

**Boundaries (AGENTS.md).** `organizations` and `profile` do not import each other: the app layer (`RootRedirect`,
`OrgLayout`, `UserMenu`) combines `me` (profile) with organization functions. `model/` files stay pure (the new
rule enforces it). Storage only through `shared/lib/storage.ts`. No new HTML sink, origin or dependency.

### 4.4 Cache keys read and written

| Key | staleTime | Read by | Written by | Invalidated or removed by |
| --- | --- | --- | --- | --- |
| `['me']` | 60 s | `SignedInGate`, `RootRedirect`, `UserMenu`, `ProfilePage` | `PATCH /v1/me` → `setQueryData` | invalidated after create, update and access loss |
| `['orgs']` (infinite) | 60 s | `OrgList` (picker), `OrgSwitcher` | — | invalidated after create, update and access loss |
| `['org', orgId]` | 60 s | `OrgLayout`, `OrgSwitcher`, `OrgHomePage`, `OrgSettingsPage` | create and update → `setQueryData` | prefix **removed** on access loss; detail invalidated with `exact: true` after `403 FORBIDDEN` |

Mutation keys (for the global handler, C6): `['orgs', 'create']`, `['org', orgId, 'update']`, `['me', 'update']`.
F3+ keys (`members`, `invitations`, …) are in the factory already and start with `['org', orgId]`.

### 4.5 Flows

**Sign-in and `/`** (Q3, Q4)

```mermaid
sequenceDiagram
    participant B as Browser at /
    participant G as SignedInGate
    participant Q as Query cache
    participant API as /v1
    participant R as RootRedirect
    participant L as OrgLayout
    B->>G: render (signed in)
    G->>Q: useQuery(['me'])
    Q->>API: GET /v1/me
    API-->>Q: profile + memberships
    G->>R: render the index route
    R->>R: startPath(userId, memberships, lalo.ui.lastOrg.v1)
    R-->>B: <Navigate replace to="/o/{orgId}">
    B->>L: render /o/{orgId}
    L->>Q: useQuery(['org', orgId])
    Q->>API: GET /v1/orgs/{orgId}
    API-->>Q: organization + my role
    L->>L: remember { userId, orgId }
```

**Create with a lost response** (C5, Q6)

```mermaid
sequenceDiagram
    actor P as Person
    participant F as CreateOrganizationForm
    participant M as useMutation (retry rule)
    participant API as POST /v1/orgs
    P->>F: Create
    F->>F: attempt = nextAttempt(previous, body) → key K
    F->>M: mutate({ key: K, body })
    M->>API: Idempotency-Key: K
    API--xM: the server created it, the response is lost (status 0)
    M->>M: wait (backoff, at least Retry-After)
    M->>API: Idempotency-Key: K (the same variables)
    API-->>M: 201 stored response, Idempotent-Replayed: true
    M->>M: setQueryData(['org', id]); invalidate ['orgs'], ['me']
    M-->>F: onSuccess(org)
    F-->>P: navigate to /o/{id} (replace)
```

**Access loss** (C3, C6, Q5)

```mermaid
sequenceDiagram
    participant C as QueryCache / MutationCache
    participant H as app/access-loss.ts
    participant R as router
    participant N as notifications
    C->>H: onError(403 NOT_A_MEMBER, key ['org', A, …])
    H->>H: name = known name of A (detail, me, list)
    alt the page shows organization A
        H->>R: navigate('/orgs', { replace: true })
    end
    H->>C: cancelQueries + removeQueries(['org', A])
    H->>H: forget lalo.ui.lastOrg.v1 if it is A
    H->>C: invalidate ['me'], ['orgs']
    H->>N: "You are no longer a member of A."
```

### 4.6 Storage

| Key | Storage | Content | Lifetime | Cleared on sign-out |
| --- | --- | --- | --- | --- |
| `lalo.ui.lastOrg.v1` (new, Q4) | localStorage | `{"userId":"…","orgId":"…"}` | until another organization opens; removed on access loss to it | no: IDs only, used only for the same user |

Notices hold organization names in **memory** only and are cleared at sign-out (Step 2.2). No other new key.
PR 00 retires `lalo.ui.locale`: the boot removes it once, and its row leaves TRD 10.7 (done in TRD 0.3.0).

### 4.7 Error texts

| Source | Key | Example |
| --- | --- | --- |
| `ApiError.code` known to the catalog | `errors.<CODE>` | `errors.SLUG_TAKEN` "This short name is already in use." |
| network failure (status 0) | `errors.NETWORK_ERROR` | "We could not reach Lalo. Check your connection and try again." |
| unknown code, 4xx | `errorFallback.client` | "We could not do this. Try again." |
| unknown code, 5xx, or not an `ApiError` | `errorFallback.server` | "Something went wrong on our side. Try again later." |
| field problem (client check or server) | `fields.<field>.<REASON>` | `fields.slug.PATTERN` |
| unknown field or reason | `fieldFallback` | "Check this value." |

---

## 5. PR order

Each PR is one branch (`mf2/pr<NN>`, Q17), about 400 changed lines or fewer (generated files, locale JSON and docs
excluded), and ends with `npm run verify` green and a report in section 9. PR 00 comes first (Q1). PRs 02 and 03
can run in parallel after PR 01.

| PR | Title | Main files | Est. lines | Depends on |
| --- | --- | --- | --- | --- |
| 00 | English-only UI (Q1, Q11) | `shared/i18n/*` (`fa.json` and `direction.ts` deleted), `features/preferences/**` (deleted), `StartPage.tsx`, `ShellPreviewPage.tsx`, `oidc-protocol.ts`, `Composer.tsx`, `shared/lib/{storage,datetime}.ts`, `main.tsx`, Playwright configs, `package.json`, `scripts/verify.mjs`, `e2e/**` (F0/F1 specs) | 300 (mostly deletions) | — |
| 01 | Decisions, query keys, storage key and the `model/` lint rule | `docs/TRD.md`, changelog, `AGENTS.md`, guide, `eslint.config.js`, `scripts/eslint-guardrails.test.mjs`, `shared/api/{query-keys,problem}.ts`, `shared/lib/storage.ts` | 260 + docs | 00 |
| 02 | Error texts, notifications, feature error boundary | `shared/i18n/error-text.ts`, locales, `shared/lib/{notifications,report-error}.ts`, `shared/ui/{NotificationArea,FeatureErrorBoundary,InlineError}.tsx`, `app/errors/ErrorScreens.tsx`, `main.tsx` | 400 + locales | 01 |
| 03 | Text rules, short names, form checks, one key per action | `shared/lib/{text,idempotent-attempt}.ts`, `features/organizations/model/{slug,org-form}.ts`, `features/profile/model/*` | 380 | 01 |
| 04 | API layer: queries, mutations, write retries | `shared/api/{retry-policy,client}.ts`, `features/organizations/{index,api/*}`, `features/profile/{index,api/mutations}.ts` | 380 | 03 |
| 05 | Access loss in one place and the test hook | `features/organizations/model/access-loss.ts`, `app/{access-loss,test-hooks,query-client}.ts`, `main.tsx`, `shared/config/runtime-config.ts` | 360 | 02, 04 |
| 06 | e2e support for organizations | `e2e/support/{fake-api,test-hooks,fixtures}.ts` | 250 | 05 |
| 07 | Routes, start redirect, remembered organization, picker | `app/router.tsx`, `app/routes/{RootRedirect,OrgsPage,OrgLayout,OrgHomePage}.tsx`, `features/organizations/{model/{last-org,start-path},transport/*,ui/OrgList}`, F1 specs, `e2e/orgs/start.spec.ts` | 430 | 06 |
| 08 | The app shell | `app/shell/*`, `features/organizations/ui/OrgSwitcher.tsx`, `shared/ui/{PaneHeader,icons}.tsx`, `e2e/shell/shell.spec.ts`, `e2e/orgs/access-loss.spec.ts` | 450 | 07 |
| 09 | Create an organization | `shared/ui/form-fields.tsx`, `shared/i18n/error-text.ts`, `features/organizations/ui/CreateOrganizationForm.tsx`, `app/routes/CreateOrganizationPage.tsx`, `e2e/orgs/create.spec.ts` | 430 | 08 |
| 10 | Organization settings | `features/organizations/ui/OrgSettingsForm.tsx`, `app/routes/OrgSettingsPage.tsx`, `e2e/orgs/settings.spec.ts` | 360 | 09 |
| 11 | Profile | `features/profile/ui/ProfileForm.tsx`, `app/routes/ProfilePage.tsx`, `app/router.tsx`, `app/shell/UserMenu.tsx`, `e2e/profile/profile.spec.ts` | 300 | 09 |
| 12 | Integration tests and milestone close | `e2e-integration/*`, `README.md`, guide, TRD 9.4, this plan | 260 | 10, 11 |

---

## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR ends with `npm run verify` green and a report in
section 9. The code implements the answers in section 8 (the recommended options, and the owner's own answers
to Q1, Q11 and Q16); a step names the question where an answer shapes the code. Code that is only styling (long class lists) is shortened; logic is
complete.

**How to run the app against the local backend** (used in many "How to check it yourself" parts): in
`../lalo-backend` run `make up`, `make run`, then `make seed` in a second terminal; here run `npm run dev` and open
<http://127.0.0.1:3000>. Sign in as `olivia@acme.test` (Owner), `ahmed@acme.test` (Admin), `mehmet@acme.test`
(Member) or `gus@globex.test`, password `Local-dev-pass-1`. The TanStack Query Devtools button is at the bottom
start corner in `npm run dev` (never in production builds).

### PR 00 — English-only UI (`mf2/pr00`)

Q1 and Q11: the first release has an English, left-to-right UI, and user content keeps its own direction. F0 and
F1 built a Persian catalog, a language picker, a stored language choice, `ui_locales` and a second (RTL) test
project. This PR removes them first, so no later PR has to maintain a second catalog or a second test run. The
documents already describe the result (frontend TRD 0.3.0, `AGENTS.md`, `README.md`, the guide). Mostly
deletions: about 300 changed lines, half of them in tests.

#### Step 0.1 — One English catalog, a fixed `<html lang dir>` and the retired storage key

**Why.** Today `initI18n()` picks the stored or browser language, and `<html lang dir>` follows it. With one UI
language there is nothing to choose: `index.html` already says `lang="en" dir="ltr"`, and nothing may change it.
Devices that used the picker still hold `lalo.ui.locale`; the storage inventory (TRD 10.7) must stay true, so the
boot removes the key once.

**Concepts.** C11 (the UI direction is fixed; content picks its own), C15 (the catalog still holds every UI string).

**Files.** `src/shared/i18n/i18n.ts`, `src/shared/i18n/index.ts`, `src/shared/i18n/locales.test.ts`,
`src/shared/i18n/locales/fa.json` (delete), `src/shared/i18n/direction.ts` and `direction.test.ts` (delete: only
the UI language used them; content uses `dir="auto"`), `src/shared/lib/storage.ts` (+ test), `src/main.tsx`.

**Key code.**

```ts
// src/shared/i18n/i18n.ts
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';

/**
 * UI strings (TRD 8.10, FE-ADR-014). Phase 1 has one UI language: English, in simple English (PRD NFR-15,
 * backend PRD Q12). index.html sets <html lang="en" dir="ltr"> and nothing changes it at runtime.
 * Content direction never depends on this (TRD 8.4): user text gets dir="auto".
 */
export const UI_LOCALE = 'en';
export const resources = { en: { translation: en } } as const;

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['en'];
  }
}

export function initI18n(): typeof i18next {
  void i18next.use(initReactI18next).init({
    resources,
    lng: UI_LOCALE,
    fallbackLng: UI_LOCALE,
    initAsync: false,
    interpolation: { escapeValue: false }, // React escapes.
    returnNull: false,
  });
  return i18next;
}
```

```ts
// src/shared/lib/storage.ts — StorageKeys loses uiLocale; add:
/** Keys that older versions wrote (TRD 10.7). The boot removes them once. Nothing reads them. */
const RETIRED_LOCAL_KEYS = ['lalo.ui.locale'] as const;

export function removeRetiredKeys(): void {
  // Use the same safe raw store that localStore uses: blocked storage must never break the start.
  for (const key of RETIRED_LOCAL_KEYS) rawLocal.remove(key);
}
```

```ts
// src/main.tsx — boot step 2 (TRD 4.3)
removeRetiredKeys();
initI18n();
```

`index.ts` exports `initI18n`, `UI_LOCALE` and `resources` only. `locales.test.ts` keeps one catalog check:

```ts
it('TRD 8.10: every English string is non-empty and uses simple {{variable}} names', () => {
  for (const [key, text] of flatEntries(en)) {
    expect(text.trim(), key).not.toBe('');
    for (const name of [...text.matchAll(/\{\{([^}]*)\}\}/g)].map((m) => m[1])) {
      expect(name, key).toMatch(/^\w+$/);
    }
  }
});
```

Remove the keys only the picker used (`preferences.*`) from `en.json`.

**Tests.** `Q1: a stored lalo.ui.locale is removed at start` (`storage.test.ts`: a stored value is
gone after `removeRetiredKeys()`, and a throwing storage does not throw); the new `locales.test.ts` case.

**How to check it yourself.** In DevTools → Application → Local Storage add `lalo.ui.locale` = `fa`, reload: the
key is gone, and Elements shows `<html lang="en" dir="ltr">`. `npx tsc -b`: no file imports `fa.json`,
`changeUiLocale` or `directionOf` any more.

**Common mistakes.** Setting `document.documentElement.dir` in code "to be safe" (`index.html` owns it now);
keeping `fallbackLng` as a list with `fa`; removing `lalo.ui.locale` at sign-out instead of at start (a signed-out
device would keep it).

**Review checklist.** One catalog; no runtime write to `<html lang dir>`; the retired key is listed in one place.

#### Step 0.2 — No language picker, no `ui_locales`, no mirrored icon

**Why.** The picker (`features/preferences`) is on the start page and in the design preview. The sign-in request
sends `ui_locales` from `<html lang>` (F1 Q13); Keycloak keeps only `en` (backend platform handoff), so the
parameter does nothing. The Composer's send icon has `rtl:-scale-x-100`, which can only fire inside a
right-to-left UI.

**Concepts.** C11.

**Files.** `src/features/preferences/**` (delete), `src/features/auth/ui/StartPage.tsx`,
`src/app/routes/ShellPreviewPage.tsx`, `src/features/auth/transport/oidc-protocol.ts` (+ `adapters.test.ts`),
`src/features/composer/ui/Composer.tsx`, `src/styles/app.css` (the comment about `rtl:` variants).

**Key code.**

```ts
// src/features/auth/transport/oidc-protocol.ts — createSignInUrl
const request = await client.createSigninRequest({
  state: { returnTo }, // kept in the oidc.* entry, never in the URL
  ...(mode === 'signUp' ? { prompt: 'create' } : {}),
}); // no ui_locales: the UI and the Keycloak pages are English (Q1)
```

The send icon keeps `className="size-4 fill-current"`. `ShellPreviewPage` drops the picker and its
`i18n.language` formatter input (Step 0.3).

**Tests.** `adapters.test.ts`: `Q1: the sign-in URL has no ui_locales`.

**How to check it yourself.** `npm run dev`, open `/` and `/dev/preview`: no Language menu. Click Sign in: the
Keycloak URL in the address bar has no `ui_locales`.

**Common mistakes.** Leaving an empty `<div className="flex justify-end">` where the picker was (an empty landmark
child confuses axe in some layouts); deleting `check:rtl` along with the picker (logical CSS stays, FE-ADR-007).

**Review checklist.** `grep -rn "rtl:\|ltr:\|ui_locales\|preferences" src` returns nothing.

#### Step 0.3 — Dates in English with the profile time zone

**Why.** TRD 7.11: dates use `en` and the profile time zone. Today the formatters take the UI language, and a
Persian UI showed Persian digits.

**Concepts.** None new (`Intl.DateTimeFormat` with a fixed locale).

**Files.** `src/shared/lib/datetime.ts` (+ test), `src/app/routes/ShellPreviewPage.tsx`.

**Key code.**

```ts
// src/shared/lib/datetime.ts
const DISPLAY_LOCALE = 'en'; // TRD 7.11: English month names and Western digits, whatever the browser says

export function createTimeFormatter(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}
// createDayFormatter(timeZone?) changes the same way.
```

**Tests.** `TRD 7.11: times use English digits in a browser set to Persian` (the old `'fa'` case becomes this
case: stub `navigator.language` to `fa-IR` and expect `09:30`-style output).

**How to check it yourself.** Set Chrome's language to Persian (Settings → Languages), open `/dev/preview`: times
and day dividers stay in English.

**Common mistakes.** Passing `undefined` as the locale (that means "the browser's language" and brings Persian
digits back).

**Review checklist.** No caller passes a locale; formatters are still created once per time zone.

#### Step 0.4 — One English test project per browser; content direction checks stay

**Why.** Every e2e test runs twice today (`chromium-ltr`, `chromium-rtl`), and some tests check the mirrored
layout or the language switch. Q1 removes both. What must stay is the content check: Persian and English
paragraphs, and each line of a mixed message, keep their own direction inside the English UI (TRD 9.6).

**Concepts.** C11, C16.

**Files.** `playwright.config.ts`, `playwright.integration.config.ts`, `package.json` (`test:e2e`),
`scripts/verify.mjs` (project list and the step label), `e2e/support/fixtures.ts`, `e2e/smoke.spec.ts`,
`e2e/auth/sign-in.spec.ts`, `e2e/preview-shell.spec.ts`, `e2e-integration/support/keycloak.ts` (comment).

**Key code.**

```ts
// playwright.config.ts — projects (all en-US)
projects: [
  { name: 'chromium', use: { ...devices['Desktop Chrome'], locale: 'en-US' } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'], locale: 'en-US' } },
  { name: 'webkit', use: { ...devices['Desktop Safari'], locale: 'en-US' } },
  { name: 'mobile-chromium', use: { ...devices['Pixel 7'], locale: 'en-US' } },
],
// playwright.integration.config.ts: one project, 'integration' (Q16: English after sign-in)
// package.json: "test:e2e": "npm run build && playwright test --project=chromium"
// scripts/verify.mjs: ['playwright', 'test', '--project=chromium'], step label 'e2e'
```

`e2e/support/fixtures.ts`: `t()` always reads `en.json` (drop the `fa` import and the per-project catalog
lookup), and the `isRtl` fixture goes.

```ts
// e2e/smoke.spec.ts
test('Q1: the UI is English and left to right on every page', async ({ page, t, expectNoA11yViolations }) => {
  for (const path of ['/', '/dev/preview', '/signed-out']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  }
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: t('home.title') })).toBeVisible();
  await expect(page.getByRole('combobox')).toHaveCount(0); // no language picker
  await expectNoA11yViolations(page);
});
```

`sign-in.spec.ts`: `Q1: the sign-in redirect sends no ui_locales` (`keycloak.authorizeParams?.has('ui_locales')`
is false). `preview-shell.spec.ts`: "mirrors the layout in RTL" becomes `Q1: the sidebar stays on the left`
(`sidebar.x < main.x`); the two existing `:dir(rtl)` / `:dir(ltr)` tests stay and are renamed `TRD 8.4: Persian
and English messages keep their own direction in the English UI` and `TRD 8.4: each line of a mixed message has
its own direction`.

**Tests.** As above. The language-switch test is deleted without replacement (the feature is gone, Q1); every
other F0 and F1 assertion keeps an equivalent check.

**How to check it yourself.** `npm run verify`: the summary shows `'e2e'` and about half the earlier test count.
`npx playwright test --list` shows only `[chromium]`.

**Common mistakes.** Removing the `:dir()` content tests together with the RTL project (they are the proof that
RTL content still works); forgetting the integration config (it would still run `integration-rtl`).

**Review checklist.** `grep -rn "chromium-rtl\|isRtl\|fa-IR\|fa.json" e2e e2e-integration playwright*.ts package.json scripts`
returns nothing; the content direction tests still pass.

### PR 01 — Decisions, query keys, storage key and the `model/` lint rule (`mf2/pr01`)

#### Step 1.1 — Record the answers in the TRD, `AGENTS.md` and the guide

**Why.** The answers in section 8 change the TRD (retries for writes, access loss, routes, panes, focus, error
keys, notices, test hook, storage, a backend request). The language answers (Q1, Q11, Q16) are already in TRD
0.3.0 (19 December 2026), so this step adds the rest. `AGENTS.md` requires a TRD edit, a new
version and a changelog entry in the same PR as the first code that depends on them.

**Concepts.** None new; this is the design record (TRD 9.3).

**Files.** `docs/TRD.md`, `docs/TRD-changelog.md`, `AGENTS.md`, `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md`.

**Key code.** The edits for the answers in section 8.

| Where | Change |
| --- | --- |
| Header | Version 0.3.1, the PR date. Related documents: check the backend `TRD-v3.md` revision (0.3.26 or later). |
| 6.2, row `model/` | "ESLint: in `src/features/*/model/**` no `react`, `react-dom`, `react-router`, `react-i18next` or `@tanstack/react-*` imports, and no `window`, `document`, `navigator`, `location` globals (F2, Q13)." |
| 7.1 | New rows: "Notices · `shared/lib/notifications` · memory · cleared at sign-out" and "Remembered organization · `features/organizations` · `lalo.ui.lastOrg.v1`". |
| 7.3 retry table (Q6) | New row "`PATCH /v1/me`, `PATCH /v1/orgs/{orgId}` · network error, timeout, 408, 5xx: up to 3 retries · naturally idempotent". POST with `Idempotency-Key` row: "up to 3 retries; `409 IDEMPOTENCY_KEY_IN_USE` after `Retry-After`; never 429. A manual retry of the same body reuses the key; a changed body gets a new key". Row "429 on any request": "reads wait for `Retry-After`; user actions show the error". |
| 7.4 | After the rules: "Mutations that change an organization have a mutation key that starts with `['org', orgId]` (`mutationKeys`). `queryKeys.org(orgId)` is the detail **and** the prefix: invalidate the detail alone with `exact: true`." |
| 7.9 (Q5) | First row, action: "`app/access-loss.ts`, called by the `QueryCache` and `MutationCache` `onError` for every request (F5: also for events). If the page shows that organization, replace-navigate to `/orgs` first; then cancel and remove `['org', orgId]`, forget `lalo.ui.lastOrg.v1`, invalidate `['me']` and `['orgs']`, and show 'You are no longer a member of {org}.' (`NOT_A_MEMBER`), '{org} is not available any more.' (`ORGANIZATION_NOT_FOUND`, known name) or 'We could not find this organization.' (unknown name)." |
| 8.1 (Q3, Q8, Q9) | `/`: "Signed in: the remembered organization if it is still a membership, else the first membership, else `/orgs`." New row "`/orgs` · Organization picker: my organizations in pages, Create · F2". `/o/:orgId/settings`: "every member reads; Owner and Admin change name and description; only the Owner changes the short name". `/settings/profile`: "standalone page (not in the shell)". |
| 8.2 | "< 768 px: the organization home (`/o/:orgId`) shows the sidebar; every page below it shows the main pane with Back. The Back icon points left and is never mirrored (Q1)." |
| 8.8 | Focus bullet: "after a navigation inside the shell, focus moves to the `h1` of the visible pane (`data-route-focus`), or to the organization switcher on the phone list pane; not on the first page load. A form with errors focuses the first wrong field." |
| 8.9 | Feature row: "`FeatureErrorBoundary` in `shared/ui`, around the sidebar and the main pane from F2; it resets when the route changes." |
| 8.10 (Q11, Q12) | Errors: "`errors.<CODE>` for every code of backend TRD 9.5 plus `NETWORK_ERROR`; unknown codes → `errorFallback.client` (4xx) or `errorFallback.server`; field problems → `fields.<field>.<REASON>`, else `fieldFallback`." Notices: "one polite live region; info and success close after 8 s; errors stay until dismissed; at most 3." |
| 9.5 (Q2) | Last bullet of "Assertions": "Storage and cache: … with `features.testHooks` (runtime config; rejected in staging and production) the app exposes `window.__laloTest__.queryKeys()` (keys only, never data). e2e tests turn it on by routing `/config.json`." |
| 10.2 (Q2) | New row "`features.testHooks` · `false` · must be `false` in staging and production (validated)". |
| 10.7 (Q4) | New row: "`lalo.ui.lastOrg.v1` · localStorage · `{ userId, orgId }` of the last opened organization · until changed; removed on access loss · no (IDs only; used only for the same user)". |
| 11 (Q7) | New **BC-10**: "Document `409 SLUG_TAKEN` on `PATCH /v1/orgs/{orgId}` (the code returns it) and list it next to `IDEMPOTENCY_KEY_IN_USE` on `POST /v1/orgs` · backend docs · F2 (nice) · the contract shows every code the UI handles". |
| `AGENTS.md` (Q13, Q17) | `model/` bullet: "… unit-test it. ESLint enforces it (no React packages, no `window`/`document`)." Plans item 3 and the guide's Process row: "One branch per PR: `mf<N>/pr<NN>`." |
| Changelog | Entry 0.3.1: the sections above, the reason (F2 plan Q2–Q18; Q1, Q11 and Q16 are in 0.3.0) and the effect on existing code: "`/` no longer shows the F1 signed-in page; F1 end-to-end tests wait for the organization page. `reportError` moves to `shared/lib`." |

**Tests.** None (documentation).

**How to check it yourself.** `git diff --stat` shows only the four documents. Preview `docs/TRD.md` and check that
the tables still render (a missing `|` breaks a table).

**Common mistakes.** Changing the version but not the date; forgetting the changelog; writing the answers only in
this plan (the TRD wins when they disagree, so it must say the same).

**Review checklist.** Every answer in section 8 that changes behavior has a TRD line. No TRD line contradicts code
that already exists.

#### Step 1.2 — The query key factory

**Why.** Every later step reads or writes the cache. If two places build the "same" key differently, one of
them is never invalidated or removed. TRD 7.4 lists every key; access loss (7.9) depends on the shared prefix.

**Concepts.** C1, C3.

**Files.** `src/shared/api/query-keys.ts`, `src/shared/api/query-keys.test.ts`, `src/shared/api/index.ts`.

**Key code.**

```ts
// src/shared/api/query-keys.ts
/**
 * Every TanStack Query key comes from here (TRD 7.4). Rules:
 * - Every key of organization data starts with ['org', orgId]. One call,
 *   `queryClient.removeQueries({ queryKey: queryKeys.org(orgId) })`, removes all of it (TRD 7.9).
 * - `queryKeys.org(orgId)` is the organization detail AND that prefix. To refetch only the detail,
 *   pass `exact: true`.
 * - Never type a key array in a component.
 */
type Params = Readonly<Record<string, string | number | boolean | null | undefined>>;

export const queryKeys = {
  me: () => ['me'] as const,
  orgs: () => ['orgs'] as const,
  org: (orgId: string) => ['org', orgId] as const,
  members: (orgId: string, filter: Params = {}) => ['org', orgId, 'members', filter] as const,
  invitations: (orgId: string, filter: Params = {}) => ['org', orgId, 'invitations', filter] as const,
  conversations: (orgId: string) => ['org', orgId, 'conversations'] as const,
  conversation: (orgId: string, id: string) => ['org', orgId, 'conversation', id] as const,
  timeline: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'timeline'] as const,
  groupMembers: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'members'] as const,
  memberSearch: (orgId: string, q: string) => ['org', orgId, 'search', 'members', q] as const,
  messageSearch: (orgId: string, params: Params) =>
    ['org', orgId, 'search', 'messages', params] as const,
  auditLog: (orgId: string) => ['org', orgId, 'audit-log'] as const,
  /** Public preview: the token is never part of the key (TRD 7.4). */
  invitationPreview: () => ['invitation-preview'] as const,
};

/** Mutation keys. The access-loss handler reads the organization from them (TRD 7.9). */
export const mutationKeys = {
  updateMe: () => ['me', 'update'] as const,
  createOrg: () => ['orgs', 'create'] as const,
  updateOrg: (orgId: string) => ['org', orgId, 'update'] as const,
};

/** The organization of a key that starts with ['org', orgId]; otherwise null. */
export function orgIdOfKey(key: readonly unknown[] | undefined): string | null {
  if (key?.[0] !== 'org') return null;
  const orgId = key[1];
  return typeof orgId === 'string' ? orgId : null;
}
```

Export `mutationKeys` and `orgIdOfKey` from `shared/api/index.ts`.

**Tests** (`query-keys.test.ts`, a real `QueryClient`):

- `TRD 7.4: every organization key starts with ['org', orgId]` — lists each org key function with sample
  arguments and checks `key.slice(0, 2)`; also `mutationKeys.updateOrg`.
- `TRD 7.9: removing the organization prefix removes only that organization` — `setQueryData` for the detail and
  the members of org A, the detail of org B and `['me']`; `removeQueries({ queryKey: queryKeys.org(A) })`; A's two
  entries are gone, B and `me` stay.
- `TRD 7.4: invalidating the detail with exact: true leaves the members page fresh` — after
  `invalidateQueries({ queryKey: queryKeys.org(A), exact: true })`, `getQueryState(members).isInvalidated` is
  false and the detail's is true.
- `TRD 7.9: orgIdOfKey reads only organization keys` — `['org', 'x', 'members']` → `'x'`; `['orgs']`, `['me']`,
  `undefined` → `null`.

**How to check it yourself.** `npx vitest run src/shared/api/query-keys.test.ts`. In `npm run dev`, signed in,
open the Query Devtools: you still see only `["me"]` (nothing uses the new keys yet).

**Common mistakes.** Writing `['org', orgId, 'members']` by hand in a hook; using an object key first
(`[{ org: id }]`), which breaks prefix matching; invalidating `queryKeys.org(id)` without `exact: true` and
refetching everything of the organization.

**Review checklist.** Keys match TRD 7.4 exactly; `as const` on every key; no feature builds a key array.

#### Step 1.3 — ESLint: `model/` files are pure TypeScript

**Why.** TRD 6.2 says `model/` holds logic without React, so it can be tested without a DOM. Today only a review
protects that. The guide asks for a lint rule in F2.

**Concepts.** C17.

**Files.** `eslint.config.js`, `scripts/eslint-guardrails.test.mjs`.

**Key code.**

```js
// eslint.config.js (new constants next to the others)
/** model/ is pure TypeScript (TRD 6.2): no React family, no DOM. Hooks go to ui/ or api/. */
const modelImportPatterns = [
  ...baseImportPatterns,
  {
    group: [
      'react', 'react/*', 'react-dom', 'react-dom/*', 'react-router', 'react-router/*',
      'react-i18next', '@tanstack/react-*',
    ],
    message: 'model/ files are pure TypeScript: no React. Put hooks and components in ui/ or api/. (TRD 6.2)',
  },
];
const domGlobals = ['window', 'document', 'navigator', 'location'].map((name) => ({
  name,
  message: 'model/ files do not touch the browser. Pass what you need as an argument (a port). (TRD 6.2)',
}));

// In the exported array, AFTER the "Unit and component tests" block, so model tests are covered too.
// A later block replaces a rule's options for the files it matches (C17), so repeat the base lists.
{
  files: ['src/features/*/model/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': ['error', { patterns: modelImportPatterns }],
    'no-restricted-globals': ['error', ...restrictedGlobals, ...domGlobals],
  },
},
```

```js
// scripts/eslint-guardrails.test.mjs
// @vitest-environment node
import { ESLint, Linter } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint(); // reads eslint.config.js from the repository root

/** The configured rule for a path, run on one snippet with the default parser. */
async function ruleIds(filePath, code) {
  const config = await eslint.calculateConfigForFile(filePath);
  const rules = {
    'no-restricted-imports': config.rules['no-restricted-imports'],
    'no-restricted-globals': config.rules['no-restricted-globals'],
  };
  return new Linter().verify(code, [{ rules }]).map((message) => message.ruleId);
}

describe('model files are pure TypeScript (TRD 6.2)', () => {
  it('TRD 6.2: a model file cannot import React', async () => {
    for (const source of ['react', 'react-dom/client', 'react-router', 'react-i18next', '@tanstack/react-query']) {
      expect(await ruleIds('src/features/organizations/model/slug.ts', `import x from '${source}';`)).toEqual([
        'no-restricted-imports',
      ]);
    }
  });
  it('TRD 6.2: a model test cannot import React either', async () => {
    expect(await ruleIds('src/features/organizations/model/slug.test.ts', "import x from 'react';")).toEqual([
      'no-restricted-imports',
    ]);
  });
  it('TRD 6.2: a model file cannot use window or document', async () => {
    expect(await ruleIds('src/features/profile/model/time-zones.ts', 'export const w = window.innerWidth;')).toEqual([
      'no-restricted-globals',
    ]);
  });
  it('TRD 6.2: a model file may import shared code', async () => {
    expect(await ruleIds('src/features/organizations/model/slug.ts', "import { isUuid } from '@/shared/lib/ids';")).toEqual([]);
  });
  it('TRD 6.2: a ui file may still import React', async () => {
    expect(await ruleIds('src/features/organizations/ui/OrgSwitcher.tsx', "import { useState } from 'react';")).toEqual([]);
  });
});
```

**Tests.** The five tests above (Vitest already includes `scripts/**/*.test.mjs`).

**How to check it yourself.** Add `import { useState } from 'react';` to `src/features/auth/model/return-to.ts`
and run `npx eslint src/features/auth/model/return-to.ts`: you see the TRD 6.2 message. Remove the line. Run
`npx vitest run scripts/eslint-guardrails.test.mjs`.

**Common mistakes.** Putting the block **before** the test block (then `model/*.test.ts` files are not covered);
listing only the new React pattern and losing the base patterns for `model/` files (C17); forgetting
`// @vitest-environment node` (ESLint in jsdom is slow and can fail).

**Review checklist.** The rule message names TRD 6.2; `npm run lint` passes on the existing code without new
disables; the test runs the real config, not a copy.

#### Step 1.4 — Storage key and error codes

**Why.** Q4 needs a key in the inventory before any code writes it. The forms and the error map need the codes
`SLUG_TAKEN`, `IDEMPOTENCY_KEY_REUSED`, `PAYLOAD_TOO_LARGE`, `USERNAME_TAKEN` (backend TRD 9.5 since change
order 1; F3 uses it) and our own `NETWORK_ERROR`.

**Concepts.** None new.

**Files.** `src/shared/lib/storage.ts`, `src/shared/api/problem.ts`.

**Key code.**

```ts
// src/shared/lib/storage.ts — StorageKeys
  /** { userId, orgId } of the last opened organization (TRD 10.7, F2 Q4). IDs only. */
  lastOrg: 'lalo.ui.lastOrg.v1',
```

```ts
// src/shared/api/problem.ts — ErrorCodes (keep in sync with backend TRD 9.5)
  SLUG_TAKEN: 'SLUG_TAKEN',
  IDEMPOTENCY_KEY_REUSED: 'IDEMPOTENCY_KEY_REUSED',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  /** Backend change order 1 (membership names); the F3 forms show it. */
  USERNAME_TAKEN: 'USERNAME_TAKEN',
  /** Our own code for status 0: the request did not reach the server. */
  NETWORK_ERROR: 'NETWORK_ERROR',

// networkError(): use the constant
  return new ApiError({ status: 0, code: ErrorCodes.NETWORK_ERROR, title: 'Network error', cause });
```

**Tests.** Existing `storage.test.ts` and `problem.test.ts` still pass; no behavior changes.

**How to check it yourself.** `grep -n lastOrg src/shared/lib/storage.ts docs/TRD.md` shows the key in both.

**Common mistakes.** Adding the key in code but not in TRD 10.7 (Step 1.1), or the other way round.

**Review checklist.** Key name matches TRD 10.7; the comment says what is stored.

### PR 02 — Error texts, notifications and the feature error boundary (`mf2/pr02`)

#### Step 2.1 — The error-code map (`errors.<CODE>`)

**Why.** Every form and screen in F2 must show an English message from the catalog for an API error, never the
server's `title` (TRD 7.3: the server text is for developers and may change). New codes can appear at any time, so unknown codes need a fallback. Field problems need a text
per field and reason (C8).

**Concepts.** C8, C15.

**Files.** `src/shared/i18n/error-text.ts`, `src/shared/i18n/error-text.test.ts`, `src/shared/i18n/index.ts`,
`src/shared/i18n/locales/en.json`.

**Key code.**

```ts
// src/shared/i18n/error-text.ts
import { isApiError } from '@/shared/api';
import en from './locales/en.json';

/**
 * Error texts (TRD 7.3, 8.10). The UI never shows the server's `title`, `detail` or field `message`: it picks
 * a catalog text by the stable `code` (and by `field` + `reason` for field problems). The backend can add
 * codes at any time, so an unknown code falls back to the text of its status family.
 */
type Catalog = typeof en;
type FieldName = keyof Catalog['fields'] & string;
export type ErrorCodeKey = `errors.${keyof Catalog['errors'] & string}`;
export type ErrorTextKey = ErrorCodeKey | 'errorFallback.client' | 'errorFallback.server';
export type FieldErrorKey =
  | { [F in FieldName]: `fields.${F}.${keyof Catalog['fields'][F] & string}` }[FieldName]
  | 'fieldFallback';

const CODE_KEYS = new Set<string>(Object.keys(en.errors).map((code) => `errors.${code}`));
const FIELD_KEYS = new Set<string>(
  Object.entries(en.fields).flatMap(([field, reasons]) =>
    Object.keys(reasons).map((reason) => `fields.${field}.${reason}`),
  ),
);
// Type guards instead of casts: the key is typed only after the catalog confirmed it (C15).
const isErrorCodeKey = (key: string): key is ErrorCodeKey => CODE_KEYS.has(key);
const isFieldErrorKey = (key: string): key is FieldErrorKey => FIELD_KEYS.has(key);

export function errorKey(error: unknown): ErrorTextKey {
  if (!isApiError(error)) return 'errorFallback.server'; // a bug in our code, not the person's fault
  const key = `errors.${error.code}`;
  if (isErrorCodeKey(key)) return key; // includes errors.NETWORK_ERROR for status 0
  return error.status >= 500 ? 'errorFallback.server' : 'errorFallback.client';
}

export function fieldErrorKey(field: string, reason: string): FieldErrorKey {
  const key = `fields.${field}.${reason}`;
  return isFieldErrorKey(key) ? key : 'fieldFallback';
}
```

Catalog additions in `en.json` (`errors` has one key per backend TRD 9.5 code, Q11; English only). The texts use
the backend titles where they are already simple; a few add the next step for the person.

| Key | English |
| --- | --- |
| `errors.VALIDATION_FAILED` | Some of the data is not valid. Check the fields. |
| `errors.UNAUTHENTICATED` | Sign in to continue. |
| `errors.FORBIDDEN` | You cannot do this. |
| `errors.NOT_FOUND` | We could not find this. |
| `errors.METHOD_NOT_ALLOWED`, `errors.NOT_ACCEPTABLE`, `errors.UNSUPPORTED_MEDIA_TYPE`, `errors.IDEMPOTENCY_KEY_REUSED` | Something went wrong. Try again. |
| `errors.CANNOT_REMOVE_SELF` | Use Leave to remove yourself. |
| `errors.IDEMPOTENCY_KEY_IN_USE` | Your request is still running. Wait a moment. |
| `errors.PAYLOAD_TOO_LARGE` | This is too large. Use less text. |
| `errors.RATE_LIMITED` | Too many requests. Wait and try again. |
| `errors.INTERNAL_ERROR` | Something went wrong on our side. Try again later. |
| `errors.EMAIL_NOT_VERIFIED` | Verify your email address first. |
| `errors.PROFILE_EMAIL_CONFLICT` | We could not set up your profile. Contact support. |
| `errors.ORGANIZATION_NOT_FOUND` | We could not find this organization. |
| `errors.NOT_A_MEMBER` | You are no longer a member of this organization. |
| `errors.SLUG_TAKEN` | This short name is already in use. |
| `errors.USERNAME_TAKEN` | This username is already in use. Try another one. |
| `errors.MEMBER_NOT_FOUND` | We could not find this member. |
| `errors.LAST_OWNER` | An organization needs at least one Owner. Make another member an Owner first. |
| `errors.MEMBER_LIMIT_REACHED` | This organization has reached its member limit. |
| `errors.INVITATION_NOT_FOUND` | We could not find this invitation. |
| `errors.INVITATION_EXPIRED` | This invitation has expired. Ask for a new invitation. |
| `errors.INVITATION_ALREADY_USED` | This invitation was already used. |
| `errors.INVITATION_NOT_PENDING` | You can only change a pending invitation. |
| `errors.INVITATION_EMAIL_MISMATCH` | This invitation is for a different email address. Sign in with the email address that got the invitation. |
| `errors.INVITATION_SEND_LIMIT` | This invitation was sent too many times. |
| `errors.INVITATION_BATCH_TOO_LARGE` | Invite fewer people at a time. |
| `errors.CONVERSATION_NOT_FOUND` | We could not find this conversation. |
| `errors.PARTICIPANT_NOT_ACTIVE` | This person is no longer a member of this organization. You can still read your messages. |
| `errors.NOT_ACTIVE_MEMBERS` | Some people are not active members of this organization. |
| `errors.MESSAGE_NOT_FOUND` | We could not find this message. |
| `errors.MESSAGE_DELETED` | This message was deleted. |
| `errors.REALTIME_UNAVAILABLE` | Live updates are not available right now. Try again later. |
| `errors.NOT_A_GROUP` | You can do this only in a group. |
| `errors.NOT_GROUP_CREATOR` | Only the group creator can do this. |
| `errors.NOT_A_GROUP_MEMBER` | This person is not in the group. |
| `errors.REMOVED_BY_CREATOR` | Only the group creator can add this person back. |
| `errors.GROUP_FULL` | This group has too many members. |
| `errors.NETWORK_ERROR` | We could not reach Lalo. Check your connection and try again. |
| `errorFallback.client` | We could not do this. Try again. |
| `errorFallback.server` | Something went wrong on our side. Try again later. |
| `fields.name.NOT_BLANK` / `SIZE` / `PATTERN` | Enter a name. / Use at most 100 characters. / Write the name on one line. |
| `fields.fullName.NOT_BLANK` / `SIZE` / `PATTERN` | Enter your full name. / Use at most 100 characters. / Write the name on one line. |
| `fields.displayName.NOT_BLANK` / `SIZE` / `PATTERN` | Enter a display name. / Use at most 100 characters. / Write the name on one line. |
| `fields.slug.NOT_BLANK` / `SIZE` / `PATTERN` / `SLUG_TAKEN` | Enter a short name. / Use 3 to 40 characters. / Use lowercase English letters, digits and single hyphens, for example acme-design. / This short name is already in use. Try another one. |
| `fields.description.SIZE` | Use at most 500 characters. |
| `fields.timeZone.INVALID_FORMAT` | Choose a time zone from the list. |
| `fieldFallback` | Check this value. |

**Tests** (`error-text.test.ts`):

- `TRD 8.10: every known error code has an English text` — for each value of `ErrorCodes`, `en.errors` has it.
- `TRD 8.10: an unknown code falls back to the text of its status family` — `409 NEW_CODE` → `errorFallback.client`;
  `502 NEW_CODE` → `errorFallback.server`; `HTTP_418` → client.
- `TRD 7.3: a network error has its own text` — status 0 → `errors.NETWORK_ERROR`.
- `TRD 8.10: a non-API error shows the server fallback` — `new TypeError('x')` → `errorFallback.server`.
- `TRD 8.10: field problems use field and reason, else the fallback` — `('slug', 'PATTERN')` →
  `fields.slug.PATTERN`; `('slug', 'NEW')` and `('emails[0]', 'INVALID_FORMAT')` → `fieldFallback`.

**How to check it yourself.** `npx vitest run src/shared/i18n`. Delete `"SLUG_TAKEN"` from `en.errors` and run
the test again: `every known error code has an English text` fails and names the code. Put it back.

**Common mistakes.** `t('errors.' + error.code)` (does not compile with typed keys, C15); a cast `as ErrorCodeKey`
instead of the type guard; showing `error.fieldErrors[i].message` (server English); a variable such as
`{{seconds}}` that the caller never passes.

**Review checklist.** Every code of backend TRD 9.5 is present; English is simple English (NFR-15); no Persian
catalog exists (Q11).

#### Step 2.2 — The notification store and the notification area

**Why.** Access loss, saved forms and failed background saves need a visible, announced message that is not tied
to one page (TRD 7.9, 8.8). The store must be usable outside React (the access-loss handler runs in the query
cache callbacks).

**Concepts.** C13, C15; F1 C8 (`useSyncExternalStore`).

**Files.** `src/shared/lib/notifications.ts` (+ test), `src/shared/ui/NotificationArea.tsx` (+ test),
`src/shared/ui/index.ts`, `src/main.tsx`, locales (`notifications.dismiss`).

**Key code.**

```ts
// src/shared/lib/notifications.ts
import type { ParseKeys } from 'i18next';

/**
 * Notices for the notification area (TRD 7.9, 8.8, 8.10). Plain TypeScript outside React, like AuthSession;
 * React reads it with useSyncExternalStore. A notice keeps an i18n key and values, not a finished string,
 * so <Trans> can isolate a name with <bdi> when it renders. Values can hold user content (an organization name): memory only, never
 * logged, and cleared at sign-out (main.tsx).
 */
export type NoticeKind = 'info' | 'success' | 'error';
export interface NoticeInput {
  readonly kind: NoticeKind;
  readonly key: ParseKeys;
  readonly values?: Readonly<Record<string, string>>;
}
export interface Notice extends NoticeInput {
  readonly id: number;
}
export interface NotificationStore {
  notify(input: NoticeInput): number;
  dismiss(id: number): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
  getSnapshot(): readonly Notice[];
}

const MAX_NOTICES = 3;
/** Info and success close by themselves; errors stay until dismissed (Q12, WCAG 2.2.1). */
export const AUTO_CLOSE_MS = 8_000;

export function createNotificationStore(): NotificationStore {
  let notices: readonly Notice[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const emit = (): void => {
    for (const listener of listeners) listener();
  };
  const dismiss = (id: number): void => {
    const next = notices.filter((notice) => notice.id !== id);
    if (next.length === notices.length) return;
    notices = next; // a NEW array: useSyncExternalStore compares snapshots by reference
    emit();
  };
  return {
    notify(input) {
      // Ten failed requests with the same text show one notice.
      const same = notices.find(
        (notice) =>
          notice.key === input.key && JSON.stringify(notice.values) === JSON.stringify(input.values),
      );
      if (same !== undefined) return same.id;
      const notice: Notice = { ...input, id: nextId++ };
      notices = [...notices, notice].slice(-MAX_NOTICES);
      if (input.kind !== 'error') {
        setTimeout(() => {
          dismiss(notice.id);
        }, AUTO_CLOSE_MS);
      }
      emit();
      return notice.id;
    },
    dismiss,
    clear() {
      if (notices.length === 0) return;
      notices = [];
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => notices,
  };
}

/** The app's store. Tests create their own with createNotificationStore(). */
export const notifications = createNotificationStore();
export const notify = (input: NoticeInput): number => notifications.notify(input);
```

```tsx
// src/shared/ui/NotificationArea.tsx
import { useSyncExternalStore } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { notifications, type NotificationStore } from '@/shared/lib/notifications';

export function NotificationArea({ store = notifications }: { store?: NotificationStore }) {
  const { t } = useTranslation();
  const items = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return (
    // Always in the page: a screen reader announces only changes inside a region that already existed (C13).
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex flex-col items-end gap-2"
    >
      {items.map((notice) => (
        <div
          key={notice.id}
          data-kind={notice.kind}
          className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border border-line bg-surface p-3 shadow-lg data-[kind=error]:border-danger"
        >
          <p className="flex-1 text-sm text-ink">
            {/* <name>…</name> in the text becomes <bdi>: user content keeps its own direction (C15). */}
            <Trans i18nKey={notice.key} values={notice.values} components={{ name: <bdi /> }} />
          </p>
          <button
            type="button"
            onClick={() => {
              store.dismiss(notice.id);
            }}
            className="rounded px-2 text-ink-muted hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
          >
            <span aria-hidden="true">×</span>
            <span className="sr-only">{t('notifications.dismiss')}</span>
          </button>
        </div>
      ))}
    </div>
  );
}
```

```tsx
// src/main.tsx — render the area once, and clear notices with the session (they can hold names)
auth.onTeardown(() => {
  void queryClient.cancelQueries();
  queryClient.clear();
  notifications.clear();
});
// …
<AppProviders config={config} queryClient={queryClient} auth={auth} api={api}>
  <RouterProvider router={router} />
  <NotificationArea />
</AppProviders>
```

Strings (`en.json`): `notifications.dismiss` "Dismiss".

**Tests.** `notifications.test.ts` (fake timers): `TRD 8.10: info notices close after 8 seconds and errors stay`,
`TRD 8.10: the same notice twice shows once`, `TRD 8.10: at most three notices`,
`TRD 7.2.5: clear() removes every notice`, `TRD 8.10: every change gives a new snapshot`.
`NotificationArea.test.tsx`: `TRD 8.8: the area is a status region before any notice`,
`TRD 8.4: a name inside a notice is isolated with bdi` (notify a test key with `values: { org: 'شرکت آکمه' }`,
expect a `bdi` with that text), `TRD 8.8: Dismiss removes the notice`.

**How to check it yourself.** `npm run dev`, then in the browser console of a signed-in page there is nothing to
call (the store is not global). Instead run the component test in watch mode (`npm run test:watch --
NotificationArea`) and use React DevTools on `/dev/preview`: the empty `div[role=status]` is at the end of
`body`. Real notices appear from Step 5.2 on.

**Common mistakes.** Rendering the region only when there is a notice (nothing is announced); mutating the array
(`notices.push`), so React never re-renders; putting the finished string in the store (the organization name
loses its `<bdi>` isolation); `left-4`/`right-4` instead of `inset-x-4`/`end-4` (`check:rtl` fails).

**Review checklist.** No notice text or value reaches `console.*`; notices are cleared at sign-out; the dismiss
button has an accessible name.

#### Step 2.3 — The feature error boundary and one safe error report

**Why.** TRD 8.9 level 3: a bug in one area must not blank the page. The report must follow TRD 10.8 (no message
text). Today `reportError` is private to `app/errors`; a feature boundary in `shared/ui` cannot import from `app`.

**Concepts.** C9.

**Files.** `src/shared/lib/report-error.ts`, `src/shared/ui/FeatureErrorBoundary.tsx` (+ test),
`src/shared/ui/InlineError.tsx`, `src/app/errors/ErrorScreens.tsx`, locales (`errorBoundary.*`, `common.retry`).

**Key code.**

```ts
// src/shared/lib/report-error.ts
import { isApiError } from '@/shared/api';

/**
 * The one place that logs UI errors (TRD 8.9, 10.8). Only safe fields: the area, the error name, and for API
 * errors the code and traceId. Never `error.message`: it can contain user data.
 */
export function reportError(error: unknown, area: string): void {
  const name = error instanceof Error ? error.name : typeof error;
  const api = isApiError(error) ? { code: error.code, traceId: error.traceId } : {};
  console.error('UI error', { area, name, ...api });
}
```

```tsx
// src/shared/ui/FeatureErrorBoundary.tsx
import { Component, type ReactNode } from 'react';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { reportError } from '@/shared/lib/report-error';

interface Props {
  /** Shown in the report only, for example 'sidebar' or 'main'. */
  readonly area: string;
  /** A new value (the route) gives the area a fresh try. */
  readonly resetKey?: unknown;
  readonly children: ReactNode;
}
interface State {
  readonly failed: boolean;
  readonly resetKey: unknown;
}

/** TRD 8.9 level 3: an error inside one area shows a small fallback; the rest of the app keeps working. */
export class FeatureErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return Object.is(props.resetKey, state.resetKey) ? null : { failed: false, resetKey: props.resetKey };
  }

  override componentDidCatch(error: unknown): void {
    reportError(error, this.props.area);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <FeatureErrorFallback
        onRetry={() => {
          this.setState({ failed: false });
        }}
      />
    );
  }
}

function FeatureErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const { reset } = useQueryErrorResetBoundary(); // queries that threw into this boundary may run again
  return (
    <div role="alert" className="m-4 flex flex-col items-start gap-3 rounded-lg border border-line bg-surface p-4">
      <p className="text-ink">{t('errorBoundary.feature')}</p>
      <button
        type="button"
        onClick={() => {
          reset();
          onRetry();
        }}
        className="rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        {t('common.retry')}
      </button>
    </div>
  );
}
```

```tsx
// src/shared/ui/InlineError.tsx — a failed query inside a page (not a render error)
export function InlineError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-start gap-2 text-danger">
      <p>{t(errorKey(error))}</p>
      <button type="button" onClick={onRetry} className="text-accent underline">
        {t('common.retry')}
      </button>
    </div>
  );
}
```

`ErrorScreens.tsx`: delete the private `reportError` and call `reportError(error, 'route')` and
`reportError(error, 'root')` from `@/shared/lib/report-error`.

Strings (`en.json`): `errorBoundary.feature` "This part could not load. Try again."; `common.retry` "Try again"; `common.cancel` "Cancel".

**Tests** (`FeatureErrorBoundary.test.tsx`):

- `TRD 8.9: a failing area shows its fallback and the rest keeps working` — two siblings, one throws during
  render; the fallback text and the other sibling are both visible.
- `TRD 8.9: Try again renders the area again` — the child throws once (a flag), Try again shows the child.
- `TRD 8.9: a new resetKey clears the fallback` — rerender with another `resetKey`.
- `TRD 10.8: the report has the area and the error name but not the message` — spy on `console.error`; throw
  `new Error('olivia@acme.test')`; the logged object has `area` and `name: 'Error'`; no argument contains `@`.

**How to check it yourself.** `npx vitest run src/shared/ui`. In the browser this boundary appears in Step 8.5;
to see it then, add `throw new Error('test')` to `OrgSwitcher` in `npm run dev`: the sidebar shows the fallback
and the main pane still works. Remove the line.

**Common mistakes.** Expecting the boundary to catch a failed `fetch` (it does not; C9); logging `error.message`;
a fallback without `role="alert"`, so nothing is announced.

**Review checklist.** One `reportError` in the codebase; the class component is the only class (allowed for
boundaries by `AGENTS.md`).

### PR 03 — Text rules, short names, form checks and one key per action (`mf2/pr03`)

Everything in this PR is pure TypeScript with unit tests. Nothing is visible yet.

#### Step 3.1 — Text rules shared with the backend

**Why.** The forms should catch the server's rules early and send what the server would store anyway (C8). The
rules are exact copies of `com.lalo.shared.Text` (Section 2.2); a difference would only mean a later server
error, but it would confuse people.

**Concepts.** C8.

**Files.** `src/shared/lib/text.ts`, `src/shared/lib/text.test.ts`.

**Key code.**

```ts
// src/shared/lib/text.ts
/**
 * Mirrors of the backend's text rules (backend TRD 12.7; `com.lalo.shared.Text`). The server is the
 * authority. The app uses them for early feedback and to send the value the server would store.
 */
/* eslint-disable no-control-regex -- matching control characters is the purpose */
const ALL_CONTROLS = /\p{Cc}/gu;
const CONTROLS_EXCEPT_LF_TAB = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/gu;
// Java Character.isWhitespace, used by String.isBlank(): no-break spaces do not count.
const JAVA_BLANK = /^[\t\n\v\f\r\x1C-\x1F \u{1680}\u{2000}-\u{2006}\u{2008}-\u{200A}\u{2028}\u{2029}\u{205F}\u{3000}]*$/u;
/* eslint-enable no-control-regex */
const EDGE_SPACE_SEPARATORS = /^\p{Zs}+|\p{Zs}+$/gu; // Character.SPACE_SEPARATOR, includes U+00A0
const LINE_SEPARATORS = /[\u2028\u2029]/u;

/** Text.singleLine: organization, full and display names. */
export function normalizeSingleLine(raw: string): string {
  return raw.replace(ALL_CONTROLS, '').normalize('NFC').replace(EDGE_SPACE_SEPARATORS, '');
}

/** Text.multiLine: the organization description. */
export function normalizeMultiLine(raw: string): string {
  return raw.replace(/\r\n?/g, '\n').replace(CONTROLS_EXCEPT_LF_TAB, '').normalize('NFC');
}

/** Length as the server counts it: Unicode code points, not UTF-16 units ("👍" is 1, not 2). */
export function codePoints(text: string): number {
  return Array.from(text).length;
}

export function isJavaBlank(text: string): boolean {
  return JAVA_BLANK.test(text);
}

export function hasLineSeparator(text: string): boolean {
  return LINE_SEPARATORS.test(text);
}
```

**Tests** (`text.test.ts`): `ORG-01: names lose controls and outer space separators like the server`
(`'\u0007  Acme\u00A0Design\u00A0 '` → `'Acme\u00A0Design'`), `ORG-01: names are normalized to NFC`
(`'Cafe\u0301'` → `'Café'`, 4 code points), `ORG-01: descriptions keep line breaks and tabs`
(`'a\r\nb\tc\u0000'` → `'a\nb\tc'`), `ORG-01: code points count an emoji as one`,
`ORG-01: a no-break space alone is not blank for Java, but it is trimmed first` (document the subtle case).

**How to check it yourself.** `npx vitest run src/shared/lib/text.test.ts`.

**Common mistakes.** `.trim()` (it also removes tabs and newlines, but keeps nothing the server keeps — compare
with the tests); `text.length` for the limit (UTF-16 units: an emoji counts twice); forgetting the `u` flag
(`\p{Zs}` then does not work).

**Review checklist.** Every regex has the `u` flag; comments name the server class they mirror.

#### Step 3.2 — Short names: normalize, check, suggest

**Why.** ORG-01: the person needs a valid, unique short name. The app suggests one from the name (the guide asks
for it), mirrors the server's checks, and leaves uniqueness to the server (`SLUG_TAKEN`).

**Concepts.** C8.

**Files.** `src/features/organizations/model/slug.ts`, `src/features/organizations/model/slug.test.ts`.

**Key code.**

```ts
// src/features/organizations/model/slug.ts
/** Short name ("slug") rules: backend TRD 9.2 and `organizations…Slug`. */
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EDGE_SPACE_SEPARATORS = /^\p{Zs}+|\p{Zs}+$/gu;

/** Slug.normalize: trim space separators, lowercase A–Z only. Other characters stay and fail PATTERN. */
export function normalizeSlug(raw: string): string {
  return raw.replace(EDGE_SPACE_SEPARATORS, '').replace(/[A-Z]/g, (c) => c.toLowerCase());
}

export type SlugReason = 'NOT_BLANK' | 'SIZE' | 'PATTERN';

/** The first rule a normalized short name breaks, in the server's order, or null. */
export function checkSlug(slug: string): SlugReason | null {
  if (slug.length === 0) return 'NOT_BLANK';
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX) return 'SIZE';
  return SLUG_PATTERN.test(slug) ? null : 'PATTERN';
}

/**
 * A suggestion from the organization name (Q10). Latin letters lose their accents ("Café" → "cafe"), every
 * other run of characters becomes one hyphen, and a long result is cut at 40 characters on a word boundary.
 * A name without Latin letters or digits ("شرکت آکمه") gives '' and the person types a short name.
 */
export function suggestSlug(name: string): string {
  const ascii = name
    .toLowerCase()
    .normalize('NFKD') // "é" → "e" + U+0301; "①" → "1"
    .replace(/\p{M}/gu, '') // drop the accents
    .replace(/[^a-z0-9]+/g, '-') // spaces, punctuation, other scripts, emoji → one hyphen
    .replace(/^-+|-+$/g, '');
  const cut = ascii.length <= SLUG_MAX ? ascii : ascii.slice(0, SLUG_MAX + 1).replace(/-[^-]*$/, '');
  const result = cut.length > SLUG_MAX ? cut.slice(0, SLUG_MAX) : cut; // one 50-letter word: hard cut
  return checkSlug(result) === null ? result : '';
}
```

**Tests** (`slug.test.ts`):

- `ORG-01: suggests a short name from a Latin name` — `'Acme Design'` → `'acme-design'`;
  `'  Café  Crème '` → `'cafe-creme'`; `'R&D Lab 2'` → `'r-d-lab-2'`.
- `ORG-01: suggests nothing for a name without Latin letters` — `'شرکت آکمه'` → `''`; `'AB'` → `''` (too short).
- `ORG-01: cuts a long suggestion on a word boundary` — a 60-character name → at most 40 characters, no trailing
  hyphen, the last word complete.
- `ORG-01: normalizes like the server` — `' Acme-Design '` → `'acme-design'`; `'ACMÉ'` → `'acmÉ'`, which
  `checkSlug` rejects with `PATTERN`.
- `ORG-01: checks in the server's order` — `''` → `NOT_BLANK`; `'ab'` → `SIZE`; `'a--b'` → `PATTERN`;
  41 × `'a'` → `SIZE`; `'acme-design'` → `null`.

**How to check it yourself.** `npx vitest run src/features/organizations/model/slug.test.ts`.

**Common mistakes.** `toLowerCase()` in `normalizeSlug` (the server lowercases only A–Z, so `'É'` must stay and
fail); trimming with `trim()`; a suggestion that ends with `-`.

**Review checklist.** The suggestion always passes `checkSlug` or is `''`.

#### Step 3.3 — Organization form checks and request bodies

**Why.** The create and settings forms send normalized bodies, show client problems in the server's terms
(field + reason, C8), and send only changed fields in a PATCH. A blank description must be sent as `''` to clear
it: `null` is ignored by the server.

**Concepts.** C8.

**Files.** `src/features/organizations/model/org-form.ts`, `src/features/organizations/model/org-form.test.ts`.

**Key code.**

```ts
// src/features/organizations/model/org-form.ts
import {
  codePoints, hasLineSeparator, isJavaBlank, normalizeMultiLine, normalizeSingleLine,
} from '@/shared/lib/text';
import { checkSlug, normalizeSlug } from './slug';

export const NAME_MAX = 100;
export const DESCRIPTION_MAX = 500;

/** A problem in the server's terms (backend TRD 9.4): one shape for client checks and Problem Details. */
export interface FieldProblem {
  readonly field: string;
  readonly reason: string;
}
export interface OrgFormValues {
  readonly name: string;
  readonly slug: string;
  readonly description: string;
}
export interface CreateOrgBody {
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
}
/** Only changed fields. `description: ''` clears it; `null` would be ignored (backend TRD 9.2). */
export interface UpdateOrgPatch {
  readonly name?: string;
  readonly slug?: string;
  readonly description?: string;
}
interface OrgSnapshot {
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
}

export function toCreateBody(values: OrgFormValues): CreateOrgBody {
  const description = normalizeMultiLine(values.description);
  return {
    name: normalizeSingleLine(values.name),
    slug: normalizeSlug(values.slug),
    description: isJavaBlank(description) ? null : description,
  };
}

export function toUpdatePatch(current: OrgSnapshot, values: OrgFormValues, canEditSlug: boolean): UpdateOrgPatch {
  const next = toCreateBody(values);
  const description = next.description ?? '';
  return {
    ...(next.name !== current.name ? { name: next.name } : {}),
    ...(canEditSlug && next.slug !== current.slug ? { slug: next.slug } : {}),
    ...(description !== (current.description ?? '') ? { description } : {}),
  };
}

/** Client checks, in the order the server reports them. Fields that are absent are not checked. */
export function checkOrgFields(body: {
  readonly name?: string;
  readonly slug?: string;
  readonly description?: string | null;
}): FieldProblem[] {
  const problems: FieldProblem[] = [];
  if (body.name !== undefined) {
    if (isJavaBlank(body.name)) problems.push({ field: 'name', reason: 'NOT_BLANK' });
    else if (codePoints(body.name) > NAME_MAX) problems.push({ field: 'name', reason: 'SIZE' });
    else if (hasLineSeparator(body.name)) problems.push({ field: 'name', reason: 'PATTERN' });
  }
  if (body.slug !== undefined) {
    const reason = checkSlug(body.slug);
    if (reason !== null) problems.push({ field: 'slug', reason });
  }
  if (typeof body.description === 'string' && codePoints(body.description) > DESCRIPTION_MAX) {
    problems.push({ field: 'description', reason: 'SIZE' });
  }
  return problems;
}
```

**Tests** (`org-form.test.ts`): `ORG-01: toCreateBody normalizes like the server` (spaces, case of the short
name, blank description → `null`), `ORG-01: checkOrgFields reports the server's field and reason`
(blank name, 101 code points, U+2028 in the name, short name `'a'`, 501-code-point description),
`ORG-02: toUpdatePatch sends only changed fields`, `ORG-02: clearing the description sends an empty string`,
`ORG-02: a patch without slug rights never contains the short name`, `ORG-02: an unchanged form gives {}`.

**How to check it yourself.** `npx vitest run src/features/organizations/model`.

**Common mistakes.** Sending `description: null` to clear (ignored); comparing raw input with server values
(trailing spaces would make the form look changed); sending all fields in PATCH (an Admin's PATCH would then
contain the slug and the server would reject the **whole** patch with 403).

**Review checklist.** `toUpdatePatch` compares normalized values; the slug is only in the patch with rights.

#### Step 3.4 — One Idempotency-Key per user action

**Why.** ORG-01, backend TRD 9.1, TRD 7.3: every retry of one action must send the same key, so a create whose
response was lost is replayed and not done twice. A changed body needs a new key (the server answers 422 for a
reused key with another body). The rule is the same for F3 invitations and F6 groups, so it lives in `shared/lib`.

**Concepts.** C5.

**Files.** `src/shared/lib/idempotent-attempt.ts`, `src/shared/lib/idempotent-attempt.test.ts`.

**Key code.**

```ts
// src/shared/lib/idempotent-attempt.ts
import { newIdempotencyKey, type IdempotencyKey } from './ids';

/** The variables of one write on a route with Idempotency-Key (backend TRD 9.1, TRD 7.3, C5). */
export interface IdempotentAttempt<Body> {
  readonly key: IdempotencyKey;
  readonly body: Body;
}

/**
 * Call once per click, never inside a retry (TanStack Query retries reuse these variables).
 * - The same body as the previous attempt (the person clicks again after an error): the same key. If the
 *   first request did succeed on the server, the server replays it instead of creating a second one.
 * - A different body: a new key. Reusing a key for another body gives 422 IDEMPOTENCY_KEY_REUSED.
 * After a success, the caller starts again from null.
 */
export function nextAttempt<Body>(
  previous: IdempotentAttempt<Body> | null,
  body: Body,
  makeKey: () => IdempotencyKey = newIdempotencyKey,
): IdempotentAttempt<Body> {
  if (previous !== null && JSON.stringify(previous.body) === JSON.stringify(body)) return previous;
  return { key: makeKey(), body };
}
```

**Tests:** `ORG-01: the first click makes a key`, `ORG-01: a second click with the same body reuses the
Idempotency-Key`, `ORG-01: a changed body gets a new key`, `ORG-01: the same body after a reset gets a new key`
(previous `null`).

**How to check it yourself.** `npx vitest run src/shared/lib/idempotent-attempt.test.ts`.

**Common mistakes.** Creating the key in `mutationFn` or in a `retry` callback (C5); comparing bodies by
reference (`===`): the form builds a new object on each click.

**Review checklist.** The function is generic and knows nothing about organizations.

#### Step 3.5 — Profile checks and time zones

**Why.** USR-02: the profile form sends only changed, normalized names and a time zone from a list the backend
accepts. It never sends `locale`: the UI is English only and the profile language stays unused (Q1).

**Concepts.** C8.

**Files.** `src/features/profile/model/profile-form.ts` (+ test), `src/features/profile/model/time-zones.ts`
(+ test).

**Key code.**

```ts
// src/features/profile/model/profile-form.ts
import { codePoints, hasLineSeparator, isJavaBlank, normalizeSingleLine } from '@/shared/lib/text';

const NAME_MAX = 100;
export interface ProfileFormValues {
  readonly fullName: string;
  readonly displayName: string;
  readonly timeZone: string;
}
/** PATCH /v1/me body: only changed fields (missing fields stay unchanged on the server). Never `locale` (Q1). */
export interface MePatch {
  readonly fullName?: string;
  readonly displayName?: string;
  readonly timeZone?: string;
}

export function toMePatch(current: ProfileFormValues, values: ProfileFormValues): MePatch {
  const fullName = normalizeSingleLine(values.fullName);
  const displayName = normalizeSingleLine(values.displayName);
  return {
    ...(fullName !== current.fullName ? { fullName } : {}),
    ...(displayName !== current.displayName ? { displayName } : {}),
    ...(values.timeZone !== current.timeZone ? { timeZone: values.timeZone } : {}),
  };
}

export function checkProfileFields(patch: MePatch): { field: string; reason: string }[] {
  const problems: { field: string; reason: string }[] = [];
  for (const field of ['fullName', 'displayName'] as const) {
    const value = patch[field];
    if (value === undefined) continue;
    if (isJavaBlank(value)) problems.push({ field, reason: 'NOT_BLANK' });
    else if (codePoints(value) > NAME_MAX) problems.push({ field, reason: 'SIZE' });
    else if (hasLineSeparator(value)) problems.push({ field, reason: 'PATTERN' });
  }
  return problems;
}
```

```ts
// src/features/profile/model/time-zones.ts
/**
 * Time zone choices (USR-01): UTC plus the IANA regions this browser knows (`Intl.supportedValuesOf`,
 * which does not list "UTC"). A browser and the JDK can name a zone differently (Asia/Calcutta and
 * Asia/Kolkata), so the profile's current value is always kept in the list.
 */
export function timeZoneOptions(
  current: string,
  supported: () => readonly string[] = () => Intl.supportedValuesOf('timeZone'),
): string[] {
  const zones = new Set<string>(supported());
  zones.delete('UTC');
  if (current !== '' && current !== 'UTC') zones.add(current);
  return ['UTC', ...[...zones].sort((a, b) => a.localeCompare(b, 'en'))];
}

/** This device's time zone, for the "Use this device's time zone" button. */
export function deviceTimeZone(): string | null {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone === '' ? null : zone;
}
```

**Tests:** `USR-02: toMePatch sends only changed, normalized fields`, `USR-02: checkProfileFields reports blank
and too long names`, `USR-01: the time zone list starts with UTC and keeps the current value`
(a fake `supported` without the current alias), `USR-01: the list is sorted`,
`USR-02: a Persian display name is normalized like any other name` (NFC, trimmed, kept as typed).

**How to check it yourself.** `npx vitest run src/features/profile`. In the browser console:
`Intl.supportedValuesOf('timeZone').length` (about 420) and `.includes('UTC')` (false — that is why the code adds it).

**Common mistakes.** Sorting with the browser's locale (`localeCompare(b)` without `'en'`): the order then depends
on the device; zone IDs are English.

**Review checklist.** `model/` files use `Intl` only through arguments with defaults; no `window`.

### PR 04 — API layer: queries, mutations and retry rules for writes (`mf2/pr04`)

#### Step 4.1 — Retry rules for writes

**Why.** Mutations do not retry by default (F1). TRD 7.3 asks for retries of POSTs with `Idempotency-Key`, but has
no row for `PATCH /v1/me` and `PATCH /v1/orgs/{id}` and no attempt count (Q6).

**Concepts.** C5.

**Files.** `src/shared/api/retry-policy.ts` (+ test), `src/shared/api/index.ts`.

**Key code.**

```ts
// src/shared/api/retry-policy.ts — additions
import { ErrorCodes, isApiError } from './problem';

const MAX_WRITE_RETRIES = 3;
const RETRYABLE_WRITE_STATUS = new Set([0, 408, 500, 502, 503, 504]);

/**
 * PATCH /v1/me and PATCH /v1/orgs/{id} (Q6): naturally idempotent — the same body twice gives the same result.
 * Retry a network error, a timeout and 5xx, at most 3 times. Never 4xx (and never 429: a person waits for
 * the message instead of a silent wait that can last an hour).
 */
export function shouldRetryIdempotentWrite(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_WRITE_RETRIES || !isApiError(error)) return false;
  return RETRYABLE_WRITE_STATUS.has(error.status);
}

/** POST with Idempotency-Key (TRD 7.3): the same, plus 409 IDEMPOTENCY_KEY_IN_USE (wait for Retry-After). */
export function shouldRetryIdempotentPost(failureCount: number, error: unknown): boolean {
  if (shouldRetryIdempotentWrite(failureCount, error)) return true;
  return failureCount < MAX_WRITE_RETRIES && isApiError(error) && error.is(ErrorCodes.IDEMPOTENCY_KEY_IN_USE);
}

/** The same jittered backoff as reads, never shorter than Retry-After. */
export const writeRetryDelay = queryRetryDelay;
```

**Tests:** `TRD 7.3: an idempotent POST retries a network error, a 503 and 409 IDEMPOTENCY_KEY_IN_USE`,
`TRD 7.3: writes never retry 400, 403, 409 SLUG_TAKEN, 422 or 429`, `TRD 7.3: writes stop after 3 retries`,
`TRD 7.3: the write delay waits at least Retry-After`.

**How to check it yourself.** `npx vitest run src/shared/api/retry-policy.test.ts`.

**Common mistakes.** Retrying every 409 (`SLUG_TAKEN` would be retried three times); retrying 429 for a person who
clicked a button and then waits without feedback.

**Review checklist.** The count is "retries", not "attempts" (TanStack calls `retry(failureCount)` with 0 after the
first failure).

#### Step 4.2 — Organization queries and `unwrapPage()`

**Why.** Components read the organization and my organizations through shared definitions (C4). The generated
types make every item field optional (FQ-03), and `models.ts`'s `Strict<>` is shallow, so a page needs one
documented place that trusts the backend's items, like `unwrapModel()` does for objects.

**Concepts.** C1, C2, C4.

**Files.** `src/shared/api/client.ts` (+ test), `src/shared/api/index.ts`,
`src/features/organizations/api/queries.ts` (+ test), `src/features/organizations/index.ts`.

**Key code.**

```ts
// src/shared/api/client.ts — next to unwrapModel
/**
 * unwrap() for CursorPage responses (backend TRD 9.1). Same documented assumption as unwrapModel: the backend
 * always sends every field of each item (FQ-03). A missing or null nextCursor means "no next page".
 */
export async function unwrapPage<T>(
  call: Promise<FetchResult<{ items?: Partial<T>[]; nextCursor?: string | null }>>,
): Promise<CursorPage<T>> {
  const page = await unwrap(call);
  return { items: (page.items ?? []) as T[], nextCursor: page.nextCursor ?? null };
}
```

```ts
// src/features/organizations/api/queries.ts
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import {
  queryKeys, unwrapModel, unwrapPage, type LaloApiClient, type MyOrganization, type Organization,
} from '@/shared/api';

const PAGE_SIZE = 50;
const FIRST_PAGE: string | null = null;

/** One organization with MY role (TRD 7.4: ['org', orgId], fresh for 60 s). */
export function orgQuery(api: LaloApiClient, orgId: string) {
  return queryOptions({
    queryKey: queryKeys.org(orgId),
    queryFn: ({ signal }) =>
      unwrapModel<Organization>(api.GET('/v1/orgs/{orgId}', { params: { path: { orgId } }, signal })),
    staleTime: 60_000,
  });
}

/** My organizations in cursor pages (USR-04; TRD 7.4: ['orgs'], 60 s). */
export function orgsQuery(api: LaloApiClient) {
  return infiniteQueryOptions({
    queryKey: queryKeys.orgs(),
    queryFn: ({ pageParam, signal }) =>
      unwrapPage<MyOrganization>(
        api.GET('/v1/orgs', {
          params: { query: { limit: PAGE_SIZE, ...(pageParam === null ? {} : { cursor: pageParam }) } },
          signal,
        }),
      ),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined, // undefined: no next page
    staleTime: 60_000,
  });
}
```

`features/organizations/index.ts` exports `orgQuery`, `orgsQuery` (and later the mutations, models and UI).

**Tests:** `TRD 7.3: unwrapPage returns the items and null when nextCursor is missing`;
`USR-04: orgsQuery reads the next page with nextCursor and stops at null` (fake fetch with two pages;
`queryClient.fetchInfiniteQuery(orgsQuery(api))`, then `fetchNextPage` through an `InfiniteQueryObserver`, or
render `useInfiniteQuery` with `renderHook`; the second request URL has `cursor=c1`, `hasNextPage` becomes false);
`USR-04: orgQuery uses the organization key` (`orgQuery(api, A).queryKey` equals `['org', A]`).

**How to check it yourself.** `npx vitest run src/features/organizations/api`. Nothing uses the queries in the
browser yet.

**Common mistakes.** `initialPageParam: undefined` (TanStack then treats the first page as "no parameter" and
`getNextPageParam` typing gets confusing); returning `null` from `getNextPageParam` (TanStack v5 treats `null` and
`undefined` alike, but the code says what it means); `as` casts in feature code instead of `unwrapPage`.

**Review checklist.** `unwrapPage` is the only new cast, documented next to `unwrapModel`; both queries use the
factory keys.

#### Step 4.3 — Mutations: create, update, profile

**Why.** ORG-01, ORG-02, USR-02 write data. Each mutation declares its retry rule (Step 4.1), puts the answer in
the cache (C6), invalidates what it cannot update, and has a mutation key for the access-loss handler.

**Concepts.** C3, C5, C6.

**Files.** `src/features/organizations/api/mutations.ts` (+ test), `src/features/profile/api/mutations.ts`
(+ test), both `index.ts`, `src/test/render-with-query.tsx` (a small test wrapper).

**Key code.**

```ts
// src/features/organizations/api/mutations.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ErrorCodes, isApiError, mutationKeys, queryKeys, shouldRetryIdempotentPost, shouldRetryIdempotentWrite,
  unwrapModel, useApiClient, writeRetryDelay, type Organization,
} from '@/shared/api';
import type { IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import type { CreateOrgBody, UpdateOrgPatch } from '../model/org-form';

export function useCreateOrganizationMutation() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.createOrg(),
    // The key comes from the VARIABLES: a retry calls this function again with the same object (C5).
    mutationFn: ({ key, body }: IdempotentAttempt<CreateOrgBody>) =>
      unwrapModel<Organization>(
        api.POST('/v1/orgs', { params: { header: { 'Idempotency-Key': key } }, body }),
      ),
    retry: shouldRetryIdempotentPost,
    retryDelay: writeRetryDelay,
    onSuccess: (org) => {
      queryClient.setQueryData(queryKeys.org(org.id), org); // the new page opens without a GET
      // Not awaited: the page should not wait for these refetches (C6).
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() }); // memberships changed
    },
  });
}

export function useUpdateOrganizationMutation(orgId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.updateOrg(orgId), // the access-loss handler reads orgId from here (Step 5.2)
    scope: { id: `org-update:${orgId}` }, // two quick saves run one after another
    mutationFn: (patch: UpdateOrgPatch) =>
      unwrapModel<Organization>(api.PATCH('/v1/orgs/{orgId}', { params: { path: { orgId } }, body: patch })),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (org) => {
      queryClient.setQueryData(queryKeys.org(orgId), org);
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() });
    },
    onError: (error) => {
      // My role changed in the meantime (for example an Owner made me Admin): load the current role.
      if (isApiError(error) && error.is(ErrorCodes.FORBIDDEN)) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.org(orgId), exact: true });
      }
    },
  });
}
```

```ts
// src/features/profile/api/mutations.ts
export function useUpdateMeMutation() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.updateMe(),
    // Two quick saves run one after another, so their answers arrive in order (C5).
    scope: { id: 'me' },
    mutationFn: (patch: MePatch) => unwrapModel<Me>(api.PATCH('/v1/me', { body: patch })),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: (me) => {
      queryClient.setQueryData(queryKeys.me(), me); // PATCH returns the whole profile (backend TRD 9.2)
    },
  });
}
```

`src/test/render-with-query.tsx` wraps a hook or a component in `QueryClientProvider` (a new `QueryClient` per
test, read retries off) and `ApiClientProvider` with `createApiClient({ baseUrl: '/', fetch })`, and returns the
`queryClient`. Later component tests use it.

**Tests** (`renderHook` + fake `fetch`; `vi.useFakeTimers({ shouldAdvanceTime: true })` for retry delays):

- `ORG-01: the create mutation retries a lost response with the same Idempotency-Key` — the fetch rejects with
  `TypeError('Failed to fetch')` once, then answers 201; two calls, the same `Idempotency-Key` header, a UUID.
- `ORG-01: a successful create puts the organization in the cache and marks the lists stale` —
  `getQueryData(['org', id])` is the response; `getQueryState(['orgs']).isInvalidated` is true.
- `ORG-01: SLUG_TAKEN is not retried` — one call, `error.code === 'SLUG_TAKEN'`.
- `ORG-02: the update mutation sends the patch and replaces the organization in the cache`.
- `ORG-02: FORBIDDEN refreshes my role` — the detail is invalidated, the members key is not.
- `USR-02: the profile mutation writes the response to ['me']`.

**How to check it yourself.** `npx vitest run src/features/*/api`. Read the request headers in a test failure
message: `request.headers.get('Idempotency-Key')`.

**Common mistakes.** `await queryClient.invalidateQueries(...)` in `onSuccess` (the mutation stays pending until
`me` and `orgs` reload, C6); a mutation without `mutationKey` (access loss on save would not be handled in one
place); `mutationFn: (body) => …newIdempotencyKey()…` (C5).

**Review checklist.** Every mutation has a key, a retry rule and a cache effect; no `useEffect`.

### PR 05 — Access loss in one place and the test hook (`mf2/pr05`)

#### Step 5.1 — Recognize access loss

**Why.** TRD 7.9 and ID-11: `403 NOT_A_MEMBER` and `404 ORGANIZATION_NOT_FOUND` on an organization request
mean "this person cannot use this organization any more". The error body has no organization ID, so it comes from
the request's key. The notice needs the organization's name if the person has seen it.

**Concepts.** C1, C15.

**Files.** `src/features/organizations/model/access-loss.ts` (+ test), `src/features/organizations/index.ts`.

**Key code.**

```ts
// src/features/organizations/model/access-loss.ts
import { ErrorCodes } from '@/shared/api';

export type AccessLossReason = 'NOT_A_MEMBER' | 'ORGANIZATION_NOT_FOUND';
export interface AccessLoss {
  readonly orgId: string;
  readonly reason: AccessLossReason;
}

/** TRD 7.9: is this error on an organization request an access loss? `orgId` comes from the key. */
export function accessLossOf(
  error: { readonly status: number; readonly code: string } | null,
  orgId: string | null,
): AccessLoss | null {
  if (error === null || orgId === null) return null;
  if (error.status === 403 && error.code === ErrorCodes.NOT_A_MEMBER) return { orgId, reason: 'NOT_A_MEMBER' };
  if (error.status === 404 && error.code === ErrorCodes.ORGANIZATION_NOT_FOUND) {
    return { orgId, reason: 'ORGANIZATION_NOT_FOUND' };
  }
  return null;
}

/** The organization that a path shows: /o/{orgId}/… → orgId, else null. */
export function orgIdInPath(pathname: string): string | null {
  return /^\/o\/([^/]+)/.exec(pathname)?.[1] ?? null;
}

/** The name the person knows for an organization (detail, then memberships, then the list), else null. */
export function knownOrgName(
  orgId: string,
  sources: {
    readonly detail?: { readonly name: string } | undefined;
    readonly memberships?: readonly { readonly orgId?: string; readonly name?: string }[] | undefined;
    readonly pages?: readonly { readonly items: readonly { readonly id: string; readonly name: string }[] }[] | undefined;
  },
): string | null {
  if (sources.detail !== undefined) return sources.detail.name;
  const membership = sources.memberships?.find((m) => m.orgId === orgId);
  if (membership?.name !== undefined) return membership.name;
  for (const page of sources.pages ?? []) {
    const item = page.items.find((org) => org.id === orgId);
    if (item !== undefined) return item.name;
  }
  return null;
}
```

**Tests:** `ID-11: 403 NOT_A_MEMBER on an organization key is access loss`, `TRD 7.9: 404 ORGANIZATION_NOT_FOUND is
access loss`, `TRD 7.9: FORBIDDEN, NOT_FOUND and 500 are not`, `TRD 7.9: an error without an organization key is
not`, `TRD 7.9: orgIdInPath reads /o/{id} and its children only`, `TRD 7.9: knownOrgName prefers the detail, then
memberships, then the list`.

**How to check it yourself.** `npx vitest run src/features/organizations/model/access-loss.test.ts`.

**Common mistakes.** Deciding by `status` alone (a `403 FORBIDDEN` on save is not access loss); reading the
organization from `error.instance` (omitted on some routes, and never trusted for decisions).

**Review checklist.** Decisions use `code` (AGENTS.md); the file imports nothing from React.

#### Step 5.2 — The access-loss handler, wired into the query cache

**Why.** TRD 7.9: one place for every request, so no screen forgets it, and F5 can call the same function for
`membership.removed`. The order is important (C3): read the name, leave the pages, then remove.

**Concepts.** C3, C6, C7 (`router.navigate`), C13.

**Files.** `src/app/access-loss.ts` (+ test), `src/app/query-client.ts` (+ test), `src/main.tsx`.

**Key code.**

```ts
// src/app/access-loss.ts
import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { accessLossOf, knownOrgName, orgIdInPath } from '@/features/organizations';
import {
  isApiError, orgIdOfKey, queryKeys, type CursorPage, type Me, type MyOrganization, type Organization,
} from '@/shared/api';
import type { NoticeInput } from '@/shared/lib/notifications';

export interface AccessLossDeps {
  readonly queryClient: QueryClient;
  /** For example `() => router.state.location.pathname`. */
  readonly currentPath: () => string;
  /** For example `(to) => router.navigate(to, { replace: true })`. */
  readonly navigate: (to: string) => Promise<void>;
  readonly notify: (notice: NoticeInput) => void;
  readonly forgetLastOrg: (orgId: string) => void;
}

/**
 * The one place that handles access loss (TRD 7.9, ID-11). The QueryCache and MutationCache call it for every
 * failed request with the request's key; F5 calls it for `membership.removed`. Order (C3):
 * 1. read the name while the cache still has it;
 * 2. leave the organization's pages (replace, so Back does not return there) — a mounted screen that observes
 *    a removed query fetches it again at once, which would loop on 403;
 * 3. cancel and remove every ['org', orgId, …] entry; 4. forget the remembered organization;
 * 5. refresh ['me'] and ['orgs']; 6. show the notice.
 */
export function createAccessLossHandler(deps: AccessLossDeps) {
  const running = new Set<string>(); // ten failed requests of one organization → one cleanup
  return async (error: unknown, key: readonly unknown[] | undefined): Promise<void> => {
    const loss = accessLossOf(isApiError(error) ? error : null, orgIdOfKey(key));
    if (loss === null || running.has(loss.orgId)) return;
    running.add(loss.orgId);
    try {
      const { queryClient } = deps;
      const name = knownOrgName(loss.orgId, {
        detail: queryClient.getQueryData<Organization>(queryKeys.org(loss.orgId)),
        memberships: queryClient.getQueryData<Me>(queryKeys.me())?.memberships,
        pages: queryClient.getQueryData<InfiniteData<CursorPage<MyOrganization>>>(queryKeys.orgs())?.pages,
      });
      if (orgIdInPath(deps.currentPath()) === loss.orgId) await deps.navigate('/orgs');
      await queryClient.cancelQueries({ queryKey: queryKeys.org(loss.orgId) });
      queryClient.removeQueries({ queryKey: queryKeys.org(loss.orgId) });
      deps.forgetLastOrg(loss.orgId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      deps.notify(
        name === null
          ? { kind: 'error', key: `errors.${loss.reason}` }
          : { kind: 'error', key: loss.reason === 'NOT_A_MEMBER' ? 'access.lost' : 'access.gone', values: { org: name } },
      );
    } finally {
      running.delete(loss.orgId);
    }
  };
}
```

```ts
// src/app/query-client.ts
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

export interface QueryClientHooks {
  /** Every failed query and mutation, with its key (TRD 7.9). */
  readonly onError?: (error: unknown, key: readonly unknown[] | undefined) => void;
}

export function createQueryClient(hooks: QueryClientHooks = {}): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => hooks.onError?.(error, query.queryKey),
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _onMutateResult, mutation) => hooks.onError?.(error, mutation.options.mutationKey),
    }),
    defaultOptions: { /* unchanged: staleTime, gcTime, refetchOnWindowFocus, retry rules */ },
  });
}
```

```ts
// src/main.tsx — the handler needs the router, and the router comes after the query client: bind late
let onApiError: (error: unknown, key: readonly unknown[] | undefined) => void = () => undefined;
const queryClient = createQueryClient({
  onError: (error, key) => {
    onApiError(error, key);
  },
});
// … auth, api, router as in F1 …
const handleAccessLoss = createAccessLossHandler({
  queryClient,
  currentPath: () => router.state.location.pathname,
  navigate: (to) => router.navigate(to, { replace: true }),
  notify: (notice) => {
    notifications.notify(notice);
  },
  forgetLastOrg, // from @/features/organizations (Step 7.1); until then a no-op `() => undefined`
});
onApiError = (error, key) => {
  void handleAccessLoss(error, key);
};
```

Strings (`en.json`): `access.lost` "You are no longer a member of <name>{{org}}</name>."; `access.gone` "<name>{{org}}</name> is not available any more." (Q5).

**Tests** (`access-loss.test.ts`, a real `QueryClient`, fake deps that record calls):

- `ID-11: NOT_A_MEMBER removes every key of that organization and keeps the others` — seed detail, members and
  conversations of A, detail of B, `me`; handle `403 NOT_A_MEMBER` with key `['org', A, 'members', {}]`.
- `ID-11: the open organization is left before its data is removed` — `currentPath` `/o/A/settings`; inside the
  fake `navigate`, assert `getQueryData(['org', A])` is still there; after the handler, it is gone; `navigate` was
  called with `/orgs`.
- `ID-11: a lost organization that is not open is cleaned up without navigation`.
- `ID-11: ten failures of one organization run one cleanup` — ten parallel calls; `navigate` and `notify` once.
- `TRD 7.9: the notice names the organization when it is known` — `{ key: 'access.lost', values: { org: 'Acme Design' } }`.
- `TRD 7.9: an unknown organization gets "We could not find this organization."` — `errors.ORGANIZATION_NOT_FOUND`.
- `TRD 7.9: FORBIDDEN and 500 change nothing`.
- `query-client.test.ts`: `TRD 7.9: a failed mutation reports its mutation key` — a mutation with
  `mutationKey: ['org', A, 'update']` rejects; the hook got that key; `TRD 7.9: a failed query reports its query key`.

**How to check it yourself.** `npx vitest run src/app`. With the local backend: sign in as Mehmet, open
`/o/<acme id>` (copy the ID from the URL after Step 7.2; before that, from `GET /v1/me` in DevTools → Network).
In another terminal remove Mehmet as Olivia (backend `make token` and the `DELETE /v1/orgs/{orgId}/members/{userId}`
call from backend TRD 14.9), then reload: from Step 7.4 on you land on `/orgs` with the notice. Run `make seed`
afterwards to restore him.

**Common mistakes.** Removing before navigating (a request loop: the mounted screen refetches the removed query,
gets 403, the handler removes again …); calling `removeQueries({ queryKey: ['org'] })` (removes every
organization); notifying with a finished string instead of a key and values; forgetting `running`, so one access loss shows several notices.

**Review checklist.** The handler is the only place that calls `removeQueries` for an organization; it never logs
the name.

#### Step 5.3 — The test hook for cache assertions (Q2)

**Why.** The deliverable asks to **assert** that the organization's cache is gone after access loss. e2e tests run
the production build (TRD 9.5), where `import.meta.env.DEV` is false, so a "dev builds only" hook does not exist
there. A runtime flag that the config check forbids in staging and production solves it (Q2).

**Concepts.** C16.

**Files.** `src/shared/config/runtime-config.ts` (+ test), `src/app/test-hooks.ts`, `src/main.tsx`.

**Key code.**

```ts
// src/shared/config/runtime-config.ts — inside features
    features: z._default(
      z.object({
        devPreview: z._default(z.boolean(), false),
        /** window.__laloTest__ for end-to-end tests (TRD 9.5, F2 Q2). Never in staging or production. */
        testHooks: z._default(z.boolean(), false),
      }),
      { devPreview: false, testHooks: false },
    ),
// … in superRefine, next to devPreview:
      if (config.features.testHooks) issue(['features', 'testHooks'], 'Turn off.');
```

```ts
// src/app/test-hooks.ts
import type { QueryClient } from '@tanstack/react-query';

declare global {
  interface Window {
    __laloTest__?: { readonly queryKeys: () => readonly (readonly unknown[])[] };
  }
}

/**
 * Read-only hooks for end-to-end tests (TRD 9.5, Q2). Installed only when /config.json has
 * features.testHooks: true, which the config check rejects in staging and production. Keys only
 * (organization and conversation IDs, a search text later), never cached data.
 */
export function installTestHooks(queryClient: QueryClient): void {
  window.__laloTest__ = Object.freeze({
    queryKeys: () => queryClient.getQueryCache().getAll().map((query) => query.queryKey),
  });
}
```

```ts
// src/main.tsx, after the query client exists
if (config.features.testHooks) installTestHooks(queryClient);
```

**Tests:** `TRD 10.2: testHooks defaults to false`, `TRD 10.2: testHooks must be off in staging and production`
(parse a production config with `testHooks: true` → `RuntimeConfigError` naming `features.testHooks`).

**How to check it yourself.** `npm run build && npx vite preview`, open <http://127.0.0.1:4173> and type
`window.__laloTest__` in the console: `undefined`. Add `"testHooks": true` to `dist/config.json`, reload:
`window.__laloTest__.queryKeys()` lists the keys. Do not commit that change (`public/config.json` stays without
the flag; the e2e tests turn it on by routing, Step 6.2).

**Common mistakes.** Exposing `queryClient` itself (tests could change state; data would leak); gating on
`import.meta.env.DEV` (then the e2e build has no hook).

**Review checklist.** The production check rejects the flag; the hook returns keys only.

### PR 06 — e2e support for organizations (`mf2/pr06`)

No behavior change in the app. This PR makes the fakes ready, so the next PRs can switch `/` and still pass the
F1 tests.

#### Step 6.1 — The fake API grows

**Why.** Mocked e2e tests need `GET /v1/orgs` (pages), `POST /v1/orgs` (idempotency, lost response,
`SLUG_TAKEN`), `GET`/`PATCH /v1/orgs/{orgId}` (roles, `NOT_A_MEMBER`) and `PATCH /v1/me`, and they must record
what the app sent. The fake profile keeps `locale: 'en'` because the contract has the field; the app never reads
or sends it (Q1).

**Concepts.** C16.

**Files.** `e2e/support/fake-api.ts`, `e2e/support/fixtures.ts`.

**Key code.**

```ts
// e2e/support/fake-api.ts (F1 fields and the GET /v1/me behavior stay as they are)
import type { BrowserContext, Route } from '@playwright/test';

export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';
export interface FakeOrg {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  role: Role;
  createdAt: string;
  joinedAt: string;
}
export const ACME: Readonly<FakeOrg> = {
  id: '0193a2c4-0000-7000-8000-00000000a001', name: 'Acme Design', slug: 'acme-design',
  description: null, role: 'OWNER', createdAt: '2026-12-01T09:00:00Z', joinedAt: '2026-12-01T09:00:00Z',
};
export const GLOBEX: Readonly<FakeOrg> = {
  id: '0193a2c4-0000-7000-8000-00000000a002', name: 'Globex', slug: 'globex',
  description: 'Second team', role: 'MEMBER', createdAt: '2026-12-02T09:00:00Z', joinedAt: '2026-12-02T09:00:00Z',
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
  // F1 fields: meRequests, rejectAll, rejectFirstToken, problem — unchanged.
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

  constructor() {
    this.profile = {
      userId: '00000000-0000-4000-8000-100000000004', email: 'mehmet@acme.test', fullName: 'Mehmet Test',
      displayName: 'Mehmet', timeZone: 'UTC', locale: 'en', // contract field; the app ignores it (Q1)
    };
  }

  async install(context: BrowserContext): Promise<void> {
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
    // GET: the F1 logic (token checks, rejectAll, problem) stays; the success body is now this.#meBody().
  }

  #meBody() {
    return {
      ...this.profile,
      memberships: this.#visible().map(({ id, name, slug, role }) => ({ orgId: id, name, slug, role })),
    };
  }

  async #orgs(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const orgId = url.pathname.split('/')[3]; // /v1/orgs/{orgId}
    if (orgId === undefined) {
      if (request.method() === 'GET') return this.#list(route, url);
      if (request.method() === 'POST') return this.#create(route);
    } else if (this.removedFrom.has(orgId)) {
      return this.#problem(route, { status: 403, code: 'NOT_A_MEMBER' });
    } else {
      const org = this.orgs.find((candidate) => candidate.id === orgId);
      if (org === undefined) return this.#problem(route, { status: 404, code: 'ORGANIZATION_NOT_FOUND' });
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
    const key = request.headers()['idempotency-key'] ?? '';
    const raw = request.postData() ?? '';
    const body: unknown = request.postDataJSON();
    this.createRequests.push({ key, body });
    const stored = this.#stored.get(key);
    let org: FakeOrg;
    if (stored !== undefined) {
      if (stored.body !== raw) return this.#problem(route, { status: 422, code: 'IDEMPOTENCY_KEY_REUSED' });
      org = stored.org; // replay (backend TRD 9.1)
    } else {
      const { name, slug, description } = parseCreate(body);
      if (this.orgs.some((existing) => existing.slug === slug)) {
        return this.#problem(route, { status: 409, code: 'SLUG_TAKEN' });
      }
      const now = new Date().toISOString();
      org = {
        id: `0193a2c4-0000-7000-8000-${String(this.orgs.length + 1).padStart(12, '0')}`,
        name, slug, description, role: 'OWNER', createdAt: now, joinedAt: now,
      };
      this.orgs.push(org);
      this.#stored.set(key, { body: raw, org });
    }
    if (this.loseNextCreateResponses > 0) {
      this.loseNextCreateResponses -= 1;
      return route.abort('connectionreset'); // the server did the work; the browser sees a network error
    }
    await route.fulfill({
      status: 201,
      headers: { Location: `/v1/orgs/${org.id}`, ...(stored ? { 'Idempotent-Replayed': 'true' } : {}) },
      json: detail(org),
    });
  }

  async #patch(route: Route, org: FakeOrg): Promise<void> {
    const body: unknown = route.request().postDataJSON();
    this.orgPatches.push({ orgId: org.id, body });
    const patch = parsePatch(body);
    if (patch.slug !== undefined && org.role !== 'OWNER') return this.#problem(route, { status: 403, code: 'FORBIDDEN' });
    if (patch.slug !== undefined && this.orgs.some((o) => o.id !== org.id && o.slug === patch.slug)) {
      return this.#problem(route, { status: 409, code: 'SLUG_TAKEN' });
    }
    if (patch.name !== undefined) org.name = patch.name;
    if (patch.slug !== undefined) org.slug = patch.slug;
    if (patch.description !== undefined) org.description = patch.description === '' ? null : patch.description;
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

function detail({ id, name, slug, description, role, createdAt }: FakeOrg) {
  return { id, name, slug, description, role, createdAt };
}
```

`parseCreate` and `parsePatch` are small type guards over `unknown` (strings only; `description` may be `null`);
they throw on a body the real backend would reject, so a wrong request fails the test loudly.

```ts
// e2e/support/fixtures.ts — translator(): <name>…</name> tags of <Trans> texts (C15) are not visible text
    return raw
      .replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? ''))
      .replace(/<\/?\w+>/g, '');
```

**Tests.** No new test; the F1 suite still passes (`npm run test:e2e`). The fake is exercised from PR 07 on.

**How to check it yourself.** `npm run test:e2e` is green. `npx playwright test --ui`, open a sign-in test,
and look at the network log: `GET /v1/me` now has `memberships` with Acme Design and Globex.

**Common mistakes.** One `context.route('**/v1/orgs**')` glob that also catches `/v1/orgs/{id}` and loses the
query string; reading `headers()['Idempotency-Key']` (Playwright lowercases header names); a fake that accepts
bodies the server would reject (the test then proves nothing); a fake that stores `locale` from a PATCH (the
app must never send it, and the USR-02 test asserts the exact body).

**Review checklist.** The fake follows backend TRD 9.1/9.2 (replay, 422, `SLUG_TAKEN`, role check, `''` clears
the description); no `waitForTimeout`.

#### Step 6.2 — Turning on the test hook in e2e

**Why.** Q2: the tests that assert the cache need `features.testHooks: true`, without changing
`public/config.json` (which `npm run dev` also serves).

**Concepts.** C16.

**Files.** `e2e/support/test-hooks.ts`.

**Key code.**

```ts
// e2e/support/test-hooks.ts
import type { BrowserContext, Page } from '@playwright/test';

/** Serves the real /config.json with features.testHooks = true (TRD 9.5, Q2). */
export async function enableTestHooks(context: BrowserContext): Promise<void> {
  await context.route('**/config.json', async (route) => {
    const response = await route.fetch();
    const config: unknown = await response.json();
    if (typeof config !== 'object' || config === null) throw new Error('config.json is not an object');
    const features = 'features' in config && typeof config.features === 'object' ? config.features : {};
    await route.fulfill({ response, json: { ...config, features: { ...features, testHooks: true } } });
  });
}

/** The cache keys of the page (keys only). */
export function cachedKeys(page: Page): Promise<unknown[][]> {
  return page.evaluate(() => {
    const hooks = (window as unknown as { __laloTest__?: { queryKeys: () => unknown[][] } }).__laloTest__;
    if (hooks === undefined) throw new Error('Call enableTestHooks(context) before page.goto().');
    return hooks.queryKeys().map((key) => [...key]);
  });
}

export function hasOrgKeys(keys: unknown[][], orgId: string): boolean {
  return keys.some((key) => key[0] === 'org' && key[1] === orgId);
}
```

**Tests.** Used from Step 8.6.

**How to check it yourself.** In a scratch test: `await enableTestHooks(context); await page.goto('/');
console.log(await cachedKeys(page));` prints `[]` on the start page. Remove the scratch test.

**Common mistakes.** Routing `config.json` after `page.goto()` (the app already loaded it); returning cached data
instead of keys.

**Review checklist.** The helper fails loudly when the hook is missing.

### PR 07 — Routes, start redirect, remembered organization and picker (`mf2/pr07`)

#### Step 7.1 — The remembered organization and the start path

**Why.** TRD 8.1 and the guide: `/` opens the last organization. It must be the same person's, and still one of
their organizations (Q3, Q4). The rule is pure; reading and writing storage is a thin adapter.

**Concepts.** C7.

**Files.** `src/features/organizations/model/{last-org,start-path}.ts` (+ tests),
`src/features/organizations/transport/last-org-store.ts`, `src/features/organizations/index.ts`, `src/main.tsx`
(real `forgetLastOrg`).

**Key code.**

```ts
// src/features/organizations/model/last-org.ts
import { isUuid } from '@/shared/lib/ids';

export interface LastOrg {
  readonly userId: string;
  readonly orgId: string;
}

/** `lalo.ui.lastOrg.v1` (TRD 10.7). A broken or foreign value is the same as none. */
export function parseLastOrg(raw: string | null): LastOrg | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' && value !== null && 'userId' in value && 'orgId' in value &&
      typeof value.userId === 'string' && typeof value.orgId === 'string' &&
      isUuid(value.userId) && isUuid(value.orgId)
    ) {
      return { userId: value.userId, orgId: value.orgId };
    }
  } catch {
    // not JSON: ignore
  }
  return null;
}

export function serializeLastOrg(last: LastOrg): string {
  return JSON.stringify({ userId: last.userId, orgId: last.orgId });
}
```

```ts
// src/features/organizations/model/start-path.ts
import type { LastOrg } from './last-org';

/**
 * Where "/" goes for a signed-in person (TRD 8.1, Q3):
 * 1. the remembered organization, if it is this person's and still one of their memberships;
 * 2. else the first membership (the server orders memberships like GET /v1/orgs);
 * 3. else the organization picker, which offers "Create organization".
 */
export function startPath(
  userId: string,
  memberships: readonly { readonly orgId?: string }[],
  last: LastOrg | null,
): string {
  const ids = memberships.flatMap((m) => (m.orgId === undefined ? [] : [m.orgId]));
  if (last !== null && last.userId === userId && ids.includes(last.orgId)) return `/o/${last.orgId}`;
  const first = ids[0];
  return first === undefined ? '/orgs' : `/o/${first}`;
}
```

```ts
// src/features/organizations/transport/last-org-store.ts
import { localStore, StorageKeys } from '@/shared/lib/storage';
import { parseLastOrg, serializeLastOrg, type LastOrg } from '../model/last-org';

export function readLastOrg(): LastOrg | null {
  return parseLastOrg(localStore.get(StorageKeys.lastOrg));
}
export function rememberLastOrg(last: LastOrg): void {
  localStore.set(StorageKeys.lastOrg, serializeLastOrg(last));
}
/** After access loss (TRD 7.9). Another remembered organization stays. */
export function forgetLastOrg(orgId: string): void {
  if (readLastOrg()?.orgId === orgId) localStore.remove(StorageKeys.lastOrg);
}
```

**Tests:** `USR-04: "/" opens the remembered organization of the same person`, `USR-04: another person's
remembered organization is ignored`, `USR-04: an organization the person left is ignored`, `USR-04: without a
remembered organization "/" opens the first membership`, `USR-04: without organizations "/" opens the picker`,
`TRD 10.7: a broken lalo.ui.lastOrg.v1 value is ignored`.

**How to check it yourself.** `npx vitest run src/features/organizations/model`.

**Common mistakes.** Trusting the stored value without checking memberships (a removed person would loop through
access loss on every visit to `/`); storing names or slugs (TRD 10.7: IDs only).

**Review checklist.** Only `transport/` touches storage; the value is validated.

#### Step 7.2 — The route tree and the start redirect

**Why.** F2 adds the organization routes (C7, section 4.1) and replaces the F1 signed-in page at `/`.

**Concepts.** C7.

**Files.** `src/app/router.tsx`, `src/app/routes/RootRedirect.tsx`, delete `src/app/routes/HomePage.tsx`,
locales (remove `home.signedInTitle`).

**Key code.**

```tsx
// src/app/router.tsx — children of '/', before the F1 routes
{ index: true, element: <RootRedirect /> },
{ path: 'orgs', element: <OrgsPage /> },
{
  path: 'orgs/new',
  lazy: async () => ({ Component: (await import('./routes/CreateOrganizationPage')).CreateOrganizationPage }),
},
{
  path: 'o/:orgId',
  element: <OrgLayout />,
  children: [
    { index: true, id: ORG_HOME_ROUTE_ID, element: <OrgHomePage /> }, // the phone list pane (Step 8.1)
    {
      path: 'settings',
      lazy: async () => ({ Component: (await import('./routes/OrgSettingsPage')).OrgSettingsPage }),
    },
  ],
},
{
  path: 'settings/profile',
  lazy: async () => ({ Component: (await import('./routes/ProfilePage')).ProfilePage }),
},
```

Add the lazy routes in the PR that creates their page (09, 10, 11); a route to a missing module breaks the build.
`ORG_HOME_ROUTE_ID` (`'org-home'`) lives in `src/app/shell/panes.ts`: create that file with only the constant in
this PR; Step 8.1 adds `activePane()`.

```tsx
// src/app/routes/RootRedirect.tsx
import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { readLastOrg, startPath } from '@/features/organizations';
import { meQuery } from '@/features/profile';
import { useApiClient } from '@/shared/api';

/** "/" for a signed-in person (TRD 8.1, Q3). SignedInGate already loaded ['me'], so this reads the cache. */
export function RootRedirect() {
  const { data: me } = useQuery(meQuery(useApiClient()));
  if (me === undefined) return null;
  return <Navigate to={startPath(me.userId, me.memberships, readLastOrg())} replace />;
}
```

**Tests** (`RootRedirect.test.tsx`, `createMemoryRouter` with `/`, `/o/:orgId` and `/orgs` stubs and a
`QueryClient` seeded with `['me']`): `USR-04: "/" opens the remembered organization`, `USR-04: "/" opens the first
organization when nothing is remembered`, `USR-04: "/" opens the picker for a person without organizations`,
`TRD 8.1: the redirect replaces the history entry` (`router.state.historyAction === 'REPLACE'`).

**How to check it yourself.** `npm run dev` with the backend; sign in as Olivia: the address bar shows
`/o/<uuid>`. Press Back: you leave the app (no bounce through `/`).

**Common mistakes.** A `loader` that calls `GET /v1/me` (it would run before the auth gate, even when signed out:
F1 gates in components); `<Navigate>` without `replace`.

**Review checklist.** `HomePage` and its keys are gone; the lazy imports point to files that exist.

#### Step 7.3 — The organization picker (`/orgs`)

**Why.** USR-04: "the API returns the list of organizations of the user" — the person needs to see and open them,
and a person without organizations needs a way to create one. Access loss sends people here (TRD 7.9).

**Concepts.** C4, C15.

**Files.** `src/features/organizations/ui/OrgList.tsx` (+ test), `src/app/routes/OrgsPage.tsx`, locales
(`orgs.*`, `roles.*`).

**Key code.**

```tsx
// src/features/organizations/ui/OrgList.tsx
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useApiClient } from '@/shared/api';
import { InlineError } from '@/shared/ui';
import { orgsQuery } from '../api/queries';

export function OrgList() {
  const { t } = useTranslation();
  const orgs = useInfiniteQuery(orgsQuery(useApiClient()));
  if (orgs.isPending) return <p aria-busy="true">{t('orgs.loading')}</p>;
  if (orgs.isError) {
    return (
      <InlineError
        error={orgs.error}
        onRetry={() => {
          void orgs.refetch();
        }}
      />
    );
  }
  const items = orgs.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return (
      <section aria-labelledby="orgs-empty" className="rounded-lg border border-line bg-surface p-4">
        <h2 id="orgs-empty" className="font-semibold">{t('orgs.emptyTitle')}</h2>
        <p className="text-ink-muted">{t('orgs.emptyBody')}</p>
      </section>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {items.map((org) => (
          <li key={org.id}>
            <Link
              to={`/o/${org.id}`}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
            >
              <span className="min-w-0">
                <span dir="auto" className="block truncate font-semibold">{org.name}</span>
                <span dir="ltr" className="block text-sm text-ink-muted">{org.slug}</span>
              </span>
              <span className="shrink-0 text-sm text-ink-muted">{t(`roles.${org.role}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {orgs.hasNextPage && (
        <button
          type="button"
          disabled={orgs.isFetchingNextPage}
          onClick={() => {
            void orgs.fetchNextPage();
          }}
          className="self-start rounded-lg border border-line bg-surface px-4 py-2 hover:bg-surface-muted"
        >
          {orgs.isFetchingNextPage ? t('orgs.loadingMore') : t('orgs.showMore')}
        </button>
      )}
    </div>
  );
}
```

```tsx
// src/app/routes/OrgsPage.tsx
export function OrgsPage() {
  const { t } = useTranslation();
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t('orgs.title')}</h1>
        <SignOutButton />
      </header>
      <OrgList />
      <Link to="/orgs/new" className="self-start rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-strong">
        {t('orgs.create')}
      </Link>
    </main>
  );
}
```

Strings (`en.json`): `orgs.title` "Your organizations"; `orgs.loading` "Loading organizations…"; `orgs.showMore` "Show more"; `orgs.loadingMore` "Loading…"; `orgs.create` "Create organization"; `orgs.emptyTitle` "You are not in an organization
yet"; `orgs.emptyBody` "Create one, or open the link in your invitation email."; `roles.OWNER` "Owner"; `roles.ADMIN` "Admin"; `roles.MEMBER` "Member".

**Tests** (`OrgList.test.tsx`): `USR-04: the picker lists my organizations with their roles`,
`USR-04: Show more loads the next page` (two fake pages), `USR-04: an empty list explains what to do`,
`TRD 8.4: organization names have dir="auto" and short names dir="ltr"`.

**How to check it yourself.** Open <http://127.0.0.1:3000/orgs> as Olivia: Acme Design, `acme-design`, Owner.
Rename a test organization to a Persian name (for example in the local database or with `dev/http`): it aligns right
in the English list, and the short name still reads left to right. Network tab: one
`GET /v1/orgs?limit=50`.

**Common mistakes.** Mapping `org.role` to text with `if` chains instead of `roles.<ROLE>` keys; no `dir` on the
name (a Persian name in an English list moves its punctuation).

**Review checklist.** One request per page; the button text changes while loading; a list, not a table.

#### Step 7.4 — The organization layout (first version) and remembering the organization

**Why.** `/o/:orgId` must load the organization (to know my role and to detect access loss), remember it (Q4),
and render its child pages. The full shell comes in PR 08; this version keeps the F1 tests green by showing the
display name and Sign out.

**Concepts.** C2, C7, C8 (key to reset state).

**Files.** `src/app/routes/OrgLayout.tsx`, `src/app/routes/OrgHomePage.tsx`, `src/features/organizations/index.ts`.

**Key code.**

```tsx
// src/app/routes/OrgLayout.tsx (PR 07 version; PR 08 replaces the returned markup with <AppShell>)
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router';
import { accessLossOf, orgQuery, rememberLastOrg } from '@/features/organizations';
import { meQuery } from '@/features/profile';
import { isApiError, useApiClient } from '@/shared/api';
import { isUuid } from '@/shared/lib/ids';
import { InlineError } from '@/shared/ui';
import { LoadingScreen } from './LoadingScreen';
import { NotFoundPage } from './NotFoundPage';

export function OrgLayout() {
  const { orgId = '' } = useParams();
  if (!isUuid(orgId)) return <NotFoundPage />; // no request for /o/not-an-id
  // key: another organization starts with fresh UI state (open switcher, form input) (C8)
  return <OrgArea key={orgId} orgId={orgId} />;
}

function OrgArea({ orgId }: { orgId: string }) {
  const api = useApiClient();
  const me = useQuery(meQuery(api)).data;
  const org = useQuery(orgQuery(api, orgId));
  const userId = me?.userId;
  useEffect(() => {
    // Remember only an organization that loaded: then the person is a member (Q4).
    if (org.isSuccess && userId !== undefined) rememberLastOrg({ userId, orgId });
  }, [org.isSuccess, userId, orgId]);

  if (org.isPending) return <LoadingScreen />;
  if (org.isError) {
    // Access loss: the global handler is already leaving this page (Step 5.2).
    if (accessLossOf(isApiError(org.error) ? org.error : null, orgId) !== null) return <LoadingScreen />;
    return (
      <InlineError
        error={org.error}
        onRetry={() => {
          void org.refetch();
        }}
      />
    );
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-line p-4">
        <span dir="auto">{me?.displayName}</span>
        <SignOutButton />
      </header>
      <Outlet />
    </div>
  );
}
```

```tsx
// src/app/routes/OrgHomePage.tsx (PR 08 adds PaneHeader around the heading)
export function OrgHomePage() {
  const { orgId = '' } = useParams();
  const { t } = useTranslation();
  const org = useQuery(orgQuery(useApiClient(), orgId)).data; // cached by OrgLayout: no second request
  return (
    <main id="main" className="flex flex-1 flex-col gap-2 p-4">
      <h1 dir="auto" className="text-2xl font-semibold">{org?.name}</h1>
      <p className="text-ink-muted">{t('orgHome.empty')}</p>
    </main>
  );
}
```

Strings (`en.json`): `orgHome.empty` "No conversation is open."

Pages read the organization with `useQuery(orgQuery(…))` themselves, not through `<Outlet context>`: the data
stays in TanStack Query only (AGENTS.md), and the second read is served from the cache.

**Tests.** Covered by the e2e tests of Step 7.5; a component test `USR-04: an organization page remembers the
organization` checks `localStorage['lalo.ui.lastOrg.v1']` after the fake `GET /v1/orgs/{id}` answers.

**How to check it yourself.** As Olivia, open the picker and click Acme Design. DevTools → Application → Local
Storage: `lalo.ui.lastOrg.v1` = `{"userId":"…","orgId":"…"}`. Open `/` again: you land on the same organization.
Open `/o/not-a-uuid`: the not-found page, and no request in the Network tab.

**Common mistakes.** Writing storage during render (it runs on every render and in StrictMode twice);
remembering before the GET succeeded (a removed person would be remembered); `useParams().orgId!` (the
non-null assertion hides the missing case).

**Review checklist.** `key={orgId}` on the inner component; no server data copied into state or context.

#### Step 7.5 — Update the F1 end-to-end tests and add the start tests

**Why.** `/` now redirects. The F1 tests waited for "You are signed in" at `/`; they must wait for the
organization page. The `returnTo` test needs a path that does not redirect.

**Concepts.** C16.

**Files.** `e2e/support/auth-flow.ts`, `e2e/auth/{sign-in,bootstrap,multi-tab,privacy}.spec.ts`,
`e2e/orgs/start.spec.ts`.

**Key code.**

```ts
// e2e/support/auth-flow.ts
import { ACME } from './fake-api';

/** Signed in: the organization page of `org` (the FakeApi default lands on Acme Design). */
export async function expectSignedIn(page: Page, org: { id: string; name: string } = ACME): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`/o/${org.id}$`));
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible();
}

export async function signIn(page: Page, t: Translate): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expectSignedIn(page);
}
```

Replace every `getByRole('heading', { name: t('home.signedInTitle') })` with `expectSignedIn(page)`;
`expect(new URL(page.url()).pathname).toBe('/')` with `expectSignedIn(page)`; the `?view=1` return-path test
starts at `/orgs?view=1` and expects `search === '?view=1'` on `/orgs`.

New `e2e/orgs/start.spec.ts`:

- `USR-04: "/" opens the remembered organization after a reload` — sign in (Acme), open Globex from the picker,
  `page.goto('/')` → `/o/<GLOBEX.id>`.
- `USR-04: a person without organizations sees the picker with Create organization` — `api.orgs = []`; after sign
  in the URL is `/orgs`, the empty-state heading and the Create link are visible; axe.
- `USR-04: the picker lists my organizations` — `/orgs` shows both names and roles; axe.

**How to check it yourself.** `npm run verify` (all F1 tests and the new ones).
`npx playwright test e2e/orgs --ui` to watch the redirect.

**Common mistakes.** Waiting with `waitForTimeout` for the redirect (use `toHaveURL`); hard-coding English
headings (use `t()` or the fake organization's name).

**Review checklist.** No F1 assertion was removed without a replacement that checks the same thing.

### PR 08 — The app shell (`mf2/pr08`)

#### Step 8.1 — Panes, the pane header and the Back icon

**Why.** TRD 8.2: below 768 px one pane at a time, with a Back button that points in the reading direction. Which
pane depends on the route (section 4.2). The rule is a small pure function; the header with Back is a shared
primitive that every main-pane page uses.

**Concepts.** C7 (`useMatches`), C10, C11, C12.

**Files.** `src/app/shell/panes.ts` (+ test), `src/shared/ui/PaneHeader.tsx`, `src/shared/ui/icons.tsx`,
`src/shared/ui/index.ts`, locales (`shell.back`).

**Key code.**

```ts
// src/app/shell/panes.ts
export type Pane = 'list' | 'main';
export const ORG_HOME_ROUTE_ID = 'org-home';

/**
 * Below 768 px the shell shows one pane (TRD 8.2): the list (sidebar) on the organization home, the main pane
 * on every page below it (settings now; conversations in F4). From 768 px both are visible.
 */
export function activePane(routeIds: readonly string[]): Pane {
  return routeIds.at(-1) === ORG_HOME_ROUTE_ID ? 'list' : 'main';
}
```

```tsx
// src/shared/ui/icons.tsx
/** Points left, to the start edge. The UI is left to right and never mirrors (Q1, TRD 8.3). */
export function BackIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12.5 4.5 7 10l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
```

```tsx
// src/shared/ui/PaneHeader.tsx
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BackIcon } from './icons';

/**
 * The header of a main-pane page. `h1` is the focus target after a navigation (C12): tabIndex -1 lets a
 * script focus it, Tab skips it. Back shows only below 768 px (the list pane is hidden there).
 */
export function PaneHeader(props: {
  readonly title: ReactNode;
  readonly back?: { readonly to: string; readonly label: string };
  readonly children?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
      {props.back && (
        <Link
          to={props.back.to}
          data-testid="pane-back"
          className="-ms-2 rounded-md p-2 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none md:hidden"
        >
          <BackIcon />
          <span className="sr-only">{props.back.label}</span>
        </Link>
      )}
      <h1 tabIndex={-1} data-route-focus className="min-w-0 flex-1 truncate text-lg font-semibold outline-none">
        {props.title}
      </h1>
      {props.children}
    </header>
  );
}
```

Strings (`en.json`): `shell.back` "Back".

**Tests:** `TRD 8.2: the organization home is the list pane`, `TRD 8.2: every child page is the main pane`
(`['root', 'o', 'org-home']` → list; `['root', 'o', 'settings-id']` → main).

**How to check it yourself.** `npx vitest run src/app/shell`. Visual checks come with Step 8.6.

**Common mistakes.** Deciding the pane by `window.innerWidth` in JavaScript (CSS already knows the width; the
route only says *which* pane); `ml-*`/`left-*` classes; adding `rtl:` variants "for later" (Q1).

**Review checklist.** No `rtl:` or `ltr:` variants; Back is a link (a real URL), not `navigate(-1)` (a person
who opened the page from a bookmark has no history to go back to).

#### Step 8.2 — The shell layout

**Why.** The real shell (TRD 8.2), based on the preview: skip link, sidebar `nav`, main column with the
connection-status slot (empty until F5) and `main`.

**Concepts.** C10, C11.

**Files.** `src/app/shell/AppShell.tsx`, locales (`shell.navigation`).

**Key code.**

```tsx
// src/app/shell/AppShell.tsx
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useMatches } from 'react-router';
import { activePane } from './panes';

export function AppShell(props: {
  readonly sidebar: ReactNode;
  /** F5: the connection banner (TRD 8.2). Empty in F2. */
  readonly connectionStatus?: ReactNode;
  readonly children: ReactNode;
}) {
  const { t } = useTranslation();
  const pane = activePane(useMatches().map((match) => match.id));
  return (
    <div className="flex h-dvh bg-canvas text-ink">
      {/* On the phone list pane the main pane is hidden, so the skip link has no target there. */}
      <a
        href="#main"
        className={`sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:rounded focus:bg-surface focus:px-3 focus:py-2 ${pane === 'list' ? 'max-md:hidden' : ''}`}
      >
        {t('app.skipToMain')}
      </a>
      <nav
        aria-label={t('shell.navigation')}
        data-testid="sidebar"
        className={`${pane === 'list' ? 'flex' : 'hidden'} w-full shrink-0 flex-col bg-sidebar text-sidebar-ink md:flex md:w-72`}
      >
        {props.sidebar}
      </nav>
      <div className={`${pane === 'main' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col md:flex`}>
        {props.connectionStatus}
        <main id="main" data-testid="main" className="flex min-h-0 flex-1 flex-col">
          {props.children}
        </main>
      </div>
    </div>
  );
}
```

Strings (`en.json`): `shell.navigation` "Main menu".

**Tests.** Covered by Step 8.6 (layout is a browser concern; jsdom has no CSS).

**How to check it yourself.** After Step 8.5: DevTools → toggle the device toolbar (Ctrl+Shift+M / Cmd+Shift+M),
choose 390 × 844. On `/o/<id>` you see only the sidebar; open Settings and you see only the settings page with
Back. On a wide screen the sidebar is on the left.

**Common mistakes.** `hidden` without `md:flex` (the pane disappears on desktop too); `h-screen` instead of
`h-dvh` (the bottom hides behind the phone's browser bars); a second `main` element in a page (only one `main`
per page: pages render inside this one, so OrgHomePage drops its own `main` here).

**Review checklist.** One `main` per page; landmarks: `nav` with a name, `main`.

#### Step 8.3 — The organization switcher

**Why.** "Sidebar with organization header and switcher": the person sees where they are and can open another
organization or create one (USR-04, ORG-01).

**Concepts.** C4, C12, C14.

**Files.** `src/features/organizations/ui/OrgSwitcher.tsx` (+ test), locales (`switcher.*`).

**Key code.**

```tsx
// src/features/organizations/ui/OrgSwitcher.tsx
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useApiClient } from '@/shared/api';
import { ChevronIcon } from '@/shared/ui';
import { orgQuery, orgsQuery } from '../api/queries';

export function OrgSwitcher({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const api = useApiClient();
  const current = useQuery(orgQuery(api, orgId)).data;
  const [open, setOpen] = useState(false);
  const listId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Escape closes and returns focus to the button (C14). A document listener: the open block has links.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="border-b border-sidebar-line p-3">
      <button
        ref={buttonRef}
        type="button"
        data-route-focus // the focus target on the phone list pane (C12)
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setOpen(!open);
        }}
        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        <span className="min-w-0">
          <span dir="auto" className="block truncate text-lg font-semibold">{current?.name}</span>
          <span className="block text-xs text-sidebar-ink-muted">{t('switcher.label')}</span>
        </span>
        <ChevronIcon open={open} />
      </button>
      {open && <SwitcherList id={listId} currentId={orgId} />}
    </div>
  );
}

function SwitcherList({ id, currentId }: { id: string; currentId: string }) {
  const { t } = useTranslation();
  const orgs = useInfiniteQuery(orgsQuery(useApiClient()));
  const items = orgs.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div id={id} className="mt-2 flex flex-col gap-1">
      <ul>
        {items.map((org) => (
          <li key={org.id}>
            <Link
              to={`/o/${org.id}`}
              aria-current={org.id === currentId ? 'page' : undefined}
              className="block truncate rounded-md px-2 py-1.5 hover:bg-sidebar-hover aria-[current=page]:bg-sidebar-active aria-[current=page]:font-semibold"
            >
              <span dir="auto">{org.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      {orgs.hasNextPage && (
        <button type="button" onClick={() => { void orgs.fetchNextPage(); }} className="rounded-md px-2 py-1.5 text-start hover:bg-sidebar-hover">
          {t('orgs.showMore')}
        </button>
      )}
      <Link to="/orgs/new" className="rounded-md px-2 py-1.5 hover:bg-sidebar-hover">{t('orgs.create')}</Link>
      <Link to="/orgs" className="rounded-md px-2 py-1.5 hover:bg-sidebar-hover">{t('switcher.all')}</Link>
    </div>
  );
}
```

A link to another organization changes `:orgId`; `OrgLayout` renders `OrgArea` with a new `key`, so the switcher
starts closed there (Step 7.4).

Strings (`en.json`): `switcher.label` "Switch organization"; `switcher.all` "All organizations".

**Tests** (`OrgSwitcher.test.tsx`): `USR-04: the switcher shows the current organization`,
`USR-04: opening it lists my organizations and marks the current one` (`aria-expanded="true"`,
`aria-current="page"`), `TRD 8.8: Escape closes it and returns focus to its button`.

**How to check it yourself.** As Olivia with the local backend: click the organization name; Tab through the
links; press Escape: the list closes and the focus ring is on the button. The list loads only when you open it
(Network: `GET /v1/orgs` appears at that moment, or not at all if the picker loaded it within 60 s).

**Common mistakes.** `role="menu"` without the full menu keyboard model (C14); `onKeyDown` on a `div`
(jsx-a11y strict rejects it); forgetting to return focus.

**Review checklist.** Names have `dir="auto"`; the button's accessible name contains the organization name and
"Switch organization".

#### Step 8.4 — Sidebar navigation and the user area

**Why.** The sidebar needs the organization's pages (Settings in F2; Members in F3) and the person: avatar,
display name, Sign out (and Profile in PR 11).

**Concepts.** C7 (`NavLink`).

**Files.** `src/app/shell/OrgNav.tsx`, `src/app/shell/UserMenu.tsx`, locales (`shell.settings`).

**Key code.**

```tsx
// src/app/shell/OrgNav.tsx
export function OrgNav({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-1 p-2">
      <li>
        <NavLink
          to={`/o/${orgId}/settings`}
          className="block rounded-md px-2 py-1.5 hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[current=page]:bg-sidebar-active aria-[current=page]:font-semibold"
        >
          {t('shell.settings')}
        </NavLink>
      </li>
    </ul>
  );
}
```

```tsx
// src/app/shell/UserMenu.tsx — app layer: combines profile (me) and auth (Sign out)
export function UserMenu() {
  const me = useQuery(meQuery(useApiClient())).data;
  if (me === undefined) return null;
  return (
    <div className="mt-auto flex items-center gap-3 border-t border-sidebar-line px-4 py-3">
      <Avatar id={me.userId} name={me.displayName} />
      <span dir="auto" className="min-w-0 flex-1 truncate">{me.displayName}</span>
      <SignOutButton />
    </div>
  );
}
```

`NavLink` sets `aria-current="page"` on the active link by itself. Strings (`en.json`): `shell.settings` "Organization
settings".

**Tests.** Covered by Step 8.6.

**How to check it yourself.** Click "Organization settings": in PR 08 the page is the stub of Step 8.6 (only its
header); the link is highlighted, and React DevTools shows `aria-current="page"` on it.

**Common mistakes.** `<a href>` instead of `Link`/`NavLink` (a full page load, the cache is lost).

**Review checklist.** The display name has `dir="auto"`; Sign out is a button.

#### Step 8.5 — `OrgLayout` with the shell, feature boundaries and focus on navigation

**Why.** Put it together: the shell around the organization's pages, a feature boundary around each pane
(TRD 8.9), and focus management (TRD 8.8, C12).

**Concepts.** C9, C12.

**Files.** `src/app/routes/OrgLayout.tsx`, `src/app/routes/OrgHomePage.tsx`, `src/app/shell/use-route-focus.ts`.

**Key code.**

```ts
// src/app/shell/use-route-focus.ts
import { useEffect, useRef, type RefObject } from 'react';

/**
 * TRD 8.8: after a navigation inside the shell, focus the heading of the visible pane — the main pane's h1,
 * or the switcher on the phone list pane. Not on the first render: on page load the browser starts at the
 * top. Comparing with the last path (not a "first render" flag) also keeps StrictMode's double effect quiet.
 */
export function useRouteFocus(root: RefObject<HTMLElement | null>, pathname: string): void {
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const targets = [...(root.current?.querySelectorAll<HTMLElement>('[data-route-focus]') ?? [])].filter(
      (element) => element.getClientRects().length > 0, // visible: display:none has no boxes
    );
    (targets.find((element) => element.closest('main') !== null) ?? targets[0])?.focus();
  }, [pathname, root]);
}
```

```tsx
// src/app/routes/OrgLayout.tsx — OrgArea's success branch (replaces the PR 07 markup)
  const location = useLocation();
  const shellRef = useRef<HTMLDivElement>(null);
  useRouteFocus(shellRef, location.pathname);
  // …
  return (
    <div ref={shellRef} className="contents">
      <AppShell
        sidebar={
          <FeatureErrorBoundary area="sidebar" resetKey={location.pathname}>
            <OrgSwitcher orgId={orgId} />
            <OrgNav orgId={orgId} />
            <UserMenu />
          </FeatureErrorBoundary>
        }
        connectionStatus={null}
      >
        <FeatureErrorBoundary area="main" resetKey={location.pathname}>
          <Outlet />
        </FeatureErrorBoundary>
      </AppShell>
    </div>
  );
```

```tsx
// src/app/routes/OrgHomePage.tsx — inside the shell's main now
export function OrgHomePage() {
  const { orgId = '' } = useParams();
  const { t } = useTranslation();
  const org = useQuery(orgQuery(useApiClient(), orgId)).data;
  return (
    <>
      <PaneHeader title={<span dir="auto">{org?.name}</span>} />
      <p className="p-4 text-ink-muted">{t('orgHome.empty')}</p>
    </>
  );
}
```

`FeatureErrorBoundary` resets when the path changes, so a broken page does not stay broken after the person
navigates away.

**Tests** (`OrgLayout.test.tsx`, memory router, fake fetch): `TRD 8.9: an error in the sidebar keeps the main pane
working` (a child that throws inside the sidebar boundary), `USR-04: a malformed organization ID shows the
not-found page without a request`.

**How to check it yourself.** Desktop: click Settings with the keyboard (Tab to it, Enter): the focus ring is now
on the page heading (or VoiceOver reads it: Cmd+F5 on macOS). Reload the page: the first Tab reaches "Skip to main
content", not the heading.

**Common mistakes.** Focusing in a `setTimeout` (flaky); focusing on the first render (steals the skip link);
a boundary without `resetKey` (the fallback stays on every page).

**Review checklist.** Exactly one place moves focus on navigation; the shell has one `main`.

#### Step 8.6 — End-to-end: shell, phone layout, access loss on a query

**Why.** The deliverable: one pane at 390 × 844 with a Back button at the left edge; ID-11 through a query; axe
on the shell states.

**Concepts.** C2, C3, C10, C11, C16.

**Files.** `e2e/shell/shell.spec.ts`, `e2e/orgs/access-loss.spec.ts`.

**Key code.**

```ts
// e2e/shell/shell.spec.ts (excerpt)
test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('shell: at 390 × 844 shows one pane with a back button that points to the start', async ({
    page, context, t, expectNoA11yViolations,
  }) => {
    await new FakeKeycloak().install(context);
    await new FakeApi().install(context);
    await signIn(page, t);

    const sidebar = page.getByTestId('sidebar');
    const main = page.getByTestId('main');
    await expect(sidebar).toBeVisible();
    await expect(main).toBeHidden();
    await expectNoA11yViolations(page);

    await page.getByRole('link', { name: t('shell.settings') }).click();
    await expect(sidebar).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: t('orgSettings.title') })).toBeFocused();

    const back = page.getByRole('link', { name: t('shell.back') });
    const box = await back.boundingBox();
    expect(box).not.toBeNull();
    if (box) expect(box.x + box.width / 2 < 390 / 2).toBe(true); // at the start (left) edge; nothing mirrors (Q1)
    await expectNoA11yViolations(page);

    await back.click();
    await expect(page).toHaveURL(new RegExp(`/o/${ACME.id}$`));
    await expect(sidebar).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(ACME.name) })).toBeFocused();
  });
});

```

The phone test needs a child page. PR 08 adds a stub route
`{ path: 'settings', element: <OrgSettingsStub /> }` that renders only
`<PaneHeader title={t('orgSettings.title')} back={{ to:`/o/${orgId}`, label: t('shell.back') }} />`; PR 10
replaces it with the lazy real page. So the layout is proven in the PR that builds it. Add
`orgSettings.title` ("Organization settings") to the locales in this PR.

`expectSignedIn()` (Step 7.5) now waits for the switcher button (`getByRole('button', { name: new
RegExp(org.name) })`) instead of the `h1`: on the phone list pane the main pane, and its `h1`, are hidden.

Other tests in `shell.spec.ts`: `shell: on a wide screen the sidebar is on the left` (bounding boxes, like
`preview-shell.spec.ts`), `TRD 8.4: a Persian organization name in the switcher keeps its own direction`
(`api.orgs[1].name = 'شرکت آکمه'`, `:dir(rtl)` on the name, the sidebar still on the left), `USR-04: the switcher opens another organization` (open, axe with the list open, click
Globex, heading Globex, URL), `TRD 8.8: after a navigation the focus is on the page heading`.

```ts
// e2e/orgs/access-loss.spec.ts — the query path
test('ID-11: a 403 NOT_A_MEMBER on a query removes the organization\'s cache and opens the picker with a notice', async ({
  page, context, t, expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  await api.install(context);
  await enableTestHooks(context);
  await page.clock.install();
  await signIn(page, t); // Acme Design is open and cached
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(true);

  api.removedFrom.add(ACME.id); // an Owner removed this person
  await page.clock.fastForward('01:05'); // ['org', ACME.id] is now stale (60 s), C2
  await page.getByRole('button', { name: new RegExp(ACME.name) }).click();
  await page.getByRole('link', { name: GLOBEX.name }).click();
  await expectSignedIn(page, GLOBEX);
  await page.goBack(); // Acme again: stale → refetch → 403

  await expect(page).toHaveURL(/\/orgs$/);
  await expect(page.getByRole('status')).toContainText(t('access.lost', { org: ACME.name }));
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  expect(hasOrgKeys(await cachedKeys(page), GLOBEX.id)).toBe(true);
  await expect(page.getByRole('link', { name: ACME.name })).toHaveCount(0); // the picker list is fresh
  expect(await page.evaluate(() => localStorage.getItem('lalo.ui.lastOrg.v1'))).not.toContain(ACME.id);
  await expectNoA11yViolations(page);
});
```

Chromium logs the expected 403 as a console error; call `allowConsoleErrors(/status of 403/)` as the F1 tests do.

**How to check it yourself.** `npx playwright test e2e/shell e2e/orgs/access-loss.spec.ts --ui`: watch the phone
test switch panes; the Back arrow points left. Then `npm run verify`.

**Common mistakes.** Asserting with screenshots only; `waitForTimeout(60000)` instead of `page.clock`; checking the
notice before the redirect finished (use `expect(...).toContainText`, which waits).

**Review checklist.** Every new state has `expectNoA11yViolations`; the cache assertion checks
that another organization's keys survive.

### PR 09 — Create an organization (`mf2/pr09`)

#### Step 9.1 — Form fields

**Why.** Three forms in F2 (create, settings, profile) and more in F3 need the same accessible field: a label, an
optional hint, an error text, `aria-invalid`, `aria-describedby`. One primitive keeps them consistent.

**Concepts.** C8.

**Files.** `src/shared/ui/form-fields.tsx` (+ test), `src/shared/ui/index.ts`.

**Key code.**

```tsx
// src/shared/ui/form-fields.tsx
import {
  useId, useRef, useState, useCallback,
  type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { fieldErrorsOf, type FieldErrors } from '@/shared/i18n';

interface FrameProps {
  readonly label: string;
  readonly hint?: ReactNode;
  readonly error?: string | undefined;
}

/** Ties the label, the hint and the error to one control (C8). */
function useFieldIds(given: string | undefined, hint: unknown, error: unknown) {
  const generated = useId();
  const id = given ?? generated;
  const parts = [hint === undefined ? null : `${id}-hint`, error === undefined ? null : `${id}-error`];
  const describedBy = parts.filter((part) => part !== null).join(' ');
  return { id, describedBy: describedBy === '' ? undefined : describedBy };
}

function Frame(props: FrameProps & { readonly id: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="font-medium text-ink">{props.label}</label>
      {props.children}
      {props.hint !== undefined && <p id={`${props.id}-hint`} className="text-sm text-ink-muted">{props.hint}</p>}
      {props.error !== undefined && <p id={`${props.id}-error`} className="text-sm text-danger">{props.error}</p>}
    </div>
  );
}

const editable =
  'rounded-md border border-line bg-surface px-3 py-2 text-ink read-only:bg-surface-muted read-only:text-ink-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[invalid=true]:border-danger';

export function TextField({ label, hint, error, id, ...input }: FrameProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'className'>) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Frame id={ids.id} label={label} hint={hint} error={error}>
      <input {...input} id={ids.id} aria-invalid={error === undefined ? undefined : true} aria-describedby={ids.describedBy} className={editable} />
    </Frame>
  );
}

export function TextAreaField({ label, hint, error, id, ...textarea }: FrameProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'>) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Frame id={ids.id} label={label} hint={hint} error={error}>
      <textarea {...textarea} id={ids.id} aria-invalid={error === undefined ? undefined : true} aria-describedby={ids.describedBy} className={editable} />
    </Frame>
  );
}

export function SelectField({ label, hint, error, id, options, ...select }: FrameProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & { readonly options: readonly { readonly value: string; readonly label: string }[] }) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Frame id={ids.id} label={label} hint={hint} error={error}>
      {/* No read-only: style here: a <select> always matches :read-only. */}
      <select {...select} id={ids.id} aria-invalid={error === undefined ? undefined : true} aria-describedby={ids.describedBy} className="rounded-md border border-line bg-surface px-3 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none">
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </Frame>
  );
}

/** Field errors of one form, and focus on the first wrong field (C8, C12). */
export function useFieldErrors() {
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const show = useCallback((problems: readonly { readonly field: string; readonly reason: string }[]) => {
    setErrors(fieldErrorsOf(problems));
    const first = problems[0];
    if (first !== undefined) {
      formRef.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first.field)}"]`)?.focus();
    }
  }, []);
  return { formRef, errors, show };
}
```

**Tests** (`form-fields.test.tsx`): `TRD 8.8: a field is labelled and its hint and error are described`
(`getByLabelText`, `toHaveAccessibleDescription`), `TRD 8.8: an error marks the control aria-invalid`,
`TRD 8.8: useFieldErrors focuses the first wrong field`.

**How to check it yourself.** `npx vitest run src/shared/ui/form-fields.test.tsx`. In the browser (Step 9.3):
DevTools → Elements → Accessibility pane on the short-name input shows the name "Short name" and the description
(hint, then error).

**Common mistakes.** `maxLength` on inputs (counts UTF-16 units and silently cuts emoji); a placeholder instead of
a label; an error text without `aria-describedby`.

**Review checklist.** No raw colors; every control has a label.

#### Step 9.2 — Field errors from client checks and Problem Details

**Why.** The forms show one message per field, from the client checks or from the server (C8), and a form-level
message for everything else.

**Concepts.** C8.

**Files.** `src/shared/i18n/error-text.ts` (+ test).

**Key code.**

```ts
// src/shared/i18n/error-text.ts — additions
import { ErrorCodes, isApiError } from '@/shared/api';

export type FieldErrors = Readonly<Partial<Record<string, FieldErrorKey>>>;

/** One key per field; the first problem of a field wins (the server sorts by field, then reason). */
export function fieldErrorsOf(problems: readonly { readonly field: string; readonly reason: string }[]): FieldErrors {
  const errors: Record<string, FieldErrorKey> = {};
  for (const { field, reason } of problems) errors[field] ??= fieldErrorKey(field, reason);
  return errors;
}

/**
 * The server's field problems in the same terms: 400 VALIDATION_FAILED → its `errors`; a code that belongs to
 * one field (`{ SLUG_TAKEN: 'slug' }`) → that field, with the code as reason. Anything else → [] (form-level).
 */
export function serverFieldProblems(
  error: unknown,
  codeFields: Readonly<Record<string, string>> = {},
): { field: string; reason: string }[] {
  if (!isApiError(error)) return [];
  if (error.is(ErrorCodes.VALIDATION_FAILED)) return error.fieldErrors.map(({ field, reason }) => ({ field, reason }));
  const field = codeFields[error.code];
  return field === undefined ? [] : [{ field, reason: error.code }];
}
```

**Tests:** `ORG-01: SLUG_TAKEN becomes a problem of the short name`, `TRD 7.3: VALIDATION_FAILED keeps the
server's field and reason, not its message`, `TRD 7.3: a 400 without errors gives no field problem`,
`TRD 8.10: the first problem of a field wins`.

**How to check it yourself.** `npx vitest run src/shared/i18n/error-text.test.ts`.

**Common mistakes.** Showing `violation.message`; mapping every 409 to the short name.

**Review checklist.** The helpers are generic; organizations pass their own `{ SLUG_TAKEN: 'slug' }`.

#### Step 9.3 — The create form and page

**Why.** ORG-01 and PRD flow F1 step 7: a verified person creates an organization and becomes its Owner.

**Concepts.** C5, C8, C12.

**Files.** `src/features/organizations/ui/CreateOrganizationForm.tsx` (+ test), `src/app/routes/CreateOrganizationPage.tsx`,
`src/app/router.tsx` (lazy route), locales (`orgCreate.*`, `orgForm.*`).

**Key code.**

```tsx
// src/features/organizations/ui/CreateOrganizationForm.tsx
import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Organization } from '@/shared/api';
import { errorKey, serverFieldProblems } from '@/shared/i18n';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { TextAreaField, TextField, useFieldErrors } from '@/shared/ui';
import { useCreateOrganizationMutation } from '../api/mutations';
import { checkOrgFields, toCreateBody, type CreateOrgBody, type OrgFormValues } from '../model/org-form';
import { suggestSlug } from '../model/slug';

export function CreateOrganizationForm({ onCreated }: { readonly onCreated: (org: Organization) => void }) {
  const { t } = useTranslation();
  const create = useCreateOrganizationMutation();
  const [values, setValues] = useState<OrgFormValues>({ name: '', slug: '', description: '' });
  const [slugEdited, setSlugEdited] = useState(false);
  const attempt = useRef<IdempotentAttempt<CreateOrgBody> | null>(null); // no re-render needed
  const { formRef, errors, show } = useFieldErrors();

  // Derived during render (C8): until the person types a short name, it follows the name.
  const slug = slugEdited ? values.slug : suggestSlug(values.name);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;
    const body = toCreateBody({ ...values, slug });
    const problems = checkOrgFields(body);
    show(problems);
    if (problems.length > 0) return;
    attempt.current = nextAttempt(attempt.current, body); // one key per action; the same body keeps it (C5)
    create.mutate(attempt.current, {
      onSuccess: (org) => {
        attempt.current = null;
        onCreated(org);
      },
      onError: (error) => {
        show(serverFieldProblems(error, { SLUG_TAKEN: 'slug' }));
      },
    });
  }

  const hasFieldErrors = Object.keys(errors).length > 0;
  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField
        name="name" label={t('orgForm.name')} dir="auto" autoComplete="organization" value={values.name}
        error={errors.name && t(errors.name)}
        onChange={(event) => { setValues({ ...values, name: event.target.value }); }}
      />
      <TextField
        name="slug" label={t('orgForm.slug')} hint={t('orgForm.slugHint')} dir="ltr" spellCheck={false}
        autoCapitalize="none" autoComplete="off" value={slug}
        error={errors.slug && t(errors.slug)}
        onChange={(event) => { setSlugEdited(true); setValues({ ...values, slug: event.target.value }); }}
      />
      <TextAreaField
        name="description" label={t('orgForm.description')} rows={3} dir="auto" value={values.description}
        error={errors.description && t(errors.description)}
        onChange={(event) => { setValues({ ...values, description: event.target.value }); }}
      />
      {create.isError && !hasFieldErrors && (
        <p role="alert" className="text-danger">{t(errorKey(create.error))}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={create.isPending} className="rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-60">
          {create.isPending ? t('orgForm.creating') : t('orgForm.create')}
        </button>
        <Link to="/orgs" className="rounded-lg border border-line px-5 py-2">{t('common.cancel')}</Link>
      </div>
    </form>
  );
}
```

```tsx
// src/app/routes/CreateOrganizationPage.tsx
export function CreateOrganizationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">{t('orgCreate.title')}</h1>
      <CreateOrganizationForm
        onCreated={(org) => {
          void navigate(`/o/${org.id}`, { replace: true }); // Back does not return to a sent form
        }}
      />
    </main>
  );
}
```

Strings (`en.json`): `orgCreate.title` "Create an organization"; `orgForm.name` "Name";
`orgForm.slug` "Short name"; `orgForm.slugHint` "3 to 40 lowercase English letters, digits or
hyphens, for example acme-design.";
`orgForm.description` "Description (optional)"; `orgForm.create` "Create organization"; `orgForm.creating` "Creating…".

**Tests** (`CreateOrganizationForm.test.tsx`, `render-with-query` and a fake fetch):

- `ORG-01: suggests the short name from the name until the person edits it`.
- `ORG-01: shows the client checks next to the fields and focuses the first one` — empty name → "Enter a name.",
  focus on the name; no request.
- `ORG-01: SLUG_TAKEN shows an error on the short name` — 409 → the short name has the text and focus.
- `ORG-01: a second click after an error sends the same Idempotency-Key` — the first answer is `429` (not
  retried), the second 201; both requests have the same key.
- `ORG-01: a changed name after an error sends a new Idempotency-Key`.
- `ORG-01: a server error without fields shows a form message` — 500 after the retries (fake timers) →
  `role="alert"` with the server fallback text.

**How to check it yourself.** As Olivia: switcher → Create organization. Type "Initech": the short name shows
`initech`. Type a Persian name: the short name stays empty and the hint explains the rule. Create: you land on the
new organization; the switcher lists it. DevTools → Network → the POST: request header `Idempotency-Key`. To see
a retry: DevTools → Network → "Offline", click Create, set "No throttling" again within a few seconds: the next
POST has the **same** key. Create the same name again: "This short name is already in use. Try another one." next
to the short name. Note the local limit: 10 creates per hour per user (`org-create`).

**Common mistakes.** Storing the suggestion in state with a `useEffect` (it lags and overwrites the person's input);
`newIdempotencyKey()` inside `mutationFn`; navigating with `<Navigate>` from render after success (use the
callback); `disabled` instead of `readOnly` for fields a person must still read (Step 10.1).

**Review checklist.** The key is created once per click (`nextAttempt`), reset after success; the short name input
is `dir="ltr"`; the name and description are `dir="auto"`.

#### Step 9.4 — End-to-end: ORG-01

**Why.** The deliverable: the retried create sends the same key and opens the new organization; `SLUG_TAKEN` on
the field; axe on the form states.

**Concepts.** C5, C16.

**Files.** `e2e/orgs/create.spec.ts`.

**Key code.**

```ts
// e2e/orgs/create.spec.ts
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

test('ORG-01: a retried create sends the same Idempotency-Key and opens the new organization', async ({
  page, context, t, allowConsoleErrors, expectNoA11yViolations,
}) => {
  allowConsoleErrors(/ERR_CONNECTION_RESET|Failed to load resource/); // the lost response
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  await api.install(context);
  api.loseNextCreateResponses = 1; // the server creates it, the browser sees a network error
  await signIn(page, t);
  await page.getByRole('button', { name: new RegExp(ACME.name) }).click();
  await page.getByRole('link', { name: t('orgs.create') }).click();
  await expect(page.getByRole('heading', { level: 1, name: t('orgCreate.title') })).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByLabel(t('orgForm.name')).fill('Initech');
  await expect(page.getByLabel(t('orgForm.slug'))).toHaveValue('initech');
  await page.getByRole('button', { name: t('orgForm.create') }).click();

  await expect.poll(() => api.orgs.some((org) => org.name === 'Initech')).toBe(true);
  const created = api.orgs.find((org) => org.name === 'Initech')!;
  await expectSignedIn(page, created);
  expect(api.createRequests).toHaveLength(2);
  const [first, second] = api.createRequests;
  expect(first?.key).toMatch(UUID);
  expect(second?.key).toBe(first?.key);
  expect(second?.body).toEqual(first?.body);
  expect(api.orgs.filter((org) => org.name === 'Initech')).toHaveLength(1); // created once, replayed once
});

test('ORG-01: SLUG_TAKEN shows an error on the short name', async ({
  page, context, t, allowConsoleErrors, expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 409/);
  await new FakeKeycloak().install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  await page.goto('/orgs/new');
  await page.getByLabel(t('orgForm.name')).fill('Acme Design'); // suggests acme-design, which exists
  await page.getByRole('button', { name: t('orgForm.create') }).click();
  const slug = page.getByLabel(t('orgForm.slug'));
  await expect(slug).toHaveAttribute('aria-invalid', 'true');
  await expect(slug).toHaveAccessibleDescription(new RegExp(t('fields.slug.SLUG_TAKEN')));
  await expect(slug).toBeFocused();
  await expectNoA11yViolations(page);
});
```

**How to check it yourself.** `npx playwright test e2e/orgs/create.spec.ts --ui`; in the network panel of the trace,
the two POSTs have the same `idempotency-key`. Then `npm run verify`.

**Common mistakes.** Asserting only the final URL (the key reuse is the point); `route.abort()` **before** the fake
"creates" (then the test proves a retry, not a replay).

**Review checklist.** The test checks: same key, same body, one organization, the new page; axe on the form.

### PR 10 — Organization settings (`mf2/pr10`)

#### Step 10.1 — The settings form and page

**Why.** ORG-02: Owners and Admins change the name and description; only an Owner changes the short name. Members
read the settings (Q8). The UI shows the rule; the server enforces it.

**Concepts.** C3, C6, C8.

**Files.** `src/features/organizations/ui/OrgSettingsForm.tsx` (+ test), `src/app/routes/OrgSettingsPage.tsx`,
`src/app/router.tsx` (the lazy route replaces the PR 08 stub), locales (`orgSettings.*`).

**Key code.**

```tsx
// src/features/organizations/ui/OrgSettingsForm.tsx
export function OrgSettingsForm({ org }: { readonly org: Organization }) {
  const { t } = useTranslation();
  // Starts from the server values ONCE; the page gives it key={org.id} (C8).
  const [values, setValues] = useState<OrgFormValues>({
    name: org.name, slug: org.slug, description: org.description ?? '',
  });
  const canEdit = org.role === 'OWNER' || org.role === 'ADMIN'; // ORG-02
  const canEditSlug = org.role === 'OWNER'; // ORG-02, PRD section 8
  const update = useUpdateOrganizationMutation(org.id);
  const { formRef, errors, show } = useFieldErrors();
  const patch = toUpdatePatch(org, values, canEditSlug); // compared with the CURRENT cache value
  const dirty = Object.keys(patch).length > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || update.isPending) return;
    const problems = checkOrgFields(patch);
    show(problems);
    if (problems.length > 0) return;
    update.mutate(patch, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'orgSettings.saved' });
      },
      onError: (error) => {
        show(serverFieldProblems(error, { SLUG_TAKEN: 'slug' }));
      },
    });
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      {!canEdit && <p className="text-ink-muted">{t('orgSettings.readOnly')}</p>}
      <TextField
        name="name" label={t('orgForm.name')} dir="auto" readOnly={!canEdit} value={values.name}
        error={errors.name && t(errors.name)}
        onChange={(event) => { setValues({ ...values, name: event.target.value }); }}
      />
      <TextField
        name="slug" label={t('orgForm.slug')} dir="ltr" readOnly={!canEditSlug} spellCheck={false} value={values.slug}
        hint={canEditSlug ? t('orgForm.slugHint') : t('orgSettings.slugOwnerOnly')}
        error={errors.slug && t(errors.slug)}
        onChange={(event) => { setValues({ ...values, slug: event.target.value }); }}
      />
      <TextAreaField
        name="description" label={t('orgForm.description')} dir="auto" rows={3} readOnly={!canEdit}
        value={values.description} error={errors.description && t(errors.description)}
        onChange={(event) => { setValues({ ...values, description: event.target.value }); }}
      />
      {update.isError && Object.keys(errors).length === 0 && (
        <p role="alert" className="text-danger">{t(errorKey(update.error))}</p>
      )}
      {canEdit && (
        <button type="submit" disabled={!dirty || update.isPending} className="self-start rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-60">
          {update.isPending ? t('orgSettings.saving') : t('orgSettings.save')}
        </button>
      )}
    </form>
  );
}
```

```tsx
// src/app/routes/OrgSettingsPage.tsx
export function OrgSettingsPage() {
  const { orgId = '' } = useParams();
  const { t } = useTranslation();
  const org = useQuery(orgQuery(useApiClient(), orgId)).data; // loaded by OrgLayout
  return (
    <>
      <PaneHeader title={t('orgSettings.title')} back={{ to: `/o/${orgId}`, label: t('shell.back') }} />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="max-w-xl">{org && <OrgSettingsForm key={org.id} org={org} />}</div>
      </div>
    </>
  );
}
```

`readOnly`, not `disabled`: a read-only field is still focusable, readable by screen readers and copyable (an Admin
may need to tell someone the short name). The hint says why it cannot change.

Strings (`en.json`): `orgSettings.save` "Save changes"; `orgSettings.saving` "Saving…"; `orgSettings.saved` "Changes saved."; `orgSettings.slugOwnerOnly` "Only an Owner
can change the short name."; `orgSettings.readOnly` "Only Owners and
Admins can change these settings."

**Tests** (`OrgSettingsForm.test.tsx`): `ORG-02: an Admin can change the name and description but the short name
is read-only`, `ORG-02: an Owner can change the short name`, `ORG-02: a Member sees read-only settings without
Save`, `ORG-02: Save sends only the changed fields`, `ORG-02: clearing the description sends ""`,
`ORG-02: Save is off until something changes`, `ORG-02: SLUG_TAKEN on save shows an error on the short name`.

**How to check it yourself.** Sign in as Ahmed (Admin): the short name is grey and read-only; tab to it — focus
works, typing does nothing. Change the name, Save: "Changes saved."; the switcher shows the new name without a
reload (cache update, C6). Network: `PATCH /v1/orgs/{id}` with `{"name":"…"}` only. Sign in as Olivia: the short
name is editable. Rename back afterwards (or run `make seed`, which does not rename; rename by hand).

**Common mistakes.** Initializing state from props in `useEffect` (the form jumps while typing when a refetch
arrives); sending the slug in an Admin's PATCH (the whole patch fails with 403); hiding fields from Members instead
of showing them read-only.

**Review checklist.** Role checks come from `org.role` (the detail: my current role); the form has `key={org.id}`.

#### Step 10.2 — End-to-end: ORG-02 and access loss on save

**Why.** The deliverable: an Admin renames and cannot edit the short name; an Owner can; ID-11 through a mutation.

**Concepts.** C16.

**Files.** `e2e/orgs/settings.spec.ts`, `e2e/orgs/access-loss.spec.ts`.

**Key code.**

```ts
// e2e/orgs/settings.spec.ts (excerpt)
test('ORG-02: an Admin renames the organization and cannot edit the short name', async ({
  page, context, t, expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  api.orgs[0]!.role = 'ADMIN';
  await api.install(context);
  await signIn(page, t);
  await page.getByRole('link', { name: t('shell.settings') }).click();

  const slug = page.getByLabel(t('orgForm.slug'));
  await expect(slug).toHaveAttribute('readonly', '');
  await expect(slug).toHaveAccessibleDescription(t('orgSettings.slugOwnerOnly'));
  await expectNoA11yViolations(page);

  await page.getByLabel(t('orgForm.name')).fill('Acme Studio');
  await page.getByRole('button', { name: t('orgSettings.save') }).click();
  await expect(page.getByRole('status')).toContainText(t('orgSettings.saved'));
  expect(api.orgPatches.at(-1)).toEqual({ orgId: ACME.id, body: { name: 'Acme Studio' } });
  await expect(page.getByRole('button', { name: /Acme Studio/ })).toBeVisible(); // the switcher, from the cache
  await expectNoA11yViolations(page);
});
```

Also: `ORG-02: an Owner can change the short name` (`toBeEditable()`, body `{ slug: 'acme-studio' }`),
`ORG-02: a Member sees the settings read-only` (three read-only fields, no Save button, the note; axe), and in
`access-loss.spec.ts`: `ID-11: a 403 NOT_A_MEMBER on save does the same` (`api.removedFrom.add(ACME.id)`, change
the name, Save → `/orgs`, the notice, no `['org', ACME.id, …]` key).

**How to check it yourself.** `npx playwright test e2e/orgs --ui`, then `npm run verify`.

**Common mistakes.** `toBeDisabled()` for the short name (it is read-only, not disabled); forgetting
`allowConsoleErrors(/status of 403/)` in the access-loss test.

**Review checklist.** Each role has a test; the PATCH bodies are asserted exactly.

### PR 11 — Profile (`mf2/pr11`)

Q1 removes the language part of this PR: the profile page edits the names and the time zone only, and the UI
language never follows the profile.

#### Step 11.1 — The profile form

**Why.** USR-02: read and change the full name, display name and time zone. USR-03: the email address changes in
Keycloak, so the page shows it read-only with a link to the account page. There is no language field: the UI is
English only and the profile `locale` stays unused (Q1).

**Concepts.** C8.

**Files.** `src/features/profile/ui/ProfileForm.tsx` (+ test), locales (`profile.*`).

**Key code.**

```tsx
// src/features/profile/ui/ProfileForm.tsx
export function ProfileForm({ me }: { readonly me: Me }) {
  const { t } = useTranslation();
  const config = useRuntimeConfig();
  const current: ProfileFormValues = { fullName: me.fullName, displayName: me.displayName, timeZone: me.timeZone };
  const [values, setValues] = useState(current); // once; the page gives key={me.userId}
  const update = useUpdateMeMutation();
  const { formRef, errors, show } = useFieldErrors();
  const zones = useMemo(() => timeZoneOptions(me.timeZone), [me.timeZone]);
  const device = deviceTimeZone();
  const patch = toMePatch(current, values);
  const dirty = Object.keys(patch).length > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || update.isPending) return;
    const problems = checkProfileFields(patch);
    show(problems);
    if (problems.length > 0) return;
    update.mutate(patch, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'profile.saved' });
      },
      onError: (error) => {
        show(serverFieldProblems(error));
      },
    });
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField name="fullName" label={t('profile.fullName')} dir="auto" autoComplete="name" value={values.fullName}
        error={errors.fullName && t(errors.fullName)}
        onChange={(event) => { setValues({ ...values, fullName: event.target.value }); }} />
      <TextField name="displayName" label={t('profile.displayName')} hint={t('profile.displayNameHint')} dir="auto"
        autoComplete="nickname" value={values.displayName} error={errors.displayName && t(errors.displayName)}
        onChange={(event) => { setValues({ ...values, displayName: event.target.value }); }} />
      <TextField name="email" label={t('profile.email')} dir="ltr" readOnly value={me.email}
        hint={
          <a href={`${config.oidc.authority}/account`} target="_blank" rel="noopener noreferrer" className="text-accent underline">
            {t('profile.changeEmail')}
          </a>
        } />
      <SelectField name="timeZone" label={t('profile.timeZone')} dir="ltr" value={values.timeZone}
        options={zones.map((zone) => ({ value: zone, label: zone }))}
        error={errors.timeZone && t(errors.timeZone)}
        onChange={(event) => { setValues({ ...values, timeZone: event.target.value }); }} />
      {device !== null && device !== values.timeZone && zones.includes(device) && (
        <button type="button" onClick={() => { setValues({ ...values, timeZone: device }); }} className="self-start text-accent underline">
          {t('profile.useDeviceTimeZone')} <bdi dir="ltr">({device})</bdi>
        </button>
      )}
      {update.isError && Object.keys(errors).length === 0 && <p role="alert" className="text-danger">{t(errorKey(update.error))}</p>}
      <button type="submit" disabled={!dirty || update.isPending} className="self-start rounded-lg bg-accent px-5 py-2 font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-60">
        {update.isPending ? t('orgSettings.saving') : t('orgSettings.save')}
      </button>
    </form>
  );
}
```

Strings (`en.json`): `profile.title` "Your profile"; `profile.fullName` "Full name";
`profile.displayName` "Display name"; `profile.displayNameHint` "People see this name in the invitations you
send. Inside an organization they see your nickname or username."; `profile.email` "Email address";
`profile.changeEmail` "Change your email address on your account page"; `profile.timeZone` "Time zone"; `profile.useDeviceTimeZone` "Use this device's time zone"; `profile.saved` "Profile saved.".

**Tests** (`ProfileForm.test.tsx`): `USR-02: shows the current profile`, `USR-02: Save sends only the changed
fields`, `USR-02: a blank display name shows an error and sends nothing`, `USR-02: a server INVALID_FORMAT on the
time zone shows an error on the time zone`, `USR-03: the email address is read-only and links to the account
page`, `USR-01: "Use this device's time zone" picks the device zone`, `USR-02: a Persian display name keeps its own
direction` (the input has `dir="auto"`; after typing "مهمت" it matches `:dir(rtl)` while the label stays left to
right).

**How to check it yourself.** As Mehmet: change the display name; Save; the sidebar's user area shows the new name
at once (the `['me']` cache was replaced, C6; from F3 the user area shows your name in the organization instead,
TRD 8.11). Type a Persian display name: the text aligns right in the field, the labels stay left. Network: `PATCH /v1/me` with only `displayName`. Choose
"Asia/Tehran" and Save; later milestones show times in that zone (TRD 7.11).

**Common mistakes.** Rebuilding `current` into state with an effect after save; a free-text time zone input (the
server rejects unknown zones); sending `email` or `locale` (ignored by the server, but it suggests the app uses
them).

**Review checklist.** Names `dir="auto"`, email and time zone `dir="ltr"`; the account link opens with
`noopener noreferrer`.

#### Step 11.2 — The profile page, the sidebar link, and end-to-end tests

**Why.** The route `/settings/profile` (TRD 8.1, Q9), reachable from the user area; the USR-02 deliverable.

**Concepts.** C7, C16.

**Files.** `src/app/routes/ProfilePage.tsx`, `src/app/router.tsx` (lazy route), `src/app/shell/UserMenu.tsx`
(Profile link), `e2e/profile/profile.spec.ts`, locales (`shell.profile`).

**Key code.**

```tsx
// src/app/routes/ProfilePage.tsx
export function ProfilePage() {
  const { t } = useTranslation();
  const me = useQuery(meQuery(useApiClient())).data; // loaded by SignedInGate
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 p-6">
      <Link to="/" className="flex items-center gap-1 self-start text-accent">
        <BackIcon /> {t('shell.back')}
      </Link>
      <h1 className="text-2xl font-semibold">{t('profile.title')}</h1>
      {me && <ProfileForm key={me.userId} me={me} />}
    </main>
  );
}
```

`UserMenu` gets `<Link to="/settings/profile">{t('shell.profile')}</Link>` next to Sign out. Strings (`en.json`):
`shell.profile` "Your profile". "Back" goes to `/`, which opens the remembered organization.

```ts
// e2e/profile/profile.spec.ts (excerpt)
test('USR-02: saves the names and the time zone', async ({ page, context, t, expectNoA11yViolations }) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  await api.install(context);
  await signIn(page, t);
  await page.getByRole('link', { name: t('shell.profile') }).click();
  await expect(page.getByRole('heading', { level: 1, name: t('profile.title') })).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByLabel(t('profile.displayName')).fill('Memo');
  await page.getByLabel(t('profile.timeZone')).selectOption('Asia/Tehran');
  const saved = page.waitForRequest((request) => request.method() === 'PATCH' && request.url().endsWith('/v1/me'));
  await page.getByRole('button', { name: t('orgSettings.save') }).click();
  expect((await saved).postDataJSON()).toEqual({ displayName: 'Memo', timeZone: 'Asia/Tehran' }); // never locale (Q1)
  await expect(page.getByRole('status')).toContainText(t('profile.saved'));
  await expectNoA11yViolations(page);
});

test('USR-02: a Persian display name keeps its own direction', async ({ page, context, t }) => {
  await new FakeKeycloak().install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  await page.goto('/settings/profile');
  const field = page.getByLabel(t('profile.displayName'));
  await field.fill('مهمت');
  await expect(field).toHaveAttribute('dir', 'auto');
  expect(await field.evaluate((el) => el.matches(':dir(rtl)'))).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr'); // the UI does not mirror (Q1)
});
```

Also: the user area shows "Memo" after the save (from the `['me']` response).

**How to check it yourself.** `npx playwright test e2e/profile --ui`; then `npm run verify`. In the browser:
sidebar → "Your profile".

**Common mistakes.** Asserting the PATCH body with `toMatchObject` (it must be exactly the changed fields, so a
stray `locale` fails the test); typing into the field before the profile loaded (the form remounts with
`key={me.userId}`).

**Review checklist.** axe runs on the form and after the save; no language control exists on the page.

### PR 12 — Integration tests and milestone close (`mf2/pr12`)

#### Step 12.1 — Integration: real Keycloak, real backend, read-only

**Why.** The guide: "Olivia sees Acme Design; Gus sees only Globex (tenant isolation visible in the UI)". The F1
integration tests must follow the new `/`. Q16 (B) and Q1: the integration run has one project, `integration`, and
expects English after sign-in, whatever the seeded profile language is. The tests change no data.

**Concepts.** C16.

**Files.** `e2e-integration/support/{backend,keycloak}.ts`, `e2e-integration/orgs.spec.ts`, the F1 integration specs.

**Key code.**

```ts
// e2e-integration/support/backend.ts — additions (tokens and bodies never printed)
export async function tokenFor(request: APIRequestContext, email: string): Promise<string> { /* the F1 token code */ }

export async function orgIdBySlug(request: APIRequestContext, email: string, slug: string): Promise<string> {
  const auth = { Authorization: `Bearer ${await tokenFor(request, email)}` };
  let cursor: string | null = null;
  do {
    const response = await request.get('http://127.0.0.1:8080/v1/orgs', {
      headers: auth,
      params: { limit: 100, ...(cursor === null ? {} : { cursor }) },
    });
    const page: unknown = await response.json();
    const items = readPage(page); // a type guard: { items: { id, slug }[], nextCursor: string | null }
    const match = items.items.find((org) => org.slug === slug);
    if (match) return match.id;
    cursor = items.nextCursor;
  } while (cursor !== null);
  throw new Error(`No organization ${slug} for this account.`);
}

```

```ts
// e2e-integration/support/keycloak.ts — signInOnKeycloak() ends on the organization page or the picker
  await expect(page).toHaveURL(/\/(o\/[0-9a-f-]{36}|orgs)$/);
```

```ts
// e2e-integration/orgs.spec.ts (excerpt) — English after sign-in (Q16), no data changes
test('USR-04 (integration): Olivia lands in Acme Design', async ({ page, t, request, expectNoA11yViolations }) => {
  const acme = await orgIdBySlug(request, 'olivia@acme.test', 'acme-design');
  await signInOnKeycloak(page, t, 'olivia@acme.test');
  await expect(page).toHaveURL(new RegExp(`/o/${acme}$`));
  await expect(page.getByRole('button', { name: /Acme Design/ })).toBeVisible();
  await expectNoA11yViolations(page);
});

test('ID-10 (integration): Gus sees only Globex', async ({ page, t }) => {
  await signInOnKeycloak(page, t, 'gus@globex.test');
  await page.goto('/orgs');
  const names = page.getByRole('main').getByRole('listitem');
  await expect(names).toHaveCount(1);
  await expect(names.first()).toContainText('Globex');
});

test('ID-10 (integration): an Acme link shows Gus the picker with a notice', async ({ page, t, request, allowConsoleErrors }) => {
  allowConsoleErrors(/status of 404/);
  const acme = await orgIdBySlug(request, 'olivia@acme.test', 'acme-design');
  await signInOnKeycloak(page, t, 'gus@globex.test');
  await page.goto(`/o/${acme}`);
  await expect(page).toHaveURL(/\/orgs$/);
  await expect(page.getByRole('status')).toContainText(t('errors.ORGANIZATION_NOT_FOUND'));
});
```

Plus `ORG-02 (integration): the short name is editable for Olivia and read-only for Ahmed` (two sign-ins in two
tests; open settings; `toBeEditable()` / `readonly`; **no Save**), and in each test
`await expect(page.locator('html')).toHaveAttribute('lang', 'en')` after sign-in (Q16).

**Tests.** The four tests above in the one `integration` project (PR 00), plus the updated F1 tests.

**How to check it yourself.** In `../lalo-backend`: `make reset && make up && make run`, then `make seed`. Here:
`npm run test:integration`. All tests pass, and the seeded data is unchanged afterwards.

**Common mistakes.** Creating organizations in integration tests (the local `org-create` limit is 10 per hour and
data piles up, Q16); changing a profile to make a test pass (the UI is English for every profile, Q1);
hard-coding the Acme ID (it changes after `make reset`); printing a token in an error message.

**Review checklist.** Integration tests change no data.

#### Step 12.2 — Close the milestone

**Why.** The guide's rules for every milestone (section "Rules for every milestone").

**Files.** `docs/plans/f2_prs.md` (status, reports), `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md`
("At a glance": F2 **Done** with the date), `docs/TRD.md` 9.4 only if the integration command changed, `README.md`
(the app now opens on the organization; mention `/orgs`).

**How to check it yourself.** `npm run verify` green; `npm run test:integration` green on a clean seeded stack;
section 7 has a passing test for every row.

---

## 7. Deliverable → test

| Deliverable | Test file and name | Command |
| --- | --- | --- |
| Q1: English, left-to-right UI; no picker; no `ui_locales`; retired key removed | `e2e/smoke.spec.ts` — `Q1: the UI is English and left to right on every page`; `e2e/auth/sign-in.spec.ts` — `Q1: the sign-in redirect sends no ui_locales`; `shared/lib/storage.test.ts` — `Q1: a stored lalo.ui.locale is removed at start` | `npm run test:e2e`, `npm test` |
| User content keeps its own direction in the English UI | `e2e/preview-shell.spec.ts` — `TRD 8.4: Persian and English messages keep their own direction in the English UI`, `TRD 8.4: each line of a mixed message has its own direction`; `e2e/shell/shell.spec.ts` — `USR-04: switch organizations and keep the sidebar on the left with Persian content` | `npm run test:e2e` |
| ORG-01: retried create, same key, new organization opens | `e2e/orgs/create.spec.ts` — `ORG-01: a retried create sends the same Idempotency-Key and opens the new organization` | `npm run test:e2e` |
| ORG-01: same key per action (unit) | `shared/lib/idempotent-attempt.test.ts` — `ORG-01: a second click with the same body reuses the Idempotency-Key`; `features/organizations/api/mutations.test.ts` — `ORG-01: retries a lost response with the same Idempotency-Key` | `npm test` |
| ORG-01: `SLUG_TAKEN` | `e2e/orgs/create.spec.ts` — `ORG-01: SLUG_TAKEN shows an error on the short name` | `npm run test:e2e` |
| ORG-02: Admin renames, short name read-only; Owner edits it | `e2e/orgs/settings.spec.ts` — `ORG-02: an Admin renames the organization and cannot edit the short name`, `ORG-02: an Owner can change the short name` | `npm run test:e2e` |
| USR-02: edit the names and the time zone with `PATCH /v1/me` (never `locale`); a Persian display name keeps its direction | `e2e/profile/profile.spec.ts` — `USR-02: saves the names and the time zone`, `USR-02: a Persian display name keeps its own direction` | `npm run test:e2e` |
| ID-11: `403 NOT_A_MEMBER` removes cache, picker with notice | `e2e/orgs/access-loss.spec.ts` — `ID-11: a 403 NOT_A_MEMBER on a query removes the organization's cache and opens the picker with a notice`, `ID-11: a 403 NOT_A_MEMBER on save removes the organization's cache and opens the picker with a notice`; `app/access-loss.test.ts` — `ID-11: leaves before removing only the lost organization and names it once for ten failures` | `npm run test:e2e`, `npm test` |
| 390 × 844 single pane with Back at the left edge | `e2e/shell/shell.spec.ts` — `shell: at 390 × 844 shows one pane with a back button that points to the start` | `npm run test:e2e` |
| axe on every new screen and state | every test above plus `e2e/orgs/start.spec.ts` and `e2e/shell/shell.spec.ts` (`expectNoA11yViolations`) | `npm run test:e2e` |
| Query key factory | `shared/api/query-keys.test.ts` — `TRD 7.4: every organization key starts with ['org', orgId]` | `npm test` |
| Error-code map | `shared/i18n/error-text.test.ts` — `TRD 8.10: every known error code has an English text` | `npm test` |
| Notification area | `shared/ui/NotificationArea.test.tsx` — `TRD 8.8: the area is a status region before any notice` | `npm test` |
| Feature error boundaries | `shared/ui/FeatureErrorBoundary.test.tsx` — `TRD 8.9: a failing area shows its fallback and the rest keeps working` | `npm test` |
| `model/` lint rule | `scripts/eslint-guardrails.test.mjs` — `TRD 6.2: a model file cannot import React` | `npm test` |
| Remembered organization and `/` | `e2e/orgs/start.spec.ts` — `USR-04: start opens the remembered organization after a reload` | `npm run test:e2e` |
| USR-05: email case identifies the same account | `e2e-integration/sign-in.spec.ts` — `USR-05: mixed-case and lowercase email sign-ins open the same Lalo account` | `npm run test:integration` |
| Integration: Olivia, Gus | `e2e-integration/orgs.spec.ts` — `USR-04 (integration): Olivia lands in Acme Design`, `ID-10 (integration): Gus sees only Globex`, `ID-10 (integration): an Acme link shows Gus the picker with a notice`, `ORG-02 (integration): short name permissions for an Owner`, `ORG-02 (integration): short name permissions for an Admin` | `npm run test:integration` |

---

## 8. Open questions

Answer below each question (`Answer: A` or your own text). The plan implements every answer: the recommended
option where you chose it, and your own answers to Q1, Q11 and Q16 (see the "Applied" line under each).

### Q1 — Which language wins after sign-in: the device or the profile? (TRD unclear)

TRD 8.10 says "stored choice → profile `locale` (after F2) → `navigator.languages`". The stored choice
(`lalo.ui.locale`) exists on every device that ever used the language picker, so the profile would almost never
win. The guide says "the UI language follows the profile locale". Also: a new account's profile gets the token's
locale or `en` (backend TRD §6.4); until Keycloak offers Persian (BC-08), a Persian person who signs up sees English
once after sign-in.

- **A (recommended):** the device choice until `GET /v1/me` loads; then the profile `locale` when it is a UI
  language (`en`, `fa`), applied when the profile value changes, and written back to `lalo.ui.locale` (no flash on
  the next start). A change on the profile page applies at once and is saved; if the save fails, the UI keeps the
  choice and shows a notice (the next start follows the profile again).
- **B:** as A, but a failed save rolls the UI back to the profile language.
- **C:** the device choice always wins (TRD as written); the profile is used only on a device without a stored choice.

Effect: A and B — Steps 3.5, 11.1, 11.2 as written; e2e fakes and integration users need a profile language that
matches the project (Steps 6.1, 12.1). B adds a rollback in `ProfileLanguageField`. C removes Step 11.1 and the
`uiLocale` fixture, and USR-02's "follows the profile" is only true on new devices.

Answer: Drop the RTL UI and the app language picker altogether. The first release supports only English and a
left-to-right (LTR) UI. This decision does not apply to user content (text and messages): we must still respect RTL
and LTR in text and in each line of a message.

Applied (19 December 2026): PR 00 removes the Persian UI; Step 3.5 and PR 11 drop the profile language;
Steps 6.1, 8.1 and 8.6 drop the RTL fixtures and the mirrored icon; frontend TRD 0.3.0 and backend PRD Q12 record
the decision. The profile `locale` stays in the contract and is never read or sent.

### Q2 — How do end-to-end tests see the cache in a production build? (TRD unclear)

The deliverable asks to assert the cache removal "with a dev-only cache hook", and TRD 9.5 says "in dev builds a test
hook exposes queryClient cache keys". But `npm run test:e2e` runs the **production** build, where no dev-only code
exists.

- **A (recommended):** a runtime flag `features.testHooks` in `/config.json` (default false; the config check
  rejects it in staging and production). The e2e fixture turns it on by routing `/config.json`. It exposes
  `window.__laloTest__.queryKeys()` — keys only.
- **B:** a separate e2e build (`vite build --mode e2e`) with the hook behind `import.meta.env.MODE`. The e2e tests
  then run a bundle that differs from the shipped one.
- **C:** no hook; prove the removal by behavior only (for example "opening the organization again makes a new
  request"). Weaker and slower.

Effect: A — Steps 5.3, 6.2, TRD 9.5 and 10.2. B — a second build in `verify` (slower) and a `vite.config.ts` change.
C — drop Steps 5.3 and 6.2 and the cache assertions.

Answer: **A**

### Q3 — Where does `/` go, and what is the organization picker's route? (TRD gap)

TRD 8.1 has `/` "redirects to the last organization" and TRD 7.9 an "organization picker", but no route for the
picker and no rule for "no remembered organization".

- **A (recommended):** `/orgs` is the picker (my organizations in pages, Create, empty state). `/` → the remembered
  organization if it is still mine, else my first organization (`memberships[0]`), else `/orgs`.
- **B:** as A, but `/` → `/orgs` whenever nothing valid is remembered (one more click for most people).
- **C:** `/` itself shows the picker when nothing is remembered (no `/orgs` route; access loss navigates to `/`).

Effect: A — as written. B — one line in `startPath`. C — `OrgsPage` moves to the index route; access loss and links
target `/`.

Answer: **A**

### Q4 — The remembered organization: key, value, lifetime (TRD gap)

- **A (recommended):** `lalo.ui.lastOrg.v1` in localStorage, `{ userId, orgId }`; kept at sign-out (IDs only, not
  personal data); used only for the same user and only if still a membership; removed on access loss to it.
- **B:** `lalo.ui.lastOrg` with the organization ID only, cleared at sign-out (the next sign-in starts at the first
  organization).
- **C:** sessionStorage (per tab; a new tab starts at the first organization).

Effect: Steps 1.4, 7.1 and the TRD 10.7 row.

Answer: **A**

### Q5 — Access loss in one place: global cache callbacks and `router.navigate` (Suggestion; notice texts unclear)

TRD 7.9 lists the actions but not where they run. I suggest `QueryCache`/`MutationCache` `onError` plus one handler in
`app/access-loss.ts` that uses the data router's public `router.navigate()` (Step 5.2), so every request is covered
and F5 can reuse it. TRD 7.9 shows one text, "You are no longer a member of {org}.", also for `ORGANIZATION_NOT_FOUND`,
where the person may never have been a member (a wrong link) or the organization was deleted (ORG-13, later).

- **A (recommended):** the global handler; texts: `NOT_A_MEMBER` → "You are no longer a member of {org}."; `ORGANIZATION_NOT_FOUND`
  with a known name → "{org} is not available any more."; without a name → "We could not find this organization."
- **B:** the global handler, one text for both ("You are no longer a member of {org}.", or the code text without a name).
- **C:** no global handler: each organization screen checks its own errors and renders `<Navigate>` (more code, easy to forget).

Effect: A — as written. B — one key less. C — Steps 5.2 and 7.4 change; the ID-11 mutation path needs code in every form.

Answer: **A**

### Q6 — Retry rules for the F2 writes (TRD unclear)

TRD 7.3 has no row for `PATCH /v1/me` and `PATCH /v1/orgs/{orgId}`, no attempt count for POSTs with
`Idempotency-Key`, and says "429 on any request: after Retry-After" — for `org-create` that can be an hour.

- **A (recommended):** PATCH: network error, timeout, 408, 5xx, up to 3 retries. POST with key: the same plus `409
  IDEMPOTENCY_KEY_IN_USE`, up to 3 retries, at least `Retry-After`. No automatic retry of 429 for user actions (show
  the text). A manual retry of the same body reuses the key; a changed body gets a new key.
- **B:** as A, but also retry 429 when `Retry-After` ≤ 10 s.
- **C:** no automatic retries for writes in F2; the person clicks again (the key is still reused). The ORG-01 test
  then needs two clicks.

Effect: Step 4.1 and the TRD 7.3 rows; C changes Steps 4.3 and 9.4.

Answer: **A**

### Q7 — `SLUG_TAKEN` on PATCH is missing in the contract (Contract missing)

`OrganizationService.update` throws `SLUG_TAKEN` (409) and `OrganizationUpdateIT` tests it, but `contracts/openapi.json`
lists only `409 PROFILE_EMAIL_CONFLICT` for `PATCH /v1/orgs/{orgId}`; on `POST /v1/orgs` it appears only in the
description.

- **A (recommended):** handle `SLUG_TAKEN` on both (the code proves it) and ask the backend to document it (new
  **BC-10**).
- **B:** handle it only on create until the contract changes.

Effect: A — as written, plus the BC-10 row. B — the settings form shows the generic conflict text.

Answer: **A**

### Q8 — What do Members see on the settings page? (PRD/TRD unclear)

ORG-02 says who may change what; everyone may read the organization name (PRD section 8).

- **A (recommended):** everyone opens Settings; Members see all fields read-only, no Save, and a note.
- **B:** hide the Settings link and page for Members (the route shows "You cannot do this.").

Effect: A — as written. B — `OrgNav` reads the role; a Member test changes.

Answer: **A**

### Q9 — The profile page: standalone or inside the shell? (TRD unclear)

`/settings/profile` is outside `/o/:orgId`, so the shell has no organization to show there.

- **A (recommended):** a standalone page (one column), with Back to `/` (which opens the remembered organization).
- **B:** inside the shell of the remembered organization (needs that organization's data on this route; more
  coupling; F9 adds account actions here too).

Effect: A — as written. B — a second layout route around `settings/profile`.

Answer: **A**

### Q10 — Short-name suggestion for names without Latin letters (Suggestion)

- **A (recommended):** suggest only from Latin letters and digits (accents removed). A Persian-only name gives no
  suggestion; the person types one (the hint explains the rule).
- **B:** transliterate Persian to Latin (a mapping table or a new dependency; quality varies).
- **C:** fall back to a random suggestion such as `team-4821`.

Effect: Step 3.2 only.

Answer: **A**

### Q11 — Error texts: which codes, which keys, who reviews the Persian? (TRD unclear, FQ-04)

- **A (recommended):** all codes of backend TRD 9.5 now (F3–F6 need them), as `errors.<CODE>`, plus `NETWORK_ERROR`;
  fallbacks `errorFallback.client|server`; field texts `fields.<field>.<REASON>` and `fieldFallback`. The Persian
  texts in Step 2.1 are a first version; product reviews them (FQ-04).
- **B:** only the codes F2 can receive; later milestones add theirs.

Effect: Step 2.1 table size; B moves rows to F3–F6.

Answer: The UI needs no Persian translation. All text that comes from the service or the UI must be in English.
Coverage of the English error map: **A** (all codes now; confirmed 19 December 2026).

Applied: Step 2.1 has one English column and adds `USERNAME_TAKEN` (backend change order 1); no Persian catalog.

### Q12 — Notification behavior (Suggestion)

- **A (recommended):** one polite live region at the bottom end; info and success close after 8 s; errors stay until
  dismissed; at most 3; duplicates show once; cleared at sign-out.
- **B:** every notice stays until dismissed.
- **C:** errors use a separate `role="alert"` region (announced at once).

Effect: Step 2.2 only.

Answer: **A**

### Q13 — Scope of the `model/` lint rule (Suggestion)

The guide asks to forbid "react imports". The TRD's rule is "no React, no DOM, no fetch" (fetch is already limited to
`shared/api`).

- **A (recommended):** forbid `react`, `react-dom`, `react-router`, `react-i18next`, `@tanstack/react-*` and the globals
  `window`, `document`, `navigator`, `location` in `src/features/*/model/**`, including model tests.
- **B:** forbid only `react` and `react-dom`.

Effect: Step 1.3 only.

Answer: **A**

### Q14 — The source of "my organizations" (Suggestion)

`GET /v1/me` already returns all memberships (unpaged); `GET /v1/orgs` returns the same set in pages, with `joinedAt`.

- **A (recommended):** the visible lists (picker, switcher) use `GET /v1/orgs` pages, as the guide asks (USR-04); the
  `/` redirect uses `me.memberships` (complete and already loaded, no paging).
- **B:** use `me.memberships` everywhere (one request less; no paging code; the `['orgs']` key stays unused until later).

Effect: A — as written. B — Steps 4.2, 7.3 and 8.3 read `['me']`.

Answer: **A**

### Q15 — Our contract copy is behind the backend (Process)

`../lalo-backend/api/openapi.json` has four group paths and changed schemas (backend milestones 14–15). The F2 paths are
identical except one `operationId`.

- **A (recommended):** no contract sync in F2; F6 syncs.
- **B:** sync now in PR 01 (`npm run contracts:sync && npm run api:generate`); F4-era types change in the same PR.

Effect: B adds generated changes and possibly type fixes to PR 01.

Answer: **A**

### Q16 — Integration tests that write data (Process)

From PR 11 the UI follows the profile language, so the Persian integration run would show English for seeded users
whose profile says `en`.

- **A (recommended):** a `useProjectLanguage()` helper sets the profile language of the users a spec uses (through the
  local `lalo-dev-cli` token) and restores it after the file. No organization is created or renamed in integration
  tests (the `org-create` limit is 10 per hour, and data would pile up).
- **B:** integration tests expect English after sign-in in both projects.
- **C:** also create one organization per run (unique short name) to prove ORG-01 against the real backend.

Effect: Step 12.1.

Answer: **B**

Applied: with Q1 there is only one integration project (`integration`), and every integration test expects
English after sign-in. No test changes a profile or creates an organization (Step 12.1).

### Q17 — Branch names (Process)

`AGENTS.md` and the guide say `f<N>/pr<NN>`; the F1 branches are `mf1/prNN`, and your Codex instructions use
`mf<N>/pr<NN>`.

- **A (recommended):** `mf2/prNN`, and PR 01 updates `AGENTS.md` and the guide to `mf<N>/pr<NN>`.
- **B:** `f2/prNN` as the documents say.

Effect: Step 1.1 and the branch names.

Answer: **A**

### Q18 — `404 NOT_FOUND` on `GET /v1/me` is still undocumented (Contract unclear, BC-09)

TRD section 11 lists BC-09 as "needed by F2". The backend TRD (0.3.25) still does not say when it happens.

- **A (recommended):** keep F1's behavior (route error page with the trace ID) and keep BC-09 open; F2 does not depend
  on it.
- **B:** treat it like a removed account and end the session.

Effect: none for A; B changes `SignedInGate` and needs a test.

Answer: **A**

---

## 9. Reports

Filled after each PR: what changed, the `npm run verify` table, follow-ups.

### PR 00 — verified

The interface and dates stay in English. Startup removes the old language setting. Sign-in sends no language preference. Chromium checks Persian and English text, including both lines of one message. All 149 unit and component tests and 31 browser tests passed. No follow-ups.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 0.9 |
| typecheck | passed | 1.5 |
| lint | passed | 3.8 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 2.4 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.7 |

### PR 01 — verified

Shared cache keys let the app remove one organization without disturbing another. ESLint checks that model code stays independent of React and browser globals. The storage inventory, error codes and TRD now cover the F2 decisions. BC-09 and BC-10 remain open for backend documentation.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 0.9 |
| typecheck | passed | 1.5 |
| lint | passed | 3.7 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 2.8 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.6 |

### PR 02 — verified

Forms can show English errors by code. Notices clear on sign-out and keep names isolated. A failed area can retry independently. Shared reports include only a fixed area, error name and optional API code and trace ID. No follow-ups.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.0 |
| typecheck | passed | 1.6 |
| lint | passed | 4.0 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 2.9 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.6 |

### PR 03 — verified

Organization and profile forms now share the server’s text rules. Updates include only changed fields. A repeated create with the same body keeps its key. Time zone choices include UTC and the current value. No follow-ups.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.0 |
| typecheck | passed | 1.6 |
| lint | passed | 4.0 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.4 |
| unit-tests | passed | 3.5 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.7 |

### PR 04 — verified

Organization lists now load one page at a time. Saves update cached details and flag affected lists for refresh. Writes retry all 500–599 responses up to three times. A busy key also retries on HTTP 409 for keyed POST requests. Reads keep their existing rules. No open issues.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.1 |
| typecheck | passed | 1.6 |
| lint | passed | 4.3 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 3.5 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.6 |

### PR 05 — verified

Reads and saves now share one access-loss handler. It leaves the affected organization before clearing its data and shows one notice for simultaneous failures. Local tests can inspect copies of cache keys. Staging and production reject that option. Step 7.1 will connect the saved organization ID.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.0 |
| typecheck | passed | 1.6 |
| lint | passed | 4.0 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 3.8 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.7 |

### PR 06 — verified

The browser tests can now simulate organization pages, saves, lost responses and access changes. The fake checks edit permissions and UUID keys, and rechecks access before replaying the original response. A temporary Chromium check confirmed that tests can inspect cache keys after startup. All F1 assertions remain in place. No open issues.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.3 |
| typecheck | passed | 1.6 |
| lint | passed | 4.3 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 3.8 |
| build | passed | 0.4 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.6 |

### PR 07 — verified

After sign-in the app opens the last accessible organization for this account, the first membership, or the picker. It stores only the two IDs after a successful load. F1 tests now check the destination and heading, including the exact privacy URL and return query. The shell follows in PR 08, creation in PR 09 and live sign-in tests in PR 12.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.0 |
| typecheck | passed | 1.6 |
| lint | passed | 4.3 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 3.9 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 4.9 |

### PR 08 — verified

The sidebar and main pane share the screen on desktop. Phones show one pane and a Back link. Keyboard focus follows navigation. Browser tests cover switching, Persian names and removal of only the affected cache after access loss. PR 10 replaces the temporary settings heading with the form.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.1 |
| typecheck | passed | 1.6 |
| lint | passed | 4.5 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 4.3 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 5.9 |

### PR 09 — verified

People can create an organization and correct errors beside each field. Retrying the same details reuses the request key so a lost reply cannot create a duplicate. No open follow-ups.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.4 |
| typecheck | passed | 1.9 |
| lint | passed | 5.1 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 4.8 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 7.3 |

### PR 10 — verified

Owners and Admins can save changed settings. Only Owners can change the short name. Members can read and copy all fields. Losing access during a save clears local organization data and opens the picker. No open follow-ups.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.1 |
| typecheck | passed | 1.8 |
| lint | passed | 5.1 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.4 |
| unit-tests | passed | 5.4 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 7.5 |

### PR 11 — verified

The sidebar opens a profile page where people can change names and time zone. Email links to the account page. Saves send only changed fields and the sidebar reflects the saved name. No open follow-ups.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.3 |
| typecheck | passed | 1.8 |
| lint | passed | 5.5 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 4.9 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 7.8 |

### PR 12 — verified

All 18 rows in section 7 passed. The 11 read-only integration tests passed against the local seeded backend and Keycloak. They cover sign-in, session refresh, organization visibility, access from a link and role permissions. The USR-05 test checks that two spellings of the same email address return the same Lalo user ID and email. It does not attempt to register a duplicate account. No open F2 follow-ups.

`npm run verify` passed.

| Step | Result | Seconds |
| --- | --- | ---: |
| format | passed | 1.3 |
| typecheck | passed | 2.3 |
| lint | passed | 6.1 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 6.4 |
| build | passed | 0.6 |
| bundle-size | passed | 0.0 |
| e2e | passed | 10.0 |

**Milestone done when:** every row of section 7 passes; `npm run verify` passes on the last PR;
`npm run test:integration` passes against a clean local stack (`make reset && make up && make run && make seed`);
the TRD and changelog reflect the answers; the guide's "At a glance" row for F2 says **Done**.
