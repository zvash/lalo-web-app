# Lalo web app — Technical Requirements Document (frontend TRD)

| Item | Value |
| --- | --- |
| Product | Lalo — messaging and collaboration service |
| Document | Technical Requirements Document for the web client, with frontend ADRs (FE-ADR-xxx) |
| Version | 0.9.1 (draft for review) |
| Date | 2026-12-25 |
| Change history | [TRD changelog](TRD-changelog.md) |
| Phase | Phase 1 — web client for the Phase 1 backend |
| Owner | Tech lead (Siavash) until a front-end lead is hired |
| Related documents | Backend `PRD-v3.md` (0.4.1), backend `TRD-v3.md` (0.3.33), `contracts/` (OpenAPI 3.1 and AsyncAPI 3.0 copies), [Phase 1 development guide](plans/Lalo_frontend_Phase_1_development_guide_v2.md), [local setup](Lalo_frontend_local_development_environment_setup.md), [AI Studio prompt](google-ui-studio-prompt.md) |

---

## How to read this document

- The backend PRD says **what** Lalo must do. The backend TRD says how the **server** does it. This
  document says how the **web app** does it.
- Requirement IDs such as `CHT-07` come from the PRD. Sections such as "backend TRD 10.5" point to
  `lalo-backend/docs/TRD-v3.md`.
- **Section 3** sets measurable targets (FQA-xx). **Sections 4–6** describe the architecture and the
  folder layout. **Section 7** is the core: authentication, cache and real-time sync. **Section 8** is
  the UI: layout, content direction, names, rich text and the virtualized timeline. **Section 9** is the coding-agent
  workflow and the verification loop. **Section 10** covers environments, security and handover.
- **Section 11** lists the changes that the backend and the platform must make for the web app, and
  **section 13** lists the decisions (FE-ADR-xxx).
- Milestone numbers (F0–F10, W1–W3) come from the
  [Phase 1 development guide](plans/Lalo_frontend_Phase_1_development_guide_v2.md).
- Versions are the current stable lines on 16 December 2026 (checked on the npm registry). Pin exact
  versions in `package.json`; Renovate proposes updates later.
- Simple English: short sentences, one idea per sentence. The future front-end team may include
  non-native speakers, like the product's users.

---

## 1. Purpose and scope

### 1.1 In scope

The browser client for everything that the Phase 1 backend offers:

| Area | PRD requirements | Web app milestone |
| --- | --- | --- |
| Sign-up, sign-in, sign-out, session end | ID-01…ID-05, ID-07, ID-08, ID-12 | F1 |
| Profile, organizations, organization switch | USR-01…USR-05, ORG-01, ORG-02 | F2 |
| Members, roles, remove, leave; invitations and the invitation link; usernames and nicknames | ORG-03…ORG-10, ORG-17…ORG-19 (except the username on create), ID-11, ID-13 (audit log in F9) | F3 |
| Direct messages: list, history, send, edit, delete, read state | CHT-01…CHT-15 | F4 |
| Real-time delivery and recovery | CHT-05, CHT-09, CHT-11, GRP-13, ID-11 | F5 |
| Groups | GRP-01…GRP-19 | F6 |
| Markdown formatting in the composer | CHT-04 | F7 |
| Member and message search | SRC-01…SRC-09 | F8 |
| Account lifecycle and admin screens; the optional username on "Create organization" (F3 Q18) | USR-06, USR-07, ID-13, ORG-13; ORG-01 and ORG-17 (username on create, PRD flow F1 step 7) | F9 |
| Hardening and handover | NFR-01…NFR-15 (client side) | F10 |

### 1.2 Out of scope (Phase 1)

- Mobile apps, push notifications, service workers and offline mode.
- Files, images, reactions, mentions, threads, typing and presence (PRD non-goals, CHT-17/18 are Could).
- Server-side rendering. A back-end-for-frontend (BFF) — see FE-ADR-002.
- Enterprise SSO screens (Phase 3).
- A translated UI and a right-to-left UI layout (backend PRD Q12). The UI is English and left to right. User
  content keeps full right-to-left and left-to-right support (section 8.4).
- Showing an `@username` typed in a message as the nickname (mentions, PRD Phase 2).

### 1.3 Backend status that this plan depends on

The web app follows the backend. On 25 December 2026 the backend has:

| Backend milestone | Content | Status | Web app impact |
| --- | --- | --- | --- |
| 6–10 | Profile, authorization, organizations, invitations, isolation | Done locally | F1–F3 can use the real API now |
| 11–12 | DMs over REST, list, read state, edit, delete | Done locally | F4 can use the real API now |
| 13 | Real-time delivery | Done locally (16 December 2026) | F5 **Done** (branch `mf5/agent`, 2026-12-21) |
| 14–15 | Groups and group events | Done locally (19 December 2026) | F6 **Done** (branch `mf6/agent`, 2026-12-22) |
| No backend change | Rich composer and message polish | Existing send and edit API | F7 **Done** (branch `mf7/agent`, 2026-12-22) |
| CO1 | English-only interface and membership names: `username` and `nickname` per membership, organization responses without profile names (backend TRD 0.3.26) | Done locally (19 December 2026) | F3 PR 00 synced this contract. The app shows usernames and nicknames (8.11) |
| CO2 | Contract updates for BC-09 through BC-12 (backend TRD 0.3.28) | Done locally (20 December 2026) | Synced OpenAPI from `co2/pr03` and regenerated the web app’s API types. |
| 16–17 | Search index, member and message search | Done on backend `main` (24 December 2026) | F8 **Done** (branch `mf8/agent`, 2026-12-25) |
| 18–21 | Operations, observability, lifecycle, product gate | Not started | F9 waits for USR-06/07 endpoints |

**Rule:** the web app never invents an endpoint or a field. When a needed contract is missing, the
milestone plan records an open question for the backend, and the code uses a mock that follows the
backend TRD text exactly.

---

## 2. System context

```mermaid
flowchart LR
    U[Person in a browser] -->|HTTPS| E[Edge Gateway<br/>Traefik]
    E -->|static files| W[Web app files<br/>index.html, assets, config.json]
    E -->|/v1/* REST + WebSocket| B[Lalo Backend]
    U -->|OIDC pages, token endpoint| K[Keycloak realm lalo]
    B -->|JWT validation| K
```

- The web app is static files: `index.html`, hashed JavaScript and CSS, and one runtime file
  `config.json` per environment (FE-ADR-008).
- The browser talks to three things only: the web app origin, the API (same origin, FE-ADR-009) and
  Keycloak. No CDN, no third-party script, no analytics service (PRD C1, NFR-11).
- The browser is an OIDC **public client** (`lalo-web`) with Authorization Code + PKCE (S256)
  (backend TRD 12.1, FE-ADR-002).

---

## 3. Quality attribute targets

Targets for the client. The server targets (NFR-01, NFR-02) are in the backend TRD. "Low-end
device" means: Chrome DevTools CPU throttling 4×, "Fast 4G" network, 4 GB RAM Android phone
class. Lab numbers come from Playwright performance checks in F10.

| ID | Quality | Target | Checked by |
| --- | --- | --- | --- |
| FQA-01 | Load size | Entry JavaScript ≤ 170 KiB gzip; each lazy chunk ≤ 170 KiB; all JavaScript ≤ 450 KiB; CSS ≤ 30 KiB | `npm run check:bundle` (every verify) |
| FQA-02 | Start time | Signed-in user sees the conversation list ≤ 2.5 s (LCP) on a low-end device, warm Keycloak session | F10 lab test |
| FQA-03 | Input | Typing in the composer never blocks a frame > 50 ms; INP ≤ 200 ms (p75 in the lab) | F10 lab test |
| FQA-04 | Timeline | A conversation of 10,000 messages scrolls at 60 fps on a desktop and ≥ 45 fps on a low-end device while the window loads pages (at most 600 messages in memory, 7.4); < 80 rows in the DOM; a prepend keeps the reading position within 2 px | e2e (row count, overlap, position; F4 Q19), F10 lab test |
| FQA-05 | Memory | JS heap ≤ 150 MB after 1 hour, 20 conversations opened, 2,000 pushed messages | F10 lab test (Chromium) |
| FQA-06 | Real-time render | A pushed message is on screen ≤ 100 ms after the frame arrives (client part of NFR-02) | F5 measured in the page with `performance.now()` |
| FQA-07 | Recovery | After close code 1012: connected again and reconciled ≤ `reconnectAfterMs` + 3 s | F5 e2e |
| FQA-08 | Correctness | A message is never shown twice, never lost, never out of `seq` order, after retries, reconnects and duplicate events | F4/F5 unit + e2e tests |
| FQA-09 | Accessibility | WCAG 2.2 AA. Zero axe violations on every covered screen and state, with left-to-right and right-to-left content; keyboard-only flows work | every e2e test, F10 manual audit |
| FQA-10 | Security | OWASP ASVS L2 client controls; CSP without `unsafe-inline` or `unsafe-eval`; one HTML sink (`SafeHtml`) | lint, e2e CSP check, F10 review |
| FQA-11 | Browsers | Last 2 versions of Chrome, Edge, Firefox, Safari (macOS, iOS), Firefox ESR; Samsung Internet current | Playwright matrix (nightly), F10 |
| FQA-12 | Developer onboarding | Clone → running design preview ≤ 15 min; → signed in against the local backend ≤ 30 min (after the backend runs) | local setup guide |
| FQA-13 | Verification time | `npm run verify` ≤ 5 min on a laptop | measured in each PR report |

---

## 4. Architecture overview

### 4.1 Style

One React single-page application (FE-ADR-001), built by Vite into static files. Code is grouped by
**feature** (vertical slices), with a small **shared** layer below and an **app** layer on top.

```mermaid
flowchart TB
    subgraph APP["app/ — boot, router, providers, route pages, error boundaries"]
    end
    subgraph FEAT["features/ — auth, organizations, members, invitations, conversations, timeline, composer, realtime, groups, search, preferences"]
    end
    subgraph SHARED["shared/ — api client, config, content (Markdown + SafeHtml), i18n, lib (ids, seq, backoff, storage, datetime), ui primitives"]
    end
    APP --> FEAT --> SHARED
    APP --> SHARED
```

### 4.2 Runtime building blocks

```mermaid
flowchart LR
    subgraph Browser tab
        AS[AuthSession<br/>tokens, refresh, Web Lock] --> API[API client<br/>openapi-fetch + middleware]
        API --> QC[(TanStack Query cache)]
        RT[RealtimeClient<br/>ticket, WebSocket, backoff] --> DISP[Event dispatcher<br/>validate, dedupe, buffer]
        DISP -->|pure reducers| QC
        RT -->|ticket POST| API
        QC --> UI[React UI<br/>hooks with select]
        UI -->|mutations| API
        AS -. storage event .- OT[(Other tabs)]
    end
```

| Block | Lives | Owns | Talks to |
| --- | --- | --- | --- |
| AuthSession | `features/auth` (plain TypeScript, outside React) | token set, refresh schedule, cross-tab lock, session end | Keycloak, storage, API client (as token source) |
| API client | `shared/api` | typed REST calls, auth header, 401 retry, Problem Details → `ApiError` | backend `/v1` |
| Query cache | TanStack Query `QueryClient` | **all** server data | API client (queries, mutations), reducers |
| RealtimeClient | `features/realtime` (plain TypeScript) | connection state machine, tickets, reconnect, liveness | API client (ticket), WebSocket |
| Event dispatcher | `features/realtime` | parse, validate, dedupe, buffer, route events | reducers in `features/*/model` |
| UI | `app`, `features/*/ui` | rendering, local UI state, URL state | hooks only |

### 4.3 Boot sequence

1. **Capture the invitation fragment** (first import of `main.tsx`, section 10.5). Without a fragment, remove a pending
   invitation token that is older than 30 minutes (F3 Q5: local storage outlives the tab).
   Then capture the URL on `/callback` in memory and call `replaceState` immediately.
2. **Start i18n** with the English catalog. `index.html` sets `<html lang="en" dir="ltr">` (section 8.10).
3. **Load `/config.json`** and validate it; on failure show a static error screen (section 10.2).
4. **Restore the auth session** (F1): handle `/callback`; read the shared token set; refresh if needed.
5. **Render** the router. Signed out → start page. Signed in → `GET /v1/me` (creates the profile on
   first use, backend TRD 8.1), then the app shell.
6. **Start the RealtimeClient** after `GET /v1/me` succeeds (F5).

---

## 5. Technology stack

| Concern | Choice | Version (16 Dec 2026) | License | Why | FE-ADR |
| --- | --- | --- | --- | --- | --- |
| Language | TypeScript, strict | 5.9 | Apache-2.0 | Types catch contract drift. 5.9, not 6/7: typescript-eslint and openapi-typescript do not support 6.1+/7 yet. Move to TS 7 (native, faster) when they do. | 001 |
| UI | React | 19.3 | MIT | Largest hiring pool; mature ecosystem | 001 |
| Build | Vite (Rolldown) + `@vitejs/plugin-react` | 8.4 / 6.3 | MIT | Fast dev server, small builds, no framework lock-in | 001 |
| Routing | React Router, data mode | 8.5 | MIT | Familiar to most React developers; lazy routes; error elements | 011 |
| Server state | TanStack Query | 5.108 | MIT | Cache, dedupe, retries, invalidation, devtools | 003 |
| Lists | TanStack Virtual | 3.15 | MIT | Dynamic row heights, end anchoring for chat (`anchorTo: 'end'`, `followOnAppend`) | 003 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | 4.3 | MIT | CSS-first tokens, logical utilities | 007 |
| Composer | Lexical (extension API) | 0.54 | MIT | Accessible contenteditable, IME support, per-paragraph `dir="auto"` | 006 |
| Markdown | markdown-it (`html: false`) | 15.1 | MIT | Fast, configurable subset | 005 |
| Sanitizer | DOMPurify | 3.5 | MPL-2.0 OR Apache-2.0 (we use Apache-2.0) | Proven XSS sanitizer | 005 |
| OIDC | oidc-client-ts | 3.5 (added in F1) | Apache-2.0 | Standard PKCE code flow, refresh grant, end session | 002 |
| API types | openapi-typescript + openapi-fetch | 7.13 / 0.17 | MIT | Types generated from `contracts/openapi.json`; tiny runtime | 012 |
| Runtime checks | zod (`zod/mini`) | 4.6 | MIT | Validates config and WebSocket events; small bundle | 015 |
| IDs | uuid (`v7`) | 14.0 | MIT | UUIDv7 for `clientMessageId` and `Idempotency-Key` | — |
| i18n | i18next + react-i18next | 27.2 / 18.0 | MIT | Plurals, interpolation, typed keys | 014 |
| Unit and component tests | Vitest + jsdom + Testing Library | 5.1 / 31.3 / 16.3 | MIT | Same transform pipeline as Vite | 013 |
| End-to-end tests | Playwright + `@axe-core/playwright` | 1.66 / 4.14 | Apache-2.0 / MPL-2.0 | Real browsers; `routeWebSocket`, `clock`, network routing, axe | 013 |
| Lint and format | ESLint 9 (flat) + typescript-eslint + react-hooks + jsx-a11y; Prettier + Tailwind plugin | 9.39 / 8.76 / 3.10 | MIT | Guardrails as code (section 9.2) | — |

ESLint 9, not 10: `eslint-plugin-jsx-a11y` does not support ESLint 10 yet.

---

F7 Q17. Direct Lexical packages at 0.54.0 include lexical and @lexical/{a11y,clipboard,code-core,extension,history,link,markdown,react,rich-text}.

## 6. Module and folder layout

### 6.1 Folders

```text
lalo-web-app/
  AGENTS.md, CLAUDE.md          rules for coding agents (section 9.2)
  index.html                    no inline scripts (CSP)
  public/config.json            runtime configuration for local development (section 10.2)
  config/                       security headers, license policy, bundle budget
  contracts/                    copies of backend api/openapi.json and api/realtime/**
  docs/                         this TRD, changelog, guides, docs/plans/f<N>_prs.md
  e2e/                          Playwright tests; e2e/support/ fixtures (t(), axe, CSP guard)
  scripts/                      verify, license check, logical-CSS check (check:rtl), bundle check, contract sync
  src/
    main.tsx                    boot sequence (4.3)
    app/                        router, providers, route pages, error boundaries, boot/
    features/
      auth/                     F1: AuthSession, token store, refresh coordinator, /callback
      organizations/            F2: org list, switcher, create, settings
      profile/                  F2: own profile
      members/                  F3: member list, roles, remove, leave
      invitations/              F3: manage invitations, /invite flow
      conversations/            F4: conversation list model, DM open, read state
      timeline/                 F4: timeline window model, virtualized Timeline UI and F6 system rows
      composer/                 Lexical composer with editor/ for non-React code
      realtime/                 F5: transport/, model/, api/, ui/. app/realtime/ loads it on first start
      groups/                   F6: create, members, add/remove/leave/rename
      search/                   F8: message search page: form, results, query words, snippets
      admin/                    F9: audit log, account deletion, data export
    shared/
      api/                      client, Problem Details, models, retry policy, query keys, generated/,
                                the people entry and the page helper (F3, 7.4, 8.11), the search gate and
                                the cleanup of search hits (F8)
      config/                   runtime config schema, loader, provider
      content/                  Markdown grammar, reader, writer → SafeHtml (the only HTML sink)
      i18n/                     i18next setup, locales/en.json (the only catalog)
      lib/                      ids, seq, backoff, storage, datetime, text, username rule (F3),
                                message text rule, instants, page attention (F4), draft store (F7),
                                calendar days (F8)
      ui/                       design-system primitives (Button, Dialog, Avatar, ...), RenderProbe
                                (test-only render counter, F4)
    mocks/                      sample data for /dev/preview and tests
    styles/app.css              Tailwind v4 entry and tokens
    test/setup.ts               Vitest setup
```

### 6.2 Dependency rules (checked by ESLint on every run)

| Rule | Why | How it is enforced |
| --- | --- | --- |
| A feature is imported only through its `index.ts` | Each feature has a small public API; internals can change | `no-restricted-imports` on `@/features/*/*` |
| `shared/` never imports `features/`, `app/` or `mocks/` | Shared code stays generic and reusable | `no-restricted-imports` in `src/shared/**` |
| No `../../` imports | Paths show the layer (`@/shared/...`) | `no-restricted-imports` |
| `model/` is pure TypeScript | Test logic without a DOM or React | ESLint blocks imports of `react`, `react-dom`, `react-router`, `react-i18next`, `@tanstack/react-*` and globals `window`, `document`, `navigator`, `location` in `src/features/*/model/**`, including tests |
| Only `features/realtime/transport/` opens a WebSocket | One owner for connection state | `no-restricted-syntax` |
| Only `shared/api/` calls `fetch` | One place for auth, retries, errors | `no-restricted-globals` |
| Only `shared/lib/storage.ts` touches Web Storage | Storage inventory stays complete (10.7) | `no-restricted-globals` / `-properties` |
| Only `shared/content/SafeHtml.tsx` writes HTML | One audited XSS sink (10.6) | `no-restricted-syntax` |
| Feature imports go one way: `members` and `invitations` may import `organizations` (`can()`, `orgQuery`), never the reverse. Code that several features need for the cache (the people entry, the page helper) lives in `shared/api` (F3 Q8) | No cycles between features | Review; import through `index.ts` only (first row) |
| Chat features import one way (F4 Q20, F5 Q13): groups, composer and realtime never import one another. Only app imports groups and supplies groupAction and actions slots (F6 Q1). Each follows `groups, composer or realtime → timeline → conversations → members → organizations`. The member list gets the "Message" action as a callback from its page. `prepareMessageText` lives in `shared/lib` | No cycles; each cache writer has one owner | Review; import through `index.ts` only (first row) |
| Message search imports one way (F8): `search → conversations → members → organizations`. Only app imports search, through a lazy route. People search lives in `members`, because the sidebar, the "From" filter and the group picker use it | Groups may not import a feature above it; the search page stays out of the first page load | Review; import through `index.ts` only (first row) |

### 6.3 Anatomy of a feature

```text
features/conversations/
  index.ts                  public API: hooks, components, types
  model/                    pure TS: types, reducers (apply events), selectors, key helpers
    conversation-list.ts
    conversation-list.test.ts
  api/                      TanStack Query: queryOptions(), mutations; calls shared/api client
    queries.ts
  ui/                       React components; read data only through hooks
    ConversationList.tsx
    ConversationList.test.tsx
```

F7 Q16. An optional folder can hold code for a library, such as composer/editor/ for Lexical.

### 6.4 Naming

- Files: `kebab-case.ts` for modules, `PascalCase.tsx` for components. Tests sit next to the file:
  `*.test.ts(x)`.
- Hooks: `useXxx`. Query option factories: `xxxQuery(...)`. Mutations: `useXxxMutation()`.
- Test names start with the requirement ID when there is one: `CHT-07: ...`, `FQA-08: ...`.

---

## 7. State, cache and real-time sync

This section answers one question: how do authentication, the TanStack Query cache and the WebSocket
consumer fit together, so that the screen is always correct after retries, reconnects, deploys and
membership changes?

### 7.1 Who owns which state

| State | Owner | Lives in | Notes |
| --- | --- | --- | --- |
| Tokens and session | `AuthSession` (F1) | `localStorage` key `lalo.auth.v1` (shared by tabs) + memory | Only the auth feature reads it (7.2) |
| Server data (profile, orgs, members, conversations, messages, search) | TanStack Query | memory only | **The only copy.** Never copied into `useState` or context |
| Pending sends (not yet confirmed) | Send pipeline (F4) | TanStack mutation state + timeline `pending` list | Lost on reload in Phase 1; `beforeunload` warns while a timeline holds a pending or failed item (F4 Q11). The LRU never evicts such a timeline (7.4) |
| Connection state | `RealtimeClient` (F5) | nine phases (7.8.2), UI reads six statuses from it with `useSyncExternalStore` | `idle`, `connecting`, `live`, `reconnecting`, `offline`, `stopped` |
| URL state | React Router | address bar | current org, conversation, `?seq=`, search query, list status filters (`?status=`, F3) |
| UI state | components | `useState` | open dialogs, input values, scroll position |
| Drafts | shared/lib (F7 Q9) | memory, per organization and conversation | Never persisted except during a forced re-sign-in (7.2.5) |
| Notices | `shared/lib/notifications` | memory | Clear at sign-out |
| Remembered organization | `features/organizations` | `lalo.ui.lastOrg.v1` | See 10.7 |
| Pending invitation token | `app/boot` (capture), the `/invite` page (read, clear), sign-out (clear) | `localStorage` key `lalo.invite.pending`, at most 30 minutes | See 10.5 and 10.7 (F3 Q5) |

### 7.2 Authentication: Keycloak OIDC with PKCE

#### 7.2.1 Facts from the backend

| Fact | Value | Source |
| --- | --- | --- |
| Client | `lalo-web`, public, Authorization Code + PKCE `S256`, no implicit, no password grant | backend TRD 12.1, realm file |
| Access token | 5 minutes (`accessTokenLifespan: 300`), audience `lalo-api` | backend TRD 12.1 |
| Refresh token | **Rotated on every use** (`revokeRefreshToken: true`, `refreshTokenMaxReuse: 0`). Reuse is a replay and is rejected | backend TRD 12.1 |
| Session | 7 days idle, 30 days maximum, no Remember Me, no `offline_access` | PRD ID-03, Q6 |
| Clock skew on the server | 30 s | backend TRD 12.2 |
| Local issuer | `http://localhost:8180/realms/lalo` (never `127.0.0.1`) | backend TRD 14.7 |
| Local redirect | `http://127.0.0.1:3000/callback` | realm file |
| Local web origin | `http://127.0.0.1:3000` | BC-01 |
| Local logout redirect | `http://127.0.0.1:3000/signed-out` | BC-01 |

#### 7.2.2 The multi-tab problem

Refresh tokens rotate. If two tabs hold the **same** refresh token and both refresh, Keycloak accepts
the first request and rejects the second as a replay. Depending on the realm settings, it can also end
the whole session. Two tabs can also not keep **separate** refresh chains, because Keycloak tracks the
current refresh token per client session, not per tab. So:

1. All tabs share **one** token set, in one place that every tab reads at the moment it needs it.
2. At most **one** refresh runs at a time **across all tabs** of the browser profile.
3. A tab that wakes up after being frozen must re-read the shared token set before it refreshes.

#### 7.2.3 Design (FE-ADR-002)

- **Library:** Use `oidc-client-ts` `OidcClient` for discovery, PKCE S256, state, code exchange,
  refresh and the end-session endpoint. Requests time out after 10 s. `UserManager` adds independent timers.
- **Shared token set:** `AuthSession` owns timers, events and `lalo.auth.v1`. Read it at use and
  watch storage events. Use `shared/lib/storage` for this key and its prefix store for `oidc.*`.
- **Cross-tab single flight:** every refresh runs inside
  `navigator.locks.request('lalo:auth:refresh', { mode: 'exclusive' }, ...)` (Web Locks API: Chrome 69,
  Firefox 96, Safari 15.4). Inside the lock the tab **re-reads** the token set. If another tab already
  refreshed, use the new set. Wait at most 30 s for the lock. On `invalid_grant`, read again.
  End the session only if the stored refresh token still matches the failed token.
- **In-tab single flight:** concurrent callers of `getAccessToken()` in one tab share one promise.
- **Schedule:** Refresh 60–70 s before expiry (60 s plus random jitter of 0–10 s, or 230–240 s
  after issue for a 300 s token). Background timers can run late. Check for ≤60 s remaining
  before every request and on `visibilitychange` and `online`.
- **Expiry time:** compute it from `expires_in` at the time the response arrives (`oidc-client-ts`
  stores `expires_at`), not from the JWT `exp` against the local clock. A wrong local clock then does not
  matter.
- **401 from the API:** the API middleware forces one refresh (single flight) and retries the request
  **once**. A second 401 ends the session.

```mermaid
sequenceDiagram
    participant A as Tab A
    participant B as Tab B
    participant L as Web Lock "lalo:auth:refresh"
    participant S as localStorage lalo.auth.v1
    participant K as Keycloak
    A->>L: request lock
    B->>L: request lock (waits)
    L-->>A: granted
    A->>S: read token set (60 s left)
    A->>K: refresh_token grant (RT1)
    K-->>A: AT2, RT2
    A->>S: write AT2, RT2 (storage event to B)
    A->>L: release
    L-->>B: granted
    B->>S: read token set: AT2 has 290 s left
    B->>L: release (no Keycloak call)
```

#### 7.2.4 Flows

| Flow | Steps |
| --- | --- |
| Sign in | Save the local path as `returnTo`. Send `response_mode=fragment`. Keycloak pages are English, so no `ui_locales`. After the boot guard cleans the URL, the callback loader exchanges the code once and replaces the path with `returnTo`. |
| Sign up | Send `prompt=create` to open registration. Check this in F1 integration. |
| First API call | `GET /v1/me`. The backend creates the profile on first use (backend TRD 8.1). Handle `403 EMAIL_NOT_VERIFIED` and `409 PROFILE_EMAIL_CONFLICT` with dedicated screens. |
| Sign out | Stop real-time, clear queries and remove `lalo.auth.v1`, `oidc.*`, the pending invitation token (`lalo.invite.pending`, F3 Q5) and session records. POST a hidden form to Keycloak's end-session endpoint with `id_token_hint`, `client_id` and `post_logout_redirect_uri` pointing to `/signed-out`. No token in URLs. Other tabs see the removal and show “Your session ended. Sign in again.” |
| Open a new tab | Read the shared token set. Valid → render at once. Missing → start page with "Sign in". |
| Reload with an expired access token | Refresh inside the lock before the first API call. |

#### 7.2.5 Session end

The session ends when Keycloak rejects a refresh with `invalid_grant`, when the API returns a second
401, when the WebSocket closes with `4001 SESSION_REVOKED`, or when another tab signs out. Causes: 7
days idle, the 30-day maximum, sign-out in another tab or device, password change, account disabled
by an operator (ID-12), or a detected replay.

Read the open new-message draft before teardown. Teardown clears drafts on sign-out, session end or user change. Reload loses drafts. The callback loader restores the saved draft for the same user only (F7 Q9). Then follow these steps.

1. Stop the RealtimeClient (no reconnect).
2. Cancel queries, clear the query cache (no data of the old session stays in memory).
3. Remove `lalo.auth.v1` (all tabs follow).
4. Save `lalo.reauth.v1` in session storage for 10 minutes with `sub`, `returnTo` and the open draft
   `{ orgId, conversationId, text }`. Restore only for the same user. Otherwise delete it.
5. Show "Your session ended. Sign in again." with a button. No automatic redirect loop.

If storage changes to another user (`sub`), run steps 1–2 and remount the signed-in screens
with `key={userId}`. Load `GET /v1/me` for the new user.

#### 7.2.6 Why not a BFF now

Backend TRD 0.3.19 §12.1 now points to FE-ADR-002 (BC-06 complete). We propose a **public client in
Phase 1**, because a BFF adds a server component to build, run and secure (backend principle P1), and the
main risk (XSS) is controlled by CSP, one HTML sink and DOMPurify. The design keeps the BFF option open:
only `features/auth` and the API middleware know about tokens. Moving to a BFF later changes those two
places (cookies instead of bearer tokens) and the WebSocket ticket request. **Security must approve
this decision (FQ-06)**.

### 7.3 API client

- **Types:** `npm run api:generate` turns `contracts/openapi.json` into
  `src/shared/api/generated/lalo-api.d.ts` (path-based types; the backend `operationId`s are not stable
  before backend milestone 21, so we do not use them). `npm run verify` fails if the file is stale.
- **Strict models:** the backend OpenAPI has no `required` lists yet, so every response field is
  optional in the generated types. `shared/api/models.ts` makes always-present fields required, model by
  model (`Message`, `Conversation`, ...). Remove it when the backend fixes FQ-03.
- **Client:** one `openapi-fetch` client (`createApiClient`). Middleware order: (1) bearer token from
  `AuthSession` (never on `GET /v1/invitations/{token}`), (2) on 401: refresh once and retry once, (3)
  timeout 20 s (`AbortSignal.timeout`).
- **Errors:** `unwrap()` returns data or throws `ApiError` with `status`, `code`, `traceId`,
  `fieldErrors`, `retryAfterMs`. Status 0 = network error. UI code decides by `code` (backend TRD 9.5)
  and shows translated text (`errors.<CODE>` keys), never the server `title`.
- **Base URL:** `apiBaseUrl` from `config.json`; `/` means same origin (FE-ADR-009).
- **Never log** request URLs that contain tokens (`/v1/invitations/{token}`), request bodies or response
  bodies.

**Retry rules**

| Request | Automatic retry | Notes |
| --- | --- | --- |
| GET | Network error, 408, 429, 5xx: up to 3 times, jittered backoff, at least `Retry-After` | `shouldRetryQuery` / `queryRetryDelay` |
| POST message (`/messages`) | Network error, timeout, 408, 429, 5xx: up to 5 attempts (backoff 1, 2, 4, 8 s plus up to 0.5 s jitter, at least `Retry-After`), **same `clientMessageId`** | the database deduplicates (CHT-07). Sends are the only user action that retries 429 automatically (F4 Q7): the person meant to send, and a repeat is safe |
| F4: load older, load newer, jump, "Jump to latest", the list's "Show more" (mutations that read, 7.4) | Same as GET | They write into an existing entry through a reducer (F4 Q16) |
| PATCH /v1/me or /v1/orgs/{orgId} | Retry network errors, timeouts, 408 and 5xx up to three times | Setting the same fields again has the same effect |
| F3: PATCH `…/members/me`, PATCH and DELETE `…/members/{userId}`, DELETE `…/invitations/{id}`, POST `/v1/invitations/{token}/accept` | Same as PATCH (`shouldRetryIdempotentWrite`) | A repeat has the same effect: an unchanged name or role is a no-op, a repeated revoke is a 204, a repeated accept by the same account returns the same 200. After a lost 204, `404 MEMBER_NOT_FOUND` on a removal counts as "already removed" (F3 Q2). |
| F3: POST `…/invitations`, POST `…/invitations/{id}/resend` | Same as the `Idempotency-Key` row below | One key per action. A resend after a success gets a new key, or the server would replay the old answer without a new email. |
| F3: POST `/v1/orgs/{orgId}/leave` | Never | Not idempotent: a repeat after a lost success gives `403 NOT_A_MEMBER`, which the access-loss handler turns into the picker. |
| POST with `Idempotency-Key` | Same as PATCH plus `409 IDEMPOTENCY_KEY_IN_USE`. Wait at least `Retry-After`. Never retry 429 automatically. | Use one key per action. Manual retries reuse it for the same body. A changed body gets a new key. |
| PATCH message (edit), DELETE message, PUT read | Network error, 5xx: up to 3 | naturally idempotent (backend TRD 8.3) |
| `POST /groups`, `POST /{id}/members` | network, 408, 5xx, `409 IDEMPOTENCY_KEY_IN_USE` (≥ `Retry-After`), up to 3 | one key per action; never 429 automatically |
| `DELETE /{id}/members/{userId}` | network, 408, 5xx, up to 3 | `404 NOT_A_GROUP_MEMBER` means "already removed" |
| `POST /{id}/leave` | never | a manual retry that gets `404 CONVERSATION_NOT_FOUND` means "already left" |
| `PATCH /{id}` (rename) | network, 408, 5xx, up to 3 | the same name twice is a no-op |
| `GET /{id}/members` | the GET rule | — |
| POST DM open (`/direct`) | Network error, 5xx: up to 3 | get-or-create, safe to repeat |
| POST realtime ticket | Never by the API layer | the RealtimeClient decides (7.8) |
| Any 4xx except 408/409-in-use/429 | Never | show the error |
| 429 on any request | Reads wait for `Retry-After` | Show the error for user actions, except message sends (row above) |
| F8: member and message search | Same as GET, behind **one gate** | Both share 30 requests a minute. A 429 on either closes the gate for `Retry-After`; no search starts meanwhile, then the newest search of each box runs by itself (F8 Q9). A request that was already past the gate can still go out. The gate belongs to one tab. A replaced search is aborted, also while it waits. Sign-out opens the gate |

F8 Q8. Member search starts from 2 characters, 250 ms after the last key. Message search starts only with Enter, "Search"
or a new sort order, never while typing.

### 7.4 Query keys and cache rules

All keys come from one factory, `src/shared/api/query-keys.ts` (F2). Every organization key starts
with `['org', orgId]`, so `queryClient.removeQueries({ queryKey: ['org', orgId] })` removes all data of
an organization in one call (membership loss, 7.9).

| Key | Data | staleTime | Updated by |
| --- | --- | --- | --- |
| `['me']` | profile + memberships | 60 s | REST; `membership.removed`; `session.ready` |
| `['orgs']` | my organizations (cursor pages) | 60 s | REST; membership events |
| `['org', orgId]` | organization detail with my role | 60 s | REST |
| `['org', orgId, 'members', filter]` | member pages | 30 s | REST; a role change writes the returned member into every loaded page; every filter is invalidated after a removal and after `403 FORBIDDEN` |
| `['org', orgId, 'people']` | names by user ID: `username`, `nickname`, status (F3, 8.11) | ∞ (kept fresh by responses; never fetched) | every response that names people: member pages, own names, a role change, organization detail (my names), history `people`, group members, DM `otherUser` |
| `['org', orgId, 'invitations', filter]` | invitation pages (Owner/Admin) | 30 s | REST; a resend writes the returned invitation into every loaded page; every filter is invalidated after invite and revoke |
| `['org', orgId, 'conversations']` | **conversation list state** (7.5), both kinds (F4 Q1) | ∞ (kept fresh by events) | REST page 1 (the `queryFn` reconciles into the cached state); "Show more"; every conversation response (DM open, detail, `PUT /read`); send, edit and delete answers; reducers |
| `['org', orgId, 'conversation', id]` | conversation detail | 30 s | REST; reducers |
| `['org', orgId, 'conversation', id, 'timeline']` | **timeline window** (7.6) | ∞; `gcTime` ∞, at most 20 entries (LRU, below); `refetchOnMount: 'always'` (F4 Q3, Q8) | REST newest page (the `queryFn` merges it into a cached window); history operations; send pipeline; edit and delete; gap fill |
| `['org', orgId, 'conversation', id, 'members']` | group members (F6) | 30 s | REST pages of 100 in server order (F6 Q21). Changes and group events invalidate the list and active views reload |
| `['org', orgId, 'search', 'members', q]` | member search (F8), one page of 10 | 30 s | REST; invalidated when a member is removed |
| `['org', orgId, 'search', 'messages', params]` | message search pages (F8); `params` is the whole request | 30 s (F8 Q10) | REST; the conversation exit removes hits (7.9) |
| `['org', orgId, 'audit-log']` | audit pages (F9) | 30 s | REST |
| `['invitation-preview']` | public preview; **the token is never part of the key** | 0, `gcTime: 0` | REST |

**Rules**

- `refetchOnWindowFocus: false` globally. Freshness comes from real-time events and from the
  reconciliation after every `session.ready` (7.8). Turning it on causes request storms when people switch
  tabs.
- Read-mostly lists (members, invitations, audit log, org list) use `useInfiniteQuery` with `nextCursor`.
- Lists that real-time events change (conversation list, timeline) are **one cache entry each** with an
  explicit state object, changed only through pure reducers in `features/*/model/` via
  `queryClient.setQueryData`. Infinite-query pages are hard to re-sort, gap-fill and trim; an explicit
  window is easier to test (FE-ADR-003).
- Components read with `select` so they re-render only when their slice changes.
- **Memory bounds:** `gcTime` 5 minutes, except timelines: they use `gcTime: Infinity`, and a query-cache
  subscriber keeps at most 20 timeline entries. It removes the least recently used one that no screen uses and that
  holds no pending or failed send (F4 Q8). At most 600 messages per timeline window (trim the side far from the
  reader). No persistence to disk in Phase 1 (privacy, simplicity).
- **F6 Q10.** Mutation keys (group actions): `['org', o, 'conversations', 'group']` (create); `['org', o, 'conversation', id, 'members',
'add' | 'remove']`; `['org', o, 'conversation', id, 'rename']`; `['org', o, 'groups', 'leave']`. The three keys with the
conversation at index 3 make a `404 CONVERSATION_NOT_FOUND` run the conversation exit (TRD 7.9). Leave's key does not,
on purpose (Q10). A repeated leave after a lost response treats a missing conversation as a successful exit.
- **F4 mutation keys and scopes.** `['org', orgId, 'conversations', 'more' | 'direct']`;
  `['org', orgId, 'conversation', id, 'history' | 'send' | 'edit' | 'delete' | 'read']`. Every conversation key has
  the conversation ID at index 3, so the conversation exit (7.9) finds it. Scopes: `conversations:<orgId>` ("Show
  more"), `history:<id>`, `send:<id>`, `change:<id>` (edit and delete), `read:<id>`.
- **Reads that write into an entry run as mutations (F4 Q16).** Load older, load newer, jump to `seq`, "Jump to
  latest" and the list's "Show more" read REST and write the window or the list through a reducer. As mutations they
  get the GET retry rule (7.3), the global error handlers (7.9) and, through the scope, one operation at a time per
  conversation. An effect may start them (the jump when `?seq=` changes, the edge loads when the rendered range nears
  an edge); no server data goes into component state.
- **Read after the last `await`.** A `queryFn` or `mutationFn` that merges into a cached entry reads that entry with
  `getQueryData` after its last `await` and returns or writes synchronously, or it uses the updater form of
  `setQueryData`. Reducers return their input when nothing changed and copy only the path to a change.
- Use `mutationKeys` for organization changes. Their keys start with `['org', orgId]`.
  `queryKeys.org(orgId)` identifies both the detail and the prefix. Use `exact: true` for the detail alone.
  F3 adds `['org', orgId, 'names' | 'role' | 'member' | 'leave' | 'invitations', …]` keys. Accept is
  `['invitation', 'accept']`: the person is not a member yet, and no key ever holds the invitation token.
- **The people entry (F3, 8.11)** is never fetched: its `queryFn` returns the cached value, so an invalidation of the
  `['org', orgId]` prefix keeps every name. Each response that names people merges into it, the response that
  arrives last wins, and unchanged people keep their object (8.7). Rows read one person with `select`.
- `queryKeys.membersAll(orgId)` and `invitationsAll(orgId)` are the prefixes of every filter of a list.
- **Search (F8).** Both searches merge the names they get into the people entry; an email never goes there. Old rows
  stay as a placeholder: in member search only while the person refines the same text, in message search within the
  same organization, marked as "Searching…". "Search" pressed again always asks the server. When asking again fails, the old hits hide (F8 D-22). The name of a hit’s
  conversation comes from the conversation list, else from one read of its detail (F8 Q5).
- F3 writes have no optimistic updates (F3 Q15). A write either puts the server's answer into the cache (role change,
  resend, own names) or invalidates (remove, revoke, invite). Screens show a pending state meanwhile.

### 7.5 Conversation list model

```ts
interface ConversationListState {
  readonly items: readonly Conversation[]; // sorted: lastMessageAt DESC NULLS LAST, id DESC
  readonly nextCursor: string | null;
  readonly pages: number; // pages loaded; a reconcile keeps the cursor of page 2 and later (F4)
  readonly loadedAt: number;
}
```

| Operation | Rule |
| --- | --- |
| Load page 1 / load more | `GET /conversations?limit=50&cursor=` without `kind` (F4 Q1); merge by `id`; sort; keep `nextCursor` of the last page; `pages + 1`. "Show more" is a button (F4 Q22) |
| `upsert(conversation)` | Replace by `id` when the incoming data is newer (`lastSeq`, `lastReadSeq` by maximum); re-sort |
| `applyMessageCreated(convId, message, meId)` | `lastSeq = max`, `lastMessageAt = message.createdAt`, `lastMessage` = preview; if sender is me: `lastReadSeq = max(lastReadSeq, seq)`; `unreadCount = lastSeq − lastReadSeq`; move to top. Unknown conversation → fetch its detail, then upsert |
| `applyMessageUpdated/Deleted` | Update `lastMessage` only when its `id` matches and the version is newer |
| `applyRead(convId, lastReadSeq)` | `lastReadSeq = max`; recompute `unreadCount` |
| `remove(convId)` | On `CONVERSATION_NOT_FOUND`, `conversation.left` (F5), membership loss |
| Reconcile | Fetch page 1, merge by id; drop items that page 1 says are gone only if they would be in page 1's range (anywhere when page 1 has no `nextCursor`); keep `nextCursor` when more than one page is loaded, else take page 1's. The list `queryFn` is this reconcile, so a refetch keeps loaded pages |

Pages are live (backend TRD 9.2): a new message can move a conversation above the cursor. That is why
merge is by `id` and reconcile always starts from page 1.

The sort compares `lastMessageAt` as text with the fraction padded to nine digits, because the backend sends
microseconds and `Date.parse` keeps only milliseconds. Equal times fall back to `id DESC`. The entry holds both kinds.
Groups come before Direct messages. Sort each section separately, use one Show more button and follow that order with Alt+↑/↓. My own SYSTEM change advances my read position. Use a short preview per SYSTEM type without names. Show other messages without a sender prefix (F6 Q12, Q15, Q16, Q24). The sidebar item shows the peer by
TRD 8.11, a one-line plain-text preview ("You:" before my own message, "(edited)", "This message was deleted.", "No
messages yet") and an unread badge ("99+" above 99) (F4 Q22).

### 7.6 Timeline window model

One cached window per open conversation:

```ts
interface TimelineWindow {
  readonly messages: readonly Message[];      // confirmed, sorted by seq ASC, unique by id
  readonly hasOlder: boolean;                 // more history before messages[0]
  readonly hasNewer: boolean;                 // false = the window touches the live end
  readonly pending: readonly PendingMessage[]; // my unconfirmed sends, in send order
  readonly highestSeq: Seq;                   // highest seq the client has seen for this conversation
}
interface PendingMessage {
  readonly clientMessageId: ClientMessageId;
  readonly text: string;
  readonly createdAt: string;                 // local time, for display only
  readonly state: 'sending' | 'retrying' | 'failed';
  readonly error: string | null;              // ApiError code of a failed send
}
```

| Operation | API call | Rule |
| --- | --- | --- |
| Open | `GET /messages?limit=50` (newest first) | Reverse to ASC. `hasOlder = hasMore`. `hasNewer = false`. |
| Open again, a window is cached (F4 Q3: `refetchOnMount: 'always'`) | `GET /messages?limit=50` | Merge when the page reaches back to the window's last message or holds the whole conversation; otherwise start over from the newest page (pending kept). A window with `hasNewer` stays where the reader is; only `highestSeq` moves. |
| Load older (scroll near top) | `GET /messages?beforeSeq=<first seq>&limit=50` | Prepend. Trim the newest side over 600 → `hasNewer = true`. |
| Load newer (when `hasNewer`) | `GET /messages?afterSeq=<last seq>&limit=50` | Append. Trim the oldest side over 600 → `hasOlder = true`. |
| Jump to `seq` (search result, `?seq=`) | `GET ?beforeSeq=seq+1&limit=25` and `GET ?afterSeq=seq&limit=25` | Replace the window; scroll to the row; highlight it. |
| `message.created` with `seq == last + 1` and `!hasNewer` | — | Append. |
| `message.created` with `seq > last + 1` and `!hasNewer` | `GET ?afterSeq=<last>&beforeSeq=<seq>` (page forward, fixed `beforeSeq`) | Gap fill (backend TRD 8.4), then append. More than 5 pages, or a failed fill → keep the reader's window, set `hasNewer = true` and show "Jump to latest" (F4 Q5). |
| `message.created` while `hasNewer` | — | Do not insert. Only `highestSeq = max`; the conversation list shows the unread count. |
| `message.updated` / `message.deleted` | — | Replace by `id` only when `version` is higher. A deleted message keeps its row ("This message was deleted"); text becomes `null` and never comes back with a lower version. |
| Send confirmed (`201`/`200`) | — (gap fill when needed) | The rules of `message.created` (F4 Q4): `seq == last + 1` appends; a gap is filled first, and the pending row stays until both are inserted; while `hasNewer` only `highestSeq` moves. Dedupe by `id`; the pending item goes when its message is inserted. |
| Any confirmed message from REST (FQA-08) | — | Removes my pending item with the same `clientMessageId` (history pages carry it; the WebSocket echo does not, 7.7 rule 7). |
| Send while `hasNewer` (F4 Q6) | the newest page | Load the newest page first ("Jump to latest", removes `?seq=`); then the pending row shows at the end. |

The UI turns the window into rows (`TimelineRow`: day dividers, grouped messages, "new messages"
marker, pending rows) with a memoized selector. Pending rows are always last, and hidden while `hasNewer`. The row
builder keeps the previous row object when its fields are equal, by key (structural sharing compares by index, which a
prepend shifts). Day dividers use the profile time zone; a sender header shows unless the previous row is from the
same sender, on the same day, less than 5 minutes earlier (F4 Q22). The "New messages" divider sits before the first
message after the read position **frozen when the conversation opened**; it stays until the person leaves the
conversation or sends a message (F4 Q12).

### 7.7 Sending a message (CHT-03, CHT-07, CHT-13)

```mermaid
sequenceDiagram
    participant C as Composer
    participant P as Send pipeline
    participant Q as Query cache
    participant B as Backend
    participant R as RealtimeClient
    C->>P: send(text)
    P->>P: prepareMessageText(); clientMessageId = uuidv7() — ONCE
    P->>Q: add pending {clientMessageId, text, sending}
    P->>B: POST /messages {clientMessageId, text}
    Note over P,B: network drop or timeout
    P->>B: retry POST with the SAME clientMessageId
    B-->>P: 200 stored message (deduplicated) or 201 new
    P->>Q: remove pending; insert message by seq; update list summary
    R-->>Q: message.created (echo to my other devices; dedupe by id)
```

Rules:

1. Create `clientMessageId` with `newClientMessageId()` **before** the first attempt. Store it in the
   pending item and in the mutation variables. A retry, an automatic resume after offline, and a manual
   "Retry" all use the same value.
2. Use one `useMutation` per conversation with `scope: { id: 'send:' + conversationId }`. TanStack
   Query runs mutations with the same scope **one after another**, so messages keep the user's order even
   when one needs retries.
3. `networkMode: 'online'`: while the browser is offline the mutation pauses and resumes when it is
   back.
4. Automatic retries (7.3): up to 5 attempts, backoff 1, 2, 4, 8 s (+ jitter), at least `Retry-After`;
   `429` is retried too (F4 Q7). Then the row shows "Not sent." with the code's text, and "Retry · Delete".
   Retry reuses the ID; Delete removes the pending item only. Retry shows only when a repeat can help: not after
   `PARTICIPANT_NOT_ACTIVE`, `VALIDATION_FAILED`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE` or `FORBIDDEN`
   (F4 Q9). A send that a history page confirms meanwhile shows no failed row.
5. `409 PARTICIPANT_NOT_ACTIVE`: mark the row failed, disable the composer, show "This person is no longer
   a member of this organization. You can still read your messages." (CHT-12), and mark the peer removed in the
   people entry. The composer is also disabled as soon as the DM peer's status (people entry or `otherUser`) is not
   `ACTIVE`, before any send (F4 Q10); it works again when a later response says `ACTIVE`.
6. `404 CONVERSATION_NOT_FOUND`: remove the conversation (7.9).
7. The WebSocket echo for my own message (`message.created`) has no `clientMessageId` (backend TRD 10.2).
   It is inserted by `seq` like any message; when the HTTP response arrives, the pending item is removed
   and the insert is deduplicated by `id`. A short overlap (echo before response) is accepted; the e2e
   test checks that the final state has exactly one row.
8. `beforeunload` warns while any timeline holds a pending item in any state, failed ones included (F4 Q11); the
   listener exists only while that is true. Pending sends are not persisted across reloads in Phase 1 (documented
   limitation).
9. The cache writes of a send live in the `useMutation` options (`onMutate`, `onSuccess`, `onError`), so they run
   after the person left the conversation. A confirmed send moves the conversation to the top of the list and sets
   my read position to its `seq` (7.5), and goes into the timeline by 7.6 "send confirmed".

**Edit and delete** (CHT-14, CHT-15): optimistic update with rollback on error. F7 Q2. The composer edits a highlighted row while keeping the new-message draft. Each own, sent, not deleted message has one "More actions" button that
expands Edit and Delete inside the row (disclosure, F4 Q15); Delete asks first (`ConfirmDialog`). The optimistic change
keeps the `version`, so the answer (`version + 1`) passes the version gate; the rollback restores the snapshot only
while the cached `version` is still the snapshot's. Edit and delete share the scope `change:<conversationId>`. The
sidebar preview changes when the answer arrives. `MESSAGE_DELETED` (409) on an edit rolls back, then reloads that one
message (`afterSeq = seq − 1`, `beforeSeq = seq + 1`) to show the tombstone.

**Mark as read** (CHT-11, F4 Q24): send `PUT /read { lastReadSeq }` when the page is visible
(`document.visibilityState === 'visible'`) and focused (`document.hasFocus()`), the window touches the live end
(`!hasNewer`) and the newest row is on screen (the virtualizer is within 48 px of the end). The value is the `seq` of
the newest **confirmed** message; send it only when it is higher than the highest cached `lastReadSeq` (list and
detail); debounce 1 s (any change restarts the second). The response summary is merged by maximum. The app never
opens a conversation by itself (8.1), so nothing is marked read unless the person chose to look.

### 7.8 Real-time client (backend TRD 10, AsyncAPI in `contracts/realtime`)

#### 7.8.1 Contract summary

| Item | Value |
| --- | --- |
| Ticket | `POST /v1/realtime/tickets` (bearer, no body) → `{ ticket, expiresAt }`; 43 base64url chars, single use, 30 s; 10 per minute per user; `503 REALTIME_UNAVAILABLE` with `Retry-After: 1` when the server cannot store tickets |
| Connect | `wss://<host>/v1/realtime?ticket=<ticket>`; the server checks `Origin` against an exact list |
| Client frames | **None.** The client never sends data (close 1003/1009 if it does) |
| Heartbeat | Server WebSocket **ping control frames** every 25 s; the browser answers with pong by itself. JavaScript cannot see pings. Two missed pongs → close `4004` |
| First event | `session.ready` with `heartbeatIntervalMs` and `organizationIds`; nothing else arrives before it |
| Event envelope | `{ type, eventId, orgId, occurredAt, data }`; `orgId` is `null` only for connection events |
| Chat events (13) | `message.created`, `message.updated`, `message.deleted`, `conversation.created` (DIRECT), `conversation.read` |
| Organization event | `membership.removed` |
| Connection events | `session.ready`, `session.revoked`, `server.shutdown { reconnectAfterMs }` |
| Group events (15) | `conversation.created` (GROUP), `conversation.joined`, `conversation.left`, `conversation.updated`, SYSTEM `message.created` |
| Guarantees | Best effort: events can be **lost, repeated or reordered**. REST is the source of truth |

**Naming note.** The request for this document used `message.posted` and `message.edited`. The backend
contract names them `message.created` and `message.updated`. The web app follows the contract.

#### 7.8.2 Connection state machine

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> ticket: start() after GET /v1/me (online)
    idle --> offline: start() while offline
    ticket --> connecting: 200 ticket → new WebSocket(url?ticket=…)
    ticket --> waiting: 429 / 503 (max(Retry-After, backoff)), network, 5xx (backoff), other 4xx (60 s)
    connecting --> awaitingReady: open
    connecting --> waiting: close before open (1006, refused upgrade or no network)
    awaitingReady --> reconciling: session.ready → hold events
    awaitingReady --> waiting: no session.ready in 10 s → close(1000), backoff
    reconciling --> live: REST refresh done → replay held events
    live --> reconciling: visible after > 60 s hidden (socket stays open)
    live --> waiting: close (close-policy.ts)
    reconciling --> waiting: close
    waiting --> ticket: timer fires, Try now, or visible after > 60 s hidden
    live --> ticket: timer > 30 s late (sleep), or resume after > 30 s frozen
    ticket --> offline: offline event / navigator.onLine false
    connecting --> offline: offline
    live --> offline: offline → close(1000)
    waiting --> offline: offline
    offline --> ticket: online (attempt 0)
    live --> stopped: 4001, session.revoked → session end
    waiting --> stopped: stop() (sign-out, session end, unmount)
    stopped --> ticket: start() again
```

UI status (TRD 7.1) from the phase: `idle`, `stopped`, `offline`, `live` map to themselves; `waiting` → `reconnecting`;
`ticket`/`connecting`/`awaitingReady` → `connecting` before the first `live`, `reconnecting` after it; `reconciling` →
`live` when the socket was already live (a reconcile after a hidden tab), else like `connecting`. The snapshot also has
`retryAt` (countdown), `reason` (close-policy or ticket reason) and `downSince` (start of the time without a live
connection; polling starts 30 s after it).

`attempt` counts failures in a row. It grows on every ticket failure, close before `live`, ready timeout and backoff
close; it does **not** grow for 1012 (or any close after `server.shutdown`, Q11), 4003, 1003, 1009; it resets after 60 s
live, on `online`, and on a wake-up.

Always get a fresh ticket, even with no organizations. A manual retry or wake-up respects an outstanding Retry-After deadline. Close with 1000 and no reason.

#### 7.8.3 Close codes and delays

Implemented in `src/features/realtime/model/close-policy.ts` (F0, unit-tested).

| Close | Meaning | Client action |
| --- | --- | --- |
| 1000, 1001, 1006, unknown | normal, going away, network lost, refused upgrade | reconnect with full-jitter backoff: `random(0, min(30 s, 1 s × 2^attempt))`, at least 250 ms |
| 1011 `SERVER_ERROR`, 1013 `TRY_AGAIN_LATER`, 4004 `PONG_TIMEOUT`, 4005 `SLOW_CONSUMER` | server-side trouble | same backoff; always reconcile after reconnect |
| **1012 `SERVICE_RESTART`** | rolling deploy | wait `reconnectAfterMs` from the `server.shutdown` event that came first (0–5 s, chosen by the server). If none arrived: random 0–5 s. Then a fresh ticket. Does not count as a failure. |
| 4001 `SESSION_REVOKED` | account disabled, session ended | stop; session end flow (7.2.5) |
| 4003 `TOO_MANY_SESSIONS` | more than 10 sockets for this user | retry every 60 s; banner "Lalo is open in too many tabs or devices" |
| 1003, 1009 | the client sent data (a bug) | report; retry every 60 s |

After `server.shutdown`, treat any close except 4001 or 4003 as 1012. Ticket 4xx responses other than 408 and 429 wait 60 s.

**Ticket rate limit.** 10 tickets per minute per user, shared by all tabs and devices. Full-jitter
backoff keeps one tab far below that. On `429`, wait `Retry-After` (never less). A tab never asks for a
ticket while `navigator.onLine === false`.

#### 7.8.4 Liveness without application pings

The browser hides ping frames, and a dead TCP connection can stay "open" for minutes after a laptop
sleeps or the network changes. The client therefore watches:

| Signal | Action |
| --- | --- |
| `offline` event | state `offline`; close the socket; no ticket requests |
| `online` event | reconnect at once (attempt 0) |
| Timer drift: a 5 s interval fires more than 30 s late | the device slept: close and reconnect (the server has already closed it) |
| `visibilitychange` to visible after > 60 s hidden | reconcile (7.8.5) even when the socket looks live |
| `freeze` / `resume` (Page Lifecycle) | wake after more than 30 s frozen |
| No `session.ready` 10 s after `open` | close and reconnect |

When visible after over 60 s hidden while waiting, retry. Ignore heartbeatIntervalMs and network quality changes.

#### 7.8.5 Intake pipeline and reconciliation

```mermaid
flowchart LR
    F["text frame"] --> J["JSON.parse"] --> V["zod/mini: envelope and type schema"]
    V -->|invalid| X["drop and count"]
    V --> D{"eventId seen?<br/>LRU of 2,000"}
    D -->|yes| X2["drop"]
    D -->|no| B{reconciling?}
    B -->|yes| BUF["buffer in order"]
    B -->|no| H["handler for the type"]
    H --> R["pure reducer, then setQueryData or invalidate"]
    BUF -->|after reconcile| H
```

On every `session.ready` (first connect and every reconnect), before going `live`:

1. Start buffering events.
2. Compare `organizationIds` with the cached memberships. On differences refresh `GET /v1/me`. Only REST confirms loss (7.9). Refresh the organization list.
3. For each organization that has an active (rendered) conversation list: fetch page 1 and merge (7.5).
   Check message searches again too (SRC-07, F8 D-17): remove those that no screen shows and refetch the one on screen,
   because a lost `conversation.left` cannot say which hits must go. Abort a first answer that is on its way. Do not wait for the answer.
4. For each mounted timeline at the live end: gap fill with `afterSeq=<last seq>` (at most 5 pages, else
   keep the reader’s place and offer “Jump to latest”). Refresh the rendered range including overscan in one request of up to 100 rows (`afterSeq = first visible − 1`,
   `beforeSeq = last visible + 1`) because edits and deletes keep their `seq` and gap detection does not
   see them (backend TRD 8.4).
5. Mark inactive cached data stale (`invalidateQueries` without refetch): it reloads when a screen uses it.
6. Replay the buffered events through the handlers (dedupe and version checks make this safe). Go `live`.

An initial page may have been read before the socket connected. Wait for that page before fetching
page 1 again for an active list or filling a timeline from its last row. A partial list change keeps
any outstanding invalidation so the next open still fetches the complete first page.

Reconnect if more than 2,000 events wait. A failed profile read cannot confirm loss of access.
Finish independent refreshes and mark inactive data stale, then report a failure safely and continue to live.

**Fallback polling.** When the state is not `live` for more than 30 s (for example the backend returns
503 for tickets during a Valkey outage), poll the active conversation list and the open timeline's newest
page every 30 s. Skip offline and stop when live. Leave /me to reconciliation.

#### 7.8.6 Event handlers

| Event | Cache effect |
| --- | --- |
| `session.ready` | reconcile (7.8.5) |
| `message.created` | timeline: append / gap fill / ignore (7.6); list: `applyMessageCreated` (7.5); live region announces it at the live end (8.6) |
| `message.updated` | timeline and list preview: replace when `version` is higher |
| `message.deleted` | timeline: tombstone when `version` is higher; list preview: deleted label |
| `conversation.created` (DIRECT or GROUP) | fetch `GET /conversations/{id}`; `upsert` into the list |
| `conversation.read` | `applyRead` with maximum (all my devices including the reader) |
| `membership.removed` | left uses LEFT, otherwise NOT_A_MEMBER. Ignore repeats and late frames outside my memberships (7.9) |
| `session.revoked` | same revoked session end as 4001 (7.2.5) |
| `server.shutdown` | remember `reconnectAfterMs` for the coming 1012 |
| `conversation.joined` | Read the summary and update list and detail. |
| `conversation.updated` | Refresh listed groups over REST and invalidate members (F6 Q17). |
| `conversation.left` | Exit with the reason (7.9). |
| SYSTEM `message.created` | Apply the message, invalidate members for membership changes and repair missing names on screen with one history read of limit 1 (F6 Q3). Keep the event queue free during member refresh. |
| Unknown `type` | ignore (log the type name at debug level only) |

F8 Q11. Message events do not change search results: they are a snapshot, and opening a hit shows the truth. Only lost
access (7.9) removes hits.

A newer group join can restore updates after a departure once REST confirms access.
If the join was missed, a group restored by REST with a last sequence above the departure also
confirms access. Ignore delayed departures through that sequence. Wait for an in-flight first list load before applying a change, except for departure.
Start the exit immediately. Overlapping exits share navigation, cache removal and one notice.
Queue the next admission behind cleanup for that group and any sidebar refresh already in progress. A change that needs a fresh summary
cancels the older detail read first. Canceled reads must not write names or list items.

Keep the highest departure sequence per organization and group in memory for the query client.
Before the event arrives, a local leave or missing group uses the highest cached sequence as a lower bound.
Reject sidebar rows and mutation summaries at or below that bound, including on refresh and “Show more”.
Preserve an already restored row when an older copy arrives. Only ordering information lives outside the cache.

History refreshes use the existing history mutation key so the exits in 7.9 apply.

For an edit or delete missing within or above an active live window, fill through that sequence via REST. When an edit or deletion is ahead of the cached list preview, fetch the conversation summary
before processing the next create. Prefer a newer message already repaired by history over a late create.
Ignore older changes. Drop invalid events, warn with the type alone and invalidate the affected list and timeline. Accept extra fields and new system types, strip forbidden fields and reject unsafe integers (F5 plan 4.6).

Contract tests (F5) validate sample frames against `contracts/realtime/schemas/*.json` with Ajv in
Vitest, and parse the same frames with the zod/mini schemas, so both stay in step with the backend.

### 7.9 Access loss and error codes

F6 Q7. Map indexed errors against the submitted IDs. Reload active members after NOT_ACTIVE_MEMBERS. Respect creator-only actions even for organization admins.

| Signal | Action |
| --- | --- |
| `membership.removed` event, `403 NOT_A_MEMBER`, `404 ORGANIZATION_NOT_FOUND`, `organizationIds` without the org | Both cache callbacks (`QueryCache` and `MutationCache` onError) call `app/access-loss.ts`. F5 events use it too. Read the name. If this organization is open, replace the current route with `/orgs`. Cancel and remove `['org', orgId]`, forget its saved ID, invalidate `['me']` and `['orgs']`, then notify (ID-11). Show "You are no longer a member of {org}." for lost membership, "{org} is not available any more." for a missing organization or "We could not find this organization." without a name. |
| `204` on `POST /v1/orgs/{orgId}/leave` (ORG-10) | The same organization exit, `exit(orgId, 'LEFT')`, with the notice "You left {org}." Features reach it through a small app context; they never repeat the steps (F3 Q16). |
| `403 FORBIDDEN` on an F3 write | Show the code's text. Reload my role: invalidate the organization detail (`exact`). Member writes also invalidate `['me']` and every member list, because details may appear or go. `can()` hides controls only as a hint; the server decides (F3, D6). |
| `404 CONVERSATION_NOT_FOUND`, `conversation.left` | `app/conversation-exit.ts` (F4 Q17), called by the same `QueryCache`/`MutationCache` `onError` as access loss, with the request key (conversation keys carry the ID at index 3); F6 Q18 uses the cached group name once with “You left”, “You were removed from” or “You are no longer in” according to reason. If that conversation is open, replace-navigate to `/o/:orgId`; cancel and remove `['org', orgId, 'conversation', id]`; remove it from the list; on a missing conversation notify "We could not find this conversation." (GRP-08) |
| The same conversation exit, for search (SRC-07, F8) | Remove the hits of that conversation from every cached message search of the organization. A search without an answer yet gets an empty page, so no placeholder keeps the text on the screen. Then invalidate, so an answer on its way is aborted and a visible search asks again. The search page stays open. An organization exit already removes every search key. The exit also remembers in memory that the conversation is gone, so a lookup of its name (the "In" filter) does not ask again and give a second notice (F8 D-18) |
| `403 EMAIL_NOT_VERIFIED` | "Verify your email address first." screen with a link to the Keycloak account page |
| `409 PROFILE_EMAIL_CONFLICT` | "We could not set up your profile. Contact support." |
| Unexpected `404 NOT_FOUND` on `GET /v1/me` | Show the route error with `traceId`. This operation has no documented 404 response (BC-09). |
| `429 RATE_LIMITED` | Reads wait for `Retry-After`. For user actions show "Too many requests. Wait and try again." A search does both: it says that it waits, shows the seconds and then runs again (F8 Q9) |
| `5xx`, network | retry rules (7.3); a non-blocking banner after the last retry, with the `traceId` |

### 7.10 IDs, sequence numbers and time (FE-ADR-010)

- **IDs** are UUID strings, compared as lowercase strings.
- **Sequence numbers** are 64-bit integers on the server. The web app keeps them as JavaScript numbers,
  exact up to 2^53 − 1 (9 × 10^15 messages per conversation, which will not happen). `toSeq()` checks
  every value at the API and WebSocket boundary. An unsafe value is a contract error: drop the event and
  reload over REST.
- **Times** arrive as RFC 3339 UTC. Order always comes from `seq`, never from time (backend TRD 8.3).

### 7.11 Dates and time zones

Show times in the profile `timeZone` (USR-01) in English (`en`) with `Intl.DateTimeFormat`; create the
formatters once per time zone (`shared/lib/datetime.ts`). The fixed `en` locale keeps Western digits and
English month names even in a browser set to another language. Relative times ("5 minutes ago") use `Intl.RelativeTimeFormat`.

F8 Q3. The other direction: a calendar day in a search filter, or in the words `after:` and `before:`, becomes the
instant at which that day starts in the profile time zone (`shared/lib/calendar-date.ts`). "On or after" includes the
day, "Before" excludes it.

---

F7 Q9, Q13. On access loss, forget the affected drafts. Navigate away and wait up to one second for even disabled observers to release the old queries before removing the data.

## 8. UI, layout, content direction and rich text

### 8.1 Screens and routes

F6 Q13, Q20, Q23. Use the existing conversation route. New group (+) in Groups opens a dialog. Open the group on success with a labelled timeline and composer. Details and action dialogs are siblings.

URLs use IDs, not slugs: an Owner can change the slug (ORG-02) and links must keep working.

| Route | Screen | Milestone |
| --- | --- | --- |
| `/` | Signed out visitors see Start. Use `me.memberships` after sign-in. Open the remembered organization if still a member, then fall back to the first membership or `/orgs`. | F0–F2 |
| `/callback`, `/signed-out` | OIDC return; after sign-out or session end | F1 |
| `/invite` (fragment `#<token>`) | Invitation preview → sign in or sign up → a Join button with an optional username (10.5) | F0 (capture), F3 |
| `/orgs` | Picker and Create. Both picker and switcher page through `GET /v1/orgs`. | F2 |
| `/orgs/new` | Create an organization. Suggest a short name using Latin letters without accents and digits. Leave it empty if none remain. | F2 |
| `/o/:orgId` | App shell; the empty state ("No conversation is open."); on a phone, the list. It never opens a conversation by itself, because opening one marks it read (F4 Q2) | F2, F4 |
| `/o/:orgId/c/:conversationId` | Conversation; `?seq=<n>` opens near a message and highlights it. The parameter stays in the URL (a link or a reload jumps again) and every change jumps; "Jump to latest" and a send away from the live end remove it (replace). A value that is not a positive safe integer is ignored; one above `lastSeq` shows the newest messages without a highlight (F4 Q13). An invalid conversation ID shows the not-found page without a request | F4, F8 |
| `/o/:orgId/members` | Member list for everyone, Show more by 50 (8.7). Owners and Admins also see email, role, status and dates, and a status filter that starts on Active. An Owner changes the role of other members, never their own (F3 Q11). Owners and Admins remove members (PRD section 8). My own row has "Edit your names". | F3 |
| `/o/:orgId/invitations` | Owners and Admins: invitation list with a status filter that starts on Pending, invite, resend, revoke. No "Invited by" column (F3 Q17). Members see a note and the page sends no request. | F3 |
| `/o/:orgId/settings` | Members see read-only fields and a note without Save. Owners and Admins can edit name and description. Only Owners can edit the short name. From F3 everyone also sees "Leave this organization" (F3 Q12). | F2, F3 |
| `/o/:orgId/search?q=&from=&with=&conversationId=&after=&before=&sort=` | Message search. The address holds the whole search; defaults and invalid values are left out. Words or one filter are needed. The query words `from:`, `after:`, `before:` move into the filters when the app understands them; the rest stays in the text for the server (F8 Q4) | F8 |
| `/o/:orgId/audit-log` | Security audit log (Owner/Admin) | F9 |
| (sidebar of every `/o/:orgId` page) | "Find people": member search; choosing a person opens the direct message (F8 Q6) | F8 |
| `/settings/profile` | Standalone profile page with names, time zone and Back to `/`. F9 adds account actions. | F2, F9 |
| `/dev/preview` | Design preview with sample data (`features.devPreview` only) | F0 |

### 8.2 Layout

Sidebar and main pane. The group name is an h1 with dir="auto". The member count button opens Group details at every width (F6 Q13, Q14).

- The UI is left to right (`<html dir="ltr">`): the sidebar is on the left. Layout uses logical utilities
  anyway (8.3), so a later right-to-left UI needs no layout rewrite.
- **< 768 px:** show the sidebar at `/o/:orgId`. Child pages show only the main pane with a Back arrow that always points left. **≥ 768 px:** sidebar + main.
- Search page: under 640 px the filters wait behind a button that says how many are set (F8 Q14).
- Use `h-dvh` (dynamic viewport height) so the composer stays above the phone keyboard.
- Connection status shows as a thin banner above both organization panes (`role="status"`). Allow 3 s for connection, show offline and 4003 immediately and show polling after 30 s (F5 plan 4.7).

### 8.3 Tailwind CSS v4 rules (FE-ADR-007)

- CSS-first: `src/styles/app.css` has `@import 'tailwindcss';` and the design tokens in `@theme`.
  There is **no** `tailwind.config.js`. The Vite plugin `@tailwindcss/vite` builds it.
- Semantic tokens only in components: `bg-canvas`, `bg-surface`, `bg-surface-muted`, `text-ink`,
  `text-ink-muted`, `border-line`, `bg-accent`, `text-on-accent`, `ring-focus`, `bg-sidebar`, ... A raw
  color is allowed only in `app.css` and in the avatar palette.
- Forbidden v3 syntax (AI tools still write it): `@tailwind base/components/utilities`,
  `tailwind.config.*`, `bg-opacity-*`, `text-opacity-*`, `theme()` in JavaScript, `darkMode: 'class'`.
  Use `bg-accent/50` for opacity and `@custom-variant dark (...)` for a dark theme later.
- **Logical utilities only:** `ms/me`, `ps/pe`, `start/end`, `text-start/end`, `border-s/e`,
  `rounded-s/e/ss/se/es/ee`, `float-start/end`, `scroll-ms/me`. `npm run check:rtl` fails on physical
  utilities (`ml-*`, `pr-*`, `left-*`, `text-left`, `border-l`, `rounded-tr-*`, ...) and on physical CSS
  properties in `.css` files. Logical properties also follow each content element's own direction, so a
  Persian message with `dir="auto"` aligns to the right inside the English UI.
- No `rtl:` / `ltr:` variants in Phase 1: the UI chrome never mirrors (backend PRD Q12). A later right-to-left
  UI would use them only for mirroring (arrows, "send", "back"), never for logos, check marks, media controls or
  clocks.
- Dark theme: not in Phase 1 (`color-scheme: light`). The token layer makes it a later change in
  `app.css` only.

### 8.4 Direction model

F6 Q2. Use the approved English templates in plan 4.7 and `en.json`. Use Trans and PeopleList with Intl.ListFormat and one bdi per name. Show four names at most, then switch to three and a count of the others.

| Level | Source | Implementation |
| --- | --- | --- |
| UI chrome (menus, layout, buttons) | fixed | English, left to right: `<html lang="en" dir="ltr">` in `index.html`; never changes at runtime |
| User content (messages, nicknames, group and organization names, descriptions, previews, search snippets) | the text itself | `dir="auto"` on the element; the browser uses the first strong character |
| Lines inside one message | each line | `white-space: pre-wrap` + `unicode-bidi: plaintext` + `text-align: start` on `<p>` and `<pre>`: every line gets its own direction and alignment |
| User content inside a UI sentence ("Sara added علی") | isolation | `<bdi>` around each interpolated name (8.11); i18n templates never concatenate names |
| Code blocks | each line | `<pre dir="auto">` + `unicode-bidi: plaintext`, wrapping instead of horizontal scroll |
| Inputs | the typed text | `dir="auto"` on text inputs and search; `dir="ltr"` on email, URL, slug, username and token inputs |
| Composer | each paragraph | Lexical sets `dir="auto"` on top-level paragraphs (verified in Lexical 0.54 and by e2e) |
| Numbers and dates | fixed | `Intl` formatters with `en` and the profile time zone (7.11) |
| Truncation | each element | `truncate` works per element direction; never truncate in JavaScript |

Never derive content direction from the UI. The UI is English, but people write Persian, Arabic, English
or a mix, sometimes in one message. Content e2e checks run inside the English UI (9.6).

F8 Q1, Q12. A search snippet is one paragraph with `dir="auto"`; matches are `<mark>` without padding or another font
weight, because both break joined Persian letters. Markdown markers stay visible, as in the sidebar previews.

F7 Q3. The composer gives each ordinary line its own paragraph. Isolate code and links from surrounding text and allow long words to wrap.

### 8.5 Rich text: Lexical in, Markdown on the wire, DOMPurify out (FE-ADR-005, FE-ADR-006)

The backend stores the message text exactly as written and does not render it (CHT-04). The wire format
is **Markdown text**. Supported subset (CHT-04): bold, italic, strikethrough, inline code, code blocks,
links. No headings, images, tables, raw HTML.

```mermaid
flowchart LR
    subgraph Write
        K["Keyboard, IME, paste"] --> L["Lexical editor<br/>rich text and shortcuts"]
        L -->|"getTextContent or convertToMarkdownString"| T["Markdown text"]
    end
    T -->|"POST clientMessageId + text"| S[("Backend")]
    S -->|text| M["markdown-it<br/>html: false, subset rules"]
    subgraph Read
        M --> D["DOMPurify<br/>allowlist, safe URLs,<br/>rel and target, dir=auto"]
        D --> C["LRU cache<br/>1,000 entries"]
        C --> H["SafeHtml<br/>only HTML sink"]
    end
```

**Write path (composer)**

- F7 Q1, Q3, Q14. Use LexicalExtensionComposer with RichTextExtension. Use Lexical transformers only for typing.
  Load with `parseMessage()` and write with `writeMessage()`. Both use the timeline grammar. Preserve spaces and
  line breaks, including leading, repeated and trailing blank lines in the timeline. Read back the candidate, escaping ambiguous syntax as needed. When formats conflict, preserve text
  even if formatting must be dropped. Keep stored Markdown in sidebar previews.
- F7 Q4, Q7, Q8. Paste literal plain text. A safe address pasted over selected text makes a link outside code blocks. Inside code blocks it replaces the selection as literal text. Bare addresses
  stay bare. Typing supports ** and *** for bold and combined emphasis, single * or _ for italic, ~~ for strike,
  backticks for inline and fenced code, and [text](address) links. Double underscores work only on read.
- F7 Q5, Q6. Leave composition keys to the IME. Ignore Send and Save while composition is active. Ctrl/Cmd+Enter sends or saves. Enter or Shift+Enter on a fence
  opens or closes code. In code keep indentation on new lines and allow leaving after two empty lines.
  Shift+Enter adds a line. Enter adds one on a coarse primary pointer or in code and otherwise sends or saves.
- F7 Q15, Q16. Reject blank visible text, including empty code blocks. Count normalized Markdown code points from 9,000 and block over 10,000. Undo cannot
  restore sent text. Disable Save for unchanged edits. Enter closes them without writing. Switching conversations
  discards unsaved edits. Return focus to the new message after editing, without stealing focus on navigation.
  Hide the toolbar when disabled but allow editing older messages. Keep code language without coloring.
  Keep the 170 KiB chunk and 450 KiB total budgets. F10 owns the mobile browser matrix.

**Read path (rendering)**

- `markdown-it` with `html: false` (raw HTML shows as text), `linkify: true`, `breaks: false` (single
  newlines stay `\n` and CSS shows them), only the rules of the subset enabled (`'zero'` preset +
  `enable([...])`).
- `DOMPurify` (private instance) with `ALLOWED_TAGS = p br strong em s code pre a`, `ALLOWED_ATTR = href
  title dir target rel`, **no `class` or `style`** (a message must not use the app's CSS classes to draw
  a fake dialog), URLs only `http:`, `https:`, `mailto:`. A hook adds `target="_blank" rel="noopener
  noreferrer nofollow"` to links and `dir="auto"` to `p` and `pre`.
- Results are cached by text in a bounded LRU (1,000 entries). Rendering is pure.
- `SafeHtml` is the only component that uses `dangerouslySetInnerHTML`; it accepts only the branded type
  `SanitizedHtml`. ESLint blocks every other HTML sink.
- No link previews (unfurling) in Phase 1.

### 8.6 Timeline virtualization (FE-ADR-003)

F6 Q19. At the live end announce the system sentence for another person’s action. Stay silent for my own changes.

| Concern | Rule |
| --- | --- |
| Library | `useVirtualizer` from `@tanstack/react-virtual` 3.15 |
| Keys | `getItemKey` = message `id` (or `clientMessageId` for pending rows). Never the index. |
| Dynamic heights | `ref={virtualizer.measureElement}` and `data-index` on every row; `estimateSize` is only a first guess from text length. Long messages, code blocks and wrapped lines never overlap (e2e test checks it). |
| Start at the end | `virtualizer.scrollToEnd()` when a conversation opens |
| Stay at the end | `followOnAppend: true` follows new rows when the reader is at the end. A `ResizeObserver` keeps the end pinned when the scroll area gets smaller (composer grows, phone keyboard). |
| Older messages on top | `anchorTo: 'end'` keeps the row under the reader's eyes still when rows are prepended or measured |
| Own sends | always scroll to the new own row |
| Loading | `loadOlder()` when the first rendered index < 10 and `hasOlder`; `loadNewer()` symmetric when `hasNewer`. Only after the first scroll (end or jump target) settled, so the index 0 of the first render loads nothing |
| Pill | "Jump to latest" while `hasNewer` (click → the newest page, `?seq=` removed); "New messages" when a new last row that is not my own arrives while the reader is not at the end (click → `scrollToEnd()`) |
| Reader at the end | `isAtEnd(48)`: the newest row is on screen (mark as read, 7.7; F4 Q24) |
| Jump (CHT-09) | `scrollToIndex(index, { align: 'center' })` on the target row; the row has `aria-current="true"` and an accent background until the next jump or leaving |
| Row actions | Own, sent, not deleted messages: one "More actions" button (visible on hover and on focus) that expands Edit and Delete inside the row; the row re-measures (F4 Q15) |
| Overscan | 8 rows |
| Rows in DOM | < 80 for any conversation size. e2e: the design preview with 2,000 rows, and a conversation of 10,000 messages scrolled up 50 screens: < 80 rows, no overlap, the top visible message within 2 px when older messages are prepended (FQA-04, F4 Q19) |
| Accessibility | the scroll area is a labelled `section` with `tabIndex=0`; rows are `<li>` with `aria-setsize`/`aria-posinset`; a separate polite live region announces “New message from {{name}}” using 8.11 for a new last row by another member at the live end (a live list would announce every row that scrolls into view) |
| Later optimization | `directDomUpdates: true` (skip React re-renders on scroll) — measure in F10 first |

### 8.7 Re-render discipline on low-end devices

- Components subscribe to the **smallest** slice: `useQuery({ ..., select })`, structural sharing keeps
  references stable when nothing changed.
- Rows (`MessageRow`, `ConversationListItem`) are `memo` components. Their props are primitive values or
  stable objects from the cache. No inline callbacks to rows: use one handler with `data-*` attributes or
  a context.
- One real-time event changes **one** cache entry; it must re-render only the affected rows. F4 adds the Vitest test
  with `React.Profiler`: a new message in conversation A re-renders A's list item and, when A is open, only the new
  row; nothing of B. The counter is `RenderProbe` (`shared/ui`), a `<Profiler>` placed **inside** each memo row that
  exists only when `import.meta.env.MODE === 'test'` (F4 Q18). F5 reuses it for events. jsdom has no layout, so the
  test gives the timeline and its rows sizes.
- Read-mostly lists (members, invitations) are not virtualized: they load 50 rows per "Show more" and use `memo` rows.
  Member search (F8) is how people find someone in a large organization. F10 measures a member list with 2,000 rows
  and virtualizes it only if the measurement asks for it (F3 Q10). The timeline is always virtualized (8.6).
- Connection state is an external store (`useSyncExternalStore`), read only by the status banner. Its countdown ticks each second and is hidden from screen readers.
- No global state library in Phase 1. React Compiler (auto-memoization) is evaluated in F10 with
  measurements.

### 8.8 Accessibility (WCAG 2.2 AA)

F6 Q4–Q6, Q8–Q9, Q11, Q24. Filter loaded active member pages by username and visible nickname, with Load more. Sort by label ignoring @. Announce selection count and limit. Arrows skip disabled options, Enter toggles, Backspace in an empty box removes the last choice and Tab closes the list. Esc closes the list first, then clears text, then closes the dialog. Respect a handled Esc.

Check the normalized name on submit (1–80 code points, no maxlength). Assume 100 members including the creator, 99 others on create and 50 per add. The server decides capacity. Creation shows a history note. Every add requires a separate warning naming the people, using accent tokens. Only Add and share history sends. Show indexed refusals on chips and split mixed results into added and existing members. Show a count for simple success. Explain creator handover without predicting a name or explain closure for the last member. Unchanged rename closes without sending. Notify after add, remove and rename, with info on exit.

F8 Q7, Q14. The group picker keeps this behavior and finds people beyond the loaded pages through member search while
text is typed; the server’s order stays. "Find people" and "From" are comboboxes for one person: arrows move, Enter
chooses only an active option, Esc closes the list. The seconds of a search wait stay out of the live region.

- Landmarks: `nav` (conversations), `main`, labelled `section` for the timeline, `header` per pane.
  "Skip to main content" link.
- Every control is a real `button`, `a` or form element with an accessible name. Icon buttons have
  `aria-label` from the English catalog.
- Dialogs (F3): one `Dialog` primitive in `shared/ui` on the native `<dialog>` element with `showModal()`, so the page
  behind is inert. `Tab` and `Shift+Tab` wrap at both ends, so focus never leaves the dialog (F3 Q9). `Esc` closes it.
  Focus returns to the opener, or to a named fallback (usually the pane `h1`) when the opener is gone. A confirmation
  focuses Cancel first, never the destructive button. The content renders only while the dialog is open.
- Focus: visible ring (`ring-focus`), logical order, dialogs trap focus and return it. After navigation inside the shell,
  focus the visible pane's `h1` (`data-route-focus`) or the phone list's organization switcher. Skip initial load.
  An empty search page focuses its text box instead (F8 Q14).
  Focus the first invalid field on a form error.
- Keyboard: `Alt+↑/↓` previous/next conversation in the sidebar order; on the organization home `Alt+↓` opens the
  first (F4 Q21). `Esc` closes dialogs and the row actions disclosure (focus returns to its button). `↑` in an empty
  composer edits the newest confirmed, undeleted own message only at the live end with no waiting or failed send
  (F7 Q10). Esc cancels an edit and leaves a new message alone. F7 Q11. On narrow screens the counter and action button wrap together below the toolbar. Touch edit hints explain that Enter adds a line and Save applies the edit. One toolbar below the enabled editor
  on all devices has one Tab stop, arrow navigation, Alt+F10 to enter and Esc to return. Ctrl/Cmd+B, I, Shift+X,
  E and K control bold, italic, strike, code and link. A button also toggles a code block.
- Contrast: tokens meet 4.5:1 for text, 3:1 for UI parts. axe checks it in every e2e test, with left-to-right and right-to-left content.
- Motion: respect `prefers-reduced-motion` (no smooth scrolling then).
- Manual checks in F10: VoiceOver (macOS, iOS) and NVDA (Windows) smoke tests of send, receive, and
  invitation flows.

### 8.9 Error boundaries

| Level | Component | Catches | Shows |
| --- | --- | --- | --- |
| 1. Root | `RootErrorBoundary` | anything that escapes the router | full-page "Something went wrong" + Reload |
| 2. Route | router `errorElement` (`RouteErrorPage`) | loader and render errors of a page | page-level message; 404 page |
| 3. Feature | `FeatureErrorBoundary` in `shared/ui` around sidebar and main pane from F2. Reset on route change | errors inside one area | "This part could not load. Try again." — the rest of the app keeps working |
| 4. Editor | Lexical `onError` | editor bugs | composer reset; draft kept when possible |

Error reports contain the error name, the component area and the `traceId` of an API error. Never
the message text, names, emails, tokens or full URLs (10.8).

### 8.10 Internationalization (FE-ADR-014)

F6 Q24. Notification values accept numbers so count selects the right plural.

- `i18next` + `react-i18next`, resources bundled (no network loading), typed keys
  (`CustomTypeOptions`), so a wrong key is a compile error.
- Phase 1 has one UI language: **English** (simple English, NFR-15; backend PRD Q12). There is no language
  picker, no stored language and no `ui_locales`. The profile `locale` stays unused. All UI strings still
  live in `locales/en.json`, so a later language is a new catalog, not a rewrite.
- Use `errors.<CODE>` for backend TRD 9.5 codes and `NETWORK_ERROR`. Unknown 4xx codes use
  `errorFallback.client`, others use `errorFallback.server`. Use `fields.<field>.<REASON>` or `fieldFallback`.
- One polite live region at the bottom end shows up to three notices. Info and success close after
  eight seconds. Errors stay until dismissed.
- Plurals use `Intl.PluralRules` (i18next `_one`, `_other` keys).
- A unit test fails when an English string is empty or a `{{variable}}` has a bad name. Typed keys catch a
  missing key at compile time.

### 8.11 People's names inside an organization (ORG-17–ORG-19, from F3)

F6 Q2, Q3. In sentences use You/you for me, someone until known, a removed member for former members and a deleted user for deleted accounts. Capitalize at sentence start. Isolate nicknames with auto direction and handles with ltr.

Backend change order 1 gives every membership a `username` and a nullable `nickname`. Organization responses then
carry these instead of the profile names (backend TRD 9.2). F3 syncs the contract and applies these rules.

- Inside an organization the app names a member by the `nickname`, or by `@username` when the nickname is null or has
  fewer than two visible characters (F3 Q6, backend TRD 9.2).
  It never shows the profile `fullName` or `displayName` there. One helper, `memberLabel(person)`, builds the
  label for every screen: member list, sidebar user area, conversation list, timeline sender, system messages,
  group members and search results. Avatar initials come from the same label.
- Profile names appear only on `/settings/profile` (the user's own) and on the invitation page (`inviterName`,
  before the person joins).
- A nickname is user content: `dir="auto"` on its element and `<bdi>` inside UI sentences ("{{actor}} added
  {{people}}"). A username is ASCII: render it as `@username` with `dir="ltr"`.
- Names are read fresh. The `['org', orgId, 'people']` entry (7.4) holds the newest names by user ID, and every
  response that names people updates it. Rows read the label from that entry, not from the page they came with.
  So an edited nickname replaces the old one on old messages as soon as a later response carries it. Phase 1 has
  no push event for name changes.
- **Visible characters (F3 Q6).** A visible character is a code point that is not white space, not a
  default-ignorable code point (zero-width spaces and joiners, the Hangul filler, variation selectors), not a control,
  format or surrogate character, not a combining mark and not U+2800. A nickname needs at least two of them to show.
  The server accepts and stores any nickname of 2–100 code points. The "Your names" dialog refuses a nickname with
  fewer than two visible characters before sending (field reason `VISIBLE`, a client-only rule that backend TRD 9.2
  documents for every app).
- People who left or were removed show "Removed member"; people who deleted their account show "Deleted user"
  (backend TRD 9.2). One exception (F3 Q7): the Owner and Admin member list shows their names with the status and the
  end date ("Left 10 December 2026"), because that list exists to tell them apart.
- Where the code lives (F3 Q8): the people entry and the page helper in `shared/api`; `memberLabel()` and `<MemberName>`
  in `features/members` (later features import them); `can()` in `features/organizations`.
- An `@username` typed inside a message stays plain text. Showing it as the nickname is part of mentions (PRD
  Phase 2).

---

## 9. Coding-agent workflow and verification loop

### 9.1 Repository layout for agents

| File | Purpose |
| --- | --- |
| `AGENTS.md` | The single rule book for every agent (Codex reads it directly). |
| `CLAUDE.md` | Imports `AGENTS.md` (`@AGENTS.md`) for Claude Code. Keep it two lines. |
| `docs/TRD.md` + `docs/TRD-changelog.md` | The design and its history. |
| `docs/plans/f<N>_prs.md` | One plan per milestone: steps, answers, PR reports. |
| `contracts/` | The backend contracts. Agents read them instead of guessing. |
| `src/mocks/sample-data.ts` | Deterministic sample data with right-to-left and mixed-direction text, code and long text. |

Unlike `lalo-backend`, this repository **commits** `docs/` and `AGENTS.md`: they are the handover
material for the future front-end team.

### 9.2 Guardrails as code

Rules that a tool enforces do not depend on an agent's memory.

| Guardrail | Tool |
| --- | --- |
| Strict types, no unchecked index access, no enums or parameter properties | `tsc -b` (`tsconfig.app.json`) |
| Module boundaries, single owners for `fetch`, WebSocket, storage, HTML | ESLint `no-restricted-*` (`eslint.config.js`) |
| React hooks rules, accessibility lint | `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y` (strict) |
| Logical CSS only | `npm run check:rtl` |
| Generated API types match the contract | `npm run api:check` |
| Licenses | `npm run check:licenses` |
| Bundle budgets | `npm run check:bundle` |
| English catalog complete (no empty strings, valid `{{variables}}`) | Vitest `locales.test.ts` |
| CSP holds, no console errors, axe clean | Playwright fixtures in `e2e/support/fixtures.ts` |
| Formatting | Prettier with the Tailwind class sorter |

### 9.3 Small-slice execution pattern

1. **Plan first.** The agent reads `AGENTS.md`, this TRD, the contracts and the code, and writes
   `docs/plans/f<N>_prs.md`. It stops. The owner answers the open questions in the file.
2. **One step at a time.** The owner asks the agent to do (or explain) one step. Each step ends with
   `npm run verify:fast` green.
3. **Small pull requests:** about 400 changed lines or fewer, generated files excluded. One branch per
   PR: `f<N>/pr<NN>`.
4. **Tests in the same step** as the behavior. Pure logic first (reducers, state machines) with unit
   tests; then the UI; then the e2e flow.
5. **Report:** after each PR the agent adds a report to the plan file with the `npm run verify` table.
6. **Explain.** Every plan step has *Why*, *Concepts*, *Files*, *Key code*, *Tests*, *How to check it
   yourself*, *Common mistakes* (section 9.7).

### 9.4 Verification commands

| Command | Steps | Time (laptop) |
| --- | --- | --- |
| `npm run verify:fast` | format, typecheck, lint, logical-CSS check, API types, licenses, unit tests | ~30 s |
| `npm run verify` | the above + production build, bundle budget, e2e (Chromium, English UI with right-to-left content checks) | ~1–2 min today; ≤ 5 min target (FQA-13) |
| `npm run test:e2e:all` | e2e in Chromium, Firefox, WebKit, mobile viewport | nightly in CI |
| `npm run test:integration` (F1) | Production build with `vite preview --port 3000` or reuse the server on port 3000. One worker, one project. Setup checks the backend, Keycloak and the BC-01 web origin, and from F3 Mailpit (`LALO_MAILPIT_URL`, default `http://localhost:8025`). From F3 a test may write data (F3 Q19): it uses a unique address per run, removes what the API lets it remove and deletes its mail. Keycloak accounts and accepted invitations stay until `make reset`. | before a milestone is done |

### 9.5 Test strategy: verify behavior, not pixels

F6 Q22. The three-context integration test creates a unique group and leaves it with two members. Keep the seeded group intact.

| Layer | Tool | What | Example |
| --- | --- | --- | --- |
| Pure logic | Vitest | reducers, state machines, policies, parsers, sanitizer | `close-policy.test.ts`, `markdown.test.ts` (XSS corpus) |
| Hooks and components | Vitest + Testing Library + jsdom | rendering by role, user events, cache effects with a real `QueryClient` and a fake API | composer disables Send for blank text |
| Contract | Vitest + Ajv (test-only) | sample events valid against `contracts/realtime/schemas`; zod/mini parsers accept the same | F5 |
| E2E mocked | Playwright + `page.route()` + `context.routeWebSocket()` + `page.clock` | full flows against the production build with production CSP, with left-to-right and right-to-left content | reconnect after 1012 without duplicates |
| E2E integration | Playwright against the local stack | real Keycloak sign-in, real REST and WebSocket, two browser contexts | Mehmet sends, Ines receives (F3 flow) |
| Accessibility | `@axe-core/playwright` | WCAG 2.2 AA tags on every screen and state | every e2e test |
| Performance | Playwright + CDP (CPU throttling), `PerformanceObserver` | long tasks, DOM size, heap | F10 |

**Assertions an agent can make without looking at the screen**

- DOM and ARIA: `getByRole('textbox', { name })`, `toBeInViewport()`, `toHaveAttribute('dir', 'auto')`,
  `el.matches(':dir(rtl)')`, row counts, bounding boxes (no overlap).
- Network: `page.on('request')` checks that a retry reused the `clientMessageId`, that no request URL
  contains the invitation token, that the ticket was requested once per attempt.
- WebSocket: the test **is** the server: `context.routeWebSocket('**/v1/realtime**', ws => ...)` sends
  `session.ready`, events, `server.shutdown`, and closes with `ws.close({ code: 1012 })`.
- Time: `page.clock.install()` / `runFor()` for token refresh at 4 minutes, backoff delays, debounce.
- Visibility and focus (F4): `page.evaluate()` redefines `document.visibilityState` and dispatches
  `visibilitychange`; `addInitScript` does it before the app loads. No test hook is needed.
- Render counts (F4): Vitest with `React.Profiler` through `RenderProbe` (8.7); production builds do not profile.
- Storage and cache: `page.evaluate(() => localStorage...)`; route `/config.json` in browser tests to enable
  `features.testHooks`. Only `window.__laloTest__.queryKeys()` is exposed, with keys only. Staging and production reject this flag.

FakeApi installs FakeRealtime for every mocked flow. See FQA-07 in `e2e/realtime/connection.spec.ts` with
`signInLive` and `openFromSidebar`. FQA-06 measures from a socket event to DOM insertion with a MutationObserver.
The integration test uses two signed-in contexts and checks delivery within one second.

### 9.6 Content direction and accessibility verification recipe

- Every e2e test runs in one Playwright project, `chromium` (`locale: en-US`). The `t()` fixture returns the
  English string.
- Content: `el.matches(':dir(rtl)')` for a Persian paragraph and `:dir(ltr)` for an English one, in the same
  conversation; each line of a mixed message gets its own direction; a Persian name inside an English sentence
  sits in `<bdi>`.
- Static: `npm run check:rtl` on every verify.
- axe: `expectNoA11yViolations(page)` after each new screen or state (dialog open, error shown).

### 9.7 What a plan step must explain to the owner

The owner is an experienced backend engineer, not a front-end specialist. A plan step is complete only
with these parts:

| Part | Content |
| --- | --- |
| Why | The user-visible problem, in two or three sentences |
| Concepts | Each front-end idea the step uses (for example "React effect cleanup", "query invalidation", "Web Locks"), explained in 2–5 plain sentences, with a backend analogy when it helps and a link to the official docs |
| Files | Paths to create or change |
| Key code | The important lines with comments; no "..." for logic |
| Tests | The test cases with their names (requirement IDs) |
| How to check it yourself | Commands, and what to look for in the browser: DevTools Network/Application tabs, TanStack Query Devtools, React DevTools |
| Common mistakes | What usually goes wrong and how to see it |
| Review checklist | What to look at in the diff |

### 9.8 What agents must not do

- Use `waitForTimeout`, `sleep` or retries to make a test pass.
- Assert only with screenshots or snapshots.
- Disable a lint rule, a type check or a test without a written reason that the owner approved.
- Add a dependency, an origin, a storage key or an HTML sink that the plan did not name.
- Invent an API endpoint, a field or an event. Read `contracts/`.
- Push, pull or rewrite Git history.

---

## 10. Environments, configuration, security and handover

### 10.1 Environments

| Environment | Web app URL | API | Keycloak | How the app runs |
| --- | --- | --- | --- | --- |
| Design preview | `http://127.0.0.1:3000/dev/preview` | none | none | `npm run dev`, sample data |
| Local | `http://127.0.0.1:3000` | `http://127.0.0.1:8080` through the Vite proxy (`/v1`, REST + WebSocket) | `http://localhost:8180/realms/lalo` | `npm run dev` + backend `make up && make run` |
| E2E (mocked) | `http://127.0.0.1:4173` | mocked by Playwright | mocked | `vite preview` of the production build with production headers |
| Dev | `https://app.dev.lalo.example` (example) | same origin `/v1` | `https://auth.dev.lalo.example/realms/lalo` | container image + `config.json` (W2) |
| Staging | `https://app.staging.lalo.example` | same origin | `https://auth.staging.lalo.example/realms/lalo` | same image (W2) |
| Production | `https://app.lalo.example` | same origin | `https://auth.lalo.example/realms/lalo` | same image (W3) |

Keep the app, the API and Keycloak on **one registrable domain** (`*.lalo.example`): Keycloak cookies
stay first-party, and browsers' tracking protection does not interfere with sign-in (FQ-12).

### 10.2 Runtime configuration (FE-ADR-008)

The same build runs everywhere. Each environment serves its own `/config.json` (for example from a
Kubernetes ConfigMap). The app loads it with `cache: 'no-store'` before rendering and validates it with
`zod/mini` (`src/shared/config/runtime-config.ts`).

| Field | Example | Rule |
| --- | --- | --- |
| `environment` | `production` | `local`, `test`, `dev`, `staging`, `production` |
| `apiBaseUrl` | `/` | `/` = same origin; else an absolute URL (HTTPS outside local) |
| `realtimeUrl` | `null` | `null` = `ws(s)://<page host>/v1/realtime`; else `ws(s)://...` (WSS outside local) |
| `oidc.authority` | `https://auth.lalo.example/realms/lalo` | HTTPS outside local |
| `oidc.clientId` | `lalo-web` | |
| `oidc.redirectPath` / `postLogoutRedirectPath` | `/callback` / `/signed-out` | must equal these paths at boot |
| `oidc.scope` | `openid profile email` | reject at boot if it includes `offline_access` |
| `features.devPreview` | `false` | must be `false` in staging and production (validated) |
| `features.testHooks` | `false` | Reject true in staging and production |

`config.json` is public: never put a secret in it. Build-time variables (`import.meta.env`) are used only
for `DEV`/`PROD` switches.

### 10.3 Hosting and caching (W1)

- An unprivileged static web server container (for example `nginxinc/nginx-unprivileged`, BSD-2-Clause)
  serves `dist/`, behind Traefik. Same-origin routing: `/v1/*` (including the WebSocket upgrade) goes to
  the backend; everything else to the web app (FE-ADR-009, BC-03).
- Cache headers: `/assets/*` (hashed names) `public, max-age=31536000, immutable`; `index.html` and
  `config.json` `no-cache`. SPA fallback: unknown paths return `index.html` (except `/v1/*` and
  `/assets/*`).
- Compression: Brotli and gzip at the edge.
- Deploys are atomic: new assets first, then `index.html`. Old assets stay for 24 hours so open tabs can
  still load lazy chunks. A failed lazy chunk load shows "A new version is available. Reload."

### 10.4 Security headers and CSP

Defined once in `config/security-headers.ts`. `vite preview` sends them, so every e2e test runs under
the production CSP and fails on any violation. The platform copies the same values (W1).

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self';
  img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://auth.lalo.example;
  worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none';
  frame-ancestors 'none'; form-action 'self' https://auth.lalo.example
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
Strict-Transport-Security: max-age=63072000; includeSubDomains   (at the edge, backend TRD 12.6)
```

- No inline scripts or styles anywhere (`index.html` has none; Vite emits none; React sets styles through
  the CSSOM, which CSP allows).
- Trusted Types (`require-trusted-types-for 'script'`): evaluated in F10 in report-only mode first.
- `Referrer-Policy: no-referrer` and `<meta name="referrer" content="no-referrer">`: no URL leaves the app
  in a `Referer` header.

### 10.5 Invitation fragment handling (ORG-05, ORG-06)

Invitation links look like `https://app.lalo.example/invite#<token>` (backend TRD 12.7:
`<link-base>#<token>`, local link base `http://127.0.0.1:3000/invite`). The token is 43 base64url
characters; the backend stores only its SHA-256 hash. The app uses path routing, so the form is
`/invite#<token>`, not `#/invite#<token>`.

1. `main.tsx` imports `app/boot/invite-fragment-guard.ts` **first**. ES modules run in import order, so
   no other app module runs before it.
2. On `/invite` with a fragment: read `location.hash`, then **immediately**
   `history.replaceState(history.state, '', '/invite' + location.search)` — before validation, so even a
   malformed token leaves the URL.
3. Validate `^[A-Za-z0-9_-]{43}$`. Valid: store `{ token, capturedAt }` in **local storage** under
   `lalo.invite.pending` for at most 30 minutes (F3 Q5). Every tab of the app sees it, so a verification link that the
   mail program opens in a new tab still finds it. The start removes an older value. Invalid: store nothing; show
   "This invitation link is not valid".
4. F3: `GET /v1/invitations/{token}` (public, **no** `Authorization`, `cache: 'no-store'`,
   `referrerPolicy: 'no-referrer'`) shows organization, inviter and expiry. The query key is
   `['invitation-preview']`, never the token. `gcTime: 0`.
5. Not signed in: "Sign in" / "Create account" (Keycloak, `prompt=create`). The token waits in local
   storage; the OIDC `state` carries `returnTo=/invite`.
6. Signed in: show the preview, an optional username field and a "Join {org}" button. Never accept automatically
   (F3 Q4). Join sends `POST /v1/invitations/{token}/accept` with `{ username }` or `{}` → 200 → clear the
   token → go to `/o/:orgId`. Signed in without a token: "You are signed in. Open the link in your invitation email
   again to join."
7. Results (F3 Q3). A **final** result clears the token; the others keep it.

   | Step | Result | Final? | The page shows |
   | --- | --- | --- | --- |
   | preview | 404 `INVITATION_NOT_FOUND`, 410 `INVITATION_EXPIRED`, 400 (bad token) | yes | the code's text |
   | preview | 409 `INVITATION_ALREADY_USED` | yes | the text, and "Go to your organizations" when signed in |
   | preview | 429, network, 5xx | no | the text and Try again |
   | accept | 200 | yes | the organization opens |
   | accept | `INVITATION_NOT_FOUND`, `INVITATION_EXPIRED`, `MEMBER_LIMIT_REACHED`, `PROFILE_EMAIL_CONFLICT` | yes | the text |
   | accept | `INVITATION_ALREADY_USED` | yes | the text and "Go to your organizations" |
   | accept | 403 `INVITATION_EMAIL_MISMATCH` | yes | the text and a Sign out button ("…then open the invitation link again") |
   | accept | 409 `USERNAME_TAKEN`, 400 on `username` | no | the error on the username field |
   | accept | 403 `EMAIL_NOT_VERIFIED`, 401, 413, 429, network, 5xx, an unknown code | no | the text; Join works again |

8. Sign-out also removes the token (10.7).

Tested in F0: unit tests (`capture-invite-fragment.test.ts`) and e2e (`invite-fragment.spec.ts`: no
request URL and no history entry contains the token). F3 adds the local storage cases, the outcome table, the
token-leak test of the whole flow and the PRD F2 integration test, which opens the verification link in a new tab.

### 10.6 XSS and content security

| Control | Where |
| --- | --- |
| Raw HTML in messages is text | `markdown-it` `html: false` |
| Allowlist sanitizer, no `class`/`style`, safe URL schemes | DOMPurify private instance in `shared/content/markdown.ts` |
| One HTML sink with a branded input type | `SafeHtml` + ESLint `no-restricted-syntax` |
| No `eval`, no `new Function`, no inline script | CSP + ESLint |
| No HTML paste into the composer | F7 Q7. ClipboardImportExtension accepts only text/plain for paste and drop |
| Links | `rel="noopener noreferrer nofollow"`, `target="_blank"`, full URL in `title` |
| Names and group names | React text nodes only (escaped), `<bdi>` |
| Search snippets (F8) | Parts `{text, match}` from the server become React text nodes and `<mark>`, only through `<Snippet>`; never `SafeHtml`, never an HTML string |
| XSS corpus test | one list, `attacks.test-data.ts`, for `markdown.test.ts` and `Snippet.test.tsx` (script, img onerror, javascript:/data:/vbscript: links, svg, iframe, style overlay) |

F7 Q4, Q16. Use toSafeHref for links. Add https:// for a bare host in the dialog. The link title shows the actual address.

F7 Q9. No new storage keys. The only persisted draft uses the existing re-sign-in record.

### 10.7 Browser storage inventory

| Key | Storage | Content | Lifetime | Cleared on sign-out |
| --- | --- | --- | --- | --- |
| `lalo.auth.v1` | localStorage | OIDC token set (access, refresh, id token, expiry) — F1 | until refresh fails or sign-out | yes |
| `lalo.ui.lastOrg.v1` | localStorage | Last opened organization `{ userId, orgId }` | Until changed or access is lost | No. Use only for the same user and a current membership. |
| `oidc.*` (library state) | localStorage | PKCE verifier and state during a redirect via prefix store | 15 min | yes |
| `lalo.invite.pending` | localStorage (F0–F2: sessionStorage; F3 Q5) | invitation token + time | ≤ 30 min; the start removes an older value; cleared on every final result (10.5) | yes |
| `lalo.reauth.v1` | sessionStorage | user ID, `returnTo` (with the query, so also search text) and draft for the same user only. The "sign in again" screen itself passes only the path to `oidc.*` (F8 D-23) | ≤ 10 min | yes |

No IndexedDB, Cache Storage or service worker in Phase 1. A new key needs a row here and an entry in
`StorageKeys`. The retired key `lalo.ui.locale` (language picker, F0–F1) is removed once at start (F2 PR 00).

### 10.8 Privacy and telemetry

- No third-party scripts, analytics or error SaaS (PRD C1, NFR-11).
- Logs and error reports contain error names, API `code`, `traceId`, route templates
  (`/o/:orgId/c/:conversationId`) — never message text, names, group names, email addresses, tokens,
  tickets, query strings or full URLs.
- Client error reporting goes to a self-hosted endpoint (OpenTelemetry Collector OTLP/HTTP or a backend
  route) when the platform provides one (FQ-07, W3). Until then: `console.error` with safe fields only.
- Product metrics that need app events (PRD section 11, "searches with a result opened") wait for a
  privacy-reviewed events endpoint (FQ-07).

### 10.9 Dependencies and licenses

Ajv 8.20.0 and ajv-formats 3.0.1 are pinned test dependencies for schema and format checks.

- `config/license-policy.json` + `npm run check:licenses` (part of `verify`). Production packages:
  MIT, MIT-0, Apache-2.0, BSD-2/3-Clause, ISC, 0BSD, BlueOak-1.0.0, CC0-1.0, PostgreSQL, Zlib, MPL-2.0,
  PSF-2.0. Development tools may also use CC-BY-4.0/3.0, Unlicense and EPL-2.0.
- **LGPL and EPL in the browser bundle need a reviewed exception:** a bundle combines code (static
  linking), which can trigger their conditions. GPL, AGPL, BUSL, SSPL and Elastic are never allowed.
- `markdown-it` pulls in `argparse` (PSF-2.0) for its command-line tool; it is not in the browser bundle.
- DOMPurify is dual-licensed; Lalo uses it under Apache-2.0.
- Fonts: the UI uses system fonts. Persian user content also renders with system fonts. Vazirmatn (OFL-1.1)
  would improve it but is not in the policy yet (FQ-05).
- To add a package, the plan states: purpose, license, gzip size, maintenance (last release, open
  issues), alternatives. Exact versions only (`.npmrc save-exact`).

### 10.10 CI

`.github/workflows/verify.yml` runs `npm ci`, installs Chromium, runs `npm run verify` on every pull
request and push to `main`, and a nightly cross-browser job (`test:e2e:all`). It works on GitHub Actions;
for Forgejo Actions (backend ADR-018) copy it to `.forgejo/workflows/` and set the runner label. Until
the platform phase, the local `npm run verify` result in the PR report is the merge gate, as in the
backend (development guide v2).

### 10.11 Handover to the front-end team

| Topic | Convention |
| --- | --- |
| Entry points | `README.md` → `docs/TRD.md` → `AGENTS.md` → `docs/plans/` |
| Ownership | One owner per feature folder (`CODEOWNERS` when the team exists) |
| Decisions | New FE-ADR in section 13 + changelog entry; never silent changes |
| Code review | Definition of done in `AGENTS.md`; reviewers check tests, content direction, a11y, privacy |
| Design system | Tokens in `app.css`, primitives in `shared/ui`; a Storybook-like catalog is a candidate for W-phase (`/dev/preview` covers Phase 1) |
| Onboarding path | Day 1: local setup + `/dev/preview`. Day 2: read sections 7–8, run the e2e tests in UI mode. Day 3: pick a small issue with a plan file. |
| Glossary | Appendix A |

---

## 11. Backend and platform changes needed (BC)

| ID | Change | Where | Needed by | Why |
| --- | --- | --- | --- | --- |
| BC-01 | Done on `web/local-client` (`2c3946f`). Merge before PR 09. Add `"webOrigins": ["http://127.0.0.1:3000"]` and `"attributes": { "post.logout.redirect.uris": "http://127.0.0.1:3000/signed-out" }` to the `lalo-web` client in `dev/keycloak/import/lalo-realm.json`; recreate the Keycloak container | backend repo, local realm | F1 | The browser calls Keycloak's token endpoint cross-origin (CORS needs web origins). Sign-out needs an allowed post-logout redirect. |
| BC-02 | Merged on backend main (`2c3946f`). Set `lalo.realtime.allowed-origins: [http://127.0.0.1:3000]` in `application-local.yaml` | backend repo | F5 integration | The server rejects a browser WebSocket whose `Origin` is not listed (backend TRD 10.1). |
| BC-03 | Same-origin edge routing: `/v1/*` on the app host to the backend, or CORS with `Access-Control-Max-Age` if not | platform (P3) / ADR | W2 | Avoids a CORS preflight before every bearer request (FE-ADR-009) |
| BC-04 | Mark always-present response properties `required` in OpenAPI (springdoc customizer) | backend, before milestone 21 | W-phase (must). F4 keeps hand-written strict models (F4 Q25) | Generated types are all-optional today (FQ-03) |
| BC-05 | Done in backend TRD 0.3.31 and merged (`acccc57`): parts `{text, match}`, plain text (F8 Q1). Synced into `contracts/` on 25 December 2026 | backend milestone 17 | F8 | Snippets must not need a second HTML sink (FQ-09) |
| BC-06 | Done in 0.3.19. Update backend TRD 12.1 "Web clients (later)" to point to FE-ADR-002 | backend docs | F1 | The decision moves from "BFF later" to "public client now, BFF option kept" |
| BC-07 | Per-environment `lalo-web` redirect URIs and web origins in the realm code | platform (P3) | W2 | Exact redirect URIs per environment (backend TRD 12.1) |
| BC-08 | Withdrawn 19 December 2026: the UI is English only (backend PRD Q12), so realm `lalo` keeps only `en` | — | — | — |
| BC-09 | Done in CO2 PR 2. OpenAPI omits 404 for operations without path variables, including `GET /v1/me`. | Backend contract | F2 | The generic `404 NOT_FOUND` applies only to unknown routes (F2 Q18). |
| BC-10 | Done in CO2 PR 1. OpenAPI lists `409 SLUG_TAKEN` on `PATCH /v1/orgs/{orgId}` and alongside `IDEMPOTENCY_KEY_IN_USE` on `POST /v1/orgs`. | Backend contract | F2 | The app can explain when a short name is already in use. |
| BC-11 | Done in CO2 PR 1. OpenAPI lists `404 MEMBER_NOT_FOUND` and `409 LAST_OWNER` for both `PATCH` and `DELETE` on `/v1/orgs/{orgId}/members/{userId}`. It also lists `409 CANNOT_REMOVE_SELF` for `DELETE` and `409 LAST_OWNER` for `POST /v1/orgs/{orgId}/leave`. | Backend contract | F3 | The app can explain why a role change, removal or leave request failed (F3 Q1). |
| BC-12 | Done in CO2 PR 3. Every OpenAPI `nickname` description follows backend TRD 0.3.28 §9.2 and PRD 0.4.1. Apps reject nonempty nicknames with fewer than two visible characters and show `@username` when a nickname is missing or too short (§8.11). | Backend docs and contract | F3 | Web and mobile apps must show the same name (F3 Q6). |
| BC-13 | Allow any string for system.type in message.created.json | Backend contract | F5 Q15 | Match REST |
| BC-15 | OpenAPI should reference ValidationProblem with errors for 422 NOT_ACTIVE_MEMBERS on create and add and 403 REMOVED_BY_CREATOR on add | Backend contract | F6 Q7 | Backend TRD 9.4 specifies indexed errors missing from the schemas. |
| BC-14 | Remove additionalProperties: false for SYSTEM in that schema | Backend contract | F5 Q15 | Allow new fields |
| BC-16 | Done. The rest of the search contract of backend TRD §9.2 (parameters, hits, `people`, 429 and 503), synced into `contracts/` on 25 December 2026. Still open: `SearchPersonResponse.username` should allow null, as `PersonResponse` does | backend milestone 17 | F8 Q2 | The typed client checks every search call; the app already handles a null name |

---

## 12. Risks and open questions

### 12.1 Risks

| ID | Risk | Effect | Action |
| --- | --- | --- | --- |
| FR-01 | Tokens in `localStorage` can be read by injected script (XSS). The pending invitation token waits there too, for at most 30 minutes (F3 Q5) | account takeover until the refresh chain is revoked; the invitation token lets only the invited, verified address join | CSP without inline script, one HTML sink, DOMPurify, no third-party scripts, refresh rotation, BFF path kept open (FE-ADR-002) |
| FR-02 | A race between tabs reuses a rotated refresh token | session ends for the user | Web Locks single flight + re-read inside the lock; e2e with two pages (F1) |
| FR-03 | Real-time events lost or reordered | wrong or missing messages | REST source of truth, gap fill, reconcile on every ready, version gates (7.8) |
| FR-04 | Re-render storms on busy organizations | slow UI on low-end devices | slice selectors, memo rows, render-count tests, profiling in F10 |
| FR-05 | AI tools generate outdated APIs (Tailwind v3, React Router 6, `LexicalComposer`) | broken builds, drift | version table in `AGENTS.md`, lint rules, review checklist in the AI Studio guide |
| FR-06 | Backend contracts change during Phase 1 | compile errors, runtime surprises | `contracts:sync` + generated types + contract tests; breaking changes caught by the backend's oasdiff |
| FR-07 | Content direction regressions | Persian or mixed text shows in the wrong direction or order | `:dir()` assertions on content in e2e, `<bdi>` for names, `check:rtl` |
| FR-08 | More than 10 tabs per user hit the session limit (4003) | real-time stops in extra tabs | banner + slow retry; leader-tab shared socket is the documented upgrade (FE-ADR-004) |

### 12.2 Open questions

| ID | Question | Owner | Needed by |
| --- | --- | --- | --- |
| FQ-01 | Same-origin routing for `/v1` on the app host (FE-ADR-009), or a separate API host with CORS? | Platform, tech lead | W2 |
| FQ-02 | Answered on `web/local-client` (F1 Q10) | Tech lead | F1, F5 |
| FQ-03 | When does the backend mark required response properties (BC-04)? F4 keeps strict models by hand until then (F4 Q25) | Backend | W-phase |
| FQ-04 | Answered 19 December 2026 (backend PRD Q12): English only, left to right; user content keeps both directions | Product | F2 |
| FQ-05 | F7 Q12. Keep system fonts. Vazirmatn still needs license approval. | Legal | Later |
| FQ-06 Review F1 §4 and Q2–Q4, Q8 before PR 09 (package sent by owner). | Security sign-off for FE-ADR-002 (public client, tokens in `localStorage`, rotation, Web Locks) Review F1 §4 and Q2–Q4, Q8 before PR 09 (package sent by owner). | Security | F1 |
| FQ-07 | Where do client error reports and privacy-safe product events go (OTel Collector OTLP/HTTP or a backend route)? | Platform, product | W3 |
| FQ-08 | Browser support matrix (FQA-11): confirm "last 2 versions + Firefox ESR + Samsung Internet" | Product | F10 |
| FQ-09 | Answered by backend milestone 17: parts `{text, match}` (F8 Q1, BC-05) | Backend | F8 |
| FQ-10 | Answered in the F6 plan, Q2 (copy in TRD 8.4 and `en.json`) | Product, design | F6 |
| FQ-11 | F7 Q9. Memory only with the forced sign-in exception (§7.2.5). | Product | Resolved for Phase 1 |
| FQ-12 | Production domain names (app, API, auth) on one registrable domain | Platform | W2 |
| FQ-13 | Should the app list the signed-in person's pending invitations (`GET /v1/me/invitations`, join by invitation ID), so an invitation also works on another device or after 30 minutes? Backend PRD Q14 (F3 Q5 follow-up; about 2–3 backend days, contract change) | Product, backend | Not planned (after beta feedback) |

---

## 13. Frontend Architecture Decision Records

Each FE-ADR: context, decision, alternatives, consequences. Status "Accepted" means the tech lead
accepted it on 16 December 2026; "Proposed" needs the named owner.

### FE-ADR-001: React SPA with Vite and strict TypeScript

- **Decision:** one client-rendered SPA, React 19 + TypeScript strict + Vite 8. No SSR, no meta-framework.
- **Why:** the app is behind sign-in (no SEO), static files are simple to host on own servers (TC-01),
  largest hiring pool.
- **Alternatives:** Next.js/React Router framework mode (needs a Node server), SvelteKit, Angular, Solid.
- **Consequences:** fast first load needs bundle discipline (FQA-01); everything runs in the browser.
- **Status:** Accepted (project decision).

### FE-ADR-002: Public OIDC client with shared token storage and cross-tab single-flight refresh

- **Decision:** Public `OidcClient` with PKCE S256 and fragment responses. `AuthSession` owns timers
  and shared localStorage tokens. Re-read inside a Web Lock before refresh. On `invalid_grant` end
  only the failed token set. Sign out by form POST. No BFF in Phase 1.
- **Why:** Keycloak rotates refresh tokens (`refreshTokenMaxReuse: 0`); tabs must share one chain and
  refresh one at a time. Memory-only tokens would force a redirect in every new tab and cannot share a
  chain safely across frozen tabs.
- **Alternatives:** (a) BFF with HttpOnly cookies — most secure, but adds a server component (P1) and
  WebSocket ticket changes; (b) tokens in memory + `BroadcastChannel` — breaks with frozen tabs and
  reloads; (c) `keycloak-js` — no cross-tab coordination either, iframe-based check-sso suffers from
  third-party cookie blocking; (d) SharedWorker owner — not supported in all target mobile browsers.
  (e) `UserManager` starts its own timers and keeps another user copy.
- **Consequences:** XSS is the main threat → CSP, one HTML sink, DOMPurify, no third-party code. Tokens
  survive reloads (better UX). Moving to a BFF later changes `features/auth` and the API middleware only.
- **Status:** Proposed — needs security sign-off (FQ-06).

### FE-ADR-003: TanStack Query is the only server-state store; real-time collections are reducer-managed entries

- **Decision:** all server data in TanStack Query. The conversation list and each timeline are single cache
  entries with explicit state objects (7.5, 7.6), changed only by pure, unit-tested reducers. Read-mostly
  paged lists use `useInfiniteQuery`.
- **Why:** gap fill, jump-to-seq, trimming and re-sorting are hard with infinite-query pages; pure reducers
  are easy for agents to test.
- **Alternatives:** infinite queries everywhere; a normalized client store (Redux Toolkit, Zustand) next to
  Query (two sources of truth); a sync engine.
- **Consequences:** a little custom code for windows; one place to look for any server data.
- **Status:** Accepted.

### FE-ADR-004: One WebSocket per tab; REST is the source of truth; reconcile after every `session.ready`

- **Decision:** each tab owns its connection. Every (re)connect reconciles over REST before applying
  buffered events.
- **Why:** simple, and matches the backend guarantees (best-effort push, backend TRD 10.4).
- **Alternatives:** leader tab with a shared socket over `BroadcastChannel` (fewer sockets, more code);
  SharedWorker (mobile support gaps).
- **Consequences:** a user with more than 10 tabs gets 4003 in extra tabs (FR-08).
- **Status:** Accepted for Phase 1.

### FE-ADR-005: Markdown with markdown-it and DOMPurify into one SafeHtml sink

- **Decision:** One grammar for loading, writing and rendering (F7 Q1). markdown-it (`html: false`, subset rules) → DOMPurify (strict allowlist, no `class`/`style`)
  → LRU cache → `SafeHtml`.
- **Why:** fast for many rows, small, two independent safety layers, one audited sink.
- **Alternatives:** react-markdown/remark (React elements, larger and slower), marked + DOMPurify, render
  Lexical state as HTML (couples reading to the editor).
- **Status:** Accepted.

### FE-ADR-006: Lexical composer with the extension API; Markdown on the wire

- **Decision:** Lexical 0.54 `LexicalExtensionComposer`, RichTextExtension with transformers only for typing (F7 Q1). Use the shared reader and writer (§8.5); the message is Markdown text.
- **Why:** robust IME and mobile input, accessible contenteditable, per-paragraph `dir="auto"`, MIT license.
- **Alternatives:** `<textarea>` (no inline formatting), TipTap/ProseMirror (larger), Slate.
- **Status:** Accepted.

### FE-ADR-007: Tailwind CSS v4, CSS-first, logical properties only

- **Decision:** `@theme` tokens in `app.css`, logical utilities only; no `rtl:`/`ltr:` variants while the UI is
  left to right (backend PRD Q12).
- **Why:** content elements with `dir="auto"` align with their own text; a later right-to-left UI needs no
  second stylesheet; small CSS; static check possible.
- **Status:** Accepted.

### FE-ADR-008: Runtime configuration file

- **Decision:** `/config.json` per environment, validated at boot.
- **Why:** build once, deploy the same image to dev, staging and production.
- **Alternatives:** build-time `VITE_*` variables (one build per environment).
- **Status:** Accepted.

### FE-ADR-009: Same-origin deployment of the web app and `/v1`

- **Decision:** route `/v1/*` on the app host to the backend.
- **Why:** no CORS preflight before each bearer request (latency on mobile), simpler CSP, no CORS
  configuration in the backend. The `api.` host stays for mobile and other clients.
- **Status:** Proposed — needs platform agreement (FQ-01, BC-03).

### FE-ADR-010: Sequence numbers as safe JavaScript integers

- **Decision:** `number` with `toSeq()` checks at every boundary; no `bigint`.
- **Why:** `bigint` complicates every comparison, key and JSON parse for a range that will never be used.
- **Status:** Accepted.

### FE-ADR-011: React Router 8 in data mode

- **Decision:** `createBrowserRouter` + `RouterProvider`, lazy routes, `errorElement`.
- **Alternatives:** TanStack Router (better type safety, smaller hiring pool, newer APIs that AI tools know
  less well).
- **Status:** Accepted.

### FE-ADR-012: Typed REST client generated from the committed contract

- **Decision:** `contracts/openapi.json` (copied from the backend) → openapi-typescript → openapi-fetch.
  Drift check in `verify`.
- **Alternatives:** orval / openapi-generator (generate full clients and hooks; more code, depends on stable
  `operationId`s), hand-written types.
- **Status:** Accepted.

### FE-ADR-013: Testing with Vitest and Playwright, network-level mocks, axe in every e2e test

- **Decision:** Vitest for logic and components; Playwright for flows with `page.route`,
  `context.routeWebSocket` and `page.clock`; one English project with right-to-left content checks (9.6); axe
  and a CSP guard in the shared fixture.
- **Alternatives:** MSW (another mocking layer; Playwright routing already tests the real client code),
  Cypress, Vitest browser mode for components (candidate later).
- **Status:** Accepted.

### FE-ADR-014: i18next with one English catalog in Phase 1

- **Decision:** keep i18next and react-i18next with typed keys and one catalog, `en.json`. No language picker,
  no runtime direction change (backend PRD Q12, 19 December 2026).
- **Why:** one place for every UI string (simple English review, plurals, safe interpolation with `<bdi>`); a
  later language is a new catalog.
- **Alternatives:** plain strings in components (smaller, but a later language means extracting every
  string again); keeping the Persian catalog dormant (two catalogs and two e2e runs for no user).
- **Status:** Accepted.

### FE-ADR-015: `zod/mini` for runtime validation at trust boundaries

- **Decision:** validate `config.json` and every WebSocket event with `zod/mini`; trust REST responses
  (typed by the contract) to keep the hot path fast.
- **Why:** `zod/mini` saved 16 KiB gzip against classic zod in the entry bundle.
- **Status:** Accepted.

---

## Appendix A — Glossary for backend engineers

| Term | Meaning in this app |
| --- | --- |
| SPA | Single-page application: one HTML page; JavaScript changes the screen without full page loads |
| Component | A function that returns UI for some input (`props`). React calls it again when its input or state changes ("re-render") |
| Hook | A function starting with `use` that a component calls to use state, effects or context |
| Effect | Code that runs after rendering to sync with something outside React (timers, subscriptions). Needs cleanup |
| TanStack Query cache | A read-through cache keyed by arrays (`['org', id, ...]`). Like a client-side cache with TTL (`staleTime`), eviction (`gcTime`) and invalidation |
| Mutation | A write request with retry, pending and error state |
| Virtualization | Render only the rows on screen; like paging the DOM |
| `dir="auto"` | The browser picks text direction from the first strong letter of the element's text |
| Logical properties | `margin-inline-start` instead of `margin-left`: "start" is left in LTR and right in RTL |
| CSP | Content Security Policy: a header that tells the browser which scripts and connections are allowed |
| PKCE | Proof Key for Code Exchange: protects the OIDC code flow for public clients without a secret |
| Web Locks API | A browser mutex shared by all tabs of one site (`navigator.locks`) |
| Hydration | Not used here (no SSR) |
