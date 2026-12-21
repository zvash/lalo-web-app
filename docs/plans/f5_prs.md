# Milestone F5 — Real-time: PR plan

Status: **Done** on the branch `mf5/agent` (2026-12-21), not merged.

Sources read: `AGENTS.md`, `CLAUDE.md`; `docs/TRD.md` sections 1.3, 3, 4.2, 6, 7.1–7.11 (7.8 all), 8.2, 8.6–8.8, 8.10,
9.5, 9.7, 9.8, 10.2, 10.4, 10.7–10.9, 11, 12, FE-ADR-004, FE-ADR-010, FE-ADR-015; `docs/TRD-changelog.md` (0.5.0);
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (rules, plan file structure, prompts, F4, F5, learning path,
open questions); `docs/plans/f4_prs.md` (structure, primer E1–E15, steps 2.2, 3.2, 7.x, section 8 answers, section 9
forms and reports, decisions D-01–D-10); `docs/plans/prompts/milestone_f4.md`; `contracts/realtime/asyncapi.yaml` and
all twelve files in `contracts/realtime/schemas/`; `contracts/openapi.json` (`POST /v1/realtime/tickets`,
`RealtimeTicket`, `MessageResponse`, `SystemEventResponse`, `MeResponse`). Backend: `../lalo-backend/docs/TRD-v3.md`
§§8.3, 8.4, 9.2 (realtime tickets), 9.5 (realtime errors), 9.6, 10.1–10.5, 14.8, 14.9; `PRD-v3.md` CHT-05, CHT-09,
CHT-11, ID-11, ID-12, NFR-02; `m13_prs.md` (facts F1–F18, decisions Q1–Q19, reports); `dev/watch.sh`,
`dev/http/realtime.http`, `compose.yaml`, `src/main/resources/application{,-local}.yaml` (BC-02 is on `main`:
`allowed-origins: [http://127.0.0.1:3000]`, commit `2c3946f`).
Code: `src/features/realtime/**` (close policy), `src/shared/lib/{backoff,seq,page-attention,report-error,notifications}.ts`,
`src/shared/api/{client,problem,models,chat,query-keys,index}.ts`, `src/shared/config/runtime-config.ts`,
`src/features/{timeline,conversations}/**`, `src/app/{access-loss,conversation-exit,org-exit,test-hooks}.ts`,
`src/app/routes/{RootLayout,SignedInGate,OrgLayout,ConversationPage}.tsx`, `src/app/shell/AppShell.tsx`,
`src/app/providers/AppProviders.tsx`, `src/main.tsx`, `src/features/auth/model/{auth-session,ports}.ts`,
`src/shared/ui/{NotificationArea,RenderProbe}.tsx`, `src/test/**`, `e2e/support/**`, `e2e/**/*.spec.ts`,
`e2e-integration/**`, `config/{security-headers.ts,license-policy.json,bundle-budget.json}`, `vite.config.ts`,
`playwright*.config.ts`, `vitest.config.ts`, `eslint.config.js`, `scripts/{verify,check-rtl-classes,check-licenses}.mjs`,
`package.json`. Installed: TanStack Query 5.108.7 (`queryClient.query()` replaces the deprecated `fetchQuery`), zod
4.6.7 (`zod/mini`: `z.guid`, `z.iso.datetime`, `z.int` = safe integers, `z.discriminatedUnion`), Playwright 1.66
(`page.routeWebSocket`, `context.routeWebSocket`, `page.clock`).

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner) (G1–G16; the F2 primer
C1–C17, the F3 primer D1–D12 and the F4 primer E1–E15 still apply). Then read [Design](#4-design), the list of
[differences between the documents](#26-where-the-documents-disagree-or-are-silent) and the
[open questions](#8-open-questions): twenty-three points where the TRD, the contracts and the backend milestone 13 plan
are unclear or differ, or where I suggest a design. **The code in [section 6](#6-steps) implements the recommended
option of every question.** When you choose another option, the question's **Effect** line says what changes.

**How the code in this plan was checked.** In a scratch copy outside your repository (your working tree is unchanged),
I added every file of section 6 to the F4 code on `main` (`c2b8cdf`) with your installed packages, plus `ajv` 8.20.0 and
`ajv-formats` 3.0.1, and ran `npm run verify:fast`: format, `tsc -b`, ESLint, the logical-CSS check, the API types,
the license check and all Vitest tests passed (557 tests; `main` has 416). `vite build` and the bundle check passed:
the entry chunk grows from 154.6 to 155.7 KiB gzip (limit 170) and the new `realtime` chunk is 5.6 KiB. The Playwright
specs of PRs 11–13 type-check (`tsc -p tsconfig.node.json`) and pass ESLint and Prettier, but **they were not run**:
the scratch machine could not download Chromium. Expect small fixes when they first run (section 5.1 says how the agent
logs them). Code blocks in section 6 are copied from those checked files; modified files are shown as diffs against
`main`.

**Size.** F5 adds about 4,300 lines (about 2,600 of them tests and test data) and changes about 400. The plan has 14
PRs for a person who implements step by step; PRs 00–05 are plain TypeScript with fakes, so you can learn the
protocol and the state machine before you touch the cache or React. An agent that implements the whole milestone
works in six work packages instead ([section 5.1](#51-work-packages-for-one-agent)).

---

## 1. Deliverable

From the F5 section of the development guide. Every point has a test that proves it. Test names start with the PRD,
FQA or TRD ID (TRD 6.4). [Section 7](#7-deliverable--test) maps each point to its file and command.

**Unit and component** (Vitest)

- **State machine, every close code** (TRD 7.8.3, backend TRD 10.5): 1000, 1001, 1006, an unknown code, 1011, 1013,
  4004, 4005 back off with full jitter; 1012 waits `reconnectAfterMs` (or 0–5 s) and is not a failure; 4001 stops and
  starts the session end flow; 4003, 1003 and 1009 retry after 60 s. Every attempt gets a **new** ticket.
  → `transport/realtime-client.test.ts`
- **Backoff bounds**: ceilings 1, 2, 4, 8, 16, 30, 30 s, never below 250 ms; `attempt` resets after 60 s live.
  → `realtime-client.test.ts`, `shared/lib/backoff.test.ts` (exists)
- **Ticket rate limit honored**: `429` waits `Retry-After` (never less); `503` waits `max(Retry-After, backoff)`.
  **No ticket while offline**; `online` asks at once. → `realtime-client.test.ts`
- **Sleep detection**: a 5 s timer more than 30 s late reconnects at once; resume after more than 30 s frozen does the
  same; visible after more than 60 s hidden reconciles a live socket. → `realtime-client.test.ts`
- **Intake**: dedupe by `eventId` (LRU of 2,000), hold during reconciliation and replay in order.
  → `model/intake.test.ts`, `model/event-id-lru.test.ts`
- **Dispatcher** with a real `QueryClient` and a fake API: append; gap 41 → 44 makes **one** fill request; an edit before
  its create ends with the newest version; `conversation.read` clears the count; `membership.removed` leaves once.
  → `api/dispatch.test.ts`
- **Reconciliation** (TRD 7.8.5): page 1 of the list, the gap from the last message, the rendered range; an
  organization missing from `session.ready` is left only when `GET /v1/me` agrees. → `api/reconcile.test.ts`
- **Fallback polling** after 30 s without a live connection. → `api/polling.test.ts`
- **Re-render test** (TRD 8.7): one event through the real parser and dispatcher re-renders only the affected row and
  list item. → `ui/render-isolation.test.tsx`

**Contract** (Vitest + Ajv)

- Every sample frame is valid for Ajv (with the backend's JSON Schemas) **and** for the zod/mini parsers; every invalid
  sample is rejected by both; the intended differences are listed and tested; every schema file has a parser and a
  sample. → `model/events.contract.test.ts`

**End-to-end, mocked** (production build, project `chromium`; the test is the WebSocket server)

- **FQA-07**: `server.shutdown` + close 1012 → reconnect after `reconnectAfterMs` with a fresh ticket, reconciled within
  `reconnectAfterMs` + 3 s, no duplicate (the TRD 9.5 example). → `e2e/realtime/connection.spec.ts`
- Duplicate event → one row; `message.updated` before `message.created` → the newest version; gap (121, then 124) → one
  fill request and 122–124 in order; `conversation.read` from another device clears the badge; `membership.removed`
  leaves the organization (**ID-11**); close 4001 shows "Your session ended" (**ID-12**); 429 on tickets waits
  `Retry-After` (`page.clock`); offline, sleep, 4003 and polling. → `connection.spec.ts`, `e2e/realtime/events.spec.ts`
- **FQA-06**: a pushed message is in the DOM within 100 ms of its frame (measured in the page, Q19).
  → `events.spec.ts`

**End-to-end, integration** (`npm run test:integration`, real Keycloak and backend, BC-02)

- `CHT-05 (integration): Mehmet sends; Ines sees it live in under 1 s without a reload` — two browser contexts; one
  ticket for Ines; Mehmet's echo shows one row; nothing on the backend restarts. → `e2e-integration/realtime.spec.ts`

---

## 2. Baseline

### 2.1 What exists in the web app (F0–F4)

| Area | What exists | F5 uses it for |
| --- | --- | --- |
| Close policy | `features/realtime/model/close-policy.ts`: `decideAfterClose(code, { attempt, shutdownDelayMs, random })` → `reconnect` / `reconnect-slowly` (60 s) / `stop-session-ended`; 9 tests | the state machine calls it for every close |
| Backoff | `shared/lib/backoff.ts`: `backoffDelay(attempt, { baseMs 1 s, capMs 30 s, minMs 250 ms, random })` (full jitter), `retryAfterMs(header)` | ticket failures, closes |
| Errors | `ApiError` (`status`, `code`, `retryAfterMs`); `ErrorCodes.REALTIME_UNAVAILABLE`; `en.json` `errors.REALTIME_UNAVAILABLE` | ticket `429`/`503` |
| API client | one `openapi-fetch` client; bearer + one refresh after 401 + 20 s timeout; the contract has `POST /v1/realtime/tickets` → `RealtimeTicket { ticket, expiresAt }` (both required) | the ticket request |
| Config | `config.json` `realtimeUrl: null` = `ws(s)://<page host>/v1/realtime` (TRD 10.2); `vite.config.ts` proxies `/v1` with `ws: true` and keeps the `Origin` header; the local CSP allows `ws://127.0.0.1:3000` and `:4173` | the socket URL, the dev server, e2e |
| Sequence numbers | `toSeq()`, `isSeq()`, `maxSeq()` (FE-ADR-010) | `z.int()` is the same check inside the parser |
| Timeline (F4) | window reducers incl. `applyMessageCreated` (returns a gap), `applyMessagePatch` (version gate), `applyGapFill`, `refreshNewest`; `fillGap` (≤ 5 pages); `applySentMessage`; `timelineQuery` (`refetchOnMount: 'always'`); `fetchHistory`; LRU of 20; F4 Q3/Q4/Q5 | every message event; the reconciliation |
| Conversations (F4) | list reducers incl. `applyMessageCreated`, `applyMessageUpdated/Deleted`, `applyRead`, `reconcile`; cache writers `writeConversation`, `writeMessageCreated`, `writeMessageChanged`; `conversationsQuery` (`structuralSharing: false`, D-06), `conversationQuery` (upserts into the list) | events; reconcile step 3 |
| Access loss (F2) | `app/access-loss.ts` `createOrgExit` → `exit(orgId, 'NOT_A_MEMBER' \| 'ORGANIZATION_NOT_FOUND' \| 'LEFT')`, idempotent while running | `membership.removed` (ID-11) |
| Conversation exit (F4) | `app/conversation-exit.ts` for `CONVERSATION_NOT_FOUND` | `conversation.left` (Q1) |
| Session end (F1) | `auth.endSession('revoked')` → teardowns in registration order → "Your session ended. Sign in again." (`auth.sessionEnded.title`); `main.tsx` notes "F5 registers 'stop the RealtimeClient' BEFORE this line" | `session.revoked`, close 4001 (ID-12) |
| Shell | `AppShell` has an empty `connectionStatus` slot (F0, "F5: the connection banner") above `<main>` | the banner (Q8) |
| Live region | `Timeline` announces "New messages" politely when a new last row from someone else arrives at the live end (F4 D-09) | Q9 adds the sender's name |
| External stores | `createAttentionStore` (F4) and `NotificationArea` read stores with `useSyncExternalStore` | the connection store and the countdown |
| Render counts | `RenderProbe` inside memo rows; `installFakeLayout()`; F4 `render-isolation.test.tsx` | the F5 re-render test |
| e2e | `FakeApi` (routes `/v1/me`, `/v1/orgs/**`), `FakeConversations` (`receive()`, `historyQueries`, `reads`, `sends`, `Hold`), `openAcmeAs()`, `openConversation()`, test hooks (`cachedKeys`), `page-state.ts`; **no** ticket route and no WebSocket route yet | `FakeRealtime` (PR 11) |
| Integration | `signInOnKeycloak`, `orgIdBySlug`, the F4 two-context test; `playwright.integration.config.ts` runs `vite preview --port 3000` (the `/v1` proxy with `ws: true`) | the live test |

Nothing opens a WebSocket today. Once F5 starts the client, **every** page that is signed in asks for a ticket, so the
e2e suite needs a default fake server (PR 11, Q18).

### 2.2 What the backend offers today (milestone 13, contract on `main`)

| Item | Contract (backend TRD 9.2, 9.5, 10.1, 10.5; `asyncapi.yaml`) |
| --- | --- |
| Ticket | `POST /v1/realtime/tickets`, bearer, no body → **200** `{ ticket, expiresAt }`, `Cache-Control: no-store`. 43 base64url characters, single use, 30 s. Quota `realtime-ticket` **10 per minute per user**, shared by all tabs and devices. Errors: 401, 403 `EMAIL_NOT_VERIFIED`, 409 `PROFILE_EMAIL_CONFLICT`, **429** `RATE_LIMITED` with `Retry-After`, **503** `REALTIME_UNAVAILABLE` with `Retry-After: 1` (ticket store down, or the instance is shutting down) |
| Upgrade | `GET /v1/realtime?ticket=…` (WS on loopback, WSS elsewhere). Refusals before the upgrade are HTTP: 401 (used, expired or invalid ticket; inactive account), **403** (Origin not in `lalo.realtime.allowed-origins`), 503. **A browser cannot read these statuses**: it sees an `error` event and a close with code **1006** (m13 fact F13) |
| Frames | Text frames, each one JSON envelope `{ type, eventId, orgId, occurredAt, data }`. `session.ready` comes first. No compression. Client data is forbidden: text or binary → close 1003, over 4,096 bytes → 1009 |
| Heartbeat | WebSocket **ping control frames** every 25 s; two missed pongs → close 4004. The browser answers pings itself |
| Sessions | at most **10 per user** across all instances; the 11th is closed with **4003** |
| Shutdown | `server.shutdown { reconnectAfterMs: 0…5000 }` (one random value per session), then close **1012** within about 2 s |
| Close codes | 1000/1001 normal; 1003, 1009 client data; 1011 `SERVER_ERROR`; 1012 `SERVICE_RESTART`; 1013 `TRY_AGAIN_LATER` (Valkey subscription lost, slot lost, membership snapshot expired); 4001 `SESSION_REVOKED`; 4003 `TOO_MANY_SESSIONS`; 4004 `PONG_TIMEOUT`; 4005 `SLOW_CONSUMER` |
| Event types | connection: `session.ready { heartbeatIntervalMs: 25000, organizationIds }`, `session.revoked {}`, `server.shutdown`; chat (13): `message.created` (USER; no `clientMessageId`), `message.updated { id, seq, version ≥ 2, text, editedAt }`, `message.deleted { id, seq, version ≥ 2, deletedAt }`, `conversation.created` (DIRECT; GROUP from 15), `conversation.read { conversationId, lastReadSeq }`, `membership.removed { reason: left \| removed \| accountDeleted \| null }`; groups (15, done): `conversation.joined`, `conversation.left { reason, seq }`, `conversation.updated { name, creatorId, memberCount, seq }`, SYSTEM `message.created` |
| Event IDs | name-based UUIDv8 from type and natural key: a retried publish has the **same** `eventId`; connection events get a fresh UUIDv7 |
| Guarantees | best effort: lost, repeated or reordered (Valkey Pub/Sub at most once). A server-side version gate drops stale edits, deletes and reads for 24 h, but it can expire or vanish on failover, so the client gates too |
| Memberships | the socket covers **all** active organizations, also none; a join updates the filter **without** an event; a removal sends `membership.removed` within 10 s of the commit (ID-11) and stops that organization's frames |
| Account | a disabled account gets `session.revoked` and close 4001 within 5 minutes (ID-12) |

Local tools (backend TRD 14.9): `make watch USER=ines` prints Ines's frames in a terminal (websocat);
`dev/http/realtime.http` does the same in IntelliJ. Stopping the backend with Ctrl-C sends `server.shutdown` and 1012
to every socket. `docker compose stop valkey` in `../lalo-backend` makes tickets answer 503 (a Valkey outage).

### 2.3 Server rules the client mirrors

- **Order** comes from `seq` (messages) and `version` (changes), never from `occurredAt` ("times may differ across
  listener retries").
- **Dedupe** by `eventId`; **match** my own echo to the REST answer by message `id` (no `clientMessageId` in pushes).
- **Gates**: only a higher `version` changes a message; a deletion keeps its row and its text never returns; read
  positions merge by **maximum**.
- **Recovery**: after `session.ready`, refresh the conversation lists and fill gaps with `afterSeq`, keeping
  `beforeSeq` fixed while paging; refresh the visible history too, because edits and deletes keep their `seq`
  (backend TRD 8.4).
- **Outage**: poll REST every 30 s; reconnect with a fresh ticket.
- **Unknown** types and fields are ignored.

### 2.4 Seeded data for local checks

As in F4 (backend TRD 14.8): password `Local-dev-pass-1`; Mehmet–Ines DM with 40 messages; `@mehmet` and `@ines` have no
nickname. Run the app against it: `make up`, `make run`, `make seed` in `../lalo-backend`; `npm run dev` here; sign in as
Mehmet in Chrome and as Ines in a second browser profile (or an incognito window: separate storage).

### 2.5 What is missing

- zod/mini schemas for the twelve event types; the contract test with Ajv; the sample frames.
- The intake (dedupe, hold, replay), the per-conversation queue, the state machine with injected ports, the browser
  ports, the ticket fetcher.
- Cache writers for events in `timeline` and `conversations`; the dispatcher; the reconciliation; fallback polling.
- The app handle, the provider, the banner, the live-region sentence, session end and organization exit from events.
- e2e: a fake ticket endpoint and WebSocket server, frame builders, the realtime specs; the integration test.

### 2.6 Where the documents disagree or are silent

You asked for every point where the backend milestone 13 plan and our TRD differ. The table also lists gaps between the
TRD, the guide and the contracts. "Q" points to section 8; "Doc fix" means only our documents need an edit (Q23).

| # | Topic | Frontend TRD / guide | Backend (m13, TRD 10, AsyncAPI) | Plan |
| --- | --- | --- | --- | --- |
| 1 | Connection event schemas | guide: "plus `server.shutdown`, `session.revoked`, `membership.removed` from backend TRD 10.2" | all three have JSON Schemas in `contracts/realtime/schemas/` | Doc fix (Q23) |
| 2 | Backoff | `random(0, min(30 s, 1 s × 2^attempt))`, at least 250 ms | "jittered exponential backoff from 1 s up to 30 s"; AsyncAPI "1, 2, 4 seconds doubling up to 30" | Q12 |
| 3 | 4003 | retry every 60 s, banner | "wait until a slot is free" (no interval) | compatible; 60 s kept |
| 4 | 1003/1009 | report, retry every 60 s | "use REST for commands" / "fix the client" | compatible |
| 5 | No organizations | silent | the socket stays open with an empty set; a join has no event | F5 connects anyway (Q22) |
| 6 | `membership.removed` reasons | one notice "You are no longer a member of {org}." | `left`, `removed`, `accountDeleted` (from 20), `null` | Q6 |
| 7 | `conversation.read` recipients | "reads from my other devices only" (7.8.6) | "only to the reader's devices", the reading one too | harmless (maximum); Doc fix |
| 8 | `heartbeatIntervalMs` | listed in `session.ready` | 25,000; browsers cannot see pings | Q10 |
| 9 | Close after `server.shutdown` | only 1012 uses `reconnectAfterMs` | shutdown always sends the frame first; a broken flush can end in 1006 | Q11 |
| 10 | Refused upgrade | 1006 = "refused upgrade" → backoff | 401/403/503 before 101 are invisible; a wrong Origin (no BC-02) loops | compatible; the banner and polling cover it |
| 11 | SYSTEM `system.type` | — | realtime schema: enum of 7 values; REST `SystemEventResponse.type`: "Clients must accept new values" | Q15, backend request |
| 12 | SYSTEM `additionalProperties: false` | — | AsyncAPI: "Ignore unknown types and fields"; additive changes only | Q15, backend request |
| 13 | 64-bit sequence numbers | FE-ADR-010: safe JavaScript integers; unsafe → drop and reload | "Preserve exact 64-bit sequence numbers" | accepted ADR; the contract test lists it |
| 14 | Late group frames | — | frames committed before a removal can arrive after `conversation.left`; ignore them | Q1 |
| 15 | Group events | 7.8.6: "F6, backend 15" | milestone 15 is done: group frames arrive now | Q1 |
| 16 | Gap over 5 pages during reconcile | 7.8.5: "else reset to the newest page"; 7.6 (F4 Q5): keep the reader's place, "Jump to latest" | — | Q3 |
| 17 | "Refetch the visible range" | 7.8.5 step 4 | backend TRD 8.4: "Refresh visible history too" | how the cache knows the range: Q4 |
| 18 | Organization check on ready | "For an organization that is gone: membership loss" | the list is a snapshot at admission | Q5 |
| 19 | Connection states | 7.1: six UI states; 7.8.2: seven states, without `offline` and without a reconciling state | — | Q7 |
| 20 | Banner place | 8.2: "a thin banner above the timeline"; `AppShell` slot above `<main>` | — | Q8 |
| 21 | Live region | 7.8.6: "when the conversation is not focused"; guide: "incoming messages in the open conversation" | — | Q9 |
| 22 | FQA-06 method | guide: "measured with `page.clock` and `performance.now()`" | — | Q19 |
| 23 | Gap example | guide: "`seq` 41 then 44" | — | the fake DM has 120 messages: the e2e test uses 121 and 124 |
| 24 | BC-02 | TRD 11: "Done on `web/local-client`. Merge before PR 09" | merged on backend `main` (`2c3946f`) | Doc fix |
| 25 | TanStack Query | AGENTS.md version table silent | `fetchQuery` is deprecated in 5.108 (`queryClient.query()`) | Doc fix; the plan uses `query()` |

---

## 3. Concepts primer (for the owner)

Read this first. Each entry: what it is, a backend analogy, where the plan uses it, an official link. Steps refer to
these entries as **G1 … G16**. Earlier primers still apply, especially C1 (keys), C13 (live regions), D12 (two browser
contexts), E1 (immutable updates and "read after the last await"), E6 (Page Visibility), E8 (`React.Profiler`),
E10 (fake clocks) and E15 (Playwright techniques).

### G1. The browser WebSocket API, and why JavaScript cannot see ping frames

**What it is.** `new WebSocket(url)` starts an HTTP request with `Upgrade: websocket`. When the server answers
`101 Switching Protocols`, the same TCP connection carries **frames** in both directions until one side closes it. The
API is small: four events (`open`, `message`, `error`, `close`), `send()` and `close(code)`. Three details shape F5:

- **No headers.** The browser API cannot add an `Authorization` header to the upgrade. That is why Lalo first asks for a
  one-time **ticket** over normal REST (with the bearer token) and puts it into the URL (`?ticket=…`). The ticket is
  single use and lives 30 s, so a leaked URL is nearly worthless; we still never log it (TRD 10.8).
- **Refusals are invisible.** If the server refuses the upgrade (401 used ticket, 403 wrong `Origin`, 503), JavaScript
  gets no status code: only `error` and then `close` with code **1006** ("closed without a close frame"). Our client
  treats 1006 like a network loss: back off and try again with a new ticket.
- **Pings are below JavaScript.** RFC 6455 has control frames: ping, pong and close. The server sends a ping every 25 s;
  the browser answers with a pong **by itself** and never fires a `message` event for either. So the page cannot know
  whether the connection is still alive. A laptop that slept or a Wi-Fi change can leave a socket that looks `open` but
  is dead; the browser may notice only after minutes. F5 therefore watches other signals (G5) instead.

`error` carries no details and is always followed by `close`, so the client decides everything in the `close` handler
from `event.code`. The client itself always closes with 1000.

**Backend analogy.** A long-lived JDBC connection behind a pool: the TCP keep-alive runs in the driver, your code never
sees it, and you learn about a dead connection only when you use it — so pools validate connections. The ticket is like
a pre-signed S3 URL: a short-lived capability in the URL because the client cannot set headers.

**Where.** Steps 4.2, 5.2 (`browser-ports.ts`), 11.2. **Docs.**
[WebSocket (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) ·
[CloseEvent.code](https://developer.mozilla.org/en-US/docs/Web/API/CloseEvent/code) ·
[RFC 6455 §5.5.2 Ping](https://www.rfc-editor.org/rfc/rfc6455#section-5.5.2)

### G2. Watching the socket in Chrome DevTools (Network › WS › Messages)

**What it is.** DevTools shows every frame, which is the fastest way to see what the server sends and what the app did.

1. Open DevTools (⌥⌘I), tab **Network**, filter **WS** (or type `realtime` in the filter box). Reload the page.
2. Click the row `realtime?ticket=…`. **Headers** shows the upgrade: status `101 Switching Protocols`, the request
   `Origin` header (must be `http://127.0.0.1:3000` locally, BC-02). A refused upgrade shows as a failed (red) row; its
   Headers tab may show the server's status, which JavaScript never sees.
3. Tab **Messages**: incoming text frames have a white background, outgoing ones light green (Lalo sends none), opcodes
   (ping, pong, close) light yellow. Click a frame to see its JSON. The first frame is `session.ready`. The tab keeps the
   last 100 messages; click the connection again to refresh it.
4. Unlike JavaScript (G1), DevTools does show ping and pong frames, because it reads the browser's network layer.
5. A close shows as the last row with its code (for example `1012 SERVICE_RESTART`).

The ticket is in the URL of this row. Do not paste screenshots of it into tickets or chats (it is single use, but the
habit matters).

**Backend analogy.** Wireshark or `tcpdump` on the connection, decoded for you.

**Where.** Every "How to check it yourself" from PR 04 on. **Docs.**
[Analyze the messages of a WebSocket connection](https://developer.chrome.com/docs/devtools/network/reference)

### G3. A state machine with injected time, sockets and randomness

**What it is.** The connection logic is a **state machine**: a phase (`ticket`, `connecting`, `awaitingReady`,
`reconciling`, `live`, `waiting`, `offline`, `stopped`) and a fixed set of transitions (section 4.2). It is a plain
TypeScript class, `RealtimeClient`, that never calls `setTimeout`, `new WebSocket`, `Math.random` or `navigator.onLine`
directly. It receives them as **ports** (`Clock`, `OpenSocket`, `random`, `LifecycleSignals`, `FetchTicket`). In the app
they are the real browser functions (`browser-ports.ts`); in a unit test they are fakes (`src/test/fakes/fake-realtime.ts`):

- `FakeClock.advance(ms)` moves time and fires every timer that comes due, in order; `FakeClock.sleep(ms)` moves time
  **without** firing timers, exactly like a laptop that slept. One test can then say "40 seconds later, the 5 s timer
  fires once" in microseconds.
- `FakeSocket.open()`, `.send(frame)`, `.serverClose(1012)` play the server.
- `random: () => 0.5` makes the jittered delays exact numbers.

Every attempt also has a **generation number**. A callback of an older attempt (a ticket that arrives after `stop()`,
the `close` event of a socket we already gave up) sees another number and does nothing. Without it, two attempts can run
at once after a quick offline–online switch.

**Backend analogy.** A saga or workflow engine with an injected `Clock` (`java.time.Clock`) and a fake message broker in
tests; the generation number is optimistic locking on the saga instance.

**Where.** Steps 0.2, 4.1–4.3, 5.1. **Docs.**
[Vitest: mocking timers](https://vitest.dev/guide/mocking/timers) (the alternative we did not take: fake global
timers) · [Ports and adapters](https://alistair.cockburn.us/hexagonal-architecture/)

### G4. Exponential backoff with full jitter

**What it is.** After a failure the client waits before it tries again. **Exponential**: the ceiling doubles with each
failure in a row (1, 2, 4, 8, 16, 30, 30 s). **Full jitter**: the wait is a random value between 0 and that ceiling
(`backoffDelay` in `shared/lib/backoff.ts`, at least 250 ms). Why random: a rolling deploy closes thousands of sockets at
the same moment; without jitter they would all come back at the same moment and hit the new instance (and the ticket
quota of 10 per minute per user) together. Two exceptions: `429` and `503` on the ticket carry `Retry-After`, and we never
wait less than that (`max(Retry-After, backoff)`); close 1012 waits the server's own random `reconnectAfterMs` (0–5 s) and
does not count as a failure. `attempt` resets after 60 s live.

**Backend analogy.** Exactly the retry policy of the AWS SDKs and of Resilience4j's `IntervalFunction
.ofExponentialRandomBackoff`.

**Where.** Steps 4.2, 4.3. **Docs.**
[Exponential Backoff And Jitter (AWS Architecture Blog)](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)

### G5. Page Lifecycle and network events (liveness without pings)

**What it is.** Because pings are invisible (G1), the client listens to what the browser does tell it (TRD 7.8.4):

| Signal | Source | What F5 does |
| --- | --- | --- |
| `offline` / `online` | `window`; `navigator.onLine` | `offline`: close the socket, no ticket requests. `online`: connect at once, `attempt` 0. `onLine === true` only means "a network interface is up", not "the internet works". |
| A late timer | a `setInterval` every 5 s that compares `Date.now()` with the previous tick | more than 30 s late = the device slept: the server closed the socket long ago, so reconnect at once |
| `visibilitychange` | `document.visibilityState` | visible again after more than 60 s hidden: reconcile over REST even if the socket looks live |
| `freeze` / `resume` | Page Lifecycle API (Chromium only) | Chrome can freeze a background tab: no timers, no events. On `resume` after more than 30 s, treat it as a wake-up |

`Date.now()` and not `performance.now()`: `performance.now()` stops counting during sleep on macOS and Linux (MDN), so a
sleep would not look late.

The **Network Information API** (`navigator.connection` with a `change` event and `effectiveType`) reports the
connection type. It exists only in Chromium browsers, not in Firefox or Safari, so F5 does not use it (Q10); the
`online` event and the drift timer cover the same cases.

**Backend analogy.** A Kubernetes liveness probe from the outside, because the process cannot be trusted to report
itself; the drift timer is like JVM safepoint/GC pause detection (`-XX:+PrintGCApplicationStoppedTime`).

**Where.** Steps 4.2 (liveness section), 5.1, 5.2, 11.2. **Docs.**
[Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) ·
[`navigator.onLine`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine) ·
[Network Information API](https://developer.mozilla.org/en-US/docs/Web/API/Network_Information_API) ·
[`performance.now()` and sleep](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now)

### G6. `useSyncExternalStore` for an external store

**What it is.** React re-renders a component when its state or props change. The connection state lives outside React,
in `RealtimeClient`. `useSyncExternalStore(subscribe, getSnapshot)` connects the two: React calls `subscribe(onChange)`
once, and on every `onChange()` it calls `getSnapshot()` and re-renders only if the result is a **different object**
(`Object.is`). Two rules follow: `getSnapshot()` must return the **same object** while nothing changed (a new object on
every call is an endless render loop), and `subscribe`/`getSnapshot` must be stable functions (arrow properties, not
methods: ESLint's `unbound-method` checks it). The client builds a new snapshot only when a field changes. Only one
component reads it, `RealtimeBanner` (TRD 8.7), so a reconnect re-renders the banner and nothing else. The banner's
countdown uses the same hook with a second tiny store, "the current second", which exists only while the banner is shown.

**Backend analogy.** An observer on a Micrometer gauge: the UI subscribes to changes and reads the current value; the
value object is immutable, so "changed" is a reference comparison.

**Where.** Steps 4.1, 4.2 (`subscribe`, `getSnapshot`), 9.1, 10.1. **Docs.**
[`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore)

### G7. Why REST stays the source of truth (at-most-once push)

**What it is.** The backend publishes each event once into Valkey Pub/Sub, which delivers **at most once** and keeps no
history. A socket that was down for 2 seconds misses everything in those 2 seconds, forever. A listener retry can send an
event twice; two instances can deliver in another order. So a push is a **hint**: "something changed, here is probably
what". The app never trusts a push to be complete. It keeps the conversation list and the timelines correct with REST:
on every `session.ready` it reconciles (page 1 of each list on screen, the gap after the last message of each timeline on
screen, the rendered rows again), and between pushes it detects holes by `seq` (41 then 44 → load 42–43). Reducers make
repeats harmless: dedupe by `eventId` and by message `id`, only higher `version`s, read positions by maximum. Pushes make
the app fast; REST makes it right (FE-ADR-004, FR-03).

**Backend analogy.** A CDC consumer that may miss events: you do a full sync (snapshot) when you reconnect and apply
change events idempotently with version checks — like Debezium's snapshot plus streaming, but with a lossy stream.

**Where.** Steps 6.1, 7.1, 8.1, 8.2. **Docs.** backend TRD 10.4 ·
[Valkey Pub/Sub delivery semantics](https://valkey.io/topics/pubsub/#delivery-semantics)

### G8. How holding events during reconciliation prevents lost updates

**What it is.** The reconciliation reads REST and writes the cache; pushes keep arriving meanwhile. Without care, this
order loses data: (1) the app asks for page 1 of the conversation list; (2) a `conversation.created` push arrives and adds
a new DM to the list; (3) the page 1 answer — computed **before** the DM existed — arrives, and the list's `reconcile`
removes items that page 1 does not contain inside its range. The new DM is gone. So on `session.ready` the client first
**holds** new events in a queue (`intake.hold()`), runs the REST refresh, then **replays** the held events in order
(`intake.release()`) and only then goes `live`. Every replayed event lands on top of fresh REST data; version and
`seq` checks drop the ones REST already covered. The same reasoning explains two smaller rules: an event for a timeline
whose **first** page is still loading waits for that page (`client.query()` joins the running request, G16), and the
events of one conversation run one after another (`serial.ts`), so a gap fill ends before the next event of that
conversation applies.

**Backend analogy.** Kafka consumer rebalancing: pause the partition, restore state from the snapshot, then resume
from the buffered offset. Or "read your snapshot, then apply the change log after the snapshot's LSN".

**Where.** Steps 3.2, 3.3, 4.2, 6.1, 8.1. **Docs.** frontend TRD 7.8.5 · backend TRD 8.4

### G9. How `page.routeWebSocket` lets a test act as the server

**What it is.** In the mocked e2e tests there is no backend. `context.routeWebSocket('**/v1/realtime**', handler)`
intercepts every WebSocket the page opens to that URL. If the handler does not call `ws.connectToServer()`, Playwright
opens the socket **inside the page** as if a server had accepted it, and the test **is** the server: `ws.send(json)`
delivers a frame to the app, `ws.close({ code: 1012 })` closes it with a code, `ws.onClose(code => …)` sees the app's
own closes, `ws.url()` shows the ticket. Set the route up before the page opens the socket (`FakeApi.install()` does it
before `goto`). Together with `page.route('**/v1/realtime/tickets', …)` for tickets and `page.clock` for time, a test can
play a rolling deploy, a rate limit, a lost frame or a duplicate in a few hundred milliseconds — all things that are hard
to make a real backend do on purpose.

`page.clock` details for F5: after `page.clock.install()` time keeps flowing normally; `runFor(ms)` adds time and fires
timers; `fastForward('00:45')` jumps and fires each due timer **once** (like waking from sleep). The clock also fakes
`Date`, `performance` and `requestAnimationFrame`, so measurements in the page use the fake time.

**Backend analogy.** WireMock (or MockWebServer) for a WebSocket: the test scripts the server's side of the
conversation, including faults.

**Where.** Steps 11.1, 11.2, 12.1. **Docs.**
[WebSocketRoute](https://playwright.dev/docs/api/class-websocketroute) ·
[Mock WebSockets](https://playwright.dev/docs/mock#mock-websockets) · [Clock](https://playwright.dev/docs/clock)

### G10. Runtime validation with zod/mini at the trust boundary

**What it is.** TypeScript types disappear at runtime. A frame is untrusted text, so the parser checks it once
(FE-ADR-015): JSON, then the envelope, then the schema of its type. `zod/mini` is the small functional API of zod 4:
`z.object({...})`, `z.int().check(z.minimum(1))`, `z.discriminatedUnion('type', [...])`. `z.int()` accepts only **safe**
integers, so a `seq` of 2^53 or more fails the parse (FE-ADR-010) — `JSON.parse` would already have rounded it. The
parser returns `event`, `unknown` (a valid envelope with a new type: ignore it) or `invalid` (drop it; when the frame names
a conversation, reload it over REST). `z.object` ignores unknown fields (forward compatibility). The inferred TypeScript
types (`z.infer`) make every handler type-safe.

**Backend analogy.** Bean Validation (`@Valid`) on a Kafka listener's payload, plus a dead-letter rule for bad messages.

**Where.** Steps 1.1, 1.2. **Docs.** [Zod Mini](https://zod.dev/packages/mini)

### G11. JSON Schema and contract tests with Ajv

**What it is.** The backend publishes one JSON Schema (draft 2020-12) per event type. Ajv is the standard JavaScript
JSON Schema validator; `ajv-formats` adds the `uuid` and `date-time` formats. The contract test runs the **same** sample
frames through Ajv (the backend's truth) and through our zod/mini parsers (the app's truth): valid samples must pass both,
invalid ones must fail both, and a short list of intended differences is asserted explicitly (Q15). A contract sync that
adds a type or a field breaks this test until the parser follows. Ajv is a **test-only** dependency: it never reaches the
browser bundle.

**Backend analogy.** A consumer-driven contract test (Pact) — here the producer's schema is the contract and the
consumer proves its parser agrees.

**Where.** Steps 2.1, 2.2. **Docs.** [Ajv: JSON Schema draft 2020-12](https://ajv.js.org/json-schema.html) ·
[ajv-formats](https://ajv.js.org/packages/ajv-formats.html) · [JSON Schema 2020-12](https://json-schema.org/draft/2020-12)

### G12. Dedupe with an LRU, and one queue per conversation

**What it is.** The intake remembers the last 2,000 `eventId`s. JavaScript's `Set` keeps insertion order, so "delete and
add again" moves an ID to the newest end and "delete the first" drops the least recently seen: an LRU without a library.
The dispatcher then runs the events of one conversation through a promise chain (`createSerialQueue`), so the second event
waits while the first one fills a gap; other conversations do not wait.

**Backend analogy.** An idempotency table with TTL, and Kafka's per-key ordering (one partition per conversation).

**Where.** Steps 3.1, 3.3, 7.1. **Docs.**
[`Set` iteration order](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set)

### G13. A lazy chunk with `import()`

**What it is.** Vite (Rolldown) puts code that is loaded with a dynamic `import('…')` into its own file (a chunk) that the
browser downloads only when that line runs. The entry chunk has a budget of 170 KiB gzip and holds 154.6 KiB today, so
F5 keeps only a tiny **handle** in the entry (`app/realtime/realtime-handle.ts`) and loads the client, the schemas and the
dispatcher on the first `start()` (Q14). Measured: entry 155.7 KiB, `realtime` chunk 5.6 KiB.

**Backend analogy.** Lazy class loading / a plugin JAR loaded on first use.

**Where.** Step 9.1. **Docs.** [Vite: dynamic import](https://vite.dev/guide/features#dynamic-import)

### G14. `role="status"` and polite live regions

**What it is.** A screen reader reads a page when the user moves through it; it announces changes by itself only inside a
**live region** (`aria-live="polite"`, or `role="status"`, which is polite too). The region must already be in the page
before its text changes (C13). F5 has two: the banner's `role="status"` wrapper (always present, empty while live) and the
timeline's existing polite region, which now says "New message from @ines" (Q9). Text that changes every second must not
sit inside a live region, or the reader would announce the countdown every second: the seconds are `aria-hidden`.

**Backend analogy.** Log levels: only changes that matter go to the "pager".

**Where.** Steps 10.1, 10.2. **Docs.**
[ARIA live regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions) ·
[`status` role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role)

### G15. Effects that start something, and StrictMode

**What it is.** `useEffect(() => { start(); return () => stop(); }, [])` is how React connects to something outside
(TRD: an effect may start a connection). In development, `<StrictMode>` runs every effect **twice** (mount, cleanup,
mount) to reveal missing cleanups. So `start()`/`stop()` must be safe in that order: the handle remembers the last wish
(`wanted`), the client ignores a second `start()`, and `stop()` aborts an in-flight ticket. In `npm run dev` you will see
two ticket requests per page load; production builds have one.

**Backend analogy.** A `SmartLifecycle` bean that the container may start, stop and start again; `start()` must be
idempotent.

**Where.** Steps 9.1, 9.2. **Docs.** [`StrictMode`](https://react.dev/reference/react/StrictMode) ·
[Synchronizing with effects](https://react.dev/learn/synchronizing-with-effects)

### G16. `queryClient.query()` joins a running request

**What it is.** TanStack Query 5.108 deprecates `fetchQuery` in favor of `queryClient.query(options)`. If the query is
already fetching, `query()` returns the **same** promise instead of sending a second request; otherwise it fetches when the
data is stale. F5 uses it twice: an event that arrives while a timeline's first page loads waits for that page (G8), and
`refreshConversation` forces a detail load with `staleTime: 0`. The same "join" rule bites in tests: `refetchQueries` right
after a component mounted may join the first load and not fetch again (the polling test waits for `isFetching() === 0`).

**Backend analogy.** Request coalescing (singleflight) in a cache: concurrent misses for one key share one load.

**Where.** Steps 6.1, 6.2, 8.2. **Docs.** [QueryClient](https://tanstack.com/query/latest/docs/reference/QueryClient)

---

## 4. Design

### 4.1 Modules, files and dependency direction

```text
src/
  app/
    realtime/realtime-handle.ts     entry chunk: tiny handle, lazy-loads the feature (Q14); RealtimeContext
    realtime/RealtimeProvider.tsx   start after GET /v1/me, stop on unmount (inside SignedInGate)
    realtime/RealtimeBanner.tsx     the only reader of the connection state (useSyncExternalStore)
    conversation-exit.ts            + leaveConversation() for conversation.left (Q1)
    main.tsx                        wiring: exits, session end, teardown order
  features/realtime/
    model/        pure TypeScript (ESLint: no React, no DOM globals)
      close-policy.ts               (F0) close code → action
      events.ts                     zod/mini schemas, parseFrame(), messageOf(), editOf(), deletionOf()
      frames.test-data.ts           sample frames (tests only)
      event-id-lru.ts, intake.ts    dedupe (2,000), hold/replay (TRD 7.8.5)
      serial.ts                     one promise chain per conversation
      connection-state.ts           phases, UI statuses, bannerOf()
    transport/    the only place that may create a WebSocket
      ports.ts                      Clock, OpenSocket, FetchTicket, LifecycleSignals
      realtime-client.ts            the state machine (TRD 7.8.2)
      browser-ports.ts              the real browser behind the ports; realtimeSocketUrl()
    api/          TanStack Query and the API client
      ticket.ts                     POST /v1/realtime/tickets
      dispatch.ts                   event → cache writers of timeline and conversations (TRD 7.8.6)
      reconcile.ts                  TRD 7.8.5 steps 2–5
      polling.ts                    fallback polling
      create-realtime.ts            assembles everything for the app
    ui/ConnectionBanner.tsx         presentational banner (Q8)
  features/timeline/                + api/live.ts (applyLiveMessage, applyLivePatch, reconcileTimeline, fillThenInsert),
                                      model/visible-range.ts, refreshRange(); Timeline: onRangeChange, the arrival sentence
  features/conversations/           + writeRead, refreshConversation, listHas, listCached, conversationAfterRead
  shared/api/query-keys.ts          + isConversationListKey
```

```mermaid
flowchart LR
    app["app/ (main.tsx, realtime/*)"] --> realtime["features/realtime"]
    app --> composer["features/composer"]
    realtime --> timeline["features/timeline"]
    composer --> timeline
    timeline --> conversations["features/conversations"]
    realtime --> conversations
    conversations --> members["features/members"]
    timeline --> members
    members --> organizations["features/organizations"]
    realtime -.->|import type only| app
```

Q13: `realtime` joins the chat chain at the top (`realtime → timeline → conversations → members → organizations`); it and
`composer` never import each other. Each cache entry keeps one owner: the dispatcher calls writers that `timeline` and
`conversations` export (TRD 6.2, F4 Q20); it never calls `setQueryData` on their keys itself. The organization exit, the
conversation exit and the session end stay in `app/` and reach the feature as callbacks (`RealtimeDeps`). The dashed arrow
is not real: `app/realtime/realtime-handle.ts` imports only **types** from the feature, so the entry chunk stays small.

### 4.2 The connection state machine (TRD 7.8.2, with Q7)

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

### 4.3 Flows

**Start, ready, reconcile, live**

```mermaid
sequenceDiagram
    participant P as RealtimeProvider
    participant H as handle (entry)
    participant C as RealtimeClient
    participant A as API client
    participant S as Server
    participant R as reconcile()
    participant Q as Query cache
    P->>H: start() (after GET /v1/me)
    H->>H: import('@/features/realtime') once
    H->>C: start()
    C->>A: POST /v1/realtime/tickets (bearer)
    A-->>C: { ticket }
    C->>S: new WebSocket(ws://…/v1/realtime?ticket=…)
    S-->>C: open
    S-->>C: session.ready { organizationIds }
    C->>C: intake.hold()
    S-->>C: message.created (held)
    C->>R: reconcile(ready)
    R->>Q: refetch GET /v1/me only if organizations differ (Q5)
    R->>Q: refetch page 1 of every conversation list on screen
    R->>Q: per timeline on screen: fill after the last seq, refetch the rendered range (Q4)
    R->>Q: invalidate inactive queries (no request)
    R-->>C: done
    C->>C: intake.release() → dispatch held events in order
    C->>C: phase live
```

**Rolling deploy (FQA-07)**

```mermaid
sequenceDiagram
    participant S as Server (old instance)
    participant C as RealtimeClient
    participant N as Server (new instance)
    S-->>C: server.shutdown { reconnectAfterMs: 1500 }
    S-->>C: close 1012 SERVICE_RESTART
    C->>C: waiting 1,500 ms (attempt unchanged)
    C->>N: POST /tickets (NEW ticket) → new WebSocket
    N-->>C: session.ready → reconcile → live
    Note over C: whatever was published during the gap comes from REST
```

**An event with a gap (CHT-09)**

```mermaid
sequenceDiagram
    participant D as dispatch()
    participant Q as Query cache
    participant B as Backend
    Note over Q: window ends at 40, on screen
    D->>Q: message.created 41 → append (one chain per conversation)
    D->>Q: message.created 44 → applyMessageCreated returns gap (41, 44)
    D->>B: GET …/messages?afterSeq=41&beforeSeq=44
    B-->>D: 42, 43 (hasMore false)
    D->>Q: applyGapFill → 41, 42, 43, 44
    Note over D: a 45 that arrived meanwhile waited in the chain, then it appends
```

### 4.4 Events and the cache (TRD 7.8.6)

| Event | Writers (owner) | Keys written | Requests |
| --- | --- | --- | --- |
| `message.created` | `writeMessageCreated` (conversations), `applyLiveMessage` (timeline) | list, detail, timeline | gap fill when the window is on screen; detail when the shown list lacks the conversation (TRD 7.5) |
| `message.updated` / `.deleted` | `writeMessageChanged`, `applyLivePatch` | list preview, timeline | Q2: fill up to and including that `seq` when the window lacks the message and is on screen |
| `conversation.read` | `writeRead` | list, detail | none (no `PUT /read`) |
| `conversation.created` / `.joined` | `refreshConversation` | detail, list, people | `GET /conversations/{id}` when the shown list lacks it |
| `conversation.updated` | `refreshConversation` | detail, list, people | `GET /conversations/{id}` when listed (Q1) |
| `conversation.left` | `leaveConversation` (app) | removes detail and timeline, list item | none; later frames for it are dropped (Q1) |
| `membership.removed` | `exit()` (app, TRD 7.9) | removes `['org', orgId]`; refetches `me`, `orgs` | none; later frames dropped until `me` is read again (Q6) |
| `session.revoked`, close 4001 | `auth.endSession('revoked')` | clears the cache (teardown) | none |
| `server.shutdown` | client only | — | — |
| unknown type | — | — | — |
| invalid frame naming a conversation | `invalidateQueries` (TRD 7.10) | list, timeline marked stale (refetched if on screen) | yes when on screen |

Events for an organization that is not in the cached `GET /v1/me` memberships are dropped (Q6).

### 4.5 Timing and limits

| Constant | Value | Source |
| --- | --- | --- |
| `READY_TIMEOUT_MS` | 10 s | TRD 7.8.2 |
| `LIVE_RESET_MS` | 60 s | TRD 7.8.2 |
| `TICK_MS` / `SLEEP_LATE_MS` | 5 s / 30 s late | TRD 7.8.4 |
| `HIDDEN_RECONCILE_MS` | 60 s | TRD 7.8.4 |
| `FROZEN_RECONNECT_MS` | 30 s | Q10 |
| `TICKET_REFUSED_RETRY_MS` | 60 s | Q22 |
| `SLOW_RETRY_MS` (4003, 1003, 1009) | 60 s | TRD 7.8.3 (F0) |
| `RECONNECT_BACKOFF` | 1 s base, 30 s cap, 250 ms floor | TRD 7.8.3 (F0), Q12 |
| `EVENT_ID_MEMORY` | 2,000 | TRD 7.8.5 |
| `MAX_HELD_EVENTS` | 2,000, then reconnect | Q22 |
| `POLL_INTERVAL_MS` / `POLL_AFTER_MS` | 30 s / 30 s | TRD 7.8.5 |
| `BANNER_GRACE_MS` | 3 s | Q8 |
| `MAX_GAP_PAGES` | 5 (F4) | TRD 7.6 |
| range refresh | one request, `limit` 100 | Q4 |

### 4.6 Parser and schema parity (Q15)

The zod/mini schemas mirror the JSON Schemas field by field: required fields, types, `const` values, enums, formats
(`uuid` → `z.guid()`, `date-time` → `z.iso.datetime({ offset: true })`), integer ranges, `uniqueItems`, `oneOf` by `kind`,
and the two `if/then/else` rules (a rename has a name; a closed group has no creator). Intended differences, each one a
row of `knownDifferences` in the contract test:

| Frame | Ajv | zod/mini | Why |
| --- | --- | --- | --- |
| `seq` ≥ 2^53 | valid | invalid | FE-ADR-010: unsafe in JavaScript; drop and reload |
| `clientMessageId` in a push | invalid | valid (field dropped) | the reducers never read it from a push |
| `text` in `message.deleted` | invalid | valid (field dropped) | the reducer sets `text: null` |
| an extra field in a SYSTEM message | invalid (`additionalProperties: false`) | valid | "Ignore unknown fields"; backend request in Q15 |
| a new `system.type` | invalid (enum) | valid | REST says "Clients must accept new values"; backend request in Q15 |

### 4.7 UI

**Banner** (`RealtimeBanner` → `ConnectionBanner`, Q8): one strip above both panes of the organization shell, empty while
live. Text by `bannerOf(snapshot, now)`:

| Kind | When | Text (`en.json` `realtime.*`) | Extras |
| --- | --- | --- | --- |
| none | live; idle; stopped; the first 3 s of connecting or reconnecting | — | — |
| `connecting` | first connection takes more than 3 s | "Connecting to live updates…" | "Try now" while waiting |
| `reconnecting` | down for 3–30 s | "Live updates paused. Reconnecting…" | "Next try in 12 s" (`aria-hidden`), "Try now" |
| `offline` | `navigator.onLine` false | "You are offline. New messages appear when you are back online." | — |
| `tooManySessions` | after 4003 | "Lalo is open in too many tabs or devices. Close one to get live updates here." | countdown, "Try now" |
| `unavailable` | down for 30 s or more (polling runs) | "Live updates are not available right now. Lalo checks for new messages every 30 seconds." | countdown, "Try now" |

**New message announcement** (Q9): the timeline's existing polite region says "New message from {{name}}" (`name` by
TRD 8.11: nickname or `@username`) for each new last row from someone else at the live end.

**Session end**: `session.revoked` or close 4001 → "Your session ended. Sign in again." (F1 screen). **Organization
exit**: `/orgs` with "You are no longer a member of {org}." or, for `reason: left`, "You left {org}." (Q6).
**Conversation left** (Q1): if it was open, back to `/o/:orgId` with "You are no longer in this conversation."

### 4.8 TRD edits after your answers (Step 0.1)

With the recommended options, frontend TRD 0.6.0 changes: 6.1/6.2 (realtime joins the chat import chain; new files, Q13);
7.1 and 7.8.2 (phases `reconciling`, `offline`; the UI status mapping; `attempt` rules, Q7, Q11); 7.8.3 (a close after
`server.shutdown`; a 4xx on the ticket; backoff wording, Q11, Q12, Q22); 7.8.4 (`freeze`/`resume` 30 s; visible while
waiting; no Network Information API; `heartbeatIntervalMs` unused, Q10); 7.8.5 (step 2 confirms over REST, Q5; step 4 the
"keep the place" rule and the rendered range, Q3, Q4; held events at most 2,000; a failed step still goes live, Q22;
polling scope, Q17); 7.8.6 (group events, Q1; changes for missing messages, Q2; `membership.removed` reasons and dropped
frames, Q6; `conversation.read` reaches all my devices; live region wording, Q9); 7.9 (`conversation.left`); 8.2 (banner
place, Q8); 8.6 (live region sentence, Q9); 8.7 (the countdown store); 9.5 (`context.routeWebSocket`, FQA-06 method,
default fake server, Q18, Q19); 10.7 unchanged (no storage keys); 10.9 (Ajv as a test-only dependency, Q16); 11 (BC-02
merged; backend requests of Q15); 12.2 (no FQ change); 3 (FQA-06 "measured in the page"). `AGENTS.md`: the import chain
with `realtime`, `queryClient.query()` instead of `fetchQuery`, `context.routeWebSocket` in the test rules. The guide: F5
decisions, the agent prompt link, and the corrected F5 bullet (Q23).

### 4.9 Security and privacy

- The ticket exists only in `realtimeSocketUrl()`'s return value and inside the browser's WebSocket. It is never logged,
  stored, put in a query key or an error message. `console.warn` for a dropped frame logs only its `type`.
- Frames carry message text and IDs; they go only into the query cache (memory) through the reducers.
- No new origin: the socket uses the page origin (`realtimeUrl: null`); production CSP `connect-src 'self'` covers
  `wss:` on the same host (CSP Level 3). No new storage key, no new HTML sink, no `eval`.
- `RealtimeProvider` starts only for a signed-in person after `GET /v1/me`; sign-out and session end stop the client
  **before** the cache is cleared (teardown order in `main.tsx`), so no event writes into a cleared cache.

---

## 5. PR order

Each PR is one branch (`mf5/pr<NN>`), about 400 changed lines or fewer (lock file and test data excluded), and ends with
`npm run verify` green and a report in section 9. PR 04 is larger: the state machine is one unit and is easier to review
in one piece. After PR 03, PR 06 can run in parallel with PRs 04–05.

| PR | Title | Main files | Est. lines | Depends on |
| --- | --- | --- | --- | --- |
| 00 | Answers, ports and test fakes | `docs/TRD.md`, changelog, `AGENTS.md`, guide; `features/realtime/transport/ports.ts`, `src/test/fakes/fake-realtime.ts` | 230 + docs | — |
| 01 | Event schemas | `features/realtime/model/{events,events.test,frames.test-data}.ts` | 360 + 270 test data | 00 |
| 02 | Contract test | `package.json`, lock, `model/events.contract.test.ts` | 70 + lock | 01 |
| 03 | Intake | `model/{event-id-lru,intake,serial}.ts` (+ tests) | 260 | 01 |
| 04 | Connection state machine | `model/connection-state.ts`, `transport/realtime-client.ts` (+ tests) | 650 | 03 |
| 05 | Tickets, liveness, browser ports | `transport/browser-ports.ts`, `api/ticket.ts`, tests in `realtime-client.test.ts` | 280 | 04 |
| 06 | Cache writers for events | `timeline/{api/live.ts,api/sent.ts,model/visible-range.ts,model/timeline-window.ts,index.ts}`, `conversations/{api/cache.ts,model/conversation-list.ts}`, `shared/api/query-keys.ts` (+ tests) | 390 | 03 |
| 07 | Dispatcher | `api/{dispatch,fake-backend.test-data}.ts`, `dispatch.test.ts` | 410 | 06 |
| 08 | Reconciliation, polling, assembly | `api/{reconcile,polling,create-realtime}.ts` (+ tests), `index.ts` | 360 | 05, 07 |
| 09 | App wiring | `app/realtime/{realtime-handle,RealtimeProvider}`, `main.tsx`, `AppProviders`, `RootLayout`, `conversation-exit.ts`, test wrappers | 250 | 08 |
| 10 | Banner and announcements | `features/realtime/ui/ConnectionBanner`, `app/realtime/RealtimeBanner`, `AppShell`, `OrgLayout`, `en.json`, `NotificationArea`, `Timeline`, `ConversationTimeline` | 260 | 09 |
| 11 | e2e fake server and connection specs | `e2e/support/{fake-realtime,frames,fake-api,fake-conversations}.ts`, `e2e/realtime/connection.spec.ts`, fixes in older specs | 360 | 10 |
| 12 | Event specs and render isolation | `e2e/realtime/events.spec.ts`, `features/realtime/ui/render-isolation.test.tsx` | 410 | 11 |
| 13 | Integration test and milestone close | `e2e-integration/realtime.spec.ts`, README, guide, this plan | 150 | 12 |

### 5.1 Work packages for one agent

An agent that implements the whole milestone loads less context when it groups work by the files it touches. The agent
prompt [`prompts/milestone_f5.md`](prompts/milestone_f5.md) runs **unattended** in these six work packages on the branch
`mf5/agent`, one commit each; it decides where the documents do not fit and logs each decision with its effects
([section 9](#9-reports)). Every plan step belongs to exactly one package.

| WP | Title | Plan steps | Ends with |
| --- | --- | --- | --- |
| 1 | Foundations: answers, ports, fakes, schemas, contract, intake | 0.1, 0.2, 1.1, 1.2, 2.1, 2.2, 3.1, 3.2, 3.3 | `npm run verify` |
| 2 | Connection state machine, tickets, liveness, browser ports | 4.1, 4.2, 4.3, 5.1, 5.2 | `npm run verify` |
| 3 | Cache writers, dispatcher, reconciliation, polling | 6.1, 6.2, 7.1, 8.1, 8.2, 8.3 | `npm run verify` |
| 4 | App wiring, banner, announcements | 9.1, 9.2, 10.1, 10.2 | `npm run verify` |
| 5 | e2e fake server, specs, render isolation | 11.1, 11.2, 12.1, 12.2 | `npm run verify` |
| 6 | Integration test and milestone close | 13.1, 13.2 | `npm run verify`, `npm run test:integration` |

The Playwright specs were type-checked but not run during planning (no Chromium on the planning machine). WP5 is where
they meet a browser for the first time: fix wait conditions and selectors as the specs need, keep every assertion of
section 7, and log anything that changes what a test checks.

---

## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR (or work package, 5.1) ends with `npm run verify` green and a
report in section 9. The code implements the **recommended option** of every question in section 8; a step names the
question where an answer shapes the code. Diffs are against `main` (`c2b8cdf`).

**How to run the app against the local backend** (used in many "How to check it yourself" parts): in `../lalo-backend`
run `make up`, `make run`, then `make seed` in a second terminal; here run `npm run dev` and open
<http://127.0.0.1:3000>. Sign in as `mehmet@acme.test` in one Chrome profile and as `ines@acme.test` in a second profile
or an incognito window (password `Local-dev-pass-1`). Watch the socket in DevTools › Network › WS › Messages (G2). In a
third terminal `make watch USER=ines` (in `../lalo-backend`, needs `websocat`) prints the frames Ines receives, which is
handy to compare with what the page shows. In `npm run dev` StrictMode starts the client twice (G15): two ticket requests
per load are expected there, one in a production build.

### PR 00 — Answers, ports and test fakes (`mf5/pr00`)

#### Step 0.1 — Record your answers in the TRD

**Why.** The TRD wins over the plan (AGENTS.md). Your answers to section 8 change TRD sections (4.8 lists them for the
recommended options). Writing them down before code depends on them keeps the TRD, the plan and the code in step, as in
F3 PR 01 and F4 Step 0.1.

**Concepts.** None new.

**Files.** `docs/TRD.md` (version 0.6.0 and date), `docs/TRD-changelog.md` (a 0.6.0 entry), `AGENTS.md`,
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (F5 decisions, the F5 bullet fix of Q23), this plan (an
**Answer** and an **Applied** line under each question).

**Key code.** No code. Checklist:

- For each question: the answer under it, and an `Applied:` line naming the TRD sections and plan steps it shaped.
- The TRD sections of 4.8 say what the answers say. A non-recommended answer: change the step code named in the
  question's **Effect** line before you implement that step.
- `AGENTS.md`: in "Folder structure and module boundaries", the chat chain becomes `realtime → timeline → conversations →
  members → organizations` (composer and realtime never import each other); in the TanStack row, "`queryClient.query()`
  (`fetchQuery` is deprecated in 5.108)"; in "Tests", "WebSockets with `context.routeWebSocket()` (FakeRealtime)".
- The guide's "At a glance" row for F5 stays empty until the milestone is done.

**Tests.** None (documents).

**How to check it yourself.** `git diff -- docs AGENTS.md` shows only the answers. Search the TRD for "F5 Q": every hit
names a question whose answer is recorded here.

**Common mistakes.** Writing the TRD to match code later (write it now); committing `docs/plans/prompts/` (it is
git-ignored on purpose).

**Review checklist.** Version, date and changelog entry; every `Applied` line names real sections.

#### Step 0.2 — Ports and fakes: time, sockets, the network and tickets under the test's control

**Why.** The state machine of PR 04 must be testable without a browser and without waiting (G3). Its outside world —
clock, sockets, randomness, network and lifecycle signals, the ticket request — becomes a small set of TypeScript
interfaces. This step writes the interfaces and the fakes that tests use, before the machine itself.

**Concepts.** G3; G5 (the signals behind `LifecycleSignals`).

**Files.** `src/features/realtime/transport/ports.ts` (new), `src/test/fakes/fake-realtime.ts` (new),
`src/features/realtime/index.ts` (exports; the final version is in Step 8.3).

**Key code.**

```ts
// src/features/realtime/transport/ports.ts
/**
 * Everything the connection state machine needs from the outside world (TRD 7.8.2). The browser versions are in
 * browser-ports.ts; the unit tests pass fakes (src/test/fakes/fake-realtime.ts), so time, sockets, the network and
 * randomness are all under the test's control. Backend analogy: ports and adapters.
 */
export type TimerHandle = ReturnType<typeof globalThis.setTimeout>;

export interface Clock {
  now(): number;
  setTimeout(callback: () => void, ms: number): TimerHandle;
  clearTimeout(handle: TimerHandle): void;
  setInterval(callback: () => void, ms: number): TimerHandle;
  clearInterval(handle: TimerHandle): void;
}

export interface SocketCallbacks {
  readonly onOpen: () => void;
  /** `event.data` of a message: a string for a text frame. */
  readonly onMessage: (data: unknown) => void;
  /** Also after `error`: the browser always follows an error with a close. Code 1006 = no close frame. */
  readonly onClose: (code: number) => void;
}
export interface RealtimeSocket {
  close(code?: number): void;
}
/** Opens a WebSocket. Only transport/browser-ports.ts calls `new WebSocket` (TRD 6.2). */
export type OpenSocket = (url: string, callbacks: SocketCallbacks) => RealtimeSocket;

/** POST /v1/realtime/tickets. Throws ApiError (status 0 for a network error). */
export type FetchTicket = (signal: AbortSignal) => Promise<{ readonly ticket: string }>;

export interface LifecycleHandlers {
  readonly online: () => void;
  readonly offline: () => void;
  readonly visible: () => void;
  readonly hidden: () => void;
  readonly freeze: () => void;
  readonly resume: () => void;
}
/** Network and Page Lifecycle signals (TRD 7.8.4). */
export interface LifecycleSignals {
  isOnline(): boolean;
  listen(handlers: LifecycleHandlers): () => void;
}
```

```ts
// src/test/fakes/fake-realtime.ts
import { ApiError } from '@/shared/api';
import type {
  Clock,
  FetchTicket,
  LifecycleHandlers,
  LifecycleSignals,
  OpenSocket,
  RealtimeSocket,
  SocketCallbacks,
  TimerHandle,
} from '@/features/realtime';

/**
 * Fakes for the real-time state machine (plan Step 0.3). Time moves only when the test says so.
 * Backend analogy: a fake Clock injected into a scheduler, so a test can say "60 seconds later".
 */
export class FakeClock implements Clock {
  #now = 1_000_000;
  #nextId = 1;
  readonly #timers = new Map<number, { at: number; every: number | null; callback: () => void }>();

  readonly now = () => this.#now;
  readonly setTimeout = (callback: () => void, ms: number): TimerHandle =>
    this.#add(callback, ms, null);
  readonly setInterval = (callback: () => void, ms: number): TimerHandle =>
    this.#add(callback, ms, ms);
  readonly clearTimeout = (handle: TimerHandle) => {
    this.#timers.delete(handle);
  };
  readonly clearInterval = (handle: TimerHandle) => {
    this.#timers.delete(handle);
  };

  /** Time passes normally: every timer that comes due fires, in order. */
  advance(ms: number): void {
    const end = this.#now + ms;
    for (;;) {
      const due = [...this.#timers.entries()]
        .filter(([, t]) => t.at <= end)
        .sort(([, a], [, b]) => a.at - b.at)[0];
      if (due === undefined) break;
      const [id, timer] = due;
      this.#now = Math.max(this.#now, timer.at);
      if (timer.every === null) this.#timers.delete(id);
      else timer.at = this.#now + timer.every;
      timer.callback();
    }
    this.#now = end;
  }

  /** The laptop slept: time jumps and no timer fires. The next advance() fires late timers once, like a browser. */
  sleep(ms: number): void {
    this.#now += ms;
  }

  get pendingTimers(): number {
    return this.#timers.size;
  }

  #add(callback: () => void, ms: number, every: number | null): TimerHandle {
    const id = this.#nextId++;
    this.#timers.set(id, { at: this.#now + ms, every, callback });
    return id;
  }
}

export class FakeSocket implements RealtimeSocket {
  /** The code the CLIENT closed with, or null. */
  closedWith: number | null = null;
  readonly url: string;
  readonly #callbacks: SocketCallbacks;

  constructor(url: string, callbacks: SocketCallbacks) {
    this.url = url;
    this.#callbacks = callbacks;
  }
  /** Like a browser, close() also fires `close` — the client must ignore it (generation check). */
  close(code = 1005): void {
    this.closedWith = code;
    this.#callbacks.onClose(code);
  }
  /** The server accepted the upgrade. */
  open(): void {
    this.#callbacks.onOpen();
  }
  /** The server sends one text frame. */
  send(frame: unknown): void {
    this.#callbacks.onMessage(typeof frame === 'string' ? frame : JSON.stringify(frame));
  }
  /** The server (or the network) closed the socket. 1006 = no close frame, also a refused upgrade. */
  serverClose(code: number): void {
    this.#callbacks.onClose(code);
  }
  get ticket(): string | null {
    return new URL(this.url).searchParams.get('ticket');
  }
}

export class FakeSockets {
  readonly all: FakeSocket[] = [];
  readonly open: OpenSocket = (url, callbacks) => {
    const socket = new FakeSocket(url, callbacks);
    this.all.push(socket);
    return socket;
  };
  get last(): FakeSocket {
    const socket = this.all.at(-1);
    if (socket === undefined) throw new Error('No socket was opened');
    return socket;
  }
}

export class FakeSignals implements LifecycleSignals {
  online = true;
  #handlers: LifecycleHandlers | null = null;
  readonly isOnline = () => this.online;
  readonly listen = (handlers: LifecycleHandlers) => {
    this.#handlers = handlers;
    return () => {
      this.#handlers = null;
    };
  };
  emit(name: keyof LifecycleHandlers): void {
    this.#handlers?.[name]();
  }
  goOffline(): void {
    this.online = false;
    this.emit('offline');
  }
  goOnline(): void {
    this.online = true;
    this.emit('online');
  }
  get listening(): boolean {
    return this.#handlers !== null;
  }
}

/** POST /v1/realtime/tickets. Queue failures in `failures`; otherwise every call gets a new ticket. */
export class FakeTickets {
  readonly issued: string[] = [];
  readonly signals: AbortSignal[] = [];
  readonly failures: ApiError[] = [];
  readonly fetch: FetchTicket = (signal) => {
    this.signals.push(signal);
    const failure = this.failures.shift();
    if (failure !== undefined) return Promise.reject(failure);
    const ticket = `t${String(this.issued.length)}`.padEnd(43, 'x'); // 43 base64url characters
    this.issued.push(ticket);
    return Promise.resolve({ ticket });
  };
}

export const ticketError = (status: number, retryAfterSeconds: number | null = null) =>
  new ApiError({
    status,
    code:
      status === 429
        ? 'RATE_LIMITED'
        : status === 503
          ? 'REALTIME_UNAVAILABLE'
          : `HTTP_${String(status)}`,
    title: 'ticket',
    retryAfterMs: retryAfterSeconds === null ? null : retryAfterSeconds * 1_000,
  });

/** Let resolved promises run (the ticket response, the reconcile). Real time, not the fake clock. */
export const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
```

**Tests.** The fakes are tested through the state machine tests (Step 4.3). If you want a direct check while learning:
`FakeClock.advance(10_000)` fires a 5 s interval twice; `sleep(40_000)` then `advance(0)` fires it once.

**How to check it yourself.** `npx tsc -b` passes. Read `FakeClock.advance()` with E10 in mind: it is the same idea as
`vi.advanceTimersByTime`, but explicit and owned by us.

**Common mistakes.** A `TimerHandle` typed as `number` breaks in a Node type context; `ReturnType<typeof
globalThis.setTimeout>` works in both. A fake socket whose `close()` does not fire `close` hides the bug that the
generation check (G3) prevents.

**Review checklist.** Ports have no browser types except `AbortSignal`; fakes never use real timers except `settle()`.

### PR 01 — Event schemas (`mf5/pr01`)

#### Step 1.1 — zod/mini schemas for every event type, and `parseFrame()`

**Why.** A frame is untrusted text. Before a reducer sees it, the app must know it is well-formed, which type it has,
and that every sequence number is a safe integer (FE-ADR-010, FE-ADR-015). One parser for all twelve types, with
inferred TypeScript types, makes every handler in PR 07 type-safe.

**Concepts.** G10; FE-ADR-010.

**Files.** `src/features/realtime/model/events.ts` (new).

**Key code.**

```ts
// src/features/realtime/model/events.ts
import * as z from 'zod/mini';
import type { Message, MessageDeletion, MessageEdit } from '@/shared/api';

/**
 * Real-time frames (contracts/realtime/schemas, backend TRD 10.2) as zod/mini schemas (FE-ADR-015).
 *
 * Every frame is untrusted input: the app checks it here, once, before any reducer sees it.
 * The rules mirror the JSON Schemas, with the differences that section 4.6 of the F5 plan lists (Q15):
 * - sequence numbers must be safe integers (FE-ADR-010): 2^53 and above fail here, Ajv accepts them;
 * - unknown fields are ignored (z.object strips them), also inside SYSTEM messages;
 * - "must not have this field" rules (`not: { required: [...] }`) are not repeated: the reducers never read those fields;
 * - `system.type` accepts any text, as the REST contract asks ("Clients must accept new values").
 */
const id = z.guid(); // like Ajv's "uuid" format: 8-4-4-4-12 hex digits
const instant = z.iso.datetime({ offset: true }); // RFC 3339, like Ajv's "date-time"; the server sends UTC
const seq = z.int().check(z.minimum(1)); // z.int(): safe integers only
const readSeq = z.int().check(z.minimum(0));
const integer = (min: number) => z.number().check(z.refine(Number.isInteger), z.minimum(min));
const text = z.string().check(z.minLength(1));
const uniqueIds = z
  .array(id)
  .check(z.refine((ids) => new Set(ids).size === ids.length, 'IDs must be unique'));

const orgEvent = { eventId: id, orgId: id, occurredAt: instant };
const connectionEvent = { eventId: id, orgId: z.null(), occurredAt: instant };

// ---- connection events (orgId is null) ----
export const sessionReadySchema = z.object({
  type: z.literal('session.ready'),
  ...connectionEvent,
  data: z.object({
    heartbeatIntervalMs: integer(1), // only informative for browsers (Q10)
    organizationIds: uniqueIds,
  }),
});
export const sessionRevokedSchema = z.object({
  type: z.literal('session.revoked'),
  ...connectionEvent,
  data: z.object({}),
});
export const serverShutdownSchema = z.object({
  type: z.literal('server.shutdown'),
  ...connectionEvent,
  data: z.object({ reconnectAfterMs: z.int().check(z.minimum(0), z.maximum(5_000)) }),
});

// ---- message events ----
const userMessage = z.object({
  id,
  seq,
  version: z.literal(1),
  kind: z.literal('USER'),
  senderId: id,
  text,
  createdAt: instant,
  editedAt: z.null(),
  deletedAt: z.null(),
});
const systemEvent = z
  .object({
    type: z.string().check(z.minLength(1)),
    actorId: z.nullable(id),
    userIds: uniqueIds,
    name: z.nullable(text),
  })
  .check(
    z.refine((s) => (s.type === 'groupRenamed') === (s.name !== null), 'name only for a rename'),
  );
const systemMessage = z.object({
  id,
  seq,
  version: z.literal(1),
  kind: z.literal('SYSTEM'),
  senderId: z.null(),
  text: z.null(),
  system: systemEvent,
  createdAt: instant,
  editedAt: z.null(),
  deletedAt: z.null(),
});
export const messageCreatedSchema = z.object({
  type: z.literal('message.created'),
  ...orgEvent,
  data: z.object({
    conversationId: id,
    message: z.discriminatedUnion('kind', [userMessage, systemMessage]),
  }),
});
export const messageUpdatedSchema = z.object({
  type: z.literal('message.updated'),
  ...orgEvent,
  data: z.object({
    conversationId: id,
    message: z.object({
      id,
      seq,
      version: z.int().check(z.minimum(2)),
      text,
      editedAt: instant,
    }),
  }),
});
export const messageDeletedSchema = z.object({
  type: z.literal('message.deleted'),
  ...orgEvent,
  data: z.object({
    conversationId: id,
    message: z.object({ id, seq, version: z.int().check(z.minimum(2)), deletedAt: instant }),
  }),
});

// ---- conversation and membership events ----
export const conversationCreatedSchema = z.object({
  type: z.literal('conversation.created'),
  ...orgEvent,
  data: z.discriminatedUnion('kind', [
    z.object({
      conversationId: id,
      kind: z.literal('DIRECT'),
      creatorId: id,
      memberIds: uniqueIds.check(z.minLength(2), z.maxLength(2)),
      createdAt: instant,
    }),
    z.object({
      conversationId: id,
      kind: z.literal('GROUP'),
      creatorId: id,
      memberIds: uniqueIds.check(z.minLength(2)),
      createdAt: instant,
      name: text,
    }),
  ]),
});
export const conversationJoinedSchema = z.object({
  type: z.literal('conversation.joined'),
  ...orgEvent,
  data: z.object({
    conversationId: id,
    kind: z.literal('GROUP'),
    name: text,
    creatorId: id,
    memberCount: z.int().check(z.minimum(1)),
    seq,
    joinedAt: instant,
  }),
});
export const conversationLeftSchema = z.object({
  type: z.literal('conversation.left'),
  ...orgEvent,
  data: z.object({
    conversationId: id,
    reason: z.enum(['left', 'removed', 'leftOrganization']), // rtl-check-ignore: contract value
    seq,
  }),
});
export const conversationUpdatedSchema = z.object({
  type: z.literal('conversation.updated'),
  ...orgEvent,
  data: z
    .object({
      conversationId: id,
      name: text,
      creatorId: z.nullable(id),
      memberCount: z.int().check(z.minimum(0)),
      seq,
    })
    .check(
      z.refine((d) => (d.memberCount === 0) === (d.creatorId === null), 'creator only while open'),
    ),
});
export const conversationReadSchema = z.object({
  type: z.literal('conversation.read'),
  ...orgEvent,
  data: z.object({ conversationId: id, lastReadSeq: readSeq }),
});
export const membershipRemovedSchema = z.object({
  type: z.literal('membership.removed'),
  ...orgEvent,
  data: z.object({ reason: z.nullable(z.enum(['left', 'removed', 'accountDeleted'])) }), // rtl-check-ignore: contract value
});

/** One schema per type; the contract test checks that every file in contracts/realtime/schemas has one. */
export const eventSchemas = {
  'session.ready': sessionReadySchema,
  'session.revoked': sessionRevokedSchema,
  'server.shutdown': serverShutdownSchema,
  'message.created': messageCreatedSchema,
  'message.updated': messageUpdatedSchema,
  'message.deleted': messageDeletedSchema,
  'conversation.created': conversationCreatedSchema,
  'conversation.joined': conversationJoinedSchema,
  'conversation.left': conversationLeftSchema,
  'conversation.updated': conversationUpdatedSchema,
  'conversation.read': conversationReadSchema,
  'membership.removed': membershipRemovedSchema,
} as const;
export type EventType = keyof typeof eventSchemas;

const anyEvent = z.discriminatedUnion('type', [
  sessionReadySchema,
  sessionRevokedSchema,
  serverShutdownSchema,
  messageCreatedSchema,
  messageUpdatedSchema,
  messageDeletedSchema,
  conversationCreatedSchema,
  conversationJoinedSchema,
  conversationLeftSchema,
  conversationUpdatedSchema,
  conversationReadSchema,
  membershipRemovedSchema,
]);
export type RealtimeEvent = z.infer<typeof anyEvent>;
export type ConnectionEvent = Extract<
  RealtimeEvent,
  { type: 'session.ready' | 'session.revoked' | 'server.shutdown' }
>;
/** Events of one organization: the intake dedupes, buffers and dispatches these. */
export type OrgEvent = Exclude<RealtimeEvent, ConnectionEvent>;
export const isOrgEvent = (event: RealtimeEvent): event is OrgEvent =>
  event.type !== 'session.ready' &&
  event.type !== 'session.revoked' &&
  event.type !== 'server.shutdown';
export type SessionReady = z.infer<typeof sessionReadySchema>['data'];
export type MessageCreated = z.infer<typeof messageCreatedSchema>;

export type ParsedFrame =
  | { readonly kind: 'event'; readonly event: RealtimeEvent }
  /** A well-formed envelope with a type this app does not know: ignore it (TRD 7.8.6). */
  | { readonly kind: 'unknown'; readonly type: string }
  /** Not JSON, a broken envelope or a broken payload: drop it. The IDs help the caller reload over REST. */
  | {
      readonly kind: 'invalid';
      readonly type: string | null;
      readonly orgId: string | null;
      readonly conversationId: string | null;
    };

const head = z.object({ type: z.string(), orgId: z.optional(z.nullable(z.string())) });
const conversationHead = z.object({ data: z.object({ conversationId: id }) });
const isEventType = (type: string): type is EventType => Object.hasOwn(eventSchemas, type);

/** JSON.parse, then the envelope, then the schema of the type. Never throws. */
export function parseFrame(raw: unknown): ParsedFrame {
  if (typeof raw !== 'string') return invalid(null, null, null); // binary frames are not part of the protocol
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return invalid(null, null, null);
  }
  const top = head.safeParse(json);
  if (!top.success) return invalid(null, null, null);
  const { type } = top.data;
  if (!isEventType(type)) return { kind: 'unknown', type };
  const result = anyEvent.safeParse(json);
  if (result.success) return { kind: 'event', event: result.data };
  const orgId = id.safeParse(top.data.orgId);
  const conversation = conversationHead.safeParse(json);
  return invalid(
    type,
    orgId.success ? orgId.data : null,
    conversation.success ? conversation.data.data.conversationId : null,
  );
}
function invalid(
  type: string | null,
  orgId: string | null,
  conversationId: string | null,
): ParsedFrame {
  return { kind: 'invalid', type, orgId, conversationId };
}

/** The REST shape of a pushed message (TRD 7.7 rule 7): a push never carries a clientMessageId. */
export function messageOf(event: MessageCreated): Message {
  const m = event.data.message;
  return m.kind === 'USER'
    ? { ...m, clientMessageId: null, system: null }
    : { ...m, clientMessageId: null };
}
export const editOf = (event: z.infer<typeof messageUpdatedSchema>): MessageEdit =>
  event.data.message;
export const deletionOf = (event: z.infer<typeof messageDeletedSchema>): MessageDeletion =>
  event.data.message;
```

**Tests.** Step 1.2.

**How to check it yourself.** In the browser console of a running app (after PR 09), `JSON.parse` a frame copied from
DevTools › Messages and compare its fields with `contracts/realtime/schemas/<type>.json`. Now: `npx tsc -b`.

**Common mistakes.** `import { z } from 'zod'` (classic zod, too big for the bundle: AGENTS.md); `z.uuid()` instead of
`z.guid()` (zod's `uuid()` checks RFC 9562 version bits; Ajv's `uuid` format does not); `z.iso.datetime()` without
`{ offset: true }` (Ajv accepts offsets); `z.number()` for `seq` (accepts 2^53 and fractions; `z.int()` does not); a
strict object (`z.strictObject`) for envelopes (unknown fields must be ignored). The strings `'left'` in the enums trip
`npm run check:rtl` (it reads every string as a possible CSS class): those lines carry `// rtl-check-ignore` with a reason.

**Review checklist.** Each schema matches its JSON file field by field (4.6); connection events have `orgId: z.null()`;
`parseFrame` never throws.

#### Step 1.2 — Sample frames and parser tests

**Why.** The same sample frames feed the parser tests, the contract test (PR 02), the intake tests (PR 03) and the state
machine tests (PR 04). They follow the backend TRD 10.2 example values, include Persian text, microsecond times, every
variant (USER and SYSTEM, DIRECT and GROUP, every removal reason), and named invalid frames.

**Concepts.** G10, G11.

**Files.** `src/features/realtime/model/frames.test-data.ts`, `src/features/realtime/model/events.test.ts` (new).

**Key code.**

```ts
// src/features/realtime/model/frames.test-data.ts
// Sample frames for the contract test and the unit tests (backend TRD 10.2 example values).
export const ORG = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c00';
export const CONVERSATION = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c01';
export const MESSAGE = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c02';
export const SENDER = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c03';
export const PEER = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c04';
const AT = '2026-12-08T09:30:00.120456Z'; // microseconds, as the backend sends them

let counter = 0;
/** A fresh name-based-looking UUIDv8 per call (the backend hashes type and key, TRD 10.2). */
export const eventId = () =>
  `98284011-e2fc-8e33-86f1-${(++counter).toString(16).padStart(12, '0')}`;

type Json = Record<string, unknown>;
const org = (type: string, data: Json): Json => ({
  type,
  eventId: eventId(),
  orgId: ORG,
  occurredAt: AT,
  data,
});
const connection = (type: string, data: Json): Json => ({
  type,
  eventId: eventId(),
  orgId: null,
  occurredAt: AT,
  data,
});

export const sessionReady = (organizationIds: string[] = [ORG]) =>
  connection('session.ready', { heartbeatIntervalMs: 25_000, organizationIds });
export const sessionRevoked = () => connection('session.revoked', {});
export const serverShutdown = (reconnectAfterMs = 1_500) =>
  connection('server.shutdown', { reconnectAfterMs });

export const userMessage = (seq: number, over: Json = {}): Json => ({
  id: `${MESSAGE.slice(0, 24)}${seq.toString(16).padStart(12, '0')}`,
  seq,
  version: 1,
  kind: 'USER',
  senderId: SENDER,
  text: seq % 2 === 0 ? 'Hello' : 'سلام',
  createdAt: AT,
  editedAt: null,
  deletedAt: null,
  ...over,
});
export const messageCreated = (seq: number, over: Json = {}, conversationId = CONVERSATION) =>
  org('message.created', { conversationId, message: userMessage(seq, over) });
export const systemMessageCreated = (seq: number, system: Json) =>
  org('message.created', {
    conversationId: CONVERSATION,
    message: {
      id: userMessage(seq).id,
      seq,
      version: 1,
      kind: 'SYSTEM',
      senderId: null,
      text: null,
      system,
      createdAt: AT,
      editedAt: null,
      deletedAt: null,
    },
  });
export const messageUpdated = (seq: number, version = 2, text = 'Hello (edited)') =>
  org('message.updated', {
    conversationId: CONVERSATION,
    message: { id: userMessage(seq).id, seq, version, text, editedAt: AT },
  });
export const messageDeleted = (seq: number, version = 2) =>
  org('message.deleted', {
    conversationId: CONVERSATION,
    message: { id: userMessage(seq).id, seq, version, deletedAt: AT },
  });
export const conversationRead = (lastReadSeq: number, conversationId = CONVERSATION) =>
  org('conversation.read', { conversationId, lastReadSeq });
export const conversationCreatedDirect = (conversationId = CONVERSATION) =>
  org('conversation.created', {
    conversationId,
    kind: 'DIRECT',
    creatorId: SENDER,
    memberIds: [SENDER, PEER],
    createdAt: AT,
  });
export const conversationCreatedGroup = () =>
  org('conversation.created', {
    conversationId: CONVERSATION,
    kind: 'GROUP',
    creatorId: SENDER,
    memberIds: [SENDER, PEER],
    createdAt: AT,
    name: 'Release team',
  });
export const conversationJoined = () =>
  org('conversation.joined', {
    conversationId: CONVERSATION,
    kind: 'GROUP',
    name: 'گروه طراحی',
    creatorId: SENDER,
    memberCount: 3,
    seq: 7,
    joinedAt: AT,
  });
export const conversationLeft = (reason = 'removed') =>
  org('conversation.left', { conversationId: CONVERSATION, reason, seq: 9 });
export const conversationUpdated = (memberCount = 3, creatorId: string | null = SENDER) =>
  org('conversation.updated', {
    conversationId: CONVERSATION,
    name: 'Release team',
    creatorId,
    memberCount,
    seq: 10,
  });
export const membershipRemoved = (reason: string | null = 'removed') =>
  org('membership.removed', { reason });

/** Valid for both validators. Every schema file needs at least one entry (the test checks it). */
export const validFrames: readonly (readonly [string, Json])[] = [
  ['session.ready', sessionReady()],
  ['session.ready without organizations', sessionReady([])],
  ['session.revoked', sessionRevoked()],
  ['server.shutdown', serverShutdown(0)],
  ['server.shutdown at 5 s', serverShutdown(5_000)],
  ['message.created USER', messageCreated(42)],
  ['message.created USER, Persian text', messageCreated(43)],
  ['message.created with an unknown extra field', messageCreated(44, { reactions: [] })],
  [
    'message.created SYSTEM groupRenamed',
    systemMessageCreated(8, {
      type: 'groupRenamed',
      actorId: SENDER,
      userIds: [],
      name: 'New name',
    }),
  ],
  [
    'message.created SYSTEM memberLeftOrganization',
    systemMessageCreated(9, {
      type: 'memberLeftOrganization',
      actorId: null,
      userIds: [PEER],
      name: null,
    }),
  ],
  ['message.updated', messageUpdated(42)],
  ['message.deleted', messageDeleted(42, 3)],
  ['conversation.created DIRECT', conversationCreatedDirect()],
  ['conversation.created GROUP', conversationCreatedGroup()],
  ['conversation.joined', conversationJoined()],
  ['conversation.left', conversationLeft('leftOrganization')],
  ['conversation.updated', conversationUpdated()],
  ['conversation.updated closed group', conversationUpdated(0, null)],
  ['conversation.read', conversationRead(0)],
  ['membership.removed', membershipRemoved('left')], // rtl-check-ignore: contract value
  ['membership.removed with an unknown cause', membershipRemoved(null)],
];

const isJson = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
function edit(
  frame: Json,
  path: readonly string[],
  change: (node: Json, key: string) => void,
): Json {
  const copy = structuredClone(frame);
  let node = copy;
  for (const key of path.slice(0, -1)) {
    const next = node[key];
    if (!isJson(next)) throw new Error(`No object at ${key}`);
    node = next;
  }
  change(node, path.at(-1) ?? '');
  return copy;
}
const without = (frame: Json, ...path: string[]) =>
  edit(frame, path, (node, key) => {
    Reflect.deleteProperty(node, key);
  });
const withValue = (frame: Json, path: string[], value: unknown) =>
  edit(frame, path, (node, key) => {
    node[key] = value;
  });

/** Invalid for both validators. */
export const invalidFrames: readonly (readonly [string, Json])[] = [
  ['no eventId', without(messageCreated(42), 'eventId')],
  ['eventId is not a UUID', withValue(messageCreated(42), ['eventId'], 'abc')],
  ['orgId missing on an organization event', without(conversationRead(3), 'orgId')],
  ['orgId on a connection event', withValue(sessionReady(), ['orgId'], ORG)],
  ['occurredAt is not a time', withValue(messageCreated(42), ['occurredAt'], 'yesterday')],
  ['seq 0', withValue(messageCreated(42), ['data', 'message', 'seq'], 0)],
  ['seq as text', withValue(messageCreated(42), ['data', 'message', 'seq'], '42')],
  ['created with version 2', withValue(messageCreated(42), ['data', 'message', 'version'], 2)],
  ['created with empty text', withValue(messageCreated(42), ['data', 'message', 'text'], '')],
  ['created USER without senderId', without(messageCreated(42), 'data', 'message', 'senderId')],
  ['updated with version 1', messageUpdated(42, 1)],
  ['deleted without deletedAt', without(messageDeleted(42), 'data', 'message', 'deletedAt')],
  ['read below 0', conversationRead(-1)],
  ['reconnectAfterMs above 5 s', serverShutdown(5_001)],
  [
    'DIRECT with three members',
    withValue(conversationCreatedDirect(), ['data', 'memberIds'], [SENDER, PEER, ORG]),
  ],
  [
    'memberIds repeated',
    withValue(conversationCreatedDirect(), ['data', 'memberIds'], [SENDER, SENDER]),
  ],
  ['conversation.left with an unknown reason', conversationLeft('kicked')],
  ['updated: open group without creator', conversationUpdated(2, null)],
  ['removed with an unknown reason', membershipRemoved('banned')],
  [
    'SYSTEM rename without a name',
    systemMessageCreated(8, { type: 'groupRenamed', actorId: SENDER, userIds: [], name: null }),
  ],
];

/**
 * Intended differences (plan section 4.6, Q15). `ajv` and `zod` give the expected result of each validator.
 * F5 accepts these on purpose (forward compatible), or rejects them on purpose (FE-ADR-010).
 */
export const knownDifferences: readonly {
  readonly name: string;
  readonly frame: Json;
  readonly ajv: boolean;
  readonly zod: boolean;
}[] = [
  {
    name: 'seq above 2^53 - 1 (FE-ADR-010: unsafe in JavaScript)',
    frame: withValue(messageCreated(42), ['data', 'message', 'seq'], 2 ** 53),
    ajv: true,
    zod: false,
  },
  {
    name: 'clientMessageId on a push (the schema forbids it; the app ignores it)',
    frame: withValue(messageCreated(42), ['data', 'message', 'clientMessageId'], MESSAGE),
    ajv: false,
    zod: true,
  },
  {
    name: 'text on a deletion (the schema forbids it; the app never reads it)',
    frame: withValue(messageDeleted(42), ['data', 'message', 'text'], 'secret'),
    ajv: false,
    zod: true,
  },
  {
    name: 'an extra field in a SYSTEM message (additionalProperties: false)',
    frame: withValue(
      systemMessageCreated(9, { type: 'memberLeft', actorId: PEER, userIds: [], name: null }),
      ['data', 'message', 'extra'],
      1,
    ),
    ajv: false,
    zod: true,
  },
  {
    name: 'a new SYSTEM type (REST: "Clients must accept new values")',
    frame: systemMessageCreated(9, {
      type: 'groupArchived',
      actorId: SENDER,
      userIds: [],
      name: null,
    }),
    ajv: false,
    zod: true,
  },
];
```

```ts
// src/features/realtime/model/events.test.ts
import { describe, expect, it } from 'vitest';
import { messageOf, parseFrame } from './events';
import {
  CONVERSATION,
  ORG,
  messageCreated,
  systemMessageCreated,
  userMessage,
} from './frames.test-data';

describe('parseFrame (TRD 7.8.5)', () => {
  it('TRD 7.8.5: a valid frame becomes a typed event', () => {
    const frame = parseFrame(JSON.stringify(messageCreated(42)));
    expect(frame.kind).toBe('event');
    if (frame.kind === 'event' && frame.event.type === 'message.created')
      expect(frame.event.data.message.seq).toBe(42);
  });

  it('TRD 7.8.6: an unknown type is reported as unknown, not as invalid', () => {
    expect(
      parseFrame(JSON.stringify({ type: 'reaction.added', eventId: 'x', orgId: ORG })),
    ).toEqual({
      kind: 'unknown',
      type: 'reaction.added',
    });
  });

  it.each([
    ['not JSON', '{'],
    ['a JSON array', '[]'],
    ['no type', JSON.stringify({ data: {} })],
  ])('TRD 7.8.5: %s is invalid', (_, raw) => {
    expect(parseFrame(raw).kind).toBe('invalid');
  });

  it('TRD 7.8.5: a binary frame is invalid (the protocol has text frames only)', () => {
    expect(parseFrame(new ArrayBuffer(4)).kind).toBe('invalid');
  });

  it('FE-ADR-010: an unsafe seq drops the frame but names the conversation, so the caller can reload it', () => {
    const frame = messageCreated(42);
    const raw = JSON.stringify(frame).replace('"seq":42', '"seq":9007199254740993');
    expect(parseFrame(raw)).toEqual({
      kind: 'invalid',
      type: 'message.created',
      orgId: ORG,
      conversationId: CONVERSATION,
    });
  });

  it('TRD 7.7 rule 7: a pushed message has no clientMessageId; a USER message gets system null', () => {
    const frame = parseFrame(JSON.stringify(messageCreated(42)));
    if (frame.kind !== 'event' || frame.event.type !== 'message.created')
      throw new Error('fixture');
    expect(messageOf(frame.event)).toEqual({
      ...userMessage(42),
      clientMessageId: null,
      system: null,
    });
  });

  it('F6 shape: a SYSTEM message keeps its system object', () => {
    const system = { type: 'memberLeft', actorId: null, userIds: [], name: null };
    const frame = parseFrame(JSON.stringify(systemMessageCreated(9, system)));
    if (frame.kind !== 'event' || frame.event.type !== 'message.created')
      throw new Error('fixture');
    expect(messageOf(frame.event)).toMatchObject({
      kind: 'SYSTEM',
      text: null,
      system,
      clientMessageId: null,
    });
  });
});
```

**Tests.**

- `TRD 7.8.5: a valid frame becomes a typed event`.
- `TRD 7.8.6: an unknown type is reported as unknown, not as invalid`.
- `TRD 7.8.5: not JSON / a JSON array / no type is invalid`; `a binary frame is invalid`.
- `FE-ADR-010: an unsafe seq drops the frame but names the conversation, so the caller can reload it`.
- `TRD 7.7 rule 7: a pushed message has no clientMessageId; a USER message gets system null`.
- `F6 shape: a SYSTEM message keeps its system object`.

**How to check it yourself.** `npm test -- realtime/model/events`. Change a `seq` in a sample to `0` and watch the test
fail.

**Common mistakes.** Sample data with `as` casts (AGENTS.md forbids them; the `edit()` helper narrows with a type guard);
a test-data file named `*.test.ts` (Vitest would run it as an empty suite).

**Review checklist.** Every schema file has at least one valid sample; IDs are lowercase UUIDs.

### PR 02 — Contract test (`mf5/pr02`)

#### Step 2.1 — Ajv as a test-only dependency (Q16)

**Why.** TRD 7.8.6 and 9.5 ask for contract tests that run the same frames through Ajv and through zod/mini. Ajv 6 is
already in `node_modules` (ESLint's), but it does not support JSON Schema 2020-12; the schemas need Ajv 8 and
`ajv-formats` for `uuid` and `date-time`.

**Concepts.** G11; TRD 10.9 (dependencies and licenses).

**Files.** `package.json`, `package-lock.json`.

**Key code.**

```bash
npm install --save-dev --save-exact ajv@8.20.0 ajv-formats@3.0.1
npm run check:licenses
```

| Package | Purpose | License | Size | Maintenance | Alternatives |
| --- | --- | --- | --- | --- | --- |
| `ajv` 8.20.0 | JSON Schema 2020-12 validator, test only | MIT | test only (not in the bundle) | release 2026-04; the standard validator | `@cfworker/json-schema` (smaller community), hand-written checks (no contract value) |
| `ajv-formats` 3.0.1 | `uuid`, `date-time` formats for Ajv | MIT | test only | stable since 2024-03 | `validateFormats: false` (Q16 B) |

Transitive: `fast-deep-equal` (MIT), `fast-uri` (BSD-3-Clause), `json-schema-traverse` (MIT), `require-from-string`
(MIT). npm keeps ESLint's Ajv 6 nested under `eslint` and `@eslint/eslintrc`.

**Tests.** The license check (part of `verify`).

**How to check it yourself.** `npm ls ajv` shows `ajv@8.20.0` at the top and `ajv@6.15.0` under ESLint.
`npm run check:licenses` passes.

**Common mistakes.** A caret version (`.npmrc` has `save-exact`, AGENTS.md: pin exact versions); adding Ajv to
`dependencies` (it would be a production package).

**Review checklist.** Only `devDependencies` changed; the lock file changed only for these packages.

#### Step 2.2 — The same frames through Ajv and zod/mini

**Why.** The backend owns the JSON Schemas; our parser is a second copy of the same rules. This test proves they agree,
lists the intended differences (4.6, Q15), and fails when a contract sync adds a type or changes a field until the parser
and the samples follow.

**Concepts.** G11; Q15.

**Files.** `src/features/realtime/model/events.contract.test.ts` (new).

**Key code.**

```ts
// src/features/realtime/model/events.contract.test.ts
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { eventSchemas, parseFrame } from './events';
import { invalidFrames, knownDifferences, validFrames } from './frames.test-data';

/**
 * Contract test (TRD 7.8.6, 9.5): the same sample frames go through Ajv with the backend's JSON Schemas and through
 * the app's zod/mini parsers. A contract sync that adds or changes a schema makes this test fail until the parsers and
 * the samples follow.
 */
const files = import.meta.glob<Record<string, unknown>>('/contracts/realtime/schemas/*.json', {
  eager: true,
  import: 'default',
});
const schemas = new Map(
  Object.entries(files).map(([path, schema]) => [path.replace(/^.*\/(.+)\.json$/, '$1'), schema]),
);
// Strict mode, except two checks that the contract trips on purpose: `not: { required: [...] }` names fields
// that are absent by design (strictRequired), and `if`/`then` blocks have no `type` (strictTypes).
const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
  strictRequired: false,
  strictTypes: false,
});
addFormats(ajv);
const validators = new Map([...schemas].map(([type, schema]) => [type, ajv.compile(schema)]));

function ajvAccepts(frame: Record<string, unknown>): boolean {
  const validate = validators.get(String(frame.type));
  if (validate === undefined) throw new Error(`No JSON Schema for ${String(frame.type)}`);
  return validate(frame);
}
const zodAccepts = (frame: Record<string, unknown>) =>
  parseFrame(JSON.stringify(frame)).kind === 'event';

describe('real-time contract (contracts/realtime/schemas)', () => {
  it('every schema file has a zod/mini parser and a valid sample, and nothing more', () => {
    expect([...schemas.keys()].sort()).toEqual(Object.keys(eventSchemas).sort());
    const sampled = new Set(validFrames.map(([, frame]) => frame.type));
    expect([...schemas.keys()].filter((type) => !sampled.has(type))).toEqual([]);
  });

  it.each(validFrames)('valid for both: %s', (_, frame) => {
    expect(ajvAccepts(frame)).toBe(true);
    expect(zodAccepts(frame)).toBe(true);
  });

  it.each(invalidFrames)('invalid for both: %s', (_, frame) => {
    expect(ajvAccepts(frame)).toBe(false);
    expect(zodAccepts(frame)).toBe(false);
  });

  it.each(knownDifferences)('known difference: $name', ({ frame, ajv: a, zod: z }) => {
    expect(ajvAccepts(frame)).toBe(a);
    expect(zodAccepts(frame)).toBe(z);
  });
});
```

**Tests.** `every schema file has a zod/mini parser and a valid sample, and nothing more`; `valid for both: <name>` (21
frames); `invalid for both: <name>` (20 frames); `known difference: <name>` (5 frames).

**How to check it yourself.** `npm test -- events.contract`. Then try a contract change: copy
`contracts/realtime/schemas/message.updated.json` aside, add `"senderId"` to its `required` list, run the test (the valid
`message.updated` sample now fails Ajv), and restore the file. (Never commit a hand edit of `contracts/`.)

**Common mistakes.** `new Ajv()` from `ajv` (draft-07); Ajv's strict mode without `strictRequired: false` throws at
compile time on `not: { required: ["clientMessageId"] }` (the field is absent by design); reading the schemas with
`fs` and a `../../` path (use `import.meta.glob('/contracts/…', { eager: true, import: 'default' })`).

**Review checklist.** The known-differences table matches 4.6; no `as` casts.

### PR 03 — Intake (`mf5/pr03`)

#### Step 3.1 — The last 2,000 event IDs

**Why.** The backend can deliver an event twice (a listener retry after a timeout) with the same `eventId`. Dropping
repeats early makes every later step simpler and keeps "a message is never shown twice" (FQA-08) cheap.

**Concepts.** G12.

**Files.** `src/features/realtime/model/event-id-lru.ts` and its test (new).

**Key code.**

```ts
// src/features/realtime/model/event-id-lru.ts
/** TRD 7.8.5: the last 2,000 event IDs. Events can repeat (backend TRD 10.4); a repeat is dropped. */
export const EVENT_ID_MEMORY = 2_000;

export interface SeenEvents {
  /** True for a new ID (now remembered); false for a repeat. */
  remember(eventId: string): boolean;
  readonly size: number;
}

/** A Set keeps insertion order, so its first entry is the least recently seen ID (an LRU without a library). */
export function createSeenEvents(capacity: number = EVENT_ID_MEMORY): SeenEvents {
  const seen = new Set<string>();
  return {
    remember(eventId) {
      if (seen.delete(eventId)) {
        seen.add(eventId); // seen again: move to the newest end
        return false;
      }
      seen.add(eventId);
      if (seen.size > capacity) {
        const oldest = seen.values().next();
        if (!oldest.done) seen.delete(oldest.value);
      }
      return true;
    },
    get size() {
      return seen.size;
    },
  };
}
```

```ts
// src/features/realtime/model/event-id-lru.test.ts
import { expect, it } from 'vitest';
import { createSeenEvents, EVENT_ID_MEMORY } from './event-id-lru';

it('FQA-08: a repeated eventId is reported once', () => {
  const seen = createSeenEvents();
  expect(seen.remember('a')).toBe(true);
  expect(seen.remember('a')).toBe(false);
});

it('TRD 7.8.5: keeps the last 2,000 IDs; the least recently seen goes first', () => {
  const seen = createSeenEvents();
  for (let i = 0; i < EVENT_ID_MEMORY; i++) seen.remember(`e${String(i)}`);
  seen.remember('e0'); // seen again: now the newest
  seen.remember('new'); // pushes out e1, the least recently seen
  expect(seen.size).toBe(EVENT_ID_MEMORY);
  expect(seen.remember('e0')).toBe(false);
  expect(seen.remember('e1')).toBe(true);
});
```

**Tests.** `FQA-08: a repeated eventId is reported once`; `TRD 7.8.5: keeps the last 2,000 IDs; the least recently seen
goes first`.

**How to check it yourself.** `npm test -- event-id-lru`.

**Common mistakes.** A plain array with `includes()` (O(n) per frame); forgetting to move a repeated ID to the newest end
(then it is FIFO, not LRU).

**Review checklist.** Capacity 2,000 (TRD 7.8.5).

#### Step 3.2 — Hold during reconciliation, replay in order

**Why.** TRD 7.8.5 steps 1 and 6: while the REST refresh runs, new events must wait, then apply in arrival order on top
of the fresh data (G8). The intake also drops held events when the socket closes (the next reconciliation covers them)
and reports an overflow, which the client turns into a reconnect (Q22).

**Concepts.** G8, G12.

**Files.** `src/features/realtime/model/intake.ts` and its test (new).

**Key code.**

```ts
// src/features/realtime/model/intake.ts
import { createSeenEvents, type SeenEvents } from './event-id-lru';
import type { OrgEvent } from './events';

/** At most this many events wait during a reconciliation; more means the REST refresh is stuck (Q22). */
export const MAX_HELD_EVENTS = 2_000;

export interface Intake {
  /** A parsed organization event: drop a repeat, hold it while reconciling, else dispatch it at once. */
  accept(event: OrgEvent): void;
  /** Start holding events (TRD 7.8.5 step 1). */
  hold(): void;
  /** Dispatch the held events in arrival order, then stop holding (TRD 7.8.5 step 6). */
  release(): void;
  /** Forget held events (the socket closed: the next reconciliation covers them). IDs stay remembered. */
  discard(): void;
  readonly holding: boolean;
  readonly duplicates: number;
}

export interface IntakeOptions {
  readonly dispatch: (event: OrgEvent) => void;
  /** Called once when more than MAX_HELD_EVENTS wait. The caller reconnects; the held events are dropped. */
  readonly onOverflow: () => void;
  readonly seen?: SeenEvents;
  readonly maxHeld?: number;
}

/** TRD 7.8.5 intake after parsing: dedupe by eventId, buffer during reconciliation, dispatch in order. */
export function createIntake(options: IntakeOptions): Intake {
  const seen = options.seen ?? createSeenEvents();
  const maxHeld = options.maxHeld ?? MAX_HELD_EVENTS;
  let held: OrgEvent[] | null = null; // null: not holding
  let duplicates = 0;
  return {
    accept(event) {
      if (!seen.remember(event.eventId)) {
        duplicates += 1;
        return;
      }
      if (held === null) {
        options.dispatch(event);
        return;
      }
      held.push(event);
      if (held.length > maxHeld) {
        held = [];
        options.onOverflow();
      }
    },
    hold() {
      held ??= [];
    },
    release() {
      const events = held ?? [];
      held = null;
      for (const event of events) options.dispatch(event);
    },
    discard() {
      held = null;
    },
    get holding() {
      return held !== null;
    },
    get duplicates() {
      return duplicates;
    },
  };
}
```

```ts
// src/features/realtime/model/intake.test.ts
import { describe, expect, it, vi } from 'vitest';
import { createIntake } from './intake';
import { isOrgEvent, parseFrame, type OrgEvent } from './events';
import { conversationRead, messageCreated } from './frames.test-data';

const event = (frame: Record<string, unknown>): OrgEvent => {
  const parsed = parseFrame(JSON.stringify(frame));
  if (parsed.kind !== 'event' || !isOrgEvent(parsed.event)) throw new Error('fixture');
  return parsed.event;
};

describe('intake (TRD 7.8.5)', () => {
  it('FQA-08: the same eventId twice is dispatched once', () => {
    const dispatch = vi.fn<(event: OrgEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    const e = event(messageCreated(41));
    intake.accept(e);
    intake.accept(e);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(intake.duplicates).toBe(1);
  });

  it('TRD 7.8.5: holds events during reconciliation and releases them in arrival order', () => {
    const dispatch = vi.fn<(event: OrgEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    intake.hold();
    const [a, b] = [event(messageCreated(41)), event(conversationRead(41))];
    intake.accept(a);
    intake.accept(b);
    expect(dispatch).not.toHaveBeenCalled();
    intake.release();
    expect(dispatch.mock.calls.map(([e]) => e)).toEqual([a, b]);
    expect(intake.holding).toBe(false);
  });

  it('TRD 7.8.5: a repeat that arrives while holding is still dropped', () => {
    const dispatch = vi.fn<(event: OrgEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    const e = event(messageCreated(41));
    intake.hold();
    intake.accept(e);
    intake.accept(e);
    intake.release();
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it('Q22: too many held events → onOverflow once, and the held events are dropped', () => {
    const dispatch = vi.fn<(event: OrgEvent) => void>();
    const onOverflow = vi.fn();
    const intake = createIntake({ dispatch, onOverflow, maxHeld: 2 });
    intake.hold();
    for (const seq of [41, 42, 43]) intake.accept(event(messageCreated(seq)));
    expect(onOverflow).toHaveBeenCalledTimes(1);
    intake.release();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('TRD 7.8.5: discard() forgets held events after a close; their IDs stay remembered', () => {
    const dispatch = vi.fn<(event: OrgEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    const e = event(messageCreated(41));
    intake.hold();
    intake.accept(e);
    intake.discard();
    intake.accept(e); // the same frame again after the reconnect
    expect(dispatch).not.toHaveBeenCalled();
  });
});
```

**Tests.** `FQA-08: the same eventId twice is dispatched once`; `TRD 7.8.5: holds events during reconciliation and
releases them in arrival order`; `TRD 7.8.5: a repeat that arrives while holding is still dropped`; `Q22: too many held
events → onOverflow once, and the held events are dropped`; `TRD 7.8.5: discard() forgets held events after a close;
their IDs stay remembered`.

**How to check it yourself.** `npm test -- intake`.

**Common mistakes.** Deduping after the buffer (a repeat would sit in the buffer twice); forgetting IDs on `discard()`
(a frame repeated after a reconnect would apply twice).

**Review checklist.** `accept` dedupes first; `release` clears `held` before dispatching (a dispatch that triggers
another accept must not land in the old buffer).

#### Step 3.3 — One queue per conversation

**Why.** "Seq 41, then 44" must cause exactly one gap-fill request: while the fill for 42–43 runs, a 45 for the same
conversation must wait, or it would see the old window and ask for its own fill. Other conversations must not wait.

**Concepts.** G12; G8.

**Files.** `src/features/realtime/model/serial.ts` and its test (new).

**Key code.**

```ts
// src/features/realtime/model/serial.ts
/**
 * One promise chain per key (a conversation): the dispatcher applies the events of one conversation one after another,
 * so a gap fill finishes before the next event of that conversation is applied ("one gap-fill request", F5 e2e).
 * Different keys run independently. A failing task does not stop the chain.
 */
export interface SerialQueue {
  run(key: string, task: () => Promise<void> | void): Promise<void>;
  readonly size: number;
}

export function createSerialQueue(onError: (error: unknown) => void): SerialQueue {
  const tails = new Map<string, Promise<void>>();
  return {
    run(key, task) {
      const previous = tails.get(key) ?? Promise.resolve();
      const next = previous.then(task).catch(onError);
      tails.set(key, next);
      void next.then(() => {
        if (tails.get(key) === next) tails.delete(key); // idle keys leave the map
      });
      return next;
    },
    get size() {
      return tails.size;
    },
  };
}
```

```ts
// src/features/realtime/model/serial.test.ts
import { expect, it, vi } from 'vitest';
import { createSerialQueue } from './serial';

it('FQA-08: tasks of one key run in order, even when the first one waits', async () => {
  const queue = createSerialQueue(vi.fn());
  const order: string[] = [];
  let release: () => void = () => undefined;
  const slow = new Promise<void>((resolve) => {
    release = resolve;
  });
  const first = queue.run('a', async () => {
    await slow;
    order.push('a1');
  });
  const second = queue.run('a', () => {
    order.push('a2');
  });
  const other = queue.run('b', () => {
    order.push('b1');
  });
  await other;
  expect(order).toEqual(['b1']); // another conversation does not wait
  release();
  await Promise.all([first, second]);
  expect(order).toEqual(['b1', 'a1', 'a2']);
  expect(queue.size).toBe(0);
});

it('a failing task is reported and the chain goes on', async () => {
  const onError = vi.fn();
  const queue = createSerialQueue(onError);
  const done = vi.fn();
  void queue.run('a', () => {
    throw new Error('boom');
  });
  await queue.run('a', done);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(done).toHaveBeenCalledTimes(1);
});
```

**Tests.** `FQA-08: tasks of one key run in order, even when the first one waits`; `a failing task is reported and the
chain goes on`.

**How to check it yourself.** `npm test -- serial`.

**Common mistakes.** `previous.then(task)` without `.catch` (one failure stops the conversation forever); never deleting
idle keys (a memory leak over a long session).

**Review checklist.** Errors go to the callback, not to `console.error` with content.

### PR 04 — Connection state machine (`mf5/pr04`)

#### Step 4.1 — Phases, UI statuses and the banner rule

**Why.** The client needs more phases than the UI shows (Q7): the banner must not flash for a 200 ms reconnect, must say
"offline" at once, and must tell a person with eleven tabs why nothing updates. Putting the mapping and the banner rule in
pure functions makes each case a one-line test.

**Concepts.** G6 (the snapshot is what React reads); Q7, Q8.

**Files.** `src/features/realtime/model/connection-state.ts` and its test (new).

**Key code.**

```ts
// src/features/realtime/model/connection-state.ts
/**
 * Connection states (TRD 7.1, 7.8.2; Q7). The client moves through phases; the UI sees a smaller status.
 *
 *   idle → ticket → connecting → awaitingReady → reconciling → live
 *                ↘ waiting (a timer) ↗          offline (no network)     stopped (signed out, 4001)
 */
export type ConnectionPhase =
  | 'idle'
  | 'ticket' // POST /v1/realtime/tickets is running
  | 'connecting' // new WebSocket(url): waiting for `open`
  | 'awaitingReady' // open: waiting for session.ready (10 s)
  | 'reconciling' // REST refresh, events held (TRD 7.8.5)
  | 'live'
  | 'waiting' // a timer runs before the next attempt
  | 'offline' // navigator.onLine is false: no requests
  | 'stopped';

/** What the UI shows (TRD 7.1). */
export type ConnectionStatus =
  'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline' | 'stopped';

export interface ConnectionSnapshot {
  readonly phase: ConnectionPhase;
  readonly status: ConnectionStatus;
  /** Clock time of the next attempt while waiting; the banner counts down to it. */
  readonly retryAt: number | null;
  /** Why the last attempt ended (a close-policy or ticket reason), or null. */
  readonly reason: string | null;
  /** Clock time since the app has had no live connection; null while live. Polling starts 30 s after it. */
  readonly downSince: number | null;
}

export function statusOf(
  phase: ConnectionPhase,
  flags: { readonly everLive: boolean; readonly socketLive: boolean },
): ConnectionStatus {
  switch (phase) {
    case 'idle':
    case 'stopped':
    case 'offline':
    case 'live':
      return phase;
    case 'reconciling':
      // A reconciliation on a socket that is already live (the tab was hidden > 60 s) is invisible.
      if (flags.socketLive) return 'live';
      return flags.everLive ? 'reconnecting' : 'connecting';
    case 'waiting':
      return 'reconnecting';
    case 'ticket':
    case 'connecting':
    case 'awaitingReady':
      return flags.everLive ? 'reconnecting' : 'connecting';
  }
}

/** Q8: the banner waits this long before it says "Connecting" or "Reconnecting" (a deploy reconnects in 0–5 s). */
export const BANNER_GRACE_MS = 3_000;
/** TRD 7.8.5: polling starts after 30 s without a live connection. */
export const POLL_AFTER_MS = 30_000;

export type BannerKind =
  'none' | 'connecting' | 'reconnecting' | 'offline' | 'tooManySessions' | 'unavailable';
export interface Banner {
  readonly kind: BannerKind;
  /** Whole seconds until the next attempt, for the visual countdown; null when no timer runs. */
  readonly seconds: number | null;
}
const NONE: Banner = { kind: 'none', seconds: null };

/** The banner for a snapshot at clock time `now` (pure, so every case is a unit test). */
export function bannerOf(snapshot: ConnectionSnapshot, now: number): Banner {
  const { status, downSince, retryAt, reason } = snapshot;
  if (status === 'live' || status === 'idle' || status === 'stopped' || downSince === null)
    return NONE;
  const seconds = retryAt === null ? null : Math.max(0, Math.ceil((retryAt - now) / 1_000));
  if (status === 'offline') return { kind: 'offline', seconds: null };
  if (reason === 'too-many-sessions') return { kind: 'tooManySessions', seconds };
  const down = now - downSince;
  if (down >= POLL_AFTER_MS) return { kind: 'unavailable', seconds };
  if (down < BANNER_GRACE_MS) return NONE;
  return { kind: status === 'connecting' ? 'connecting' : 'reconnecting', seconds };
}
```

```ts
// src/features/realtime/model/connection-state.test.ts
import { describe, expect, it } from 'vitest';
import { bannerOf, statusOf, type ConnectionSnapshot } from './connection-state';

const snap = (over: Partial<ConnectionSnapshot>): ConnectionSnapshot => ({
  phase: 'waiting',
  status: 'reconnecting',
  retryAt: null,
  reason: null,
  downSince: 0,
  ...over,
});

describe('statusOf (TRD 7.1, Q7)', () => {
  it.each([
    ['ticket', false, false, 'connecting'],
    ['ticket', true, false, 'reconnecting'],
    ['awaitingReady', false, false, 'connecting'],
    ['reconciling', true, true, 'live'],
    ['reconciling', true, false, 'reconnecting'],
    ['waiting', false, false, 'reconnecting'],
    ['offline', true, false, 'offline'],
  ] as const)('%s (everLive %s, socketLive %s) → %s', (phase, everLive, socketLive, status) => {
    expect(statusOf(phase, { everLive, socketLive })).toBe(status);
  });
});

describe('bannerOf (Q8)', () => {
  it('Q8: nothing while live, and nothing during the first 3 s of a reconnect', () => {
    expect(bannerOf(snap({ status: 'live', downSince: null }), 10_000).kind).toBe('none');
    expect(bannerOf(snap({ retryAt: 2_000 }), 1_000).kind).toBe('none');
  });

  it('Q8: "Reconnecting" with whole seconds to the next attempt after the grace time', () => {
    expect(bannerOf(snap({ retryAt: 12_200 }), 4_000)).toEqual({
      kind: 'reconnecting',
      seconds: 9,
    });
  });

  it('TRD 7.8.4: offline shows at once', () => {
    expect(bannerOf(snap({ status: 'offline', phase: 'offline' }), 1).kind).toBe('offline');
  });

  it('TRD 7.8.3: 4003 shows the too-many-sessions banner at once', () => {
    expect(bannerOf(snap({ reason: 'too-many-sessions', retryAt: 60_000 }), 1)).toEqual({
      kind: 'tooManySessions',
      seconds: 60,
    });
  });

  it('TRD 7.8.5: after 30 s without a live connection the banner says polling has started', () => {
    expect(bannerOf(snap({ retryAt: 40_000 }), 30_000)).toEqual({
      kind: 'unavailable',
      seconds: 10,
    });
  });
});
```

**Tests.** `statusOf (TRD 7.1, Q7)`: seven phase cases. `bannerOf (Q8)`: nothing while live or in the first 3 s;
"Reconnecting" with whole seconds; offline at once; 4003 at once; "unavailable" after 30 s.

**How to check it yourself.** `npm test -- connection-state`.

**Common mistakes.** Computing the countdown inside the client (it would publish a new snapshot every second and
re-render the banner's parent); a `switch` without all phases (TypeScript's `noImplicitReturns` catches it).

**Review checklist.** The text keys of `BannerKind` exist in `en.json` (Step 10.1).

#### Step 4.2 — `RealtimeClient`: the state machine of TRD 7.8.2

**Why.** One class owns the connection: it asks for a ticket, opens the socket, waits for `session.ready`, reconciles
while holding events, goes live, and decides after every close. It also watches the liveness signals. Everything outside
comes through the ports of Step 0.2, so PR 04 and PR 05 test it without a browser. Read the code next to the diagram in
4.2.

**Concepts.** G1, G3, G4, G5, G6, G8; TRD 7.8.2–7.8.5; Q7, Q10, Q11, Q22.

**Files.** `src/features/realtime/transport/realtime-client.ts` (new), `src/features/realtime/index.ts`.

**Key code.** The `// ---- liveness` section at the end belongs to PR 05 if you want to split the work; the class
compiles without it if you also remove its two uses in `start()` (the `signals.listen(...)` call and the 5 s
`setInterval`).

```ts
// src/features/realtime/transport/realtime-client.ts
import { isApiError } from '@/shared/api';
import { backoffDelay, RECONNECT_BACKOFF } from '@/shared/lib/backoff';
import { decideAfterClose } from '../model/close-policy';
import {
  statusOf,
  type ConnectionPhase,
  type ConnectionSnapshot,
  type ConnectionStatus,
} from '../model/connection-state';
import { parseFrame, type OrgEvent, type ParsedFrame, type SessionReady } from '../model/events';
import { createIntake, type Intake } from '../model/intake';
import type {
  Clock,
  FetchTicket,
  LifecycleSignals,
  OpenSocket,
  RealtimeSocket,
  TimerHandle,
} from './ports';

export const READY_TIMEOUT_MS = 10_000; // TRD 7.8.2: no session.ready within 10 s → close
export const LIVE_RESET_MS = 60_000; // TRD 7.8.2: `attempt` resets after 60 s live
export const TICK_MS = 5_000; // TRD 7.8.4: the drift timer
export const SLEEP_LATE_MS = 30_000; // TRD 7.8.4: a tick more than 30 s late = the device slept
export const HIDDEN_RECONCILE_MS = 60_000; // TRD 7.8.4: visible again after > 60 s hidden → reconcile
export const FROZEN_RECONNECT_MS = 30_000; // Q10: resumed after > 30 s frozen → like a wake-up
export const TICKET_REFUSED_RETRY_MS = 60_000; // Q22: a 4xx on the ticket (not 408/429) retries slowly
const CLIENT_CLOSE = 1000; // the only close code this client sends

export interface RealtimeClientDeps {
  readonly fetchTicket: FetchTicket;
  readonly openSocket: OpenSocket;
  readonly socketUrl: (ticket: string) => string;
  readonly clock: Clock;
  readonly random: () => number;
  readonly signals: LifecycleSignals;
  /** An organization event after parse, dedupe and the reconciliation hold (TRD 7.8.5). */
  readonly dispatch: (event: OrgEvent) => void;
  /** TRD 7.8.5 steps 2–5. `ready` is null when a live socket reconciles (the tab was hidden > 60 s). */
  readonly reconcile: (ready: SessionReady | null, signal: AbortSignal) => Promise<void>;
  /** session.revoked or close 4001: start the session end flow (TRD 7.2.5). */
  readonly onSessionEnded: () => void;
  /** A frame that failed parsing: count it, and reload its conversation over REST (TRD 7.10). */
  readonly onInvalidFrame?: (frame: Extract<ParsedFrame, { kind: 'invalid' }>) => void;
  /** A reconciliation step failed. The client goes live anyway (Q22). */
  readonly onReconcileError?: (error: unknown) => void;
}

/**
 * The connection state machine of TRD 7.8.2 (diagram in plan section 4.3). Plain TypeScript: no React, and every
 * outside effect goes through `deps`, so a unit test drives it with a fake clock, fake sockets and fake signals.
 *
 * One rule keeps it correct: every attempt has a generation number. Callbacks of an older attempt (a late ticket
 * response, the close event of a socket we already gave up) see a different number and do nothing.
 */
export class RealtimeClient {
  readonly #deps: RealtimeClientDeps;
  readonly #intake: Intake;
  readonly #listeners = new Set<() => void>();
  #snapshot: ConnectionSnapshot = {
    phase: 'idle',
    status: 'idle',
    retryAt: null,
    reason: null,
    downSince: null,
  };
  #phase: ConnectionPhase = 'idle';
  #generation = 0;
  #attempt = 0; // failures in a row (TRD 7.8.2)
  #socket: RealtimeSocket | null = null;
  #ticketAbort: AbortController | null = null;
  #reconcileAbort: AbortController | null = null;
  #timer: TimerHandle | null = null; // the retry timer or the session.ready timeout
  #liveTimer: TimerHandle | null = null; // resets `attempt` after 60 s live
  #tick: TimerHandle | null = null;
  #lastTick = 0;
  #hiddenAt: number | null = null;
  #frozenAt: number | null = null;
  #shutdownDelayMs: number | null = null; // from server.shutdown, for the coming close
  #retryAt: number | null = null;
  #reason: string | null = null;
  #everLive = false;
  #socketLive = false;
  #downSince: number | null = null;
  #unlisten: (() => void) | null = null;

  constructor(deps: RealtimeClientDeps) {
    this.#deps = deps;
    this.#intake = createIntake({
      dispatch: deps.dispatch,
      onOverflow: () => {
        this.#fail('overflow');
      },
    });
  }

  /** For useSyncExternalStore: both are stable functions, and the snapshot object changes only on a change. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  readonly getSnapshot = (): ConnectionSnapshot => this.#snapshot;

  /** Repeated events dropped so far (diagnostics and tests). */
  get duplicates(): number {
    return this.#intake.duplicates;
  }

  /** After GET /v1/me (TRD 7.8.2). A second call while running does nothing. */
  start(): void {
    if (this.#phase !== 'idle' && this.#phase !== 'stopped') return;
    const { clock, signals } = this.#deps;
    this.#attempt = 0;
    this.#everLive = false;
    this.#reason = null;
    this.#unlisten = signals.listen({
      online: () => {
        this.#onOnline();
      },
      offline: () => {
        this.#onOffline();
      },
      visible: () => {
        this.#onVisible();
      },
      hidden: () => {
        this.#hiddenAt = clock.now();
      },
      freeze: () => {
        this.#frozenAt = clock.now();
      },
      resume: () => {
        this.#onResume();
      },
    });
    this.#lastTick = clock.now();
    this.#tick = clock.setInterval(() => {
      this.#onTick();
    }, TICK_MS);
    this.#connect();
  }

  /** Sign-out, session end, unmount. Idempotent. Nothing runs after it. */
  stop(reason: string | null = null): void {
    if (this.#phase === 'stopped') return;
    this.#endAttempt();
    if (this.#tick !== null) this.#deps.clock.clearInterval(this.#tick);
    this.#tick = null;
    this.#unlisten?.();
    this.#unlisten = null;
    this.#reason = reason;
    this.#set('stopped');
  }

  /** "Try now" in the banner (Q8): skip the rest of the waiting time. */
  retryNow(): void {
    if (this.#phase !== 'waiting') return;
    this.#endAttempt();
    this.#connect();
  }

  // ---- one attempt: ticket → socket → session.ready → reconcile → live ----

  #connect(): void {
    if (!this.#deps.signals.isOnline()) {
      this.#set('offline'); // TRD 7.8.3: never ask for a ticket while offline
      return;
    }
    const generation = ++this.#generation;
    const abort = new AbortController();
    this.#ticketAbort = abort;
    this.#set('ticket');
    this.#deps.fetchTicket(abort.signal).then(
      ({ ticket }) => {
        if (generation === this.#generation) this.#open(generation, ticket);
      },
      (error: unknown) => {
        if (generation === this.#generation) this.#ticketFailed(error);
      },
    );
  }

  #ticketFailed(error: unknown): void {
    this.#ticketAbort = null;
    if (!this.#deps.signals.isOnline()) {
      this.#set('offline');
      return;
    }
    const status = isApiError(error) ? error.status : 0;
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
      this.#wait(TICKET_REFUSED_RETRY_MS, 'ticket-refused'); // a fast repeat cannot help (Q22)
      return;
    }
    // TRD 7.8.3: 429 and 503 wait max(Retry-After, backoff); a network error or 5xx waits the backoff.
    const retryAfter = isApiError(error) ? (error.retryAfterMs ?? 0) : 0;
    const reason =
      status === 429 ? 'ticket-rate-limited' : status === 503 ? 'unavailable' : 'ticket-failed';
    this.#wait(Math.max(retryAfter, this.#nextBackoff()), reason);
  }

  #open(generation: number, ticket: string): void {
    const { clock, openSocket, socketUrl } = this.#deps;
    this.#ticketAbort = null;
    this.#shutdownDelayMs = null;
    this.#set('connecting');
    // The ticket goes only into this URL (TRD 10.8): never log it, never keep it. A retry gets a new one.
    this.#socket = openSocket(socketUrl(ticket), {
      onOpen: () => {
        if (generation !== this.#generation) return;
        this.#set('awaitingReady');
        this.#timer = clock.setTimeout(() => {
          this.#timer = null;
          if (generation === this.#generation) this.#fail('ready-timeout');
        }, READY_TIMEOUT_MS);
      },
      onMessage: (data) => {
        if (generation === this.#generation) this.#onFrame(generation, data);
      },
      onClose: (code) => {
        if (generation === this.#generation) this.#onClose(code);
      },
    });
  }

  #onFrame(generation: number, data: unknown): void {
    const frame = parseFrame(data);
    if (frame.kind === 'invalid') {
      this.#deps.onInvalidFrame?.(frame);
      return;
    }
    if (frame.kind === 'unknown') return; // TRD 7.8.6: ignore unknown types
    const { event } = frame;
    if (event.type === 'session.ready') {
      if (this.#phase === 'awaitingReady') void this.#reconcile(generation, event.data);
      return;
    }
    if (event.type === 'server.shutdown') {
      this.#shutdownDelayMs = event.data.reconnectAfterMs; // for the coming close (TRD 7.8.3)
      return;
    }
    if (event.type === 'session.revoked') {
      this.#deps.onSessionEnded();
      return;
    }
    if (this.#phase === 'awaitingReady') return; // nothing comes before session.ready (backend TRD 10.1)
    this.#intake.accept(event);
  }

  async #reconcile(generation: number, ready: SessionReady | null): Promise<void> {
    if (this.#timer !== null) this.#deps.clock.clearTimeout(this.#timer); // the session.ready timeout
    this.#timer = null;
    const abort = new AbortController();
    this.#reconcileAbort = abort;
    this.#intake.hold(); // TRD 7.8.5 step 1
    this.#set('reconciling');
    try {
      await this.#deps.reconcile(ready, abort.signal); // steps 2–5
    } catch (error) {
      this.#deps.onReconcileError?.(error); // Q22: go live anyway; the failed queries are stale
    }
    if (generation !== this.#generation || abort.signal.aborted) return; // closed meanwhile
    this.#reconcileAbort = null;
    this.#intake.release(); // step 6: replay the held events
    this.#goLive();
  }

  #goLive(): void {
    if (!this.#socketLive) {
      this.#socketLive = true;
      this.#everLive = true;
      this.#liveTimer = this.#deps.clock.setTimeout(() => {
        this.#liveTimer = null;
        this.#attempt = 0; // TRD 7.8.2
      }, LIVE_RESET_MS);
    }
    this.#reason = null;
    this.#set('live');
  }

  #onClose(code: number): void {
    this.#socket = null; // already closed: #endAttempt must not close it again
    const shutdownDelayMs = this.#shutdownDelayMs;
    this.#endAttempt();
    // Q11: after server.shutdown every close (also 1006) is a restart, except the two that are not about the server.
    const restart = code === 1012 || (shutdownDelayMs !== null && code !== 4001 && code !== 4003);
    const action = decideAfterClose(restart ? 1012 : code, {
      attempt: this.#attempt,
      shutdownDelayMs,
      random: this.#deps.random,
    });
    if (action.kind === 'stop-session-ended') {
      this.stop(action.reason);
      this.#deps.onSessionEnded();
      return;
    }
    if (action.kind === 'reconnect' && !restart) this.#attempt += 1; // 1012 is not a failure (TRD 7.8.3)
    this.#wait(action.delayMs, action.reason);
  }

  /** Give up this attempt (no ready in time, too many held events): close it and retry with backoff. */
  #fail(reason: string): void {
    this.#endAttempt();
    this.#wait(this.#nextBackoff(), reason);
  }

  #wait(delayMs: number, reason: string): void {
    const { clock } = this.#deps;
    this.#reason = reason;
    this.#retryAt = clock.now() + delayMs;
    this.#timer = clock.setTimeout(() => {
      this.#timer = null;
      this.#retryAt = null;
      this.#connect(); // TRD 7.8.2: waiting → ticket when the timer fires (and the browser is online)
    }, delayMs);
    this.#set('waiting');
  }

  /** Full-jitter backoff for this failure, then count it (TRD 7.8.3: 1, 2, 4 … 30 s ceilings, at least 250 ms). */
  #nextBackoff(): number {
    const delay = backoffDelay(this.#attempt, { ...RECONNECT_BACKOFF, random: this.#deps.random });
    this.#attempt += 1;
    return delay;
  }

  /** End everything of the current attempt. Bumping the generation silences its late callbacks. */
  #endAttempt(): void {
    const { clock } = this.#deps;
    this.#generation += 1;
    this.#ticketAbort?.abort();
    this.#ticketAbort = null;
    this.#reconcileAbort?.abort();
    this.#reconcileAbort = null;
    if (this.#timer !== null) clock.clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#liveTimer !== null) clock.clearTimeout(this.#liveTimer);
    this.#liveTimer = null;
    const socket = this.#socket;
    this.#socket = null;
    socket?.close(CLIENT_CLOSE);
    this.#intake.discard(); // the next session.ready reconciles over REST anyway
    this.#socketLive = false;
    this.#retryAt = null;
  }

  // ---- liveness without application pings (TRD 7.8.4) ----

  #onTick(): void {
    const now = this.#deps.clock.now();
    const late = now - this.#lastTick - TICK_MS;
    this.#lastTick = now;
    if (late > SLEEP_LATE_MS) this.#wake('sleep');
  }

  /** The device slept or the tab was frozen: the server has closed the socket long ago. Start over at once. */
  #wake(reason: string): void {
    if (this.#phase === 'stopped' || this.#phase === 'idle' || this.#phase === 'offline') return;
    this.#endAttempt();
    this.#attempt = 0;
    this.#reason = reason;
    this.#connect();
  }

  #onOnline(): void {
    if (this.#phase !== 'offline' && this.#phase !== 'waiting') return;
    this.#endAttempt();
    this.#attempt = 0; // TRD 7.8.4: reconnect at once
    this.#connect();
  }

  #onOffline(): void {
    if (this.#phase === 'stopped' || this.#phase === 'idle') return;
    this.#endAttempt();
    this.#set('offline');
  }

  #onVisible(): void {
    const hiddenFor = this.#hiddenAt === null ? 0 : this.#deps.clock.now() - this.#hiddenAt;
    this.#hiddenAt = null;
    if (hiddenFor <= HIDDEN_RECONCILE_MS) return;
    if (this.#phase === 'live')
      void this.#reconcile(this.#generation, null); // the socket may look fine (TRD 7.8.4)
    else this.retryNow(); // Q10: someone is looking: do not wait out a long backoff
  }

  #onResume(): void {
    const frozenFor = this.#frozenAt === null ? 0 : this.#deps.clock.now() - this.#frozenAt;
    this.#frozenAt = null;
    if (frozenFor > FROZEN_RECONNECT_MS) this.#wake('resume');
  }

  #set(phase: ConnectionPhase): void {
    this.#phase = phase;
    const status: ConnectionStatus = statusOf(phase, {
      everLive: this.#everLive,
      socketLive: this.#socketLive,
    });
    if (status === 'live' || status === 'stopped' || status === 'idle') this.#downSince = null;
    else this.#downSince ??= this.#deps.clock.now();
    const next: ConnectionSnapshot = {
      phase,
      status,
      retryAt: phase === 'waiting' ? this.#retryAt : null,
      reason: this.#reason,
      downSince: this.#downSince,
    };
    const prev = this.#snapshot;
    if (
      prev.phase === next.phase &&
      prev.status === next.status &&
      prev.retryAt === next.retryAt &&
      prev.reason === next.reason &&
      prev.downSince === next.downSince
    )
      return; // useSyncExternalStore: same object when nothing changed
    this.#snapshot = next;
    for (const listener of this.#listeners) listener();
  }
}
```

**Tests.** Step 4.3 and Step 5.1.

**How to check it yourself.** Not visible in the browser yet (PR 09 wires it). Trace one path on paper with the
diagram: `start()` → `#connect()` → `fetchTicket` resolves → `#open()` → `onOpen` → `session.ready` → `#reconcile()` →
`#goLive()`. Then the close path: `onClose(1012)` → `#onClose` → `decideAfterClose(1012)` → `#wait(1500)` → `#connect()`.

**Common mistakes.**

- Reusing a ticket: every `#connect()` asks for a new one; the old URL is never kept.
- Missing generation checks: a late `fetchTicket` result after `stop()` would open a socket nobody owns.
- Changing state in `error` instead of `close`: the browser always sends `close` after `error`; handling both double-counts
  `attempt`.
- Counting 1012 as a failure (TRD 7.8.3: it is not), or resetting `attempt` on every `open` (it resets after 60 s live).
- Setting `live` before replaying held events: a new frame could overtake older held ones.
- Calling `onSessionEnded` without `stop()`: the client would wait for a 4001 retry that never comes; worse, a
  `stop()` without the callback leaves the person in an app that never updates.

**Review checklist.** Every `setTimeout`/`setInterval` goes through `clock`; every async callback checks the generation;
the ticket appears only in the URL; `getSnapshot()` returns the same object when nothing changed.

#### Step 4.3 — Tests: the happy path, every close code, backoff, `attempt`

**Why.** The guide asks for "the state machine with fake timers for every row of the close-code table; backoff bounds;
the ticket rate limit honored; no ticket while offline; sleep detection". One `it.each` covers the table; the fake clock
makes every delay an exact number (`random() = 0.5`).

**Concepts.** G3, G4.

**Files.** `src/features/realtime/transport/realtime-client.test.ts` (new; the `tickets` and `liveness` blocks are Step 5.1).

**Key code.**

```ts
// src/features/realtime/transport/realtime-client.test.ts
import { describe, expect, it, vi } from 'vitest';
import {
  FakeClock,
  FakeSignals,
  FakeSockets,
  FakeTickets,
  settle,
  ticketError,
} from '@/test/fakes/fake-realtime';
import type { OrgEvent, SessionReady } from '../model/events';
import {
  messageCreated,
  serverShutdown,
  sessionReady,
  sessionRevoked,
} from '../model/frames.test-data';
import { READY_TIMEOUT_MS, RealtimeClient, TICKET_REFUSED_RETRY_MS } from './realtime-client';

function harness(options: { random?: number; online?: boolean } = {}) {
  const clock = new FakeClock();
  const sockets = new FakeSockets();
  const signals = new FakeSignals();
  signals.online = options.online ?? true;
  const tickets = new FakeTickets();
  const dispatched: OrgEvent[] = [];
  const reconciles: (SessionReady | null)[] = [];
  const onSessionEnded = vi.fn();
  const client = new RealtimeClient({
    fetchTicket: tickets.fetch,
    openSocket: sockets.open,
    socketUrl: (ticket) => `ws://127.0.0.1:3000/v1/realtime?ticket=${ticket}`,
    clock,
    random: () => options.random ?? 0.5,
    signals,
    dispatch: (event) => dispatched.push(event),
    reconcile: (ready) => {
      reconciles.push(ready);
      return Promise.resolve();
    },
    onSessionEnded,
  });
  /** start() and get to `live` on the first socket. */
  async function goLive() {
    client.start();
    await settle(); // the ticket response
    sockets.last.open();
    sockets.last.send(sessionReady());
    await settle(); // the reconcile
  }
  /** After a close: wait the delay, take the new ticket, open, ready. */
  async function reconnect() {
    const delay = (client.getSnapshot().retryAt ?? clock.now()) - clock.now();
    clock.advance(delay);
    await settle();
    sockets.last.open();
    sockets.last.send(sessionReady());
    await settle();
  }
  const delay = () => (client.getSnapshot().retryAt ?? Number.NaN) - clock.now();
  return {
    client,
    clock,
    sockets,
    signals,
    tickets,
    dispatched,
    reconciles,
    onSessionEnded,
    goLive,
    reconnect,
    delay,
  };
}

describe('RealtimeClient: the happy path (TRD 7.8.2)', () => {
  it('CHT-05: ticket → socket → session.ready → reconcile → live, then events flow', async () => {
    const h = harness();
    h.client.start();
    expect(h.client.getSnapshot().phase).toBe('ticket');
    await settle();
    expect(h.sockets.last.ticket).toBe(h.tickets.issued[0]);
    expect(h.client.getSnapshot().status).toBe('connecting');
    h.sockets.last.open();
    h.sockets.last.send(messageCreated(41)); // before session.ready: dropped (backend TRD 10.1)
    h.sockets.last.send(sessionReady());
    await settle();
    expect(h.reconciles).toHaveLength(1);
    expect(h.client.getSnapshot()).toMatchObject({
      phase: 'live',
      status: 'live',
      downSince: null,
    });
    h.sockets.last.send(messageCreated(42));
    expect(h.dispatched.map((e) => e.type)).toEqual(['message.created']);
  });

  it('TRD 7.8.5: events that arrive during the reconciliation wait, then come in order', async () => {
    const h = harness();
    let finish: () => void = () => undefined;
    const client = new RealtimeClient({
      fetchTicket: h.tickets.fetch,
      openSocket: h.sockets.open,
      socketUrl: (t) => `ws://x/v1/realtime?ticket=${t}`,
      clock: h.clock,
      random: () => 0.5,
      signals: h.signals,
      dispatch: (event) => h.dispatched.push(event),
      reconcile: () => new Promise<void>((resolve) => (finish = resolve)),
      onSessionEnded: vi.fn(),
    });
    client.start();
    await settle();
    h.sockets.last.open();
    h.sockets.last.send(sessionReady());
    h.sockets.last.send(messageCreated(41));
    h.sockets.last.send(messageCreated(42));
    await settle();
    expect(client.getSnapshot().phase).toBe('reconciling');
    expect(h.dispatched).toHaveLength(0);
    finish();
    await settle();
    expect(
      h.dispatched.map((e) => (e.type === 'message.created' ? e.data.message.seq : 0)),
    ).toEqual([41, 42]);
    expect(client.getSnapshot().phase).toBe('live');
  });

  it('FQA-08: a repeated eventId is dispatched once', async () => {
    const h = harness();
    await h.goLive();
    const frame = messageCreated(42);
    h.sockets.last.send(frame);
    h.sockets.last.send(frame);
    expect(h.dispatched).toHaveLength(1);
    expect(h.client.duplicates).toBe(1);
  });

  it('TRD 7.8.2: the snapshot keeps its identity until something changes (useSyncExternalStore)', async () => {
    const h = harness();
    const listener = vi.fn();
    h.client.subscribe(listener);
    await h.goLive();
    const snapshot = h.client.getSnapshot();
    expect(h.client.getSnapshot()).toBe(snapshot);
    const calls = listener.mock.calls.length;
    h.sockets.last.send(messageCreated(42)); // an event is not a state change
    expect(listener).toHaveBeenCalledTimes(calls);
  });
});

describe('RealtimeClient: close codes (TRD 7.8.3, backend TRD 10.5)', () => {
  // random() = 0.5 → the first backoff is 500 ms, the second 1,000 ms (full jitter, ceilings 1 s, 2 s, …).
  it.each([
    [1000, 'closed-1000', 500],
    [1001, 'closed-1001', 500],
    [1006, 'closed-1006', 500],
    [4999, 'closed-4999', 500],
    [1011, 'server-error', 500],
    [1013, 'try-again-later', 500],
    [4004, 'pong-timeout', 500],
    [4005, 'slow-consumer', 500],
    [1012, 'service-restart', 2_500], // no server.shutdown: random 0–5 s
    [4003, 'too-many-sessions', 60_000],
    [1003, 'client-protocol-error', 60_000],
    [1009, 'client-protocol-error', 60_000],
  ])('close %i → waits (%s) %i ms, then asks for a NEW ticket', async (code, reason, delay) => {
    const h = harness();
    await h.goLive();
    h.sockets.last.serverClose(code);
    expect(h.client.getSnapshot()).toMatchObject({
      phase: 'waiting',
      status: 'reconnecting',
      reason,
    });
    expect(h.delay()).toBe(delay);
    h.clock.advance(delay - 1);
    await settle();
    expect(h.tickets.issued).toHaveLength(1);
    h.clock.advance(1);
    await settle();
    expect(h.tickets.issued).toHaveLength(2);
    expect(h.sockets.last.ticket).toBe(h.tickets.issued[1]); // never reuse a ticket
    expect(new Set(h.sockets.all.map((s) => s.ticket)).size).toBe(2);
  });

  it('TRD 7.8.3: 4001 stops for good and starts the session end flow', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.serverClose(4001);
    expect(h.client.getSnapshot()).toMatchObject({ phase: 'stopped', reason: 'session-revoked' });
    expect(h.onSessionEnded).toHaveBeenCalledTimes(1);
    h.clock.advance(10 * 60_000);
    await settle();
    expect(h.tickets.issued).toHaveLength(1);
    expect(h.signals.listening).toBe(false);
  });

  it('ID-12: session.revoked starts the session end flow', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.send(sessionRevoked());
    expect(h.onSessionEnded).toHaveBeenCalledTimes(1);
  });

  it('FQA-07: 1012 after server.shutdown waits reconnectAfterMs and does not count as a failure', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.send(serverShutdown(1_500));
    h.sockets.last.serverClose(1012);
    expect(h.delay()).toBe(1_500);
    await h.reconnect();
    h.sockets.last.serverClose(1006); // a failure after the restart: still the first backoff
    expect(h.delay()).toBe(500);
  });

  it('Q11: after server.shutdown, a 1006 instead of 1012 also waits reconnectAfterMs', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.send(serverShutdown(4_000));
    h.sockets.last.serverClose(1006);
    expect(h.delay()).toBe(4_000);
  });

  it('TRD 7.8.3: failures in a row grow the backoff ceiling to 30 s (full jitter)', async () => {
    const h = harness({ random: 0.999_999 });
    h.client.start();
    const delays: number[] = [];
    for (let i = 0; i < 7; i++) {
      await settle();
      h.sockets.last.serverClose(1006); // the upgrade was refused: no `open`
      delays.push(h.delay());
      h.clock.advance(h.delay());
    }
    expect(delays).toEqual([999, 1_999, 3_999, 7_999, 15_999, 29_999, 29_999]);
  });

  it('TRD 7.8.2: `attempt` resets after 60 s live', async () => {
    const h = harness();
    h.client.start();
    await settle();
    h.sockets.last.serverClose(1006); // attempt 1
    h.clock.advance(h.delay());
    await settle();
    h.sockets.last.serverClose(1006); // attempt 2
    await h.reconnect();
    h.clock.advance(59_000);
    h.sockets.last.serverClose(1006);
    expect(h.delay()).toBe(2_000); // still attempt 2: ceiling 4 s × 0.5
    await h.reconnect();
    h.clock.advance(60_000);
    h.sockets.last.serverClose(1006);
    expect(h.delay()).toBe(500);
  });
});

describe('RealtimeClient: tickets (TRD 7.8.3)', () => {
  it('TRD 7.8.3: 429 waits Retry-After, never less', async () => {
    const h = harness();
    h.tickets.failures.push(ticketError(429, 7));
    h.client.start();
    await settle();
    expect(h.client.getSnapshot().reason).toBe('ticket-rate-limited');
    h.clock.advance(6_999);
    await settle();
    expect(h.tickets.signals).toHaveLength(1);
    h.clock.advance(1);
    await settle();
    expect(h.tickets.signals).toHaveLength(2);
  });

  it('TRD 7.8.3: 503 waits max(Retry-After, backoff)', async () => {
    const h = harness({ random: 0.999 });
    h.tickets.failures.push(ticketError(503, 1), ticketError(503, 1));
    h.client.start();
    await settle();
    expect(h.delay()).toBe(1_000); // backoff 999 < Retry-After 1 s
    h.clock.advance(1_000);
    await settle();
    expect(h.delay()).toBe(1_998); // backoff 1,998 > Retry-After
  });

  it('Q22: a 4xx that a repeat cannot fix retries after 60 s', async () => {
    const h = harness();
    h.tickets.failures.push(ticketError(403));
    h.client.start();
    await settle();
    expect(h.delay()).toBe(TICKET_REFUSED_RETRY_MS);
  });

  it('TRD 7.8.3: no ticket while offline; online asks at once', async () => {
    const h = harness({ online: false });
    h.client.start();
    expect(h.client.getSnapshot()).toMatchObject({ phase: 'offline', status: 'offline' });
    h.clock.advance(120_000);
    await settle();
    expect(h.tickets.signals).toHaveLength(0);
    h.signals.goOnline();
    expect(h.tickets.signals).toHaveLength(1);
  });

  it('TRD 7.8.4: going offline closes a live socket; online reconnects at once with attempt 0', async () => {
    const h = harness();
    await h.goLive();
    const first = h.sockets.last;
    h.signals.goOffline();
    expect(first.closedWith).toBe(1000);
    expect(h.client.getSnapshot().phase).toBe('offline');
    h.clock.advance(60_000);
    await settle();
    expect(h.tickets.issued).toHaveLength(1);
    h.signals.goOnline();
    await settle();
    expect(h.tickets.issued).toHaveLength(2);
  });

  it('TRD 7.8.2: stop() aborts a running ticket request and nothing happens afterwards', async () => {
    const h = harness();
    h.client.start();
    h.client.stop();
    expect(h.tickets.signals[0]?.aborted).toBe(true);
    await settle();
    expect(h.sockets.all).toHaveLength(0);
    h.clock.advance(120_000);
    expect(h.clock.pendingTimers).toBe(0);
  });
});

describe('RealtimeClient: liveness (TRD 7.8.4)', () => {
  it('TRD 7.8.2: no session.ready within 10 s → close and retry with backoff', async () => {
    const h = harness();
    h.client.start();
    await settle();
    h.sockets.last.open();
    h.clock.advance(READY_TIMEOUT_MS);
    expect(h.sockets.last.closedWith).toBe(1000);
    expect(h.client.getSnapshot()).toMatchObject({ phase: 'waiting', reason: 'ready-timeout' });
  });

  it('TRD 7.8.4: a timer more than 30 s late means the device slept: reconnect at once', async () => {
    const h = harness();
    await h.goLive();
    const before = h.sockets.last;
    h.clock.sleep(40_000);
    h.clock.advance(0); // the late tick fires once
    await settle();
    expect(before.closedWith).toBe(1000);
    expect(h.tickets.issued).toHaveLength(2);
  });

  it('TRD 7.8.4: visible again after more than 60 s hidden → reconcile while the socket stays live', async () => {
    const h = harness();
    await h.goLive();
    h.signals.emit('hidden');
    h.clock.advance(61_000);
    h.signals.emit('visible');
    expect(h.client.getSnapshot().status).toBe('live'); // no banner for this
    await settle();
    expect(h.reconciles).toEqual([expect.anything(), null]);
    expect(h.sockets.all).toHaveLength(1);
  });

  it('TRD 7.8.4: a short hide does not reconcile', async () => {
    const h = harness();
    await h.goLive();
    h.signals.emit('hidden');
    h.clock.advance(10_000);
    h.signals.emit('visible');
    await settle();
    expect(h.reconciles).toHaveLength(1);
  });

  it('Q10: resume after more than 30 s frozen is a wake-up: a new ticket at once', async () => {
    const h = harness();
    await h.goLive();
    h.signals.emit('freeze');
    h.clock.sleep(31_000);
    h.signals.emit('resume');
    await settle();
    expect(h.tickets.issued).toHaveLength(2);
  });
});
```

**Tests.** (PR 04 part)

- `CHT-05: ticket → socket → session.ready → reconcile → live, then events flow`.
- `TRD 7.8.5: events that arrive during the reconciliation wait, then come in order`.
- `FQA-08: a repeated eventId is dispatched once`.
- `TRD 7.8.2: the snapshot keeps its identity until something changes (useSyncExternalStore)`.
- `close <code> → waits (<reason>) <ms> ms, then asks for a NEW ticket` for 1000, 1001, 1006, 4999, 1011, 1013, 4004,
  4005, 1012, 4003, 1003, 1009.
- `TRD 7.8.3: 4001 stops for good and starts the session end flow`; `ID-12: session.revoked starts the session end
  flow`.
- `FQA-07: 1012 after server.shutdown waits reconnectAfterMs and does not count as a failure`.
- `Q11: after server.shutdown, a 1006 instead of 1012 also waits reconnectAfterMs`.
- `TRD 7.8.3: failures in a row grow the backoff ceiling to 30 s (full jitter)` (999, 1,999, … 29,999 ms).
- `TRD 7.8.2: attempt resets after 60 s live`.

**How to check it yourself.** `npm test -- realtime-client`. Break something on purpose: remove `++` from
`++this.#generation` in `#connect()` and watch "stop() aborts a running ticket request" or the close tests fail.

**Common mistakes.** `await settle()` forgotten after `start()` (the ticket promise has not resolved yet); using
`vi.useFakeTimers()` together with `FakeClock` (two clocks); asserting on `Math.random` output (inject it).

**Review checklist.** No real timers except `settle()`; every row of TRD 7.8.3 is in the `it.each`.

### PR 05 — Tickets, liveness and the browser ports (`mf5/pr05`)

#### Step 5.1 — Tests: ticket rate limit, offline, sleep, visibility, freeze

**Why.** The ticket quota is 10 per minute per user, shared by every tab and device; a tab that ignores `Retry-After`
can lock the person's other devices out. Offline requests waste the quota too. And because pings are invisible, the
liveness rules are the only defense against a dead socket that looks open.

**Concepts.** G4, G5.

**Files.** `realtime-client.test.ts` (the `describe` blocks "tickets" and "liveness" of Step 4.3's file).

**Key code.** See Step 4.3 (the last two `describe` blocks).

**Tests.**

- `TRD 7.8.3: 429 waits Retry-After, never less`; `TRD 7.8.3: 503 waits max(Retry-After, backoff)`.
- `Q22: a 4xx that a repeat cannot fix retries after 60 s`.
- `TRD 7.8.3: no ticket while offline; online asks at once`.
- `TRD 7.8.4: going offline closes a live socket; online reconnects at once with attempt 0`.
- `TRD 7.8.2: stop() aborts a running ticket request and nothing happens afterwards`.
- `TRD 7.8.2: no session.ready within 10 s → close and retry with backoff`.
- `TRD 7.8.4: a timer more than 30 s late means the device slept: reconnect at once`.
- `TRD 7.8.4: visible again after more than 60 s hidden → reconcile while the socket stays live`;
  `TRD 7.8.4: a short hide does not reconcile`.
- `Q10: resume after more than 30 s frozen is a wake-up: a new ticket at once`.

**How to check it yourself.** `npm test -- realtime-client`. Read the "sleep" test: `clock.sleep(40_000)` then
`clock.advance(0)` is "the laptop lid opened".

**Common mistakes.** Testing sleep with `advance(40_000)` (that fires the 5 s timer eight times on time: no drift);
forgetting that `online` must not reconnect a socket that is already live.

**Review checklist.** Each TRD 7.8.4 row has a test.

#### Step 5.2 — The browser behind the ports, the socket URL and the ticket request

**Why.** The ports need real implementations: `new WebSocket`, `Date.now()`, `window`/`document` events, and the ticket
request through the one API client (bearer token, one refresh after 401, no automatic retry: TRD 7.3).

**Concepts.** G1, G5; TRD 10.2 (`realtimeUrl`); TRD 6.2 (only `transport/` may create a WebSocket; only `shared/api/`
calls `fetch`).

**Files.** `src/features/realtime/transport/browser-ports.ts` and its test, `src/features/realtime/api/ticket.ts` (new).

**Key code.**

```ts
// src/features/realtime/transport/browser-ports.ts
import type { Clock, LifecycleSignals, OpenSocket } from './ports';

/**
 * The real browser behind the ports (TRD 7.8.2). The only file that creates a WebSocket (TRD 6.2, ESLint).
 *
 * The browser answers the server's ping frames by itself (RFC 6455 §5.5.2); JavaScript never sees pings or pongs.
 * `error` carries no details and is always followed by `close`, so only `close` decides what happens next.
 */
export const openBrowserSocket: OpenSocket = (url, callbacks) => {
  const socket = new WebSocket(url);
  socket.addEventListener('open', () => {
    callbacks.onOpen();
  });
  socket.addEventListener('message', (event: MessageEvent<unknown>) => {
    callbacks.onMessage(event.data);
  });
  socket.addEventListener('close', (event: CloseEvent) => {
    callbacks.onClose(event.code);
  });
  return {
    close: (code = 1000) => {
      socket.close(code);
    },
  };
};

/** Wall-clock time: Date.now() keeps counting while a laptop sleeps, which is what the drift check needs. */
export const browserClock: Clock = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => {
    globalThis.clearTimeout(handle);
  },
  setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
  clearInterval: (handle) => {
    globalThis.clearInterval(handle);
  },
};

/** `online`/`offline` (window), `visibilitychange`, `freeze` and `resume` (document, Page Lifecycle API). */
export const browserSignals: LifecycleSignals = {
  isOnline: () => navigator.onLine,
  listen: (handlers) => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') handlers.visible();
      else handlers.hidden();
    };
    window.addEventListener('online', handlers.online);
    window.addEventListener('offline', handlers.offline);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('freeze', handlers.freeze); // Chromium only; other browsers never fire it
    document.addEventListener('resume', handlers.resume);
    return () => {
      window.removeEventListener('online', handlers.online);
      window.removeEventListener('offline', handlers.offline);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('freeze', handlers.freeze);
      document.removeEventListener('resume', handlers.resume);
    };
  },
};

/** TRD 10.2: `realtimeUrl` null → ws(s)://<page host>/v1/realtime. The ticket is the only query parameter. */
export function realtimeSocketUrl(
  realtimeUrl: string | null,
  pageUrl: string,
  ticket: string,
): string {
  const url = new URL(realtimeUrl ?? '/v1/realtime', pageUrl);
  if (realtimeUrl === null) url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.search = '';
  url.searchParams.set('ticket', ticket);
  return url.href;
}
```

```ts
// src/features/realtime/transport/browser-ports.test.ts
import { expect, it } from 'vitest';
import { realtimeSocketUrl } from './browser-ports';

it.each([
  [null, 'http://127.0.0.1:3000/o/x', 'ws://127.0.0.1:3000/v1/realtime?ticket=T'],
  [null, 'https://app.lalo.example/', 'wss://app.lalo.example/v1/realtime?ticket=T'],
  [
    'wss://rt.lalo.example/v1/realtime',
    'https://app.lalo.example/',
    'wss://rt.lalo.example/v1/realtime?ticket=T',
  ],
])('TRD 10.2: realtimeUrl %s on %s → %s', (configured, page, expected) => {
  expect(realtimeSocketUrl(configured, page, 'T')).toBe(expected);
});
```

```ts
// src/features/realtime/api/ticket.ts
import { unwrap, type LaloApiClient } from '@/shared/api';
import type { FetchTicket } from '../transport/ports';

/**
 * POST /v1/realtime/tickets (backend TRD 9.2, 10.1). Through the one API client: the bearer token and the single
 * refresh after a 401 come from its middleware. No automatic retry here (TRD 7.3): the state machine decides.
 */
export function createTicketFetcher(api: LaloApiClient): FetchTicket {
  return (signal) => unwrap(api.POST('/v1/realtime/tickets', { signal }));
}
```

**Tests.** `TRD 10.2: realtimeUrl null on http://127.0.0.1:3000 → ws://…`, `… on https → wss://…`, `a configured
realtimeUrl is used as is`.

**How to check it yourself.** `npm test -- browser-ports`. After PR 09, DevTools › Network › WS shows
`ws://127.0.0.1:3000/v1/realtime?ticket=…` with `101 Switching Protocols`; the `Origin` request header is
`http://127.0.0.1:3000` (the Vite proxy keeps it, `changeOrigin: false`).

**Common mistakes.** `performance.now()` for the drift check (it stops during sleep on macOS and Linux, G5); a second API
client or `fetch` for the ticket (ESLint blocks `fetch` outside `shared/api`); forgetting `freeze`/`resume` are on
`document`, not `window`.

**Review checklist.** `new WebSocket` appears only here; the URL has exactly one query parameter.

### PR 06 — Cache writers for events (`mf5/pr06`)

#### Step 6.1 — Timeline: live messages, live changes, the reconciliation, the visible range

**Why.** The F4 reducers already take the push shapes (F4 Step 2.2). F5 needs the asynchronous parts around them: wait
for a first page that is still loading (G8, G16), fill gaps only for a timeline on screen (F4 Q3), handle a change for a
message the window does not have (Q2), and reconcile a timeline after `session.ready` (TRD 7.8.5 step 4, Q3, Q4). The
fill logic that `applySentMessage` had becomes `fillThenInsert()`, shared by sends and events.

**Concepts.** E1 (read after the last await), G7, G8, G16; Q2, Q3, Q4.

**Files.** `src/features/timeline/api/live.ts` (new), `api/live.test.ts` (new), `api/sent.ts`,
`model/timeline-window.ts` (`refreshRange`), `model/timeline-window.test.ts`, `model/visible-range.ts` and its test (new),
`index.ts`.

**Key code.**

```ts
// src/features/timeline/api/live.ts
import type { Query, QueryClient } from '@tanstack/react-query';
import { type LaloApiClient, type Message, type MessageChange, queryKeys } from '@/shared/api';
import { fillGap, type GapFill } from '../model/gap-fill';
import {
  type Gap,
  type TimelineWindow,
  applyGapFill,
  applyMessageCreated,
  applyMessagePatch,
  findMessage,
  refreshRange,
} from '../model/timeline-window';
import { visibleRangeOf } from '../model/visible-range';
import { fetchHistory } from './history-api';
import { timelineQuery } from './queries';

/** "No upper bound" for a gap fill to the live end (the API takes up to 2^63 − 1). */
const NO_BOUND = Number.MAX_SAFE_INTEGER;
const RANGE_LIMIT = 100; // one request covers the < 80 rendered rows (TRD 8.6)

const entry = (client: QueryClient, orgId: string, conversationId: string) =>
  client
    .getQueryCache()
    .find<TimelineWindow>({ queryKey: queryKeys.timeline(orgId, conversationId), exact: true });
/** A timeline is on screen when a component observes it (the LRU uses the same rule, F4 Step 7.2). */
const onScreen = (query: Query<TimelineWindow> | undefined) =>
  (query?.getObserversCount() ?? 0) > 0;

/**
 * An event that arrives while the FIRST page of a timeline loads must wait for it: there is no window to change yet,
 * and the page (read before the event) would not contain it. client.query() joins the running request.
 */
async function afterFirstLoad(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
) {
  const query = entry(client, orgId, conversationId);
  if (
    query !== undefined &&
    query.state.data === undefined &&
    query.state.fetchStatus === 'fetching'
  )
    await client.query(timelineQuery(api, orgId, conversationId)).catch(() => undefined);
}

/**
 * Fill (afterSeq, beforeSeq) and insert the result, plus `message` when one revealed the gap (TRD 7.6, F4 Q4, Q5).
 * A failed or too long fill keeps the reader's place and offers "Jump to latest". Shared with the send pipeline.
 */
export async function fillThenInsert(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  gap: Gap,
  message: Message | null,
): Promise<void> {
  let fill: GapFill;
  try {
    fill = await fillGap(
      (afterSeq, beforeSeq) =>
        fetchHistory(api, client, orgId, conversationId, { afterSeq, beforeSeq }),
      gap.afterSeq,
      gap.beforeSeq,
    );
  } catch {
    fill = { kind: 'tooLarge', afterSeq: gap.afterSeq };
  }
  // Read after the last await (E1): the updater gets the window as it is now.
  client.setQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId), (w) =>
    w === undefined ? w : applyGapFill(w, fill, message),
  );
}

/** F5 message.created (TRD 7.6): append, fill a gap first, or only raise highestSeq while away from the live end. */
export async function applyLiveMessage(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  message: Message,
): Promise<void> {
  await afterFirstLoad(api, client, orgId, conversationId);
  const key = queryKeys.timeline(orgId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return; // not cached: the next open loads it
  const { window, gap } = applyMessageCreated(current, message);
  client.setQueryData(key, window);
  // A cached window that nobody looks at catches up when it opens again (F4 Q3): no requests for it now.
  if (gap !== null && onScreen(entry(client, orgId, conversationId)))
    await fillThenInsert(api, client, orgId, conversationId, gap, message);
}

/**
 * F5 message.updated / message.deleted (TRD 7.6): a higher version replaces the row. Q2: a change for a message that
 * this window does not have yet, above its end, is a gap signal: load up to and including that message over REST.
 */
export async function applyLivePatch(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  change: MessageChange,
): Promise<void> {
  await afterFirstLoad(api, client, orgId, conversationId);
  const key = queryKeys.timeline(orgId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return;
  if (findMessage(current, change.id) !== undefined) {
    client.setQueryData<TimelineWindow>(key, (w) =>
      w === undefined ? w : applyMessagePatch(w, change),
    );
    return;
  }
  const first = current.messages[0]?.seq;
  const last = current.messages.at(-1)?.seq ?? 0;
  if (current.hasNewer || (first !== undefined && change.seq < first)) return; // not this window's part
  if (!onScreen(entry(client, orgId, conversationId))) return;
  const gap = { afterSeq: Math.min(last, change.seq - 1), beforeSeq: change.seq + 1 };
  await fillThenInsert(api, client, orgId, conversationId, gap, null);
}

/**
 * TRD 7.8.5 step 4 for a timeline on screen: at the live end, fill from the last message (at most 5 pages; a longer gap
 * keeps the reader's place, Q3); then refresh the rendered rows, because edits and deletes keep their seq (Q4).
 */
export async function reconcileTimeline(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  signal?: AbortSignal,
): Promise<void> {
  const before = client.getQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId));
  if (before === undefined) return;
  if (!before.hasNewer) {
    const last = before.messages.at(-1)?.seq ?? 0;
    await fillThenInsert(
      api,
      client,
      orgId,
      conversationId,
      { afterSeq: last, beforeSeq: NO_BOUND },
      null,
    );
  }
  const range = visibleRangeOf(conversationId);
  if (range === null || signal?.aborted === true) return;
  const page = await fetchHistory(
    api,
    client,
    orgId,
    conversationId,
    { afterSeq: range.first - 1, beforeSeq: range.last + 1, limit: RANGE_LIMIT },
    signal,
  );
  client.setQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId), (w) =>
    w === undefined ? w : refreshRange(w, page.items),
  );
}
```

```diff
--- a/src/features/timeline/api/sent.ts
+++ b/src/features/timeline/api/sent.ts
@@ -1,13 +1,12 @@
 import type { QueryClient } from '@tanstack/react-query';
 import { type LaloApiClient, type Message, queryKeys } from '@/shared/api';
-import { type TimelineWindow, applyGapFill } from '../model/timeline-window';
+import type { TimelineWindow } from '../model/timeline-window';
 import { confirmSend } from '../model/pending';
-import { type GapFill, fillGap } from '../model/gap-fill';
-import { fetchHistory } from './history-api';
+import { fillThenInsert } from './live';
 
 /**
- * A confirmed send (TRD 7.6, Q4): insert by seq. With other people's messages in between (no push in F4) fill the
- * gap first; if the fill fails or is too long, keep the reader's place and offer "Jump to latest" (Q5).
+ * A confirmed send (TRD 7.6, Q4): insert by seq. With other people's messages in between, fill the gap first; if the
+ * fill fails or is too long, keep the reader's place and offer "Jump to latest" (Q5). F5 shares the fill (live.ts).
  */
 export async function applySentMessage(
   api: LaloApiClient,
@@ -21,17 +20,5 @@ export async function applySentMessage(
   if (current === undefined) return; // evicted or removed: the next open loads it
   const { window, gap } = confirmSend(current, message);
   client.setQueryData(key, window); // read and write in one synchronous step (E1)
-  if (gap === null) return;
-  let fill: GapFill;
-  try {
-    fill = await fillGap(
-      (afterSeq, beforeSeq) =>
-        fetchHistory(api, client, orgId, conversationId, { afterSeq, beforeSeq }),
-      gap.afterSeq,
-      gap.beforeSeq,
-    );
-  } catch {
-    fill = { kind: 'tooLarge', afterSeq: gap.afterSeq }; // the send worked; only the fill failed
-  }
-  client.setQueryData<TimelineWindow>(key, (w) => w && applyGapFill(w, fill, message));
+  if (gap !== null) await fillThenInsert(api, client, orgId, conversationId, gap, message);
 }
```

```diff
--- a/src/features/timeline/model/timeline-window.ts
+++ b/src/features/timeline/model/timeline-window.ts
@@ -243,6 +243,18 @@ export function applyGapFill(
   };
 }
 
+/**
+ * TRD 7.8.5 step 4 (F5): a refetched range brings edits and deletes that kept their seq, which gap detection cannot
+ * see. Only messages inside the window's range go in, so a range fetched before a jump never punches holes.
+ */
+export function refreshRange(current: TimelineWindow, items: readonly Message[]): TimelineWindow {
+  const first = current.messages[0]?.seq;
+  const last = current.messages.at(-1)?.seq;
+  if (first === undefined || last === undefined) return current;
+  const inside = items.filter((m) => m.seq >= first && m.seq <= last);
+  return inside.length === 0 ? current : settleMessages(current, inside);
+}
+
 export function findMessage(w: TimelineWindow | undefined, id: string): Message | undefined {
   return w?.messages.find((m) => m.id === id);
 }
```

```ts
// src/features/timeline/model/visible-range.ts
import type { Seq } from '@/shared/lib/seq';
import type { TimelineRow } from './timeline-row';

/**
 * Q4: the message rows that a mounted timeline renders, by conversation. The Timeline writes it when its rendered
 * range changes; the real-time reconciliation reads it to refresh "the visible range" (TRD 7.8.5 step 4).
 * UI state outside React on purpose: it is read once per reconnect, so nothing subscribes to it.
 */
export interface SeqRange {
  readonly first: Seq;
  readonly last: Seq;
}
const ranges = new Map<string, SeqRange>();

export function reportVisibleRange(conversationId: string, range: SeqRange | null): void {
  if (range === null) ranges.delete(conversationId);
  else ranges.set(conversationId, range);
}
export function visibleRangeOf(conversationId: string): SeqRange | null {
  return ranges.get(conversationId) ?? null;
}

/** The lowest and highest confirmed seq among rows[from..to] (pending rows have none). */
export function seqRangeOf(
  rows: readonly TimelineRow[],
  from: number,
  to: number,
): SeqRange | null {
  let first: Seq | null = null;
  let last: Seq | null = null;
  for (let i = Math.max(0, from); i <= Math.min(to, rows.length - 1); i++) {
    const row = rows[i];
    if (row?.kind !== 'message' || row.seq === null) continue;
    first ??= row.seq;
    last = row.seq;
  }
  return first === null || last === null ? null : { first, last };
}
```

```diff
--- a/src/features/timeline/index.ts
+++ b/src/features/timeline/index.ts
@@ -18,3 +18,7 @@ export * from './api/history';
 export * from './api/sent';
 
 export { timelineQuery } from './api/queries';
+
+// F5: real-time writers and the visible range (TRD 7.6, 7.8.5)
+export { applyLiveMessage, applyLivePatch, reconcileTimeline } from './api/live';
+export { reportVisibleRange, seqRangeOf, type SeqRange } from './model/visible-range';
```

```ts
// src/features/timeline/api/live.test.ts
import { expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { createApiClient, queryKeys } from '@/shared/api';
import { applyLiveMessage } from './live';
import { timelineQuery } from './queries';
import { message, page } from '../model/fixtures.test-data';
import type { TimelineWindow } from '../model/timeline-window';

it('FQA-08: a message that arrives while the first page loads waits for that page and is not lost', async () => {
  let reply!: (response: Response) => void;
  const fetch = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        reply = resolve;
      }),
  );
  const api = createApiClient({ baseUrl: '/', fetch });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const unsubscribe = new QueryObserver(client, timelineQuery(api, 'o', 'c')).subscribe(
    () => undefined,
  );
  await vi.waitFor(() => {
    expect(fetch).toHaveBeenCalledOnce();
  });
  const applied = applyLiveMessage(api, client, 'o', 'c', message(3)); // the page was read before message 3
  reply(Response.json(page(2, 1))); // newest first
  await applied;
  const window = client.getQueryData<TimelineWindow>(queryKeys.timeline('o', 'c'));
  expect(window?.messages.map((m) => m.seq)).toEqual([1, 2, 3]);
  expect(fetch).toHaveBeenCalledOnce(); // joined the running request
  unsubscribe();
});
```

```ts
// src/features/timeline/model/visible-range.test.ts
import { expect, it } from 'vitest';
import { reportVisibleRange, seqRangeOf, visibleRangeOf } from './visible-range';
import type { TimelineRow } from './timeline-row';

const message = (seq: number | null): TimelineRow => ({
  kind: 'message',
  key: `m${String(seq)}`,
  messageId: seq === null ? null : `m${String(seq)}`,
  seq,
  senderId: 's',
  system: false,
  text: 'x',
  createdAt: '2026-12-08T09:30:00Z',
  edited: false,
  deleted: false,
  isOwn: false,
  status: seq === null ? 'sending' : 'sent',
  errorCode: null,
  continuesGroup: false,
});

it('Q4: the range covers the rendered message rows and skips dividers and pending rows', () => {
  const rows: TimelineRow[] = [
    { kind: 'day', key: 'day-1', label: 'Today' },
    message(40),
    message(41),
    message(null),
  ];
  expect(seqRangeOf(rows, 0, 3)).toEqual({ first: 40, last: 41 });
  expect(seqRangeOf(rows, 3, 3)).toBeNull();
});

it('Q4: a timeline reports its range and removes it when it unmounts', () => {
  reportVisibleRange('c1', { first: 1, last: 20 });
  expect(visibleRangeOf('c1')).toEqual({ first: 1, last: 20 });
  reportVisibleRange('c1', null);
  expect(visibleRangeOf('c1')).toBeNull();
});
```

```diff
--- a/src/features/timeline/model/timeline-window.test.ts
+++ b/src/features/timeline/model/timeline-window.test.ts
@@ -1,4 +1,4 @@
-import { it, expect } from 'vitest';
+import { describe, it, expect } from 'vitest';
 import {
   applyMessagePatch,
   refreshNewest,
@@ -8,6 +8,7 @@ import {
   applyLocalDelete,
   applyLocalEdit,
   restoreMessage,
+  refreshRange,
 } from './timeline-window';
 import { message, page } from './fixtures.test-data';
 const w = openWindow(page(3, 2));
@@ -46,3 +47,18 @@ it('TRD 7.6: a refetch keeps an older window in place', () => {
   expect(fresh.messages).toBe(older.messages);
   expect(fresh.highestSeq).toBe(90);
 });
+
+describe('refreshRange (F5, TRD 7.8.5 step 4)', () => {
+  it('TRD 7.8.5: a refetched range brings an edit that kept its seq', () => {
+    const w = openWindow(page(3, 2, 1));
+    const edited = { ...message(2), version: 2, text: 'edited', editedAt: '2026-01-01T01:00:00Z' };
+    const next = refreshRange(w, [message(1), edited, message(3)]);
+    expect(next.messages[1]).toBe(edited);
+    expect(next.messages[0]).toBe(w.messages[0]); // unchanged rows keep their object (E1)
+  });
+
+  it('TRD 7.8.5: messages outside the window are not inserted (no holes after a jump)', () => {
+    const w = openWindow(page(3, 2));
+    expect(refreshRange(w, [message(1), message(4)])).toBe(w);
+  });
+});
```

**Tests.**

- `FQA-08: a message that arrives while the first page loads waits for that page and is not lost`.
- `TRD 7.8.5: a refetched range brings an edit that kept its seq`; `TRD 7.8.5: messages outside the window are not
  inserted (no holes after a jump)`.
- `Q4: the range covers the rendered message rows and skips dividers and pending rows`; `Q4: a timeline reports its range
  and removes it when it unmounts`.
- The F4 send tests keep passing (`applySentMessage` now calls `fillThenInsert`).

**How to check it yourself.** `npm test -- timeline`. After PR 09: open the Mehmet–Ines DM as Ines, stop the network in
DevTools (Network › Throttling › Offline) for 20 s while Mehmet sends three messages, go online: DevTools shows one
`GET …/messages?afterSeq=<last>&beforeSeq=9007199254740991` and one `…?afterSeq=<first-1>&beforeSeq=<last+1>&limit=100`;
the three messages appear in order.

**Common mistakes.** Filling a gap for a timeline nobody looks at (wasted requests; it catches up on open); writing a
window you read before `await` (E1); inserting a refetched range outside the window (holes after a jump); `fetchQuery`
(deprecated in 5.108: `client.query()`).

**Review checklist.** Every `setQueryData` after an `await` uses the updater form; `fillThenInsert` is the only fill path.

#### Step 6.2 — Conversations: read positions from other devices, loading one conversation

**Why.** `conversation.read` must lower the badge (CHT-11) in the list **and** in a cached detail;
`conversation.created`, `joined` and `updated` need the personal summary from REST (`GET /conversations/{id}`), and the
existing `conversationQuery` already upserts it into the list. Small helpers tell the dispatcher whether the shown list
has a conversation.

**Concepts.** E1, G16; CHT-11.

**Files.** `src/features/conversations/model/conversation-list.ts`, `model/conversation-list.test.ts`, `api/cache.ts`;
`src/shared/api/query-keys.ts`, `src/shared/api/index.ts`.

**Key code.**

```diff
--- a/src/features/conversations/model/conversation-list.ts
+++ b/src/features/conversations/model/conversation-list.ts
@@ -248,13 +248,16 @@ export function applyMessageDeleted(
   }));
 }
 
+/** CHT-11: one conversation (list item or cached detail) after a read position; it only moves forward. */
+export function conversationAfterRead(item: Conversation, lastReadSeq: Seq): Conversation {
+  if (lastReadSeq <= item.lastReadSeq) return item;
+  return { ...item, lastReadSeq, unreadCount: unreadOf(item.lastSeq, lastReadSeq) };
+}
+
 /** TRD 7.5 / CHT-11: read positions only move forward (maximum). */
 export function applyRead(state: ConversationListState, conversationId: string, lastReadSeq: Seq) {
   const item = state.items.find((c) => c.id === conversationId);
-  if (item === undefined || lastReadSeq <= item.lastReadSeq) return state;
-  return replaceItem(state, item, {
-    ...item,
-    lastReadSeq,
-    unreadCount: unreadOf(item.lastSeq, lastReadSeq),
-  });
+  return item === undefined
+    ? state
+    : replaceItem(state, item, conversationAfterRead(item, lastReadSeq));
 }
```

```diff
--- a/src/features/conversations/api/cache.ts
+++ b/src/features/conversations/api/cache.ts
@@ -1,14 +1,18 @@
 import type { QueryClient } from '@tanstack/react-query';
 import {
   type Conversation,
+  type LaloApiClient,
   type Message,
   type MessageChange,
   queryKeys,
   writePeople,
 } from '@/shared/api';
-import { peopleOf } from './queries';
+import type { Seq } from '@/shared/lib/seq';
+import { conversationQuery, peopleOf } from './queries';
 import {
   type ConversationListState,
+  applyRead,
+  conversationAfterRead,
   mergeConversation,
   upsert,
   applyMessageCreated,
@@ -68,3 +72,41 @@ export function writeMessageChanged(
         : applyMessageUpdated(s, conversationId, change),
   );
 }
+
+/** F5 conversation.read: my read position from another device (CHT-11), list and detail, by maximum. */
+export function writeRead(
+  client: QueryClient,
+  orgId: string,
+  conversationId: string,
+  lastReadSeq: Seq,
+): void {
+  client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) =>
+    s === undefined ? s : applyRead(s, conversationId, lastReadSeq),
+  );
+  client.setQueryData<Conversation>(queryKeys.conversation(orgId, conversationId), (d) =>
+    d === undefined ? d : conversationAfterRead(d, lastReadSeq),
+  );
+}
+
+/** True when the cached list of the organization has this conversation. */
+export function listHas(client: QueryClient, orgId: string, conversationId: string): boolean {
+  const list = client.getQueryData<ConversationListState>(queryKeys.conversations(orgId));
+  return list?.items.some((c) => c.id === conversationId) ?? false;
+}
+/** True when the organization's conversation list is cached (a screen showed it). */
+export function listCached(client: QueryClient, orgId: string): boolean {
+  return client.getQueryData<ConversationListState>(queryKeys.conversations(orgId)) !== undefined;
+}
+
+/**
+ * F5: GET /conversations/{id} and upsert it (its queryFn writes the list, the detail and the names, Step 6.1).
+ * For conversation.created / joined / updated, and a message for a conversation the list does not have (TRD 7.5).
+ */
+export async function refreshConversation(
+  api: LaloApiClient,
+  client: QueryClient,
+  orgId: string,
+  conversationId: string,
+): Promise<void> {
+  await client.query({ ...conversationQuery(api, orgId, conversationId), staleTime: 0 });
+}
```

```diff
--- a/src/shared/api/query-keys.ts
+++ b/src/shared/api/query-keys.ts
@@ -84,3 +84,8 @@ export function conversationOfKey(
 export function isTimelineKey(key: readonly unknown[]): boolean {
   return key.length === 5 && key[0] === 'org' && key[2] === 'conversation' && key[4] === 'timeline';
 }
+
+/** ['org', orgId, 'conversations'] (TRD 7.4): F5 polling and the reconciliation refetch these when on screen. */
+export function isConversationListKey(key: readonly unknown[]): boolean {
+  return key.length === 3 && key[0] === 'org' && key[2] === 'conversations';
+}
```

```diff
--- a/src/shared/api/index.ts
+++ b/src/shared/api/index.ts
@@ -22,6 +22,7 @@ export {
   orgIdOfKey,
   conversationOfKey,
   isTimelineKey,
+  isConversationListKey,
 } from './query-keys';
 
 export * from './people';
```

```diff
--- a/src/features/conversations/model/conversation-list.test.ts
+++ b/src/features/conversations/model/conversation-list.test.ts
@@ -1,5 +1,12 @@
-import { it, expect } from 'vitest';
-import { firstPage, applyRead, appendPage, type ConversationPage } from './conversation-list';
+import { describe, it, expect } from 'vitest';
+import type { Conversation } from '@/shared/api';
+import {
+  firstPage,
+  applyRead,
+  appendPage,
+  conversationAfterRead,
+  type ConversationPage,
+} from './conversation-list';
 
 it('CHT-10: merge pages and keep the highest private read', () => {
   const p = {
@@ -25,3 +32,25 @@ it('CHT-10: merge pages and keep the highest private read', () => {
   const s = applyRead(firstPage(p, 1), 'a', 3);
   expect(appendPage(s, p).items).toMatchObject([{ unreadCount: 1 }]);
 });
+
+describe('conversationAfterRead (F5, CHT-11)', () => {
+  it('CHT-11: a read from another device lowers the count; an older one changes nothing', () => {
+    const item: Conversation = {
+      id: 'a',
+      kind: 'DIRECT',
+      createdAt: 'now',
+      lastMessage: null,
+      lastSeq: 10,
+      lastReadSeq: 4,
+      unreadCount: 6,
+      memberCount: 2,
+      name: null,
+      lastMessageAt: null,
+      creatorId: null,
+      otherUser: null,
+      otherUserId: 'b',
+    };
+    expect(conversationAfterRead(item, 10)).toMatchObject({ lastReadSeq: 10, unreadCount: 0 });
+    expect(conversationAfterRead(item, 3)).toBe(item);
+  });
+});
```

**Tests.** `CHT-11: a read from another device lowers the count; an older one changes nothing`; the F4 list tests keep
passing (`applyRead` now uses `conversationAfterRead`).

**How to check it yourself.** `npm test -- conversations`.

**Common mistakes.** Lowering `lastReadSeq` (read positions only move forward); `refreshConversation` without
`staleTime: 0` (a fresh cached detail would skip the request).

**Review checklist.** `conversationAfterRead` returns its input when nothing changes (E1).

### PR 07 — Dispatcher (`mf5/pr07`)

#### Step 7.1 — One handler per event type (TRD 7.8.6)

**Why.** This is where a push changes the screen. The dispatcher drops frames for organizations that are not (or no
longer) mine (Q6), handles `membership.removed` and `conversation.left` at once (Q1, Q6), and runs everything else
through the per-conversation queue into the writers of `conversations` and `timeline`. It never touches a cache key
itself (TRD 6.2, Q13).

**Concepts.** G7, G8, G12; TRD 7.5, 7.6, 7.8.6, 7.9; Q1, Q2, Q6, Q13.

**Files.** `src/features/realtime/api/dispatch.ts`, `api/fake-backend.test-data.ts`, `api/dispatch.test.ts` (new).

**Key code.**

```ts
// src/features/realtime/api/dispatch.ts
import type { QueryClient } from '@tanstack/react-query';
import { queryKeys, type LaloApiClient, type Me } from '@/shared/api';
import {
  listCached,
  listHas,
  refreshConversation,
  writeMessageChanged,
  writeMessageCreated,
  writeRead,
} from '@/features/conversations';
import { applyLiveMessage, applyLivePatch } from '@/features/timeline';
import { deletionOf, editOf, messageOf, type OrgEvent, type ParsedFrame } from '../model/events';
import { createSerialQueue } from '../model/serial';

export type RemovalReason = 'left' | 'removed' | 'accountDeleted' | null; // rtl-check-ignore: contract values, not CSS classes

/** The organizations of my cached profile (the generated membership type has optional fields, FQ-03). */
export const memberOrgIds = (me: Me | undefined): readonly string[] =>
  me?.memberships.flatMap((m) => (m.orgId === undefined ? [] : [m.orgId])) ?? [];

export interface DispatchDeps {
  readonly api: LaloApiClient;
  readonly client: QueryClient;
  /** TRD 7.9: the one organization exit (app/access-loss.ts). */
  readonly leaveOrganization: (orgId: string, reason: RemovalReason) => void;
  /** Q1: a group I am no longer in (app/conversation-exit.ts). */
  readonly leaveConversation: (orgId: string, conversationId: string) => void;
  readonly onError: (error: unknown) => void;
}

type ConversationEvent = Exclude<OrgEvent, { type: 'membership.removed' | 'conversation.left' }>;

/**
 * TRD 7.8.6: one handler per event type. Handlers only call the cache writers that conversations and timeline own
 * (TRD 6.2, Q13); the reducers decide (version gates, maximum merges, gaps). Events of one conversation run one after
 * another (serial.ts), so a gap fill ends before the next event of that conversation applies.
 */
export function createDispatcher(deps: DispatchDeps): (event: OrgEvent) => void {
  const { api, client } = deps;
  const queue = createSerialQueue(deps.onError);
  const exitedAt = new Map<string, number>(); // organization → when we left it (Q6)
  const leftConversations = new Set<string>(); // backend TRD 10.2: late frames can follow conversation.left

  const me = () => client.getQueryData<Me>(queryKeys.me());
  /** Q6: only organizations of the cached profile, and not one we left until GET /v1/me has been read again. */
  function isMine(orgId: string): boolean {
    const left = exitedAt.get(orgId);
    if (left !== undefined && (client.getQueryState(queryKeys.me())?.dataUpdatedAt ?? 0) <= left)
      return false;
    return memberOrgIds(me()).includes(orgId);
  }

  async function apply(event: ConversationEvent): Promise<void> {
    const { orgId } = event;
    const conversationId = event.data.conversationId;
    if (leftConversations.has(conversationId)) return; // queued before conversation.left arrived
    switch (event.type) {
      case 'message.created': {
        const message = messageOf(event);
        // TRD 7.5: a message for a conversation the shown list does not have → load it first, then count it.
        if (listCached(client, orgId) && !listHas(client, orgId, conversationId))
          await refreshConversation(api, client, orgId, conversationId);
        writeMessageCreated(client, orgId, conversationId, message, me()?.userId ?? '');
        await applyLiveMessage(api, client, orgId, conversationId, message);
        return;
      }
      case 'message.updated':
      case 'message.deleted': {
        const change = event.type === 'message.updated' ? editOf(event) : deletionOf(event);
        writeMessageChanged(client, orgId, conversationId, change);
        await applyLivePatch(api, client, orgId, conversationId, change);
        return;
      }
      case 'conversation.read':
        writeRead(client, orgId, conversationId, event.data.lastReadSeq);
        return;
      case 'conversation.created':
      case 'conversation.joined':
        // Both kinds go into the one list (F4 Q1); the summary is personal, so it comes from REST.
        if (listCached(client, orgId) && !listHas(client, orgId, conversationId))
          await refreshConversation(api, client, orgId, conversationId);
        return;
      case 'conversation.updated':
        // Q1: name, creator and member count from REST, which is never older than the event.
        if (listHas(client, orgId, conversationId))
          await refreshConversation(api, client, orgId, conversationId);
        return;
    }
  }

  return function dispatch(event) {
    if (!isMine(event.orgId)) return;
    if (event.type === 'membership.removed') {
      exitedAt.set(event.orgId, Date.now());
      deps.leaveOrganization(event.orgId, event.data.reason); // ID-11
      return;
    }
    const conversationId = event.data.conversationId;
    if (leftConversations.has(conversationId)) return; // backend TRD 10.2: ignore later frames for it
    if (event.type === 'conversation.left') {
      leftConversations.add(conversationId);
      deps.leaveConversation(event.orgId, conversationId);
      return;
    }
    void queue.run(conversationId, () => apply(event));
  };
}

/**
 * TRD 7.10: a frame that failed parsing is dropped. When it names a conversation, reload that conversation's
 * screens over REST, so a lost change shows anyway. Logs only the type, never the content (TRD 10.8).
 */
export function createInvalidFrameHandler(client: QueryClient) {
  return (frame: Extract<ParsedFrame, { kind: 'invalid' }>): void => {
    console.warn('Realtime frame dropped', { type: frame.type ?? 'unknown' });
    if (frame.orgId === null || frame.conversationId === null) return;
    void client.invalidateQueries({ queryKey: queryKeys.conversations(frame.orgId), exact: true });
    void client.invalidateQueries({
      queryKey: queryKeys.timeline(frame.orgId, frame.conversationId),
    });
  };
}
```

The tests use a small fake backend with the real API client, a real `QueryClient` and `QueryObserver`s that play
"mounted components" (no React needed):

```ts
// src/features/realtime/api/fake-backend.test-data.ts
import { expect, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  createApiClient,
  queryKeys,
  unwrapModel,
  type Conversation,
  type Me,
  type Message,
} from '@/shared/api';
import { conversationsQuery } from '@/features/conversations';
import { timelineQuery } from '@/features/timeline';
import { CONVERSATION, ORG, SENDER } from '../model/frames.test-data';

/** A tiny fake of the REST API for the dispatcher and reconcile tests (Vitest, no browser). */
export const ME = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c99';
export const msg = (seq: number, over: Partial<Message> = {}): Message => ({
  id: `0193a2c4-7c1e-7b55-9f1a-${seq.toString(16).padStart(12, '0')}`,
  seq,
  version: 1,
  kind: 'USER',
  senderId: SENDER,
  clientMessageId: null,
  text: `message ${String(seq)}`,
  createdAt: `2026-12-08T09:${String(seq % 60).padStart(2, '0')}:00Z`,
  editedAt: null,
  deletedAt: null,
  system: null,
  ...over,
});
export const conversation = (lastSeq: number, over: Partial<Conversation> = {}): Conversation => ({
  id: CONVERSATION,
  kind: 'DIRECT',
  name: null,
  createdAt: '2026-12-01T00:00:00Z',
  creatorId: null,
  memberCount: 2,
  otherUserId: SENDER,
  otherUser: { userId: SENDER, username: 'ines', nickname: null, status: 'ACTIVE' },
  lastSeq,
  lastMessageAt: msg(lastSeq).createdAt,
  lastReadSeq: lastSeq,
  unreadCount: 0,
  lastMessage: null,
  ...over,
});
export const meWith = (...orgIds: string[]): Me => ({
  userId: ME,
  email: 'mehmet@acme.test',
  fullName: 'Mehmet',
  displayName: 'Mehmet',
  timeZone: 'UTC',
  locale: 'en',
  memberships: orgIds.map((orgId) => ({
    orgId,
    name: 'Acme',
    slug: 'acme',
    role: 'MEMBER',
    username: 'mehmet',
    nickname: null,
  })),
});

/** Messages on the "server", seq ASC; history answers the backend TRD 9.2 rules for the bounds the tests use. */
export function fakeBackend(messages: Message[], options: { me?: Me } = {}) {
  const requests: URL[] = [];
  let me = options.me ?? meWith(ORG);
  const fetch = vi.fn((request: Request) => {
    const url = new URL(request.url);
    requests.push(url);
    const path = url.pathname;
    if (path === '/v1/me') return Promise.resolve(Response.json(me));
    if (path.endsWith('/messages')) {
      const after = Number(url.searchParams.get('afterSeq') ?? Number.NaN);
      const before = Number(url.searchParams.get('beforeSeq') ?? Number.POSITIVE_INFINITY);
      const limit = Number(url.searchParams.get('limit') ?? 50);
      const inRange = messages.filter(
        (m) => (Number.isNaN(after) || m.seq > after) && m.seq < before,
      );
      const items = Number.isNaN(after) ? inRange.slice(-limit).reverse() : inRange.slice(0, limit);
      const hasMore = inRange.length > limit;
      return Promise.resolve(Response.json({ items, hasMore, people: [] }));
    }
    if (path === `/v1/orgs/${ORG}/conversations`) {
      const last = messages.at(-1)?.seq ?? 0;
      return Promise.resolve(Response.json({ items: [conversation(last)], nextCursor: null }));
    }
    if (path.startsWith(`/v1/orgs/${ORG}/conversations/`))
      return Promise.resolve(Response.json(conversation(messages.at(-1)?.seq ?? 0)));
    return Promise.resolve(new Response(null, { status: 404 }));
  });
  const api = createApiClient({ baseUrl: '/', fetch });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(queryKeys.me(), me);
  return {
    api,
    client,
    fetch,
    requests,
    messages,
    setMe(next: Me) {
      me = next;
    },
    historyRequests: () => requests.filter((u) => u.pathname.endsWith('/messages')),
    /** An observer of ['me'] with its queryFn, as SignedInGate has in the app. */
    watchMe() {
      return new QueryObserver(client, {
        queryKey: queryKeys.me(),
        queryFn: () => unwrapModel<Me>(api.GET('/v1/me')),
        staleTime: 60_000,
      }).subscribe(() => undefined);
    },
    /** Put the list and the timeline on "screen" (an observer, as a mounted component would be). */
    async show() {
      const unsubscribe = [
        new QueryObserver(client, conversationsQuery(api, ORG)).subscribe(() => undefined),
        new QueryObserver(client, timelineQuery(api, ORG, CONVERSATION)).subscribe(() => undefined),
      ];
      await vi.waitFor(() => {
        expect(client.isFetching()).toBe(0);
      });
      requests.length = 0; // count only what the test causes
      return () => {
        for (const u of unsubscribe) u();
      };
    },
  };
}
```

```ts
// src/features/realtime/api/dispatch.test.ts
import { describe, expect, it, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import type { ConversationListState } from '@/features/conversations';
import type { TimelineWindow } from '@/features/timeline';
import { isOrgEvent, parseFrame, type OrgEvent } from '../model/events';
import {
  CONVERSATION,
  ORG,
  conversationCreatedDirect,
  conversationLeft,
  conversationRead,
  membershipRemoved,
  messageCreated,
  messageUpdated,
} from '../model/frames.test-data';
import { createDispatcher } from './dispatch';
import { fakeBackend, meWith, msg } from './fake-backend.test-data';

const event = (frame: Record<string, unknown>): OrgEvent => {
  const parsed = parseFrame(JSON.stringify(frame));
  if (parsed.kind !== 'event' || !isOrgEvent(parsed.event)) throw new Error('fixture');
  return parsed.event;
};
/** The pushed frame of a message that the fake server also has (same id, seq and text). */
const push = (seq: number) => {
  const m = msg(seq);
  return event(messageCreated(seq, { id: m.id, text: m.text, createdAt: m.createdAt }));
};
const seqs = (w: TimelineWindow | undefined) => w?.messages.map((m) => m.seq) ?? [];

function setup(serverSeqs: number) {
  const backend = fakeBackend(Array.from({ length: serverSeqs }, (_, i) => msg(i + 1)));
  const leaveOrganization = vi.fn();
  const leaveConversation = vi.fn();
  const dispatch = createDispatcher({
    api: backend.api,
    client: backend.client,
    leaveOrganization,
    leaveConversation,
    onError: (e: unknown) => {
      throw e;
    },
  });
  const timeline = () =>
    backend.client.getQueryData<TimelineWindow>(queryKeys.timeline(ORG, CONVERSATION));
  const list = () =>
    backend.client.getQueryData<ConversationListState>(queryKeys.conversations(ORG));
  return { ...backend, dispatch, leaveOrganization, leaveConversation, timeline, list };
}

describe('dispatcher (TRD 7.8.6)', () => {
  it('CHT-05: a message at the live end is appended, the list item counts it, no request', async () => {
    const s = setup(41); // the server already has 41; the app shows 1–40
    s.messages.pop();
    await s.show();
    s.messages.push(msg(41));
    s.dispatch(push(41));
    await vi.waitFor(() => {
      expect(seqs(s.timeline()).at(-1)).toBe(41);
    });
    expect(s.list()?.items[0]?.unreadCount).toBe(1);
    expect(s.requests).toEqual([]);
  });

  it('CHT-09: seq 41 then 44 → one gap fill (afterSeq 41, beforeSeq 44), then 42–44 in order', async () => {
    const s = setup(40);
    await s.show();
    s.messages.push(msg(41), msg(42), msg(43), msg(44));
    s.dispatch(push(41));
    s.dispatch(push(44));
    await vi.waitFor(() => {
      expect(seqs(s.timeline()).slice(-4)).toEqual([41, 42, 43, 44]);
    });
    const fills = s.historyRequests();
    expect(fills).toHaveLength(1);
    expect(fills[0]?.searchParams.get('afterSeq')).toBe('41');
    expect(fills[0]?.searchParams.get('beforeSeq')).toBe('44');
  });

  it('Q2 / FQA-08: message.updated before message.created ends with the newest version', async () => {
    const s = setup(40);
    await s.show();
    s.messages.push(msg(41, { version: 2, text: 'edited', editedAt: '2026-12-08T10:00:00Z' }));
    s.dispatch(event(messageUpdated(41, 2, 'edited')));
    await vi.waitFor(() => {
      expect(s.timeline()?.messages.at(-1)).toMatchObject({ seq: 41, version: 2, text: 'edited' });
    });
    s.dispatch(push(41)); // the late create, version 1
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(s.timeline()?.messages.at(-1)).toMatchObject({ seq: 41, version: 2, text: 'edited' });
    expect(seqs(s.timeline()).filter((x) => x === 41)).toHaveLength(1);
  });

  it('CHT-11: conversation.read from another device clears the unread count', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(push(41));
    s.messages.push(msg(41));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.unreadCount).toBe(1);
    });
    s.dispatch(event(conversationRead(41)));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.unreadCount).toBe(0);
    });
  });

  it('ID-11: membership.removed leaves the organization once and ignores its later frames', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(membershipRemoved('removed')));
    s.dispatch(event(membershipRemoved('removed')));
    s.dispatch(push(41));
    expect(s.leaveOrganization).toHaveBeenCalledTimes(1);
    expect(s.leaveOrganization).toHaveBeenCalledWith(ORG, 'removed');
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(seqs(s.timeline()).at(-1)).toBe(40);
  });

  it('Q6: frames of an organization that is not in my profile are ignored', async () => {
    const s = setup(40);
    await s.show();
    s.client.setQueryData(queryKeys.me(), meWith('0193a2c4-0000-7000-8000-0000000000ff'));
    s.dispatch(push(41));
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(seqs(s.timeline()).at(-1)).toBe(40);
  });

  it('TRD 7.8.6: conversation.created loads an unknown conversation once; a known one needs no request', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(conversationCreatedDirect())); // already in the list
    const other = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9cff';
    s.dispatch(event(conversationCreatedDirect(other)));
    await vi.waitFor(() => {
      expect(s.requests.map((u) => u.pathname)).toEqual([`/v1/orgs/${ORG}/conversations/${other}`]);
    });
  });

  it('Q1: conversation.left removes the group and drops its late frames', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(conversationLeft('removed')));
    s.dispatch(push(41));
    expect(s.leaveConversation).toHaveBeenCalledWith(ORG, CONVERSATION);
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(seqs(s.timeline()).at(-1)).toBe(40);
  });
});
```

**Tests.**

- `CHT-05: a message at the live end is appended, the list item counts it, no request`.
- `CHT-09: seq 41 then 44 → one gap fill (afterSeq 41, beforeSeq 44), then 42–44 in order`.
- `Q2 / FQA-08: message.updated before message.created ends with the newest version`.
- `CHT-11: conversation.read from another device clears the unread count`.
- `ID-11: membership.removed leaves the organization once and ignores its later frames`.
- `Q6: frames of an organization that is not in my profile are ignored`.
- `TRD 7.8.6: conversation.created loads an unknown conversation once; a known one needs no request`.
- `Q1: conversation.left removes the group and drops its late frames`.

**How to check it yourself.** `npm test -- dispatch`. After PR 09, with Mehmet and Ines signed in: Mehmet sends in the
DM; on Ines's screen, DevTools › WS › Messages shows `message.created`, and the Network tab shows **no** history request
(the message was contiguous). React DevTools › Profiler records one commit: Ines's list item and the new row.

**Common mistakes.** `await` inside `dispatch()` itself (events would interleave: use the queue); handling
`conversation.left` inside the queue (a frame queued after it would still apply); comparing organization IDs without
lowercasing (the backend sends lowercase; keep it that way, TRD 7.10); fetching a conversation's detail for an
organization whose list is not even loaded.

**Review checklist.** Exhaustive `switch` (TypeScript checks it); no cache key literals; no logging of event content.

### PR 08 — Reconciliation, polling and assembly (`mf5/pr08`)

#### Step 8.1 — Reconcile on every `session.ready` (TRD 7.8.5)

**Why.** Whatever push lost while the socket was down comes back here (G7). The client calls this while it holds new
events (G8).

**Concepts.** G7, G8, G16; Q3, Q4, Q5.

**Files.** `src/features/realtime/api/reconcile.ts` and its test (new).

**Key code.**

```ts
// src/features/realtime/api/reconcile.ts
import type { QueryClient } from '@tanstack/react-query';
import {
  conversationOfKey,
  isConversationListKey,
  isTimelineKey,
  queryKeys,
  type LaloApiClient,
  type Me,
} from '@/shared/api';
import { reconcileTimeline } from '@/features/timeline';
import type { SessionReady } from '../model/events';
import { memberOrgIds, type RemovalReason } from './dispatch';

export interface ReconcileDeps {
  readonly api: LaloApiClient;
  readonly client: QueryClient;
  readonly leaveOrganization: (orgId: string, reason: RemovalReason) => void;
}

/**
 * TRD 7.8.5 steps 2–5, run on every session.ready while new events wait (the client holds them). REST is the source
 * of truth: whatever push lost while the socket was down comes back here.
 */
export function createReconciler(deps: ReconcileDeps) {
  const { api, client } = deps;

  /** Step 2 (Q5): compare organizations; confirm a missing one over REST before leaving it. */
  async function checkOrganizations(organizationIds: readonly string[]): Promise<void> {
    const known = memberOrgIds(client.getQueryData<Me>(queryKeys.me()));
    const listed = new Set(organizationIds);
    const missing = known.filter((orgId) => !listed.has(orgId));
    const added = organizationIds.some((orgId) => !known.includes(orgId));
    if (missing.length === 0 && !added) return;
    await client.refetchQueries({ queryKey: queryKeys.me(), exact: true });
    void client.invalidateQueries({ queryKey: queryKeys.orgs() });
    const fresh = new Set(memberOrgIds(client.getQueryData<Me>(queryKeys.me())));
    for (const orgId of missing) if (!fresh.has(orgId)) deps.leaveOrganization(orgId, null);
  }

  return async function reconcile(ready: SessionReady | null, signal: AbortSignal): Promise<void> {
    if (ready !== null) await checkOrganizations(ready.organizationIds);
    const timelines = client
      .getQueryCache()
      .findAll({ predicate: (q) => isTimelineKey(q.queryKey) && q.getObserversCount() > 0 })
      .map((q) => conversationOfKey(q.queryKey))
      .filter((target) => target !== null);
    await Promise.all([
      // Step 3: page 1 of every conversation list on screen; its queryFn merges (TRD 7.5 reconcile).
      client.refetchQueries({
        type: 'active',
        predicate: (q) => isConversationListKey(q.queryKey),
      }),
      // Step 4: every timeline on screen.
      ...timelines.map((t) => reconcileTimeline(api, client, t.orgId, t.conversationId, signal)),
    ]);
    if (signal.aborted) return;
    // Step 5: everything not on screen is stale and reloads when a screen uses it.
    await client.invalidateQueries({ type: 'inactive', refetchType: 'none' });
  };
}
```

```ts
// src/features/realtime/api/reconcile.test.ts
import { describe, expect, it, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import { reportVisibleRange, type TimelineWindow } from '@/features/timeline';
import { CONVERSATION, ORG } from '../model/frames.test-data';
import { createReconciler } from './reconcile';
import { fakeBackend, meWith, msg } from './fake-backend.test-data';

const ready = (...organizationIds: string[]) => ({ heartbeatIntervalMs: 25_000, organizationIds });
const OTHER = '0193a2c4-0000-7000-8000-0000000000ff';

function setup(serverSeqs: number) {
  const backend = fakeBackend(Array.from({ length: serverSeqs }, (_, i) => msg(i + 1)));
  const leaveOrganization = vi.fn();
  const reconcile = createReconciler({
    api: backend.api,
    client: backend.client,
    leaveOrganization,
  });
  return {
    ...backend,
    leaveOrganization,
    reconcile: (r = ready(ORG)) => reconcile(r, new AbortController().signal),
  };
}

describe('reconciliation on session.ready (TRD 7.8.5)', () => {
  it('CHT-09: page 1 of the list again, the gap from the last message, then the rendered range', async () => {
    const s = setup(40);
    await s.show();
    reportVisibleRange(CONVERSATION, { first: 21, last: 40 });
    s.messages.push(msg(41), msg(42));
    s.messages[29] = msg(30, {
      version: 2,
      text: 'edited while away',
      editedAt: '2026-12-08T10:00:00Z',
    });
    await s.reconcile();
    const bounds = s
      .historyRequests()
      .map((u) => ['limit', 'afterSeq', 'beforeSeq'].map((name) => u.searchParams.get(name)));
    expect(bounds).toEqual([
      ['50', '40', '9007199254740991'], // the gap from the last message (TRD 7.8.5 step 4)
      ['100', '20', '41'], // the rendered range 21–40 (Q4)
    ]);
    expect(s.requests.some((u) => u.pathname === `/v1/orgs/${ORG}/conversations`)).toBe(true);
    const window = s.client.getQueryData<TimelineWindow>(queryKeys.timeline(ORG, CONVERSATION));
    expect(window?.messages.at(-1)?.seq).toBe(42);
    expect(window?.messages.find((m) => m.seq === 30)?.text).toBe('edited while away');
    expect(s.leaveOrganization).not.toHaveBeenCalled();
    reportVisibleRange(CONVERSATION, null);
  });

  it('TRD 7.8.5 step 2: the same organizations need no profile request', async () => {
    const s = setup(1);
    await s.reconcile(ready(ORG));
    expect(s.requests.some((u) => u.pathname === '/v1/me')).toBe(false);
  });

  it('Q5: an organization missing from session.ready is left only when GET /v1/me agrees', async () => {
    const s = setup(1);
    s.client.setQueryData(queryKeys.me(), meWith(ORG, OTHER));
    s.watchMe(); // SignedInGate observes ['me'] in the app
    s.setMe(meWith(ORG, OTHER)); // REST still lists it: a race, not a removal
    await s.reconcile(ready(ORG));
    expect(s.leaveOrganization).not.toHaveBeenCalled();
    s.setMe(meWith(ORG));
    await s.reconcile(ready(ORG));
    expect(s.leaveOrganization).toHaveBeenCalledWith(OTHER, null);
  });

  it('TRD 7.8.5 step 5: data that no screen shows becomes stale without a request', async () => {
    const s = setup(1);
    const other = queryKeys.conversations(OTHER);
    s.client.setQueryData(other, { items: [], nextCursor: null, pages: 1, loadedAt: 0 });
    await s.reconcile();
    expect(s.client.getQueryState(other)?.isInvalidated).toBe(true);
    expect(s.requests.some((u) => u.pathname.includes(OTHER))).toBe(false);
  });
});
```

**Tests.** `CHT-09: page 1 of the list again, the gap from the last message, then the rendered range`; `TRD 7.8.5 step 2:
the same organizations need no profile request`; `Q5: an organization missing from session.ready is left only when GET
/v1/me agrees`; `TRD 7.8.5 step 5: data that no screen shows becomes stale without a request`.

**How to check it yourself.** `npm test -- reconcile`. After PR 09: open a DM as Ines, stop the backend (Ctrl-C in the
`make run` terminal), send nothing, start it again (`make run`). In DevTools: `server.shutdown`, close `1012`, a new
`POST /v1/realtime/tickets`, a new socket, `session.ready`, then `GET …/conversations?limit=50` and the two history
requests of Step 6.1. Mark the requests: they all happen **before** the first new event is applied.

**Common mistakes.** Leaving an organization only because `session.ready` does not list it (a race with a join; Q5);
refetching inactive queries (expensive; mark them stale); forgetting the abort signal (a reconnect during a slow
reconcile would apply two at once).

**Review checklist.** Steps 2–5 in the TRD's order; no `setQueryData` on organization keys here.

#### Step 8.2 — Fallback polling after 30 s without a live connection

**Why.** During a Valkey outage tickets answer 503 for minutes; REST still works (backend TRD 9.6, 10.4). Without
polling, Ines would see nothing new until the outage ends.

**Concepts.** G6 (subscribing to the connection store), G16.

**Files.** `src/features/realtime/api/polling.ts` and its test (new).

**Key code.**

```ts
// src/features/realtime/api/polling.ts
import type { QueryClient } from '@tanstack/react-query';
import { isConversationListKey, isTimelineKey } from '@/shared/api';
import type { ConnectionSnapshot } from '../model/connection-state';
import type { Clock, TimerHandle } from '../transport/ports';

/** TRD 7.8.5: every 30 s, but only after 30 s without a live connection. */
export const POLL_INTERVAL_MS = 30_000;

export interface SnapshotSource {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ConnectionSnapshot;
}

/**
 * Fallback polling (TRD 7.8.5, Q17): while the connection is down (for example, 503 on tickets during a Valkey outage),
 * refetch the conversation lists and timelines on screen every 30 s. Their queryFns merge (F4 Q3, TRD 7.5).
 * Offline: no polling (requests would fail; TanStack Query would pause them anyway).
 */
export function startPolling(
  client: QueryClient,
  source: SnapshotSource,
  clock: Clock,
): () => void {
  let timer: TimerHandle | null = null;
  const poll = () => {
    void client.refetchQueries({
      type: 'active',
      predicate: (q) => isConversationListKey(q.queryKey) || isTimelineKey(q.queryKey),
    });
  };
  const update = () => {
    const { status, downSince } = source.getSnapshot();
    const down = downSince !== null && (status === 'connecting' || status === 'reconnecting');
    if (down && timer === null) timer = clock.setInterval(poll, POLL_INTERVAL_MS);
    if (!down && timer !== null) {
      clock.clearInterval(timer);
      timer = null;
    }
  };
  const unsubscribe = source.subscribe(update);
  update();
  return () => {
    unsubscribe();
    if (timer !== null) clock.clearInterval(timer);
    timer = null;
  };
}
```

```ts
// src/features/realtime/api/polling.test.ts
import { expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api';
import { FakeClock } from '@/test/fakes/fake-realtime';
import type { ConnectionSnapshot } from '../model/connection-state';
import { POLL_INTERVAL_MS, startPolling } from './polling';

function source(initial: ConnectionSnapshot) {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  return {
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    getSnapshot: () => snapshot,
    set(next: Partial<ConnectionSnapshot>) {
      snapshot = { ...snapshot, ...next };
      for (const l of listeners) l();
    },
  };
}

it('TRD 7.8.5: after 30 s without a live connection, the lists on screen reload every 30 s; live stops it', async () => {
  const clock = new FakeClock();
  const client = new QueryClient();
  const queryFn = vi.fn(() =>
    Promise.resolve({ items: [], nextCursor: null, pages: 1, loadedAt: 0 }),
  );
  const unsubscribe = new QueryObserver(client, {
    queryKey: queryKeys.conversations('o'),
    queryFn,
    staleTime: Infinity,
  }).subscribe(() => undefined);
  await vi.waitFor(() => {
    expect(client.isFetching()).toBe(0); // the first load is done (a refetch would join a running one)
  });
  const s = source({
    phase: 'waiting',
    status: 'reconnecting',
    retryAt: null,
    reason: null,
    downSince: clock.now(),
  });
  const stop = startPolling(client, s, clock);
  clock.advance(POLL_INTERVAL_MS - 1);
  expect(queryFn).toHaveBeenCalledTimes(1);
  clock.advance(1);
  await vi.waitFor(() => {
    expect(queryFn).toHaveBeenCalledTimes(2);
  });
  s.set({ phase: 'live', status: 'live', downSince: null });
  clock.advance(5 * POLL_INTERVAL_MS);
  expect(queryFn).toHaveBeenCalledTimes(2);
  stop();
  unsubscribe();
});

it('Q17: no polling while offline', () => {
  const clock = new FakeClock();
  const s = source({
    phase: 'offline',
    status: 'offline',
    retryAt: null,
    reason: null,
    downSince: 0,
  });
  const stop = startPolling(new QueryClient(), s, clock);
  expect(clock.pendingTimers).toBe(0);
  stop();
});
```

**Tests.** `TRD 7.8.5: after 30 s without a live connection, the lists on screen reload every 30 s; live stops it`;
`Q17: no polling while offline`.

**How to check it yourself.** `npm test -- polling`. Locally: `docker compose stop valkey` in `../lalo-backend`; the app
shows "Reconnecting…" after 3 s, then after 30 s "Live updates are not available right now. Lalo checks for new messages
every 30 seconds."; DevTools shows `GET …/conversations` and `GET …/messages?limit=50` every 30 s; a message from Mehmet
appears within 30 s. `docker compose start valkey`: within a few seconds the banner disappears and polling stops.

**Common mistakes.** Polling inactive queries or every organization; polling while offline; a new interval on every
snapshot change (the `timer === null` check).

**Review checklist.** The interval is cleared on `stop()` and on `live`.

#### Step 8.3 — Assemble the feature: `createRealtime()`

**Why.** The app needs one call that builds the client with the browser ports, the API client, the dispatcher, the
reconciler and polling, and returns a small control object (`start`, `stop`, `retryNow`, the store).

**Concepts.** G3 (the browser adapters), G13 (this file is the lazy chunk's entry).

**Files.** `src/features/realtime/api/create-realtime.ts` (new), `src/features/realtime/index.ts`.

**Key code.**

```ts
// src/features/realtime/api/create-realtime.ts
import type { QueryClient } from '@tanstack/react-query';
import type { LaloApiClient } from '@/shared/api';
import type { ConnectionSnapshot } from '../model/connection-state';
import {
  browserClock,
  browserSignals,
  openBrowserSocket,
  realtimeSocketUrl,
} from '../transport/browser-ports';
import { RealtimeClient } from '../transport/realtime-client';
import { createDispatcher, createInvalidFrameHandler, type RemovalReason } from './dispatch';
import { startPolling } from './polling';
import { createReconciler } from './reconcile';
import { createTicketFetcher } from './ticket';

export interface RealtimeDeps {
  readonly api: LaloApiClient;
  readonly client: QueryClient;
  /** config.json `realtimeUrl` (TRD 10.2). */
  readonly realtimeUrl: string | null;
  readonly leaveOrganization: (orgId: string, reason: RemovalReason) => void;
  readonly leaveConversation: (orgId: string, conversationId: string) => void;
  /** session.revoked or 4001 (TRD 7.2.5): `auth.endSession('revoked')`. */
  readonly endSession: () => void;
  readonly reportError: (error: unknown) => void;
}

/** What the app holds (app/realtime): start, stop, the banner's store and "Try now". */
export interface RealtimeControl {
  readonly start: () => void;
  readonly stop: () => void;
  readonly retryNow: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => ConnectionSnapshot;
}

/** Wire the browser ports, the API client and the cache into one RealtimeClient (plan section 4.3). */
export function createRealtime(deps: RealtimeDeps): RealtimeControl {
  const { api, client } = deps;
  const realtime = new RealtimeClient({
    fetchTicket: createTicketFetcher(api),
    openSocket: openBrowserSocket,
    socketUrl: (ticket) => realtimeSocketUrl(deps.realtimeUrl, window.location.href, ticket),
    clock: browserClock,
    random: Math.random,
    signals: browserSignals,
    dispatch: createDispatcher({
      api,
      client,
      leaveOrganization: deps.leaveOrganization,
      leaveConversation: deps.leaveConversation,
      onError: deps.reportError,
    }),
    reconcile: createReconciler({ api, client, leaveOrganization: deps.leaveOrganization }),
    onSessionEnded: deps.endSession,
    onInvalidFrame: createInvalidFrameHandler(client),
    onReconcileError: deps.reportError,
  });
  let stopPolling: (() => void) | null = null;
  return {
    start: () => {
      realtime.start();
      stopPolling ??= startPolling(client, realtime, browserClock);
    },
    stop: () => {
      stopPolling?.();
      stopPolling = null;
      realtime.stop();
    },
    retryNow: () => {
      realtime.retryNow();
    },
    subscribe: realtime.subscribe,
    getSnapshot: realtime.getSnapshot,
  };
}
```

```ts
// src/features/realtime/index.ts
// Public API of the real-time feature (TRD 7.8). Import only from here (TRD 6.2).
export {
  decideAfterClose,
  SLOW_RETRY_MS,
  type CloseContext,
  type ReconnectAction,
} from './model/close-policy';
export {
  bannerOf,
  BANNER_GRACE_MS,
  POLL_AFTER_MS,
  type Banner,
  type BannerKind,
  type ConnectionPhase,
  type ConnectionSnapshot,
  type ConnectionStatus,
} from './model/connection-state';
export type {
  Clock,
  FetchTicket,
  LifecycleHandlers,
  LifecycleSignals,
  OpenSocket,
  RealtimeSocket,
  SocketCallbacks,
  TimerHandle,
} from './transport/ports';
export { RealtimeClient, type RealtimeClientDeps } from './transport/realtime-client';
export { createRealtime, type RealtimeControl, type RealtimeDeps } from './api/create-realtime';
export type { RemovalReason } from './api/dispatch';
export { ConnectionBanner } from './ui/ConnectionBanner';
```

**Tests.** Covered by the parts' tests and by the e2e specs (PR 11–12).

**How to check it yourself.** `npx tsc -b`; `npm run build` then `npm run check:bundle`: a `realtime-*.js` lazy chunk
of about 5.6 KiB.

**Common mistakes.** Exporting `createRealtime` and importing it statically from the app (the chunk would join the
entry, G13); members typed as methods (ESLint `unbound-method` when the app passes them around).

**Review checklist.** Polling starts once per `start()` and stops in `stop()`.

### PR 09 — App wiring (`mf5/pr09`)

#### Step 9.1 — The handle, the provider, session end and the exits

**Why.** Real time must start after `GET /v1/me` (TRD 7.8.2), stop on sign-out and on session end **before** the cache is
cleared (TRD 7.2.5 step 1), and reach the organization exit, the conversation exit and the session end that live in
`app/`. The handle keeps the entry small (Q14) and survives StrictMode's double effects (G15).

**Concepts.** G6, G13, G15; TRD 7.2.5, 7.9; Q1, Q6, Q14, Q21.

**Files.** `src/app/realtime/realtime-handle.ts` and its test, `src/app/realtime/RealtimeProvider.tsx` (new);
`src/main.tsx`, `src/app/providers/AppProviders.tsx`, `src/app/routes/RootLayout.tsx`, `src/app/conversation-exit.ts`,
`src/shared/lib/report-error.ts`.

**Key code.**

```ts
// src/app/realtime/realtime-handle.ts
import { createContext, use } from 'react';
import type { ConnectionSnapshot, RealtimeControl } from '@/features/realtime';
import { reportError } from '@/shared/lib/report-error';

/**
 * The app's handle on real time (Q14). It lives in the entry chunk and stays tiny: the RealtimeClient, the event
 * schemas and the dispatcher load on the first start() as their own chunk (`import('@/features/realtime')`).
 * Until then the banner sees an idle snapshot.
 */
export interface RealtimeHandle {
  // Properties, not methods: React and the banner pass them around without `this` (useSyncExternalStore).
  readonly start: () => void;
  readonly stop: () => void;
  readonly retryNow: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => ConnectionSnapshot;
}

const IDLE: ConnectionSnapshot = {
  phase: 'idle',
  status: 'idle',
  retryAt: null,
  reason: null,
  downSince: null,
};

export function createRealtimeHandle(load: () => Promise<RealtimeControl>): RealtimeHandle {
  let control: RealtimeControl | null = null;
  let loading: Promise<RealtimeControl> | null = null;
  let wanted = false; // the last call was start(), not stop() (StrictMode calls start, stop, start)
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return {
    start: () => {
      wanted = true;
      if (control !== null) {
        control.start();
        return;
      }
      loading ??= load().then((loaded) => {
        control = loaded;
        loaded.subscribe(notify);
        return loaded;
      });
      loading.then(
        (loaded) => {
          if (wanted) loaded.start();
          notify();
        },
        (error: unknown) => {
          loading = null; // a failed chunk load: the next start() tries again
          reportError(error, 'realtime');
        },
      );
    },
    stop: () => {
      wanted = false;
      control?.stop();
    },
    retryNow: () => {
      control?.retryNow();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => control?.getSnapshot() ?? IDLE,
  };
}

export const RealtimeContext = createContext<RealtimeHandle | null>(null);
export function useRealtime(): RealtimeHandle {
  const handle = use(RealtimeContext);
  if (handle === null) throw new Error('Missing RealtimeContext');
  return handle;
}
```

```ts
// src/app/realtime/realtime-handle.test.ts
import { expect, it, vi } from 'vitest';
import type { RealtimeControl } from '@/features/realtime';
import { createRealtimeHandle } from './realtime-handle';

function control(): RealtimeControl {
  return {
    start: vi.fn(),
    stop: vi.fn(),
    retryNow: vi.fn(),
    subscribe: vi.fn(() => () => undefined),
    getSnapshot: vi.fn(
      () =>
        ({ phase: 'live', status: 'live', retryAt: null, reason: null, downSince: null }) as const,
    ),
  };
}

it('Q14: loads the feature once and starts it; StrictMode start-stop-start starts it once', async () => {
  const loaded = control();
  const load = vi.fn(() => Promise.resolve(loaded));
  const handle = createRealtimeHandle(load);
  expect(handle.getSnapshot().status).toBe('idle');
  handle.start();
  handle.stop();
  handle.start();
  await vi.waitFor(() => {
    expect(loaded.start).toHaveBeenCalled();
  });
  expect(load).toHaveBeenCalledOnce();
  expect(handle.getSnapshot().status).toBe('live');
});

it('TRD 7.2.5: stop() before the chunk arrives means it never starts', async () => {
  const loaded = control();
  const handle = createRealtimeHandle(() => Promise.resolve(loaded));
  handle.start();
  handle.stop();
  await Promise.resolve();
  await Promise.resolve();
  expect(loaded.start).not.toHaveBeenCalled();
});
```

```tsx
// src/app/realtime/RealtimeProvider.tsx
import { useEffect, type ReactNode } from 'react';
import { useRealtime } from './realtime-handle';

/**
 * Starts real time for the signed-in person and stops it when this unmounts (TRD 7.8.2). It renders inside
 * SignedInGate, so it starts only after GET /v1/me succeeded. Sign-out and session end also stop it through the auth
 * teardown (main.tsx), before the cache is cleared (TRD 7.2.5 step 1).
 */
export function RealtimeProvider({ children }: { readonly children: ReactNode }) {
  const realtime = useRealtime();
  useEffect(() => {
    realtime.start();
    return () => {
      realtime.stop();
    };
  }, [realtime]);
  return children;
}
```

```diff
--- a/src/main.tsx
+++ b/src/main.tsx
@@ -20,7 +20,13 @@ import { removeRetiredKeys } from '@/shared/lib/storage';
 import { notifications } from '@/shared/lib/notifications';
 import { NotificationArea } from '@/shared/ui';
 import { initI18n } from '@/shared/i18n';
-import { createConversationExit } from './app/conversation-exit';
+import {
+  createConversationExit,
+  leaveConversation,
+  type ConversationExitDeps,
+} from './app/conversation-exit';
+import { createRealtimeHandle } from '@/app/realtime/realtime-handle';
+import { reportError } from '@/shared/lib/report-error';
 import { installTimelineLru } from '@/features/timeline';
 
 /**
@@ -57,13 +63,6 @@ async function start(): Promise<void> {
   installTimelineLru(queryClient);
   if (config.features.testHooks) installTestHooks(queryClient);
   const auth = createBrowserAuthSession(config);
-  // TRD 7.2.5 step 2. F5 registers "stop the RealtimeClient" BEFORE this line.
-  auth.onTeardown(() => {
-    void queryClient.cancelQueries();
-    queryClient.clear();
-    notifications.clear();
-  });
-  auth.start(); // storage watch, wake events; refreshes at once if the stored token is due
   const api = createApiClient({ baseUrl: config.apiBaseUrl, tokens: auth });
   const router = createAppRouter(config, { auth, callback: initialOidcCallback });
 
@@ -76,21 +75,66 @@ async function start(): Promise<void> {
     },
     forgetLastOrg,
   });
-  const conversationExit = createConversationExit({
+  const conversationDeps: ConversationExitDeps = {
     queryClient,
     currentPath: () => router.state.location.pathname,
     navigate: (to) => router.navigate(to, { replace: true }),
-    notify: (notice) => notifications.notify(notice),
-  });
+    notify: (notice) => {
+      notifications.notify(notice);
+    },
+  };
+  const conversationExit = createConversationExit(conversationDeps);
   onApiError = (error, key) => {
     void handleAccessLoss(error, key);
     void conversationExit(error, key);
   };
 
+  // F5 (TRD 7.8): the real-time feature loads as its own chunk on the first start() (Q14).
+  const realtime = createRealtimeHandle(async () => {
+    const { createRealtime } = await import('@/features/realtime');
+    return createRealtime({
+      api,
+      client: queryClient,
+      realtimeUrl: config.realtimeUrl,
+      leaveOrganization: (orgId, reason) => {
+        void exit(orgId, reason === 'left' ? 'LEFT' : 'NOT_A_MEMBER'); // ID-11, Q6. rtl-check-ignore: a contract value
+      },
+      leaveConversation: (orgId, conversationId) => {
+        void leaveConversation(conversationDeps, orgId, conversationId, {
+          kind: 'info',
+          key: 'conversations.left',
+        }); // Q1
+      },
+      endSession: () => {
+        auth.endSession('revoked'); // ID-12 and close 4001 (TRD 7.2.5)
+      },
+      reportError: (error) => {
+        reportError(error, 'realtime');
+      },
+    });
+  });
+  // TRD 7.2.5: step 1 stops real time, step 2 clears the cache. Teardowns run in registration order.
+  auth.onTeardown(() => {
+    realtime.stop();
+  });
+  auth.onTeardown(() => {
+    void queryClient.cancelQueries();
+    queryClient.clear();
+    notifications.clear();
+  });
+  auth.start(); // storage watch, wake events; refreshes at once if the stored token is due
+
   root.render(
     <StrictMode>
       <RootErrorBoundary>
-        <AppProviders exit={exit} config={config} queryClient={queryClient} auth={auth} api={api}>
+        <AppProviders
+          exit={exit}
+          realtime={realtime}
+          config={config}
+          queryClient={queryClient}
+          auth={auth}
+          api={api}
+        >
           <RouterProvider router={router} />
           <NotificationArea />
         </AppProviders>
```

```diff
--- a/src/app/providers/AppProviders.tsx
+++ b/src/app/providers/AppProviders.tsx
@@ -1,4 +1,5 @@
 import { OrgExitContext, type OrgExit } from '../org-exit';
+import { RealtimeContext, type RealtimeHandle } from '../realtime/realtime-handle';
 import { AuthSessionProvider, type AuthSession } from '@/features/auth';
 import { ApiClientProvider, type LaloApiClient } from '@/shared/api';
 import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
@@ -15,6 +16,7 @@ const ReactQueryDevtools = import.meta.env.DEV
 export function AppProviders({
   auth,
   exit,
+  realtime,
   api,
   config,
   queryClient,
@@ -22,6 +24,7 @@ export function AppProviders({
 }: {
   auth: AuthSession;
   exit: OrgExit;
+  realtime: RealtimeHandle;
   api: LaloApiClient;
   config: RuntimeConfig;
   queryClient: QueryClient;
@@ -32,7 +35,9 @@ export function AppProviders({
       <QueryClientProvider client={queryClient}>
         <AuthSessionProvider session={auth}>
           <ApiClientProvider client={api}>
-            <OrgExitContext value={exit}>{children}</OrgExitContext>
+            <OrgExitContext value={exit}>
+              <RealtimeContext value={realtime}>{children}</RealtimeContext>
+            </OrgExitContext>
           </ApiClientProvider>
         </AuthSessionProvider>
         {ReactQueryDevtools && (
```

```diff
--- a/src/app/routes/RootLayout.tsx
+++ b/src/app/routes/RootLayout.tsx
@@ -1,6 +1,7 @@
 import { useLocation, useMatches, Outlet } from 'react-router';
 import { useAuthSnapshot, SessionEndedScreen, StartPage } from '@/features/auth';
 import { SignedInGate } from './SignedInGate';
+import { RealtimeProvider } from '../realtime/RealtimeProvider';
 import { accessOf } from './route-access';
 // RootLayout.tsx
 export function RootLayout() {
@@ -16,7 +17,10 @@ export function RootLayout() {
   // key: another user in another tab remounts everything below (Q7)
   return (
     <SignedInGate key={auth.userId}>
-      <Outlet />
+      {/* After GET /v1/me (SignedInGate renders children only then); unmounts on sign-out (TRD 7.8.2). */}
+      <RealtimeProvider>
+        <Outlet />
+      </RealtimeProvider>
     </SignedInGate>
   );
 }
```

```diff
--- a/src/app/conversation-exit.ts
+++ b/src/app/conversation-exit.ts
@@ -13,22 +13,36 @@ export interface ConversationExitDeps {
 const conversationInPath = (path: string) =>
   /^\/o\/[^/]+\/c\/([^/?#]+)/.exec(path)?.[1]?.toLowerCase() ?? null;
 
-/** TRD 7.9: remove a conversation that is gone; leave its page first (a mounted page would fetch again). */
+/**
+ * Leave a conversation that is gone (TRD 7.9). Leave its page first (a mounted page would fetch it again), then remove
+ * its entries and its list item. F5 (Q1) calls it for conversation.left; the error handler below for a 404.
+ */
+export async function leaveConversation(
+  deps: ConversationExitDeps,
+  orgId: string,
+  conversationId: string,
+  notice: NoticeInput | null,
+): Promise<void> {
+  const { queryClient } = deps;
+  if (conversationInPath(deps.currentPath()) === conversationId) await deps.navigate(`/o/${orgId}`);
+  await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
+  queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline
+  queryClient.setQueryData<ConversationListState>(
+    queryKeys.conversations(orgId),
+    (s) => (s === undefined ? s : removeConversation(s, conversationId)), // the reducer of Step 1.1
+  );
+  if (notice !== null) deps.notify(notice);
+}
+
+/** TRD 7.9: the QueryCache / MutationCache error handler for CONVERSATION_NOT_FOUND (F4 Q17). */
 export function createConversationExit(deps: ConversationExitDeps) {
   return async (error: unknown, key: readonly unknown[] | undefined): Promise<void> => {
     if (!isApiError(error) || !error.is(ErrorCodes.CONVERSATION_NOT_FOUND)) return;
     const target = conversationOfKey(key);
     if (target === null) return;
-    const { orgId, conversationId } = target;
-    const { queryClient } = deps;
-    if (conversationInPath(deps.currentPath()) === conversationId)
-      await deps.navigate(`/o/${orgId}`);
-    await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
-    queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline
-    queryClient.setQueryData<ConversationListState>(
-      queryKeys.conversations(orgId),
-      (s) => (s === undefined ? s : removeConversation(s, conversationId)), // the reducer of Step 1.1
-    );
-    deps.notify({ kind: 'error', key: 'errors.CONVERSATION_NOT_FOUND' });
+    await leaveConversation(deps, target.orgId, target.conversationId, {
+      kind: 'error',
+      key: 'errors.CONVERSATION_NOT_FOUND',
+    });
   };
 }
```

```diff
--- a/src/shared/lib/report-error.ts
+++ b/src/shared/lib/report-error.ts
@@ -4,7 +4,10 @@ import { isApiError } from '@/shared/api';
  * The one place that logs UI errors (TRD 8.9, 10.8). Only safe fields: the area, the error name, and for API
  * errors the code and traceId. Never `error.message`: it can contain user data.
  */
-export function reportError(error: unknown, area: 'route' | 'root' | 'sidebar' | 'main'): void {
+export function reportError(
+  error: unknown,
+  area: 'route' | 'root' | 'sidebar' | 'main' | 'realtime',
+): void {
   const name = error instanceof Error ? error.name : typeof error;
   const api = isApiError(error) ? { code: error.code, traceId: error.traceId } : {};
   console.error('UI error', { area, name, ...api });
```

**Tests.** `Q14: loads the feature once and starts it; StrictMode start-stop-start starts it once`; `TRD 7.2.5: stop()
before the chunk arrives means it never starts`; the F4 `conversation-exit` tests keep passing (the handler now calls
`leaveConversation`).

**How to check it yourself.** `npm run dev`, sign in: DevTools › Network shows `realtime-*.js` loading after `/v1/me`,
then `POST /v1/realtime/tickets` (twice in dev, G15) and one socket left open (`101`). Sign out: the socket closes
(code 1000) before the start page appears. ID-12 (an account disabled by an operator → `session.revoked`, close 4001)
is covered by the e2e spec `ID-12: close 4001 …`: the local stack has no simple switch for it (the operations API needs
the separate `lalo-ops` realm).

**Common mistakes.** Starting in `main.tsx` before `/v1/me` (the ticket needs a provisioned profile); registering the
realtime teardown after the cache-clear teardown (an event could write into a cleared cache); a static
`import { createRealtime } from '@/features/realtime'` in `main.tsx` (G13).

**Review checklist.** Teardown order; `reason === 'left'` maps to `LEFT` (Q6); no new storage keys.

#### Step 9.2 — Test wrappers know about real time

**Why.** Component tests render `OrgLayout` and `SignedInGate`; both now read `RealtimeContext`. The shared wrapper
`withQuery()` provides a handle that never connects, so no test opens a socket by accident.

**Concepts.** None new.

**Files.** `src/test/realtime.ts` (new), `src/test/render-with-query.tsx`, `src/app/routes/SignedInGate.test.tsx`.

**Key code.**

```ts
// src/test/realtime.ts
import { createRealtimeHandle } from '@/app/realtime/realtime-handle';

/** A real-time handle that never connects: for component tests that render the signed-in shell (F5). */
export const inertRealtime = () => createRealtimeHandle(() => new Promise(() => undefined));
```

```diff
--- a/src/test/render-with-query.tsx
+++ b/src/test/render-with-query.tsx
@@ -1,14 +1,19 @@
 import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
 import type { ReactNode } from 'react';
 import { ApiClientProvider, createApiClient, type ApiClientOptions } from '@/shared/api';
+import { RealtimeContext } from '@/app/realtime/realtime-handle';
+import { inertRealtime } from './realtime';
 
 export function withQuery(fetch: NonNullable<ApiClientOptions['fetch']>) {
   const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
   const client = createApiClient({ baseUrl: '/', fetch });
+  const realtime = inertRealtime(); // F5: the shell reads the connection state (never connects in Vitest)
   function Wrapper({ children }: { children: ReactNode }) {
     return (
       <QueryClientProvider client={queryClient}>
-        <ApiClientProvider client={client}>{children}</ApiClientProvider>
+        <ApiClientProvider client={client}>
+          <RealtimeContext value={realtime}>{children}</RealtimeContext>
+        </ApiClientProvider>
       </QueryClientProvider>
     );
   }
```

```diff
--- a/src/app/routes/SignedInGate.test.tsx
+++ b/src/app/routes/SignedInGate.test.tsx
@@ -11,6 +11,7 @@ import { SignedInGate } from './SignedInGate';
 import { AppProviders } from '../providers/AppProviders';
 import { RouteErrorPage } from '../errors/ErrorScreens';
 import en from '@/shared/i18n/locales/en.json';
+import { inertRealtime } from '@/test/realtime';
 it.each([
   [403, 'EMAIL_NOT_VERIFIED', en.auth.emailNotVerified.title],
   [409, 'PROFILE_EMAIL_CONFLICT', en.auth.profileConflict.title],
@@ -32,6 +33,7 @@ it.each([
   render(
     <AppProviders
       exit={() => Promise.resolve()}
+      realtime={inertRealtime()}
       config={config}
       api={api}
       auth={auth}
```

**Tests.** The existing `OrgLayout.test.tsx` and `SignedInGate.test.tsx` pass again.

**How to check it yourself.** `npm test`.

**Common mistakes.** A handle that connects in jsdom (there is no server; tests would hang or log errors).

**Review checklist.** `inertRealtime()` never resolves its loader.

### PR 10 — Banner and announcements (`mf5/pr10`)

#### Step 10.1 — The connection banner, its place, its strings

**Why.** People must see when messages may be late, and why (offline, too many tabs, an outage), without noise during a
2-second deploy (Q8). The banner is the only reader of the connection store (TRD 8.7). Adding strings also hits a
TypeScript limit in `NotificationArea` (below).

**Concepts.** G6, G14; TRD 8.2, 8.7; Q8.

**Files.** `src/features/realtime/ui/ConnectionBanner.tsx` and its test (new), `src/app/realtime/RealtimeBanner.tsx` (new),
`src/app/shell/AppShell.tsx`, `src/app/routes/OrgLayout.tsx`, `src/shared/i18n/locales/en.json`,
`src/shared/ui/NotificationArea.tsx`.

**Key code.**

```tsx
// src/features/realtime/ui/ConnectionBanner.tsx
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { bannerOf, type ConnectionSnapshot } from '../model/connection-state';

/** A store of "the current second": the countdown re-renders this banner, and nothing else, once per second. */
function subscribeSeconds(onChange: () => void): () => void {
  const id = setInterval(onChange, 1_000);
  return () => {
    clearInterval(id);
  };
}
const currentSecond = () => Math.floor(Date.now() / 1_000);

/**
 * The connection banner (TRD 7.8, 8.2; Q8). The parent keeps the `role="status"` region in the page; this component is
 * mounted only while the connection is down. The status text changes only when the state changes, so a screen reader
 * hears each state once; the seconds are for the eyes only (`aria-hidden`).
 */
export function ConnectionBanner({
  snapshot,
  onRetry,
}: {
  readonly snapshot: ConnectionSnapshot;
  readonly onRetry: () => void;
}) {
  const { t } = useTranslation();
  const second = useSyncExternalStore(subscribeSeconds, currentSecond);
  const banner = bannerOf(snapshot, second * 1_000);
  if (banner.kind === 'none') return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface-muted px-4 py-1.5 text-sm text-ink">
      <span>{t(`realtime.${banner.kind}`)}</span>
      {banner.seconds !== null && banner.seconds > 0 && (
        <span aria-hidden="true" className="text-ink-muted">
          {t('realtime.retryIn', { seconds: banner.seconds })}
        </span>
      )}
      {snapshot.phase === 'waiting' && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded underline focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          {t('realtime.tryNow')}
        </button>
      )}
    </p>
  );
}
```

```tsx
// src/app/realtime/RealtimeBanner.tsx
import { useSyncExternalStore } from 'react';
import { ConnectionBanner } from '@/features/realtime';
import { useRealtime } from './realtime-handle';

/**
 * The only component that reads the connection state (TRD 8.7). The `role="status"` region stays in the page,
 * so a screen reader announces the banner text when it appears (C13).
 */
export function RealtimeBanner() {
  const realtime = useRealtime();
  const snapshot = useSyncExternalStore(realtime.subscribe, realtime.getSnapshot);
  return (
    <div role="status" data-testid="connection-status">
      {snapshot.downSince !== null && (
        <ConnectionBanner snapshot={snapshot} onRetry={realtime.retryNow} />
      )}
    </div>
  );
}
```

```diff
--- a/src/app/shell/AppShell.tsx
+++ b/src/app/shell/AppShell.tsx
@@ -5,33 +5,35 @@ import { activePane } from './panes';
 
 export function AppShell(props: {
   readonly sidebar: ReactNode;
-  /** F5: the connection banner (TRD 8.2). Empty in F2. */
+  /** F5: the connection banner, full width above both panes (TRD 8.2, Q8). */
   readonly connectionStatus?: ReactNode;
   readonly children: ReactNode;
 }) {
   const { t } = useTranslation();
   const pane = activePane(useMatches().map((match) => match.id));
   return (
-    <div className="flex h-dvh bg-canvas text-ink">
-      {/* On the phone list pane the main pane is hidden, so the skip link has no target there. */}
-      <a
-        href="#main"
-        className={`sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:rounded focus:bg-surface focus:px-3 focus:py-2 ${pane === 'list' ? 'max-md:hidden' : ''}`}
-      >
-        {t('app.skipToMain')}
-      </a>
-      <nav
-        aria-label={t('shell.navigation')}
-        data-testid="sidebar"
-        className={`${pane === 'list' ? 'flex' : 'hidden'} w-full shrink-0 flex-col bg-sidebar text-sidebar-ink md:flex md:w-72`}
-      >
-        {props.sidebar}
-      </nav>
-      <div className={`${pane === 'main' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col md:flex`}>
-        {props.connectionStatus}
-        <main id="main" data-testid="main" className="flex min-h-0 flex-1 flex-col">
-          {props.children}
-        </main>
+    <div className="flex h-dvh flex-col bg-canvas text-ink">
+      {props.connectionStatus}
+      <div className="flex min-h-0 flex-1">
+        {/* On the phone list pane the main pane is hidden, so the skip link has no target there. */}
+        <a
+          href="#main"
+          className={`sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:rounded focus:bg-surface focus:px-3 focus:py-2 ${pane === 'list' ? 'max-md:hidden' : ''}`}
+        >
+          {t('app.skipToMain')}
+        </a>
+        <nav
+          aria-label={t('shell.navigation')}
+          data-testid="sidebar"
+          className={`${pane === 'list' ? 'flex' : 'hidden'} w-full shrink-0 flex-col bg-sidebar text-sidebar-ink md:flex md:w-72`}
+        >
+          {props.sidebar}
+        </nav>
+        <div className={`${pane === 'main' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col md:flex`}>
+          <main id="main" data-testid="main" className="flex min-h-0 flex-1 flex-col">
+            {props.children}
+          </main>
+        </div>
       </div>
     </div>
   );
```

```diff
--- a/src/app/routes/OrgLayout.tsx
+++ b/src/app/routes/OrgLayout.tsx
@@ -15,6 +15,7 @@ import { NotFoundPage } from './NotFoundPage';
 import { ConversationList } from '@/features/conversations';
 import { usePendingSendsGuard } from '../shell/use-pending-sends-guard';
 import { useConversationKeys } from '../shell/use-conversation-keys';
+import { RealtimeBanner } from '../realtime/RealtimeBanner';
 
 export function OrgLayout() {
   const { orgId = '' } = useParams();
@@ -63,7 +64,7 @@ function OrgArea({ orgId }: { orgId: string }) {
             <UserMenu org={org.data} />
           </FeatureErrorBoundary>
         }
-        connectionStatus={null}
+        connectionStatus={<RealtimeBanner />}
       >
         <FeatureErrorBoundary area="main" resetKey={location.pathname}>
           <Outlet />
```

```diff
--- a/src/shared/i18n/locales/en.json
+++ b/src/shared/i18n/locales/en.json
@@ -100,7 +100,8 @@
     "deleteTitle": "Delete this message?",
     "deleteBody": "Everyone in this conversation will see “This message was deleted.” You cannot undo this.",
     "loadFailed": "We could not load more messages.",
-    "systemChange": "The group changed."
+    "systemChange": "The group changed.",
+    "newMessageFrom": "New message from {{name}}"
   },
   "composer": {
     "label": "Message to {{name}}",
@@ -361,6 +362,16 @@
     "you": "You:",
     "edited": "(edited)",
     "noMessages": "No messages yet",
-    "badgeMore": "99+"
+    "badgeMore": "99+",
+    "left": "You are no longer in this conversation."
+  },
+  "realtime": {
+    "connecting": "Connecting to live updates…",
+    "reconnecting": "Live updates paused. Reconnecting…",
+    "offline": "You are offline. New messages appear when you are back online.",
+    "tooManySessions": "Lalo is open in too many tabs or devices. Close one to get live updates here.",
+    "unavailable": "Live updates are not available right now. Lalo checks for new messages every 30 seconds.",
+    "retryIn": "Next try in {{seconds}} s",
+    "tryNow": "Try now"
   }
 }
```

With these keys `tsc` fails in `NotificationArea.tsx` with **TS2590 "Expression produces a union type that is too
complex to represent"**: `<Trans i18nKey={notice.key}>` makes TypeScript expand the value types of all 320 keys. An
explicit type argument stops the expansion (a type argument, not a cast):

```diff
--- a/src/shared/ui/NotificationArea.tsx
+++ b/src/shared/ui/NotificationArea.tsx
@@ -1,3 +1,4 @@
+import type { ParseKeys } from 'i18next';
 import { useSyncExternalStore } from 'react';
 import { Trans, useTranslation } from 'react-i18next';
 import { notifications, type NotificationStore } from '@/shared/lib/notifications';
@@ -19,7 +20,12 @@ export function NotificationArea({ store = notifications }: { store?: Notificati
         >
           <p className="flex-1 text-sm text-ink">
             {/* <name>…</name> in the text becomes <bdi>: user content keeps its own direction (C15). */}
-            <Trans i18nKey={notice.key} values={notice.values} components={{ name: <bdi /> }} />
+            {/* The explicit key type keeps TypeScript from expanding every key's values (TS2590, F5 Step 7.3). */}
+            <Trans<ParseKeys>
+              i18nKey={notice.key}
+              values={notice.values}
+              components={{ name: <bdi /> }}
+            />
           </p>
           <button
             type="button"
```

```tsx
// src/features/realtime/ui/ConnectionBanner.test.tsx
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConnectionBanner } from './ConnectionBanner';
import type { ConnectionSnapshot } from '../model/connection-state';

const NOW = Date.parse('2026-12-21T10:00:00Z');
afterEach(() => {
  vi.useRealTimers();
});
const snapshot = (over: Partial<ConnectionSnapshot>): ConnectionSnapshot => ({
  phase: 'waiting',
  status: 'reconnecting',
  retryAt: NOW + 12_000,
  reason: 'closed-1006',
  downSince: NOW - 5_000,
  ...over,
});

it('Q8: "Reconnecting", a visual countdown and "Try now"', async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const onRetry = vi.fn();
  render(<ConnectionBanner snapshot={snapshot({})} onRetry={onRetry} />);
  expect(screen.getByText('Live updates paused. Reconnecting…')).toBeInTheDocument();
  expect(screen.getByText('Next try in 12 s')).toHaveAttribute('aria-hidden', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'Try now' }));
  expect(onRetry).toHaveBeenCalledOnce();
});

it('TRD 7.8.3: 4003 says why live updates stopped', () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  render(
    <ConnectionBanner snapshot={snapshot({ reason: 'too-many-sessions' })} onRetry={vi.fn()} />,
  );
  expect(screen.getByText(/open in too many tabs or devices/)).toBeInTheDocument();
});

it('Q8: nothing during the first 3 s of a reconnect', () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const { container } = render(
    <ConnectionBanner snapshot={snapshot({ downSince: NOW - 1_000 })} onRetry={vi.fn()} />,
  );
  expect(container).toBeEmptyDOMElement();
});
```

**Tests.** `Q8: "Reconnecting", a visual countdown and "Try now"`; `TRD 7.8.3: 4003 says why live updates stopped`;
`Q8: nothing during the first 3 s of a reconnect`. Accessibility and placement are checked in the e2e specs (axe).

**How to check it yourself.** `npm run dev`, open a conversation, DevTools › Network › Throttling › Offline: the banner
says "You are offline…" at once. Online: it disappears within a second. Stop the backend for 10 s: after 3 s "Live
updates paused. Reconnecting…" with "Next try in N s" counting down and a "Try now" button. With VoiceOver (⌘F5) on, the
banner text is read once per state, not every second. For 4003, use the production preview (`npm run build && npx
vite preview --port 3000`, one ticket per tab) and open the app in 11 tabs as one person over a minute or two (the
ticket quota is 10 per minute): the 11th shows "Lalo is open in too many tabs or devices…".

**Common mistakes.** Rendering the `role="status"` wrapper only when there is a message (the first message is then not
announced, C13); the countdown inside the announced text; a raw color class (use tokens: `bg-surface-muted`,
`border-line`).

**Review checklist.** `dir` does not matter here (no user content); logical classes only; strings in `en.json`.

#### Step 10.2 — Who wrote it, and which rows are on screen

**Why.** Two small Timeline changes: the polite live region says "New message from @ines" instead of only "New
messages" (Q9), and the Timeline reports the confirmed messages it renders, so the reconciliation can refresh exactly
those rows (Q4). The Timeline stays a generic component: both are optional props or local state.

**Concepts.** G14; E3 (memo rows: nothing changes for them); Q4, Q9.

**Files.** `src/features/timeline/ui/Timeline.tsx`, `src/features/timeline/ui/ConversationTimeline.tsx`.

**Key code.**

```diff
--- a/src/features/timeline/ui/Timeline.tsx
+++ b/src/features/timeline/ui/Timeline.tsx
@@ -12,6 +12,8 @@ import { MessageRow } from './MessageRow';
 import { useTranslation } from 'react-i18next';
 import { pillKind, nextUnseen } from '../model/pill';
 import { TimelinePill } from './TimelinePill';
+import { usePerson, useLabelString } from '@/features/members';
+import { seqRangeOf, type SeqRange } from '../model/visible-range';
 
 function Divider({ text, accent }: { text: string; accent?: boolean }) {
   return (
@@ -25,6 +27,23 @@ function Divider({ text, accent }: { text: string; accent?: boolean }) {
   );
 }
 
+/** Q9: the polite announcement of a new message from someone else: "New message from @ines". */
+function Arrival({
+  orgId,
+  senderId,
+}: {
+  readonly orgId: string;
+  readonly senderId: string | null;
+}) {
+  const { t } = useTranslation();
+  const name = useLabelString(usePerson(orgId, senderId ?? ''));
+  return (
+    <span>
+      {senderId === null ? t('timeline.newMessages') : t('timeline.newMessageFrom', { name })}
+    </span>
+  );
+}
+
 // ResizeObserver pinning, own-message scroll). Optional props keep /dev/preview working.
 export type ScrollTarget =
   { readonly kind: 'end' } | { readonly kind: 'row'; readonly key: string };
@@ -49,6 +68,8 @@ export interface TimelineProps {
   readonly onEndChange?: (atEnd: boolean) => void;
   readonly onRowAction?: MouseEventHandler<HTMLButtonElement>;
   readonly onJumpToLatest?: () => void;
+  /** F5 (Q4): the confirmed messages that are rendered now, for the reconciliation after a reconnect. */
+  readonly onRangeChange?: (range: SeqRange | null) => void;
 }
 
 export function Timeline({
@@ -67,6 +88,7 @@ export function Timeline({
   onEndChange = noop,
   onRowAction = noop,
   onJumpToLatest = noop,
+  onRangeChange = noop,
 }: TimelineProps) {
   const { t } = useTranslation();
   const fallback = useRef<HTMLElement>(null);
@@ -123,6 +145,14 @@ export function Timeline({
   useEffect(() => {
     if (settled.current && hasNewer && lastIndex >= rows.length - LOAD_EDGE_ROWS) onNearEnd();
   }, [lastIndex, rows.length, hasNewer, onNearEnd]);
+  const range = seqRangeOf(rows, firstIndex, lastIndex);
+  const rangeFirst = range?.first ?? null;
+  const rangeLast = range?.last ?? null;
+  useEffect(() => {
+    onRangeChange(
+      rangeFirst === null || rangeLast === null ? null : { first: rangeFirst, last: rangeLast },
+    );
+  }, [rangeFirst, rangeLast, onRangeChange]);
 
   // The pill (TRD 8.6): adjust state while rendering when the last row changes.
   const last = rows.at(-1);
@@ -161,7 +191,10 @@ export function Timeline({
   // The user's own new message: always show it.
 
   const [previousTail, setPreviousTail] = useState(lastKey);
-  const [announcement, setAnnouncement] = useState<string | null>(null);
+  const [announcement, setAnnouncement] = useState<{
+    readonly key: string;
+    readonly senderId: string | null;
+  } | null>(null);
   if (previousTail !== lastKey) {
     setPreviousTail(lastKey);
     if (
@@ -170,7 +203,10 @@ export function Timeline({
       previousTail !== null &&
       rows.some((row) => row.key === previousTail)
     )
-      setAnnouncement(lastKey);
+      setAnnouncement({
+        key: lastKey ?? '',
+        senderId: last?.kind === 'message' ? last.senderId : null,
+      });
   }
   const lastOwnKey = last?.kind === 'message' && last.isOwn ? last.key : null;
   const previousOwnKey = useRef(lastOwnKey);
@@ -237,7 +273,9 @@ export function Timeline({
         </div>
       </section>
       <div aria-live="polite" className="sr-only">
-        {announcement && <span key={announcement}>{t('timeline.newMessages')}</span>}
+        {announcement && (
+          <Arrival key={announcement.key} orgId={orgId} senderId={announcement.senderId} />
+        )}
       </div>
       {pill !== null && (
         <TimelinePill
```

```diff
--- a/src/features/timeline/ui/ConversationTimeline.tsx
+++ b/src/features/timeline/ui/ConversationTimeline.tsx
@@ -12,6 +12,7 @@ import { useHistory } from '../api/history';
 import { Timeline, type ScrollTarget } from './Timeline';
 import { EditMessageDialog } from './EditMessageDialog';
 import { useMessageChange } from '../api/message-changes';
+import { reportVisibleRange, type SeqRange } from '../model/visible-range';
 
 export interface ConversationTimelineProps {
   readonly orgId: string;
@@ -40,6 +41,19 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
     onSendAction,
   } = p;
   const [buildRows] = useState(createRowBuilder); // one builder per mounted timeline (Step 4.1)
+  // F5 (Q4): tell the reconciliation which messages are on screen; forget them when this unmounts.
+  const onRangeChange = useCallback(
+    (range: SeqRange | null) => {
+      reportVisibleRange(conversationId, range);
+    },
+    [conversationId],
+  );
+  useEffect(
+    () => () => {
+      reportVisibleRange(conversationId, null);
+    },
+    [conversationId],
+  );
   const formatTime = useMemo(() => createTimeFormatter(p.timeZone), [p.timeZone]);
   const dayKey = useMemo(() => createDayKey(p.timeZone), [p.timeZone]);
   const dayLabel = useMemo(() => createDayFormatter(p.timeZone), [p.timeZone]);
@@ -162,6 +176,7 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
         onEndChange={setAtEnd}
         onRowAction={onRowAction}
         onJumpToLatest={onJumpToLatest}
+        onRangeChange={onRangeChange}
       />
 
       {dialog?.kind === 'edit' && (
```

**Tests.** The F4 timeline tests keep passing; the e2e spec `Q9: the polite live region says who wrote a new message`
(Step 12.1) checks the sentence; `reconcile.test.ts` checks the range request.

**How to check it yourself.** As Ines with VoiceOver on and the DM open: Mehmet sends; VoiceOver says "New message from
@mehmet". In React DevTools › Components, select `Timeline`: the `onRangeChange` prop is set; scroll and see no extra
renders of rows (Profiler).

**Common mistakes.** Reporting the range from inside a memo row (rows must not know about the reconciliation); an effect
that depends on a new object every render (the range is passed as two numbers to the effect).

**Review checklist.** `Arrival` uses `useLabelString` (TRD 8.11: nickname or `@username`).

### PR 11 — e2e fake server and connection specs (`mf5/pr11`)

#### Step 11.1 — `FakeRealtime` for every e2e test (Q18)

**Why.** From PR 09 on, every signed-in page asks for a ticket and opens a socket. Without a fake, the preview server
would proxy both to a backend that is not running: every e2e test would show "Reconnecting…" and poll. `FakeApi` now
installs a fake ticket endpoint and a fake WebSocket server that answers like milestone 13 (`session.ready` first, with
the organizations visible at that moment), and gives tests control (G9).

**Concepts.** G9; E15.

**Files.** `e2e/support/fake-realtime.ts`, `e2e/support/frames.ts`, `e2e/support/realtime-flow.ts` (new);
`e2e/support/fake-api.ts`, `e2e/support/fake-conversations.ts`; older specs only where the suite run shows a need (below).

**Key code.**

```ts
// e2e/support/fake-realtime.ts — the test IS the real-time server (TRD 9.5)
import type { BrowserContext, Route, WebSocketRoute } from '@playwright/test';
import { sessionReady } from './frames';

interface TicketProblem {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds: number;
}

/**
 * POST /v1/realtime/tickets and the WebSocket. Installed by FakeApi for every e2e test, so the app runs with a live
 * connection by default. A test takes control through `sockets`, `ticketProblems` and `autoReady`.
 */
export class FakeRealtime {
  /** Every ticket handed out, in order (a ticket must never be used twice). */
  readonly tickets: string[] = [];
  /** Every socket the page opened, in order. */
  readonly sockets: WebSocketRoute[] = [];
  /** The next ticket requests fail with these, one each (429, 503, ...). */
  readonly ticketProblems: TicketProblem[] = [];
  /** Send session.ready as soon as a socket opens (the real server does). */
  autoReady = true;
  /** Every ticket request, answered or refused. */
  ticketRequests = 0;
  /** Answer every ticket request with 503 REALTIME_UNAVAILABLE, Retry-After 1 (a Valkey outage, Q17). */
  refuseTickets = false;
  /** Close codes of sockets the PAGE closed (sleep, offline, ready timeout), in order. */
  readonly closedByPage: (number | undefined)[] = [];
  readonly #organizationIds: () => readonly string[];

  constructor(organizationIds: () => readonly string[]) {
    this.#organizationIds = organizationIds;
  }

  async install(context: BrowserContext): Promise<void> {
    await context.route('**/v1/realtime/tickets', (route) => this.#ticket(route));
    await context.routeWebSocket('**/v1/realtime**', (ws) => {
      this.sockets.push(ws);
      ws.onMessage(() => {
        // Lalo clients never send data (backend TRD 10.5: 1003). Record nothing; the tests assert on sockets.
      });
      ws.onClose((code) => {
        this.closedByPage.push(code);
      });
      if (this.autoReady) this.ready(ws);
    });
  }

  get last(): WebSocketRoute {
    const ws = this.sockets.at(-1);
    if (ws === undefined) throw new Error('No WebSocket was opened');
    return ws;
  }
  /** The ticket of a socket, read from its URL (`?ticket=`). */
  ticketOf(ws: WebSocketRoute): string | null {
    return new URL(ws.url()).searchParams.get('ticket');
  }
  ready(ws: WebSocketRoute = this.last): void {
    ws.send(JSON.stringify(sessionReady(this.#organizationIds())));
  }
  send(frame: Record<string, unknown>, ws: WebSocketRoute = this.last): void {
    ws.send(JSON.stringify(frame));
  }

  async #ticket(route: Route): Promise<void> {
    this.ticketRequests += 1;
    const failure = this.refuseTickets
      ? { status: 503, code: 'REALTIME_UNAVAILABLE', retryAfterSeconds: 1 }
      : this.ticketProblems.shift();
    if (failure !== undefined) {
      await route.fulfill({
        status: failure.status,
        contentType: 'application/problem+json',
        headers: { 'Retry-After': String(failure.retryAfterSeconds), 'Cache-Control': 'no-store' },
        body: JSON.stringify({ status: failure.status, code: failure.code, title: failure.code }),
      });
      return;
    }
    const ticket = `t${String(this.tickets.length)}`.padEnd(43, 'x'); // 43 base64url characters
    this.tickets.push(ticket);
    await route.fulfill({
      json: { ticket, expiresAt: new Date(Date.now() + 30_000).toISOString() },
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
```

```ts
// e2e/support/frames.ts — real-time frames as the backend sends them (backend TRD 10.2, contracts/realtime/schemas)
import { randomUUID } from 'node:crypto';
import type { FakeMessage } from './chat-data';

type Frame = Record<string, unknown>;
const now = () => new Date().toISOString();
const org = (type: string, orgId: string, data: Frame): Frame => ({
  type,
  eventId: randomUUID(),
  orgId,
  occurredAt: now(),
  data,
});
const connection = (type: string, data: Frame): Frame => ({
  type,
  eventId: randomUUID(),
  orgId: null,
  occurredAt: now(),
  data,
});

export const sessionReady = (organizationIds: readonly string[]) =>
  connection('session.ready', { heartbeatIntervalMs: 25_000, organizationIds });
export const serverShutdown = (reconnectAfterMs: number) =>
  connection('server.shutdown', { reconnectAfterMs });
export const sessionRevoked = () => connection('session.revoked', {});

/** A push of a message the fake server also stores: same id and seq, never the clientMessageId (TRD 7.7 rule 7). */
export function messageCreated(orgId: string, conversationId: string, m: FakeMessage): Frame {
  const message: Frame = {
    id: m.id,
    seq: m.seq,
    version: 1,
    kind: m.kind,
    senderId: m.senderId,
    text: m.text,
    createdAt: m.createdAt,
    editedAt: null,
    deletedAt: null,
  };
  if (m.kind === 'SYSTEM') message.system = m.system;
  return org('message.created', orgId, { conversationId, message });
}
export const messageUpdated = (orgId: string, conversationId: string, m: FakeMessage) =>
  org('message.updated', orgId, {
    conversationId,
    message: { id: m.id, seq: m.seq, version: m.version, text: m.text, editedAt: m.editedAt },
  });
export const conversationRead = (orgId: string, conversationId: string, lastReadSeq: number) =>
  org('conversation.read', orgId, { conversationId, lastReadSeq });
export const conversationCreated = (
  orgId: string,
  conversationId: string,
  memberIds: readonly [string, string],
) =>
  org('conversation.created', orgId, {
    conversationId,
    kind: 'DIRECT',
    creatorId: memberIds[0],
    memberIds,
    createdAt: now(),
  });
export const membershipRemoved = (orgId: string, reason: string | null) =>
  org('membership.removed', orgId, { reason });
/** The same frame again (a repeat after a listener retry, backend TRD 10.4). */
export const again = (frame: Frame): Frame => structuredClone(frame);
```

`openAcmeAs()` signs in and then calls `page.goto()`, a second page load: the first socket closes and a second one
opens. Realtime specs count sockets and tickets, so they sign in once and open conversations from the sidebar:

```ts
// e2e/support/realtime-flow.ts — sign in with exactly one page load, so the page opens exactly one socket
import type { Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';
import { ACME, type FakeApi, type Role } from './fake-api';
import { signIn } from './auth-flow';

/**
 * Sign in as `role` in Acme Design and wait for the first socket. `openAcmeAs()` would load the page a second time
 * (`page.goto`), which closes the first socket and opens another: realtime specs count sockets and tickets.
 */
export async function signInLive(page: Page, api: FakeApi, t: Translate, role: Role = 'MEMBER') {
  api.setMyRole(ACME.id, role);
  await signIn(page, t);
  await expect.poll(() => api.realtime.sockets.length).toBe(1);
}

/** Open a conversation from the sidebar: a client-side navigation, so the socket stays open. */
export async function openFromSidebar(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name }).click();
  await expect(page.getByTestId('timeline')).toBeVisible();
}
```

```diff
--- a/e2e/support/fake-api.ts
+++ b/e2e/support/fake-api.ts
@@ -3,6 +3,7 @@ import { FakeMembers } from './fake-members';
 import { ME_ID } from './people';
 import type { BrowserContext, Route } from '@playwright/test';
 import { FakeConversations } from './fake-conversations';
+import { FakeRealtime } from './fake-realtime';
 
 export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';
 export interface FakeOrg {
@@ -75,6 +76,8 @@ export class FakeApi {
   readonly members = new FakeMembers(this.removedFrom);
   readonly conversations = new FakeConversations(this.members);
   readonly invitations = new FakeInvitations(this.members, () => this.orgs);
+  /** F5: tickets and the WebSocket; session.ready lists the organizations visible at that moment. */
+  readonly realtime = new FakeRealtime(() => this.#visible().map((org) => org.id));
   setMyRole(id: string, role: Role) {
     const org = this.orgs.find((o) => o.id === id);
     const me = this.members.list.find((m) => m.userId === ME_ID);
@@ -93,6 +96,7 @@ export class FakeApi {
   }
 
   async install(context: BrowserContext): Promise<void> {
+    await this.realtime.install(context);
     await context.route('**/v1/invitations/**', (route) => this.invitations.token(route));
     await context.route('**/v1/me', (route) => this.#me(route));
     await context.route(
```

```diff
--- a/e2e/support/fake-conversations.ts
+++ b/e2e/support/fake-conversations.ts
@@ -67,6 +67,19 @@ export class FakeConversations {
     return this.#append(c, c.peerId ?? ME_ID, { clientMessageId: this.#uuid(), text });
   }
 
+  /** F5: another device edits a message (version + 1, backend TRD 8.3). Push it with messageUpdated(). */
+  edit(conversationId: string, seq: number, text: string): FakeMessage {
+    const m = this.#find(conversationId).messages.find((x) => x.seq === seq);
+    if (m === undefined) throw new Error('Missing message fixture');
+    Object.assign(m, { text, version: m.version + 1, editedAt: new Date().toISOString() });
+    return m;
+  }
+
+  /** F5: the stored messages of a conversation (seq ASC), for building pushes. */
+  messagesOf(conversationId: string): readonly FakeMessage[] {
+    return this.#find(conversationId).messages;
+  }
+
   async handle(route: Route, org: FakeOrg, rest: string[]): Promise<void> {
     const method = route.request().method();
     const [, id, sub, messageId] = rest; // ['conversations', id?, 'messages' | 'read'?, messageId?]
```

**Run the whole suite now** (`npm run test:e2e`). The planning machine could not run Playwright, so expect a few older
specs to notice the live connection. Likely places, and the rule for each (log every change as a `test` decision):

- `e2e/orgs/access-loss.spec.ts` uses `page.clock.fastForward('01:05')`: that now also wakes the socket (sleep detection).
  The new `session.ready` no longer lists Acme, so the exit may come from the reconciliation (Q5) before the 403 — both
  give the same notice and URL. Adapt the waits, not the assertions.
- Specs that count requests exactly (`historyQueries`, `meRequests`): the reconciliation on the first `session.ready`
  can add up to two history requests per open timeline and one list request per organization. Count from a point after
  `expect.poll(() => api.realtime.sockets.length).toBe(1)`, or count only the request kind the test is about.
- `holdNextHistory` holds the **next** history request: if the reconciliation's request comes first, it takes the hold.
  Install the hold after the socket is live.

**Tests.** The existing e2e suite passes with the default fake.

**How to check it yourself.** `npx playwright test --ui`, open any spec, click a step after sign-in: the Network pane
shows `POST /v1/realtime/tickets` 200 and a `ws://127.0.0.1:4173/v1/realtime?ticket=t0xxx…` connection.

**Common mistakes.** `page.routeWebSocket` after `goto` (the socket already went to the real URL); `ws.onClose` set
without handling the close (it disables Playwright's default forwarding, which is what we want for a mocked socket);
building pushes for messages the fake REST server does not store (REST and push must agree, FQA-08).

**Review checklist.** `session.ready` uses the visible organizations; tickets are 43 characters and unique.

#### Step 11.2 — Connection specs: 1012, 4001, 4003, 429, offline, sleep, polling

**Why.** The mocked e2e tests prove the state machine in a real browser with the production build and CSP: real
`WebSocket`, real `online`/`offline`, real timers under `page.clock`.

**Concepts.** G9, G4, G5; E15.

**Files.** `e2e/realtime/connection.spec.ts` (new).

**Key code.**

```ts
// e2e/realtime/connection.spec.ts
import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { signIn } from '../support/auth-flow';
import { DM_AHMED } from '../support/chat-data';
import { openFromSidebar, signInLive } from '../support/realtime-flow';
import { again, messageCreated, serverShutdown } from '../support/frames';

// The test is the real-time server (TRD 9.5): FakeApi installs FakeRealtime (tickets + routeWebSocket).
// Time windows leave about a second for the test's own work, because page.clock keeps flowing after install().
// signInLive() loads the page once, so there is exactly one socket at the start of each test.
const AHMED_LINK = /احمد/;
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

test('FQA-07: reconnects after 1012 with a fresh ticket, reconciles in time, and shows no duplicate', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const history = api.conversations.historyQueries.length;
  const closedAt = await page.evaluate(() => Date.now());

  api.realtime.send(serverShutdown(1_500)); // TRD 9.5 example
  await api.realtime.last.close({ code: 1012, reason: 'SERVICE_RESTART' });
  await page.clock.runFor(500);
  expect(api.realtime.sockets).toHaveLength(1); // waits reconnectAfterMs
  await page.clock.runFor(1_500);
  await expect.poll(() => api.realtime.sockets.length).toBe(2);
  expect(new Set(api.realtime.tickets).size).toBe(2); // never reuse a ticket
  expect(api.realtime.ticketOf(api.realtime.last)).toBe(api.realtime.tickets[1]);
  // Reconciled (TRD 7.8.5 step 4): the gap after the last message was asked for over REST.
  await expect
    .poll(() =>
      api.conversations.historyQueries.slice(history).some((q) => q.get('afterSeq') === '120'),
    )
    .toBe(true);
  const liveAt = await page.evaluate(() => Date.now());
  expect(liveAt - closedAt).toBeLessThanOrEqual(1_500 + 3_000); // FQA-07

  const m = api.conversations.receive(DM_AHMED, 'after deploy');
  const frame = messageCreated(ACME.id, DM_AHMED, m);
  api.realtime.send(frame);
  api.realtime.send(again(frame)); // the same eventId
  await expect(page.getByTestId('timeline').getByText('after deploy', { exact: true })).toHaveCount(
    1,
  );
  await expect(page.getByTestId('connection-status')).toBeEmpty();
  await expectNoA11yViolations(page);
});

test('ID-12: close 4001 ends the session with "Your session ended" and asks for no new ticket', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await api.realtime.last.close({ code: 4001, reason: 'SESSION_REVOKED' });
  await expect(page.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible();
  await page.clock.runFor(120_000);
  expect(api.realtime.ticketRequests).toBe(1);
});

test('TRD 7.8.3: 4003 shows the too-many-sessions banner and tries again after 60 s', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await api.realtime.last.close({ code: 4003, reason: 'TOO_MANY_SESSIONS' });
  const status = page.getByTestId('connection-status');
  await expect(status).toContainText(t('realtime.tooManySessions'));
  await expectNoA11yViolations(page);
  await page.clock.runFor(55_000);
  expect(api.realtime.ticketRequests).toBe(1);
  await page.clock.runFor(6_000);
  await expect.poll(() => api.realtime.ticketRequests).toBe(2);
  await expect(status).toBeEmpty(); // live again
});

test('TRD 7.8.3: a 429 on the ticket waits Retry-After, never less', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.realtime.ticketProblems.push({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 7 });
  await api.install(context);
  await page.clock.install();
  await signIn(page, t);
  await expect.poll(() => api.realtime.ticketRequests).toBe(1);
  await page.clock.runFor(6_000); // a backoff alone would be at most 1 s
  expect(api.realtime.ticketRequests).toBe(1);
  await page.clock.runFor(1_500);
  await expect.poll(() => api.realtime.ticketRequests).toBe(2);
  await expect.poll(() => api.realtime.sockets.length).toBe(1);
});

test('TRD 7.8.3: no ticket while offline; back online reconnects at once', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await context.setOffline(true);
  const status = page.getByTestId('connection-status');
  await expect(status).toContainText(t('realtime.offline'));
  await expectNoA11yViolations(page);
  await page.clock.runFor(120_000);
  expect(api.realtime.ticketRequests).toBe(1);
  await context.setOffline(false);
  await expect.poll(() => api.realtime.ticketRequests).toBe(2);
  await expect(status).toBeEmpty();
});

test('TRD 7.8.4: after the laptop slept, the app reconnects at once with a new ticket', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await page.clock.fastForward('00:45'); // the 5 s timer fires once, 40 s late
  await expect.poll(() => api.realtime.sockets.length).toBe(2);
  expect(api.realtime.closedByPage).toEqual([1000]);
  expect(api.realtime.tickets).toHaveLength(2);
});

test('TRD 7.8.5: without a live connection for 30 s, the list and the open timeline reload every 30 s', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.realtime.refuseTickets = true; // 503 REALTIME_UNAVAILABLE, Retry-After 1
  await api.install(context);
  await page.clock.install();
  const lists: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname === `/v1/orgs/${ACME.id}/conversations`)
      lists.push(url.search);
  });
  await signIn(page, t); // tickets fail: no socket to wait for
  await openFromSidebar(page, AHMED_LINK);
  await expect.poll(() => lists.length).toBe(1);
  const history = api.conversations.historyQueries.length;
  await page.clock.runFor(25_000);
  expect(lists).toHaveLength(1);
  await page.clock.runFor(6_000);
  await expect.poll(() => lists.length).toBe(2);
  await expect.poll(() => api.conversations.historyQueries.length).toBeGreaterThan(history);
  await expect(page.getByTestId('connection-status')).toContainText(t('realtime.unavailable'));
  await expectNoA11yViolations(page);
  await page.clock.runFor(30_000);
  await expect.poll(() => lists.length).toBe(3);
});
```

**Tests.** `FQA-07: reconnects after 1012 with a fresh ticket, reconciles in time, and shows no duplicate`; `ID-12:
close 4001 ends the session with "Your session ended" and asks for no new ticket`; `TRD 7.8.3: 4003 shows the
too-many-sessions banner and tries again after 60 s`; `TRD 7.8.3: a 429 on the ticket waits Retry-After, never less`;
`TRD 7.8.3: no ticket while offline; back online reconnects at once`; `TRD 7.8.4: after the laptop slept, the app
reconnects at once with a new ticket`; `TRD 7.8.5: without a live connection for 30 s, the list and the open timeline
reload every 30 s`.

**How to check it yourself.** `npx playwright test e2e/realtime/connection.spec.ts --project=chromium --ui`. Watch the
timeline of a test: the fake clock's jumps are visible as gaps in the action log; the WebSocket shows in the Network pane.

**Common mistakes.** Tight time windows with a flowing clock (`page.clock.install()` keeps time running while the test
works: leave about a second of margin, as the specs do); `waitForTimeout` (forbidden: use `expect.poll`);
`ws.close({ code: 1006 })` (1006 cannot be sent in a close frame; use 1000 or a server code).

**Review checklist.** Each spec asserts a request count or a frame, not only the UI; axe runs on every banner state.

### PR 12 — Event specs and render isolation (`mf5/pr12`)

#### Step 12.1 — Event specs: duplicate, reorder, gap, read, removal, creation, FQA-06, the live region

**Why.** The guide's deliverable, in a real browser: what the person sees after duplicate, reordered and missing frames,
after a read on another device, after removal from the organization, and how fast a pushed message appears.

**Concepts.** G7, G8, G9; FQA-06, FQA-08, CHT-09, CHT-11, ID-11.

**Files.** `e2e/realtime/events.spec.ts` (new).

**Key code.**

```ts
// e2e/realtime/events.spec.ts
import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openFromSidebar, signInLive } from '../support/realtime-flow';
import { AHMED, DM_AHMED, OLIVIA } from '../support/chat-data';
import { ME_ID } from '../support/people';
import {
  again,
  conversationCreated,
  conversationRead,
  membershipRemoved,
  messageCreated,
  messageUpdated,
} from '../support/frames';
import { cachedKeys, enableTestHooks, hasOrgKeys } from '../support/test-hooks';
import { Hold } from '../support/fake-conversations';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
const AHMED_LINK = /احمد/; // the DM with Ahmed (nickname احمد) in the sidebar

test('FQA-08: the same event twice, and my own echo, show one row each', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'سلام از احمد');
  const frame = messageCreated(ACME.id, DM_AHMED, m);
  api.realtime.send(frame);
  api.realtime.send(again(frame));
  const timeline = page.getByTestId('timeline');
  await expect(timeline.getByText('سلام از احمد', { exact: true })).toHaveCount(1);
  await expect(timeline.locator('p:dir(rtl)').filter({ hasText: 'سلام از احمد' })).toHaveCount(1);

  // TRD 7.7 rule 7: the echo of my own send (no clientMessageId) arrives before the HTTP answer.
  const hold = new Hold();
  api.conversations.holdNextSend = hold; // the server stored the message; its answer waits
  const composer = page.getByRole('textbox', { name: t('composer.label', { name: 'احمد' }) });
  await composer.click();
  await page.keyboard.type('my own message');
  await page.keyboard.press('Enter');
  await expect.poll(() => api.conversations.sends.length).toBe(1);
  const mine = api.conversations.messagesOf(DM_AHMED).at(-1);
  if (mine === undefined) throw new Error('send missing');
  api.realtime.send(messageCreated(ACME.id, DM_AHMED, mine));
  await expect(timeline.locator(`li[data-key="${mine.id}"]`)).toBeVisible(); // the echo is in
  hold.release(); // now the HTTP answer: it removes the pending row and dedupes by id
  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0);
  await expect(timeline.getByText('my own message', { exact: true })).toHaveCount(1);
});

test('FQA-08: message.updated before message.created ends with the newest version', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'first text');
  const created = messageCreated(ACME.id, DM_AHMED, m); // built now: version 1, "first text"
  api.conversations.edit(DM_AHMED, m.seq, 'second text'); // the server is at version 2
  api.realtime.send(messageUpdated(ACME.id, DM_AHMED, m)); // the edit arrives first
  api.realtime.send(created); // then the late create
  const timeline = page.getByTestId('timeline');
  await expect(timeline.getByText('second text', { exact: true })).toHaveCount(1);
  await expect(timeline.getByText('first text', { exact: true })).toHaveCount(0);
  await expect(timeline.locator(`li[data-seq="${String(m.seq)}"]`)).toContainText(
    t('timeline.edited'),
  );
});

test('CHT-09: a gap (121, then 124) triggers one gap-fill request and shows 122–124 in order', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const messages = ['one', 'two', 'three', 'four'].map((text) =>
    api.conversations.receive(DM_AHMED, text),
  );
  const [first, , , fourth] = messages;
  if (first === undefined || fourth === undefined) throw new Error('fixture');
  const before = api.conversations.historyQueries.length;
  api.realtime.send(messageCreated(ACME.id, DM_AHMED, first)); // 121
  api.realtime.send(messageCreated(ACME.id, DM_AHMED, fourth)); // 124
  const rows = page.getByTestId('timeline').locator('li[data-seq]');
  await expect
    .poll(() => rows.evaluateAll((li) => li.slice(-4).map((x) => x.getAttribute('data-seq'))))
    .toEqual(['121', '122', '123', '124']);
  const fills = api.conversations.historyQueries.slice(before);
  expect(fills.map((q) => [q.get('afterSeq'), q.get('beforeSeq')])).toEqual([['121', '124']]);
});

test('CHT-11: conversation.read from another device clears the badge; this tab sends no read', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  const badge = page.getByText(t('shell.unread_other', { count: 3 }));
  await expect(badge).toBeAttached();
  api.realtime.send(conversationRead(ACME.id, DM_AHMED, 120));
  await expect(badge).toHaveCount(0);
  expect(api.conversations.reads).toEqual([]);
});

test('ID-11: membership.removed leaves the organization with a notice and removes its data', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await enableTestHooks(context);
  await signInLive(page, api, t);
  api.removedFrom.add(ACME.id); // REST agrees from now on
  api.realtime.send(membershipRemoved(ACME.id, 'removed'));
  await expect(page).toHaveURL(/\/orgs$/);
  await expect(page.getByRole('status').filter({ hasText: ACME.name })).toContainText(
    t('access.lost', { org: ACME.name }),
  );
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  await expectNoA11yViolations(page);
});

test('CHT-01: conversation.created shows a new DM in the sidebar without a reload', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  const id = '0193a2c4-0000-7000-8000-00000000c0f1';
  api.conversations.list.push({
    id,
    kind: 'DIRECT',
    peerId: OLIVIA,
    name: null,
    createdAt: new Date().toISOString(),
    messages: [],
    myReadSeq: 0,
  });
  api.realtime.send(conversationCreated(ACME.id, id, [OLIVIA, ME_ID]));
  await expect(page.getByRole('navigation').getByRole('link', { name: /Olivia/ })).toBeVisible();
});

test('FQA-06: a pushed message is in the DOM within 100 ms of the frame', async ({
  page,
  context,
  t,
}) => {
  // Measure inside the page: when the frame arrived, and when its row appeared (no test hook in the app).
  await page.addInitScript(() => {
    const frames = new Map<string, number>();
    const shown = new Map<string, number>();
    Reflect.set(window, '__fqa06', { frames, shown });
    const Native = window.WebSocket;
    class Measured extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        this.addEventListener('message', (event: MessageEvent<unknown>) => {
          const id =
            typeof event.data === 'string'
              ? /"id":"([0-9a-f-]{36})"/.exec(event.data)?.[1]
              : undefined;
          if (id !== undefined) frames.set(id, performance.now());
        });
      }
    }
    window.WebSocket = Measured;
    new MutationObserver(() => {
      for (const id of frames.keys())
        if (!shown.has(id) && document.querySelector(`li[data-key="${id}"]`))
          shown.set(id, performance.now());
    }).observe(document, { childList: true, subtree: true });
  });
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'fast');
  api.realtime.send(messageCreated(ACME.id, DM_AHMED, m));
  await expect(page.getByTestId('timeline').getByText('fast', { exact: true })).toBeVisible();
  const elapsed = await page.evaluate((id) => {
    const marks: unknown = Reflect.get(window, '__fqa06');
    if (typeof marks !== 'object' || marks === null) return Number.NaN;
    const frames: unknown = Reflect.get(marks, 'frames');
    const shown: unknown = Reflect.get(marks, 'shown');
    if (!(frames instanceof Map) || !(shown instanceof Map)) return Number.NaN;
    return Number(shown.get(id)) - Number(frames.get(id));
  }, m.id);
  expect(elapsed).toBeGreaterThanOrEqual(0);
  expect(elapsed).toBeLessThanOrEqual(100);
});

test('Q9: the polite live region says who wrote a new message', async ({ page, context, t }) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'hello');
  api.realtime.send(messageCreated(ACME.id, DM_AHMED, m));
  await expect(page.locator('[aria-live="polite"]')).toHaveText(
    t('timeline.newMessageFrom', { name: 'احمد' }),
  );
  expect(m.senderId).toBe(AHMED);
});
```

**Tests.** `FQA-08: the same event twice, and my own echo, show one row each`; `FQA-08: message.updated before
message.created ends with the newest version`; `CHT-09: a gap (121, then 124) triggers one gap-fill request and shows
122–124 in order`; `CHT-11: conversation.read from another device clears the badge; this tab sends no read`; `ID-11:
membership.removed leaves the organization with a notice and removes its data`; `CHT-01: conversation.created shows a new
DM in the sidebar without a reload`; `FQA-06: a pushed message is in the DOM within 100 ms of the frame`; `Q9: the polite
live region says who wrote a new message`.

**How to check it yourself.** `npx playwright test e2e/realtime/events.spec.ts --project=chromium --ui`. For FQA-06, add
`console.log(elapsed)` locally once to see the real number (typically 10–40 ms on a laptop), then remove it.

**Common mistakes.** Pushing a message that the fake server does not have (REST then disagrees after the reconciliation);
measuring FQA-06 with `page.clock` paused (TanStack Query notifies observers with `setTimeout(0)`, so nothing renders
until the clock moves: Q19); a Persian assertion without `:dir(rtl)` (TRD 9.6).

**Review checklist.** Each test name starts with its requirement ID; Persian content is checked for direction.

#### Step 12.2 — One event re-renders one row (TRD 8.7)

**Why.** F4 proved that a reducer call re-renders only the affected row and list item. F5 must prove the same for a real
frame through the parser and the dispatcher, which add a queue and async steps that could cause extra renders.

**Concepts.** E3, E8 (`RenderProbe`); G12.

**Files.** `src/features/realtime/ui/render-isolation.test.tsx` (new).

**Key code.**

```tsx
// src/features/realtime/ui/render-isolation.test.tsx
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { QueryClient } from '@tanstack/react-query';
import {
  createApiClient,
  queryKeys,
  writePeople,
  type Conversation,
  type Message,
} from '@/shared/api';
import { ConversationList, firstPage } from '@/features/conversations';
import { ConversationTimeline } from '@/features/timeline';
import { renderProbe } from '@/shared/ui';
import { installFakeLayout } from '@/test/fake-layout';
import { withQuery } from '@/test/render-with-query';
import { createDispatcher } from '../api/dispatch';
import { isOrgEvent, parseFrame } from '../model/events';
import { meWith } from '../api/fake-backend.test-data';

/**
 * TRD 8.7 for F5: one pushed event re-renders only the affected row and list item. The event goes through the real
 * parser and dispatcher (not a direct reducer call, as in the F4 test).
 */
const ORG = '0193a2c4-0000-7000-8000-00000000a001';
const A = '0193a2c4-0000-7000-8000-00000000c00a';
const B = '0193a2c4-0000-7000-8000-00000000c00b';
const ME = '00000000-0000-4000-8000-100000000004';
const peer = (c: string) => `00000000-0000-4000-8000-${c.slice(-12)}`;
const messageOf = (c: string, seq: number): Message => ({
  id: `${c.slice(0, 24)}${seq.toString(16).padStart(12, '0')}`,
  seq,
  version: 1,
  kind: 'USER',
  senderId: peer(c),
  clientMessageId: null,
  text: `text ${String(seq)}`,
  createdAt: `2026-12-08T09:${String(seq).padStart(2, '0')}:00Z`,
  editedAt: null,
  deletedAt: null,
  system: null,
});
const page = (c: string) => ({
  items: Array.from({ length: 20 }, (_, i) => messageOf(c, 20 - i)),
  people: [],
  hasMore: false,
});
const serve = (request: Request) =>
  Promise.resolve(Response.json(page(request.url.includes(`/${A}/`) ? A : B)));

function seed(client: QueryClient) {
  const items = [A, B].map((id): Conversation => ({
    id,
    kind: 'DIRECT',
    name: null,
    createdAt: '2026-01-01T00:00:00Z',
    memberCount: 2,
    creatorId: null,
    otherUserId: peer(id),
    otherUser: null,
    lastMessage: null,
    lastMessageAt: null,
    lastSeq: 20,
    lastReadSeq: 20,
    unreadCount: 0,
  }));
  client.setQueryData(queryKeys.me(), meWith(ORG));
  client.setQueryData(
    queryKeys.conversations(ORG),
    firstPage({ items, nextCursor: null }, Date.now()),
  );
  writePeople(
    client,
    ORG,
    [A, B].map((id) => ({
      userId: peer(id),
      username: `p${id.slice(-1)}`,
      nickname: null,
      status: 'ACTIVE',
    })),
  );
}
const frame = (type: string, conversationId: string, data: Record<string, unknown>) => {
  const parsed = parseFrame(
    JSON.stringify({
      type,
      eventId: crypto.randomUUID(),
      orgId: ORG,
      occurredAt: '2026-12-08T10:00:00Z',
      data: { conversationId, ...data },
    }),
  );
  if (parsed.kind !== 'event' || !isOrgEvent(parsed.event)) throw new Error('fixture');
  return parsed.event;
};

afterEach(() => {
  renderProbe.take();
});

async function setup(open: string) {
  installFakeLayout();
  const { queryClient, wrapper } = withQuery(serve);
  seed(queryClient);
  render(
    <MemoryRouter initialEntries={[`/o/${ORG}/c/${open}`]}>
      <ConversationList orgId={ORG} meId={ME} />
      <ConversationTimeline
        orgId={ORG}
        conversationId={open}
        meId={ME}
        timeZone="UTC"
        label="Messages"
        jumpSeq={null}
        unreadAfterSeq={null}
        onLatest={vi.fn()}
        onReadableChange={vi.fn()}
        onSendAction={vi.fn()}
      />
    </MemoryRouter>,
    { wrapper },
  );
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  const dispatch = createDispatcher({
    api: createApiClient({ baseUrl: '/', fetch: serve }),
    client: queryClient,
    leaveOrganization: vi.fn(),
    leaveConversation: vi.fn(),
    onError: (error: unknown) => {
      throw error;
    },
  });
  renderProbe.take(); // forget the first renders
  return { queryClient, dispatch };
}

it('TRD 8.7: message.created in A (B is open) re-renders only A’s list item', async () => {
  const { dispatch } = await setup(B);
  const m = messageOf(A, 21);
  dispatch(
    frame('message.created', A, {
      message: { ...m, clientMessageId: undefined, system: undefined },
    }),
  );
  await screen.findByText('1 unread message'); // A's badge: the event has been rendered
  expect(renderProbe.take()).toEqual([`conversation:${A}`]);
});

it('TRD 8.7: message.updated in the open conversation re-renders only that row', async () => {
  const { dispatch } = await setup(A);
  const m = messageOf(A, 20);
  dispatch(
    frame('message.updated', A, {
      message: {
        id: m.id,
        seq: 20,
        version: 2,
        text: 'changed text',
        editedAt: '2026-12-08T10:00:00Z',
      },
    }),
  );
  await screen.findByText('changed text');
  expect(renderProbe.take()).toEqual([`message:${m.id}`]);
});

it('TRD 8.7: conversation.read re-renders only that list item', async () => {
  const { dispatch, queryClient } = await setup(B);
  queryClient.setQueryData(
    queryKeys.conversations(ORG),
    (s: ReturnType<typeof firstPage> | undefined) =>
      s === undefined
        ? s
        : {
            ...s,
            items: s.items.map((c) => (c.id === A ? { ...c, lastReadSeq: 15, unreadCount: 5 } : c)),
          },
  );
  await screen.findByText('5 unread messages');
  renderProbe.take();
  dispatch(frame('conversation.read', A, { lastReadSeq: 20 }));
  await waitFor(() => {
    expect(screen.queryByText('5 unread messages')).toBeNull();
  });
  expect(renderProbe.take()).toEqual([`conversation:${A}`]);
});
```

**Tests.** `TRD 8.7: message.created in A (B is open) re-renders only A's list item`; `TRD 8.7: message.updated in the
open conversation re-renders only that row`; `TRD 8.7: conversation.read re-renders only that list item`.

**How to check it yourself.** `npm test -- render-isolation`. Then, in the browser: React DevTools › Profiler, record
while Mehmet sends to Ines; the flame graph of Ines's commit shows one `ConversationListItem` and one `MessageRow`.

**Common mistakes.** Taking the render counts before the change reached the DOM (wait for a visible result first, then
`renderProbe.take()`); a wrapper without `RealtimeContext` (Step 9.2).

**Review checklist.** Each test waits for a DOM change, then reads the counts once.

### PR 13 — Integration test and milestone close (`mf5/pr13`)

#### Step 13.1 — Integration: Mehmet sends, Ines sees it live

**Why.** The mocked tests prove our side of the protocol; this test proves it matches the real backend (milestone 13),
the real Keycloak and BC-02 (the allowed origin), with two people in two browser contexts (D12).

**Concepts.** D12, G1, G2; CHT-05, NFR-02 (client part).

**Files.** `e2e-integration/realtime.spec.ts` (new); `README.md` (one line: each run adds one message to the seeded
Mehmet–Ines DM, like F4's test).

**Key code.**

```ts
// e2e-integration/realtime.spec.ts
import { randomUUID } from 'node:crypto';
import { test, expect } from '../e2e/support/fixtures';
import { orgIdBySlug } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

/**
 * CHT-05 and NFR-02 (client part) against the local stack: two browser contexts, real Keycloak, real backend
 * (milestone 13) and BC-02 (allowed origin http://127.0.0.1:3000). Restarts nothing. Each run adds one message to the
 * seeded Mehmet–Ines DM, like the F4 test.
 */
test('CHT-05 (integration): Mehmet sends; Ines sees it live in under 1 s without a reload', async ({
  browser,
  request,
  t,
  guardPage,
  expectNoA11yViolations,
}) => {
  const orgId = await orgIdBySlug(request, 'mehmet@acme.test', 'acme-design');
  const mehmet = await (await browser.newContext()).newPage();
  const ines = await (await browser.newContext()).newPage();
  await guardPage(mehmet);
  await guardPage(ines);
  await signInOnKeycloak(mehmet, t, 'mehmet@acme.test');
  await signInOnKeycloak(ines, t, 'ines@acme.test');

  // Mehmet opens the seeded DM from the member list (200: it exists).
  await mehmet.goto(`/o/${orgId}/members`);
  await mehmet.getByRole('button', { name: t('members.messageTo', { name: '@ines' }) }).click();
  await expect(mehmet).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const path = new URL(mehmet.url()).pathname;

  // Ines opens the same DM and waits until her socket is ready.
  const tickets: string[] = [];
  ines.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/v1/realtime/tickets')
      tickets.push(r.url());
  });
  const socket = ines.waitForEvent(
    'websocket',
    (ws) => new URL(ws.url()).pathname === '/v1/realtime',
  );
  await ines.goto(path);
  const ws = await socket;
  await ws.waitForEvent('framereceived', (frame) =>
    String(frame.payload).includes('"session.ready"'),
  );
  await expect(ines.getByTestId('timeline')).toBeVisible();

  // Mehmet sends a unique message.
  const text = `Live check ${randomUUID().slice(0, 8)}`;
  const created = mehmet.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/messages') && r.status() === 201,
  );
  await mehmet.getByRole('textbox', { name: t('composer.label', { name: '@ines' }) }).click();
  await mehmet.keyboard.type(text);
  await mehmet.keyboard.press('Enter');
  await created;
  const sentAt = Date.now();

  await expect(ines.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1, {
    timeout: 1_000,
  });
  expect(Date.now() - sentAt).toBeLessThan(1_000);
  expect(tickets).toHaveLength(1); // one connection, no reload
  await expect(mehmet.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1); // echo deduped
  await expect(ines.getByTestId('connection-status')).toBeEmpty();
  await expectNoA11yViolations(ines);
});
```

**Tests.** `CHT-05 (integration): Mehmet sends; Ines sees it live in under 1 s without a reload`.

**How to check it yourself.** With the stack running and seeded (`make up`, `make run`, `make seed`):
`npm run test:integration -- realtime`. While it runs, `make watch USER=ines` in `../lalo-backend` prints the same
`message.created` that the test waits for. If the socket fails with 1006 at once, check BC-02:
`grep -A2 realtime ../lalo-backend/src/main/resources/application-local.yaml` must list `http://127.0.0.1:3000`.

**Common mistakes.** Running against `npm run dev` on another port (the origin must be `http://127.0.0.1:3000`);
restarting the backend inside the test (the guide: the integration test restarts nothing).

**Review checklist.** No secrets or tickets in test output; the message text is unique per run.

#### Step 13.2 — Close the milestone

**Why.** The milestone is done when every row of section 7 passes, the TRD and the changelog reflect the answers, and
the guide says so.

**Files.** `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` ("At a glance": F5 **Done**; the F5 section: a
"Decisions" paragraph and the agent prompt link, as F4 has), `docs/TRD.md` 1.3 (status line for milestone 13 and F5),
this plan (status line, section 9).

**Key code.** No code.

**Tests.** `npm run verify`; `npm run test:integration`.

**How to check it yourself.** Section 7, row by row.

**Common mistakes.** Marking the milestone done with a `fixme` test left.

**Review checklist.** Status lines match the result.

---

## 7. Deliverable → test

Commands: unit and contract `npm test -- <name>`; mocked e2e `npm run build && npx playwright test <spec>
--project=chromium`; integration `npm run test:integration -- realtime`.

| Deliverable | File | Test name (start) |
| --- | --- | --- |
| State machine: every close code | `src/features/realtime/transport/realtime-client.test.ts` | `close <code> → waits …`, `TRD 7.8.3: 4001 stops for good…`, `ID-12: session.revoked…` |
| 1012 is not a failure; `server.shutdown` delay | same | `FQA-07: 1012 after server.shutdown…`, `Q11: after server.shutdown, a 1006…` |
| Backoff bounds | same; `shared/lib/backoff.test.ts` | `TRD 7.8.3: failures in a row grow the backoff ceiling to 30 s…`; `backoffDelay` tests |
| `attempt` resets after 60 s live | `realtime-client.test.ts` | `TRD 7.8.2: attempt resets after 60 s live` |
| Ticket rate limit honored | same | `TRD 7.8.3: 429 waits Retry-After, never less`, `… 503 waits max(Retry-After, backoff)` |
| No ticket while offline | same | `TRD 7.8.3: no ticket while offline; online asks at once`, `TRD 7.8.4: going offline closes…` |
| Never reuse a ticket | same | every `close <code>` row (`new Set(tickets).size`) |
| `session.ready` timeout | same | `TRD 7.8.2: no session.ready within 10 s…` |
| Sleep detection, visibility, freeze | same | `TRD 7.8.4: a timer more than 30 s late…`, `… visible again after more than 60 s hidden…`, `Q10: resume…` |
| Snapshot identity (useSyncExternalStore) | same | `TRD 7.8.2: the snapshot keeps its identity…` |
| UI status and banner rules | `model/connection-state.test.ts`, `ui/ConnectionBanner.test.tsx` | `statusOf …`, `bannerOf …`, `Q8: …`, `TRD 7.8.3: 4003 says why…` |
| Parse, validate, `toSeq` | `model/events.test.ts` | `TRD 7.8.5: …`, `FE-ADR-010: an unsafe seq drops the frame…` |
| Contract: Ajv and zod/mini agree | `model/events.contract.test.ts` | `every schema file has…`, `valid for both: …`, `invalid for both: …`, `known difference: …` |
| Dedupe (LRU 2,000), hold and replay | `model/event-id-lru.test.ts`, `model/intake.test.ts` | `FQA-08: …`, `TRD 7.8.5: holds events…`, `Q22: too many held events…` |
| One queue per conversation | `model/serial.test.ts` | `FQA-08: tasks of one key run in order…` |
| Dispatch to the F4 reducers | `api/dispatch.test.ts` | `CHT-05: …`, `CHT-09: seq 41 then 44 → one gap fill…`, `FQA-08: a late create preserves…`, `GRP-11: REST restores…`, `FQA-08: inactive list…`, `CHT-11: …`, `ID-11: …`, `Q6: …`, `TRD 7.8.6: …`, `Q1: …` |
| An event during the first page load | `timeline/api/live.test.ts` | `FQA-08: a message that arrives while the first page loads…` |
| Reconciliation on every `session.ready` | `api/reconcile.test.ts`; `timeline/model/timeline-window.test.ts` | `CHT-09: page 1 of the list again…`, `TRD 7.8.5 step 2…`, `Q5: …`, `TRD 7.8.5 step 5…`, `FQA-08: initial history…`, `Q22: reports a failed…`; `refreshRange …` |
| Fallback polling after 30 s | `api/polling.test.ts`; `e2e/realtime/connection.spec.ts` | `TRD 7.8.5: after 30 s without a live connection…`, `Q17: …`; `TRD 7.8.5: without a live connection for 30 s…` |
| RealtimeProvider starts after `/v1/me`, stops on sign-out | `app/realtime/realtime-handle.test.ts`; `connection.spec.ts` | `Q14: …`, `TRD 7.2.5: stop() before the chunk arrives…`; `ID-12: close 4001…`, `ID-04: real time waits for the profile…` |
| E2E FQA-07: 1012 with `server.shutdown` (TRD 9.5) | `e2e/realtime/connection.spec.ts` | `FQA-07: reconnects after 1012 with a fresh ticket, reconciles in time, and shows no duplicate` |
| E2E duplicate event → one row | `e2e/realtime/events.spec.ts` | `FQA-08: the same event twice, and my own echo, show one row each` |
| E2E updated before created → newest version | same | `FQA-08: message.updated before message.created ends with the newest version`, `FQA-08: a late create keeps the deleted label…`, `FQA-08: session.ready repairs…` |
| E2E gap → one fill request, in order | same | `CHT-09: a gap (121, then 124) triggers one gap-fill request…` |
| E2E `conversation.read` from another device | same | `CHT-11: conversation.read from another device clears the badge…` |
| E2E `membership.removed` leaves the org | same | `ID-11: membership.removed leaves the organization…` |
| E2E close 4001 → "Your session ended" | `connection.spec.ts` | `ID-12: close 4001 ends the session…` |
| E2E 429 on tickets waits `Retry-After` (`page.clock`) | same | `TRD 7.8.3: a 429 on the ticket waits Retry-After, never less` |
| E2E 4003 banner, offline, sleep | same | `TRD 7.8.3: 4003 shows…`, `TRD 7.8.3: no ticket while offline…`, `TRD 7.8.4: after the laptop slept…` |
| FQA-06 within 100 ms | `events.spec.ts` | `FQA-06: a pushed message is in the DOM within 100 ms of the frame` |
| Live region (polite) | `events.spec.ts` | `Q9: the polite live region says who wrote a new message` |
| Re-render test | `src/features/realtime/ui/render-isolation.test.tsx` | `TRD 8.7: message.created in A…`, `… message.updated…`, `… conversation.read…` |
| Integration: two contexts, live in under 1 s | `e2e-integration/realtime.spec.ts` | `CHT-05 (integration): Mehmet sends; Ines sees it live in under 1 s without a reload` |
| Accessibility of every new state | `connection.spec.ts`, `events.spec.ts` | `expectNoA11yViolations` in the 1012, 4003, offline, polling and ID-11 tests |

---

## 8. Open questions

Please answer each question under it (**Answer:** A, B, … or your own text). "OK" is enough for Q22 and Q23 when you
agree with every line. Labels: **TRD unclear** (silent or two readings), **Backend differs** (the m13 plan or backend
TRD says something else than our TRD), **Contract** (the AsyncAPI or JSON Schemas), **Suggestion** (a design the TRD does
not have), **Scope**, **Process**. The code in section 6 implements option **A** of each question.

### Q1 — Group events in F5 (Scope, Backend differs)

TRD 7.8.6 lists `conversation.joined/left/updated` and SYSTEM `message.created` as "F6, backend 15". Backend milestone 15
is done, so these frames arrive **now**, and the conversation list already holds groups (F4 Q1; the sidebar shows them
from F6). The backend also says frames of a change committed before a removal can arrive after `conversation.left`.

- **A (recommended):** F5 parses all twelve types and applies them with generic actions: message events work for both
  kinds (SYSTEM rows show F4's neutral line "The group changed."); `conversation.created` (both kinds) and `joined`
  load the conversation (`GET /conversations/{id}`) when the shown list lacks it; `updated` reloads it when listed;
  `left` removes it (detail, timeline, list item), leaves its page if open with "You are no longer in this
  conversation.", and drops its later frames. F6 adds the group screens and the copy (FQ-10).
- **B:** parse group frames but ignore them until F6; groups change only through reconciliation and polling.
- **C:** build the F6 behavior now (member lists, system message texts).

Effect: A — as written (`dispatch.ts`, `leaveConversation`, `conversations.left`). B — remove the three group cases and
`conversation.left` from `dispatch.ts`, `leaveConversation` stays unused; the Q1 dispatcher test goes. C — F6 work moves
here (+ 500 lines, waits for FQ-10).

**Answer:** A

Applied: TRD 7.8.6, 7.9, steps 7.1, 9.1.

### Q2 — A change for a message the window does not have (TRD unclear)

TRD 7.6 changes a row "only when `version` is higher", but says nothing when the row is missing. The guide asks for "a
`message.updated` before `message.created` ends with the newest version". With F4's reducers alone, the edit is ignored
and the late create shows the **old** text.

- **A (recommended):** for a window at the live end and on screen, a change above the window's last `seq` (or inside its
  range but missing) is a gap signal: load up to and including that `seq` over REST (`afterSeq = min(last, seq − 1)`,
  `beforeSeq = seq + 1`), which returns the current version; the late create then fails the version gate. Older than the
  window, or away from the live end: ignore.
- **B:** keep unknown changes in memory per conversation (at most 100, 60 s) and apply them when the create arrives.
- **C:** ignore them; the newest version appears after the next reconciliation (the deliverable test changes).

Effect: A — as written (`applyLivePatch`). B — a pending-patch map in `timeline/model` (+ 60 lines and tests), no
request. C — `applyLivePatch` only calls `applyMessagePatch`; the e2e and dispatcher tests for Q2 expect the old text
until a reconnect.

**Answer:** A

Applied: TRD 7.8.6, steps 6.1.

### Q3 — A gap of more than 5 pages during reconciliation (TRD unclear)

TRD 7.8.5 step 4: "gap fill … (at most 5 pages, else reset to the newest page)". TRD 7.6, after F4 Q5: "More than 5
pages, or a failed fill → keep the reader's window, set `hasNewer = true` and show 'Jump to latest'".

- **A (recommended):** follow 7.6 everywhere: keep the reader's place and offer "Jump to latest". Fix 7.8.5's wording.
- **B:** after a reconnect only, reset to the newest page (pending items kept), as 7.8.5 says; a reader who scrolled up
  loses the place.

Effect: A — as written (`reconcileTimeline` calls `fillThenInsert`). B — `reconcileTimeline` calls `refreshNewest`-like
reset when the fill says `tooLarge` (+ 15 lines and a test).

**Answer:** A

Applied: TRD 7.8.5, steps 6.1.

### Q4 — "Refetch the visible range" (TRD unclear)

TRD 7.8.5 step 4 and backend TRD 8.4 ask to refresh the visible history after a reconnect, because edits and deletes keep
their `seq`. Only the Timeline component knows which rows are on screen; the reconciliation runs outside React.

- **A (recommended):** the Timeline reports the first and last confirmed `seq` it renders (with overscan, < 80 rows) to a
  small registry in `timeline/model/visible-range.ts`; the reconciliation refetches that range with one request
  (`limit` 100) for every timeline on screen, at the live end or not. Outside the window nothing is inserted.
- **B:** refetch the whole window (up to 600 messages = up to 6 requests of 100) per timeline on screen; no registry.
- **C:** refetch only the newest page; edits further up stay stale until the next open.

Effect: A — as written. B — `reconcileTimeline` pages through `messages[0].seq … last` (no `visible-range.ts`, no
`onRangeChange`). C — one `GET ?limit=50` merge (simplest; misses scrolled-up edits).

**Answer:** A

Applied: TRD 7.8.5, steps 6.1, 10.2.

### Q5 — Organizations on `session.ready` (Suggestion, TRD unclear)

TRD 7.8.5 step 2: "For an organization that is gone: membership loss (7.9)". `organizationIds` is a snapshot at
admission; a join while connected has no event (m13 Q4), and the cached `GET /v1/me` may be older or newer than it.

- **A (recommended):** when the lists differ, refetch `GET /v1/me` first; leave only the organizations that REST no longer
  lists; a new organization refreshes `me` and `orgs` (the same refetch).
- **B:** leave at once, as the TRD says (a race can remove a fresh membership's data and show a wrong notice).

Effect: A — as written (`checkOrganizations`). B — no refetch; `leaveOrganization` for every missing ID.

**Answer:** A

Applied: TRD 7.8.5, steps 8.1.

### Q6 — `membership.removed`: reasons, repeats and late frames (Backend differs)

TRD 7.9 has one notice: "You are no longer a member of {org}." The backend sends `reason` = `left` (I left on another
device), `removed`, `accountDeleted` (from milestone 20) or `null`. A removal on this device (`POST …/leave` → 204) may
also be followed by the event.

- **A (recommended):** `left` → the F3 exit `LEFT` ("You left {org}."); every other reason → `NOT_A_MEMBER` ("You are
  no longer a member of {org}."). The dispatcher drops frames of organizations that are not in the cached `GET /v1/me`
  memberships, and after a removal drops that organization's frames until `GET /v1/me` has been read again (a later
  rejoin works). The exit itself ignores repeats while it runs (F2).
- **B:** always the TRD 7.9 text; no filter by memberships (a late frame can refetch a conversation, get 403 and show a
  second notice).

Effect: A — as written (`isMine`, `exitedAt`, `main.tsx` mapping). B — `leaveOrganization` always `NOT_A_MEMBER`; remove
`isMine` and the Q6 test.

**Answer:** A

Applied: TRD 7.8.6, steps 7.1.

### Q7 — Phases of the connection and statuses of the UI (TRD unclear)

TRD 7.1 lists six statuses (`idle`, `connecting`, `live`, `reconnecting`, `offline`, `stopped`); the 7.8.2 diagram has
`idle`, `ticket`, `connecting`, `awaitingReady`, `live`, `waiting`, `stopped`, while 7.8.4 needs `offline` and 7.8.5 a
state in which events are held.

- **A (recommended):** nine phases (`idle`, `ticket`, `connecting`, `awaitingReady`, `reconciling`, `live`, `waiting`,
  `offline`, `stopped`) and the six statuses as a pure mapping (`statusOf`, 4.2); update the 7.8.2 diagram and 7.1.
- **B:** only the six statuses as states (fewer names; the tests cannot tell a ticket request from an open socket).

Effect: A — as written. B — merge phases in `connection-state.ts` and the client (`ticket`, `connecting`,
`awaitingReady` → `connecting`; `reconciling` → `live`); tests assert statuses.

**Answer:** A

Applied: TRD 7.1, 7.8.2, steps 4.1, 4.2.

### Q8 — The connection banner (TRD unclear, Suggestion)

TRD 8.2: "a thin banner above the timeline (`role="status"`)"; the guide: "states and countdown"; TRD 7.8.3 gives the
4003 text. Not defined: where it shows when no conversation is open, when it appears, the texts, and how a countdown
avoids being read aloud every second.

- **A (recommended):** one strip above both panes of the organization shell (so the phone's list page shows it too);
  empty while live; "Connecting"/"Reconnecting" only after 3 s down (a deploy reconnects in 0–5 s), offline and 4003 at
  once; after 30 s the "unavailable … every 30 seconds" text; the `role="status"` wrapper is always in the page and its
  text changes only per state; the seconds are visual (`aria-hidden`); a "Try now" button while a timer runs. Texts in
  4.7.
- **B:** only above the timeline (TRD 8.2 as written): nothing on the organization home, members and settings pages, and
  nothing on the phone's list page.
- **C:** A without the 3 s grace (every reconnect flashes the banner).

Effect: A — as written (`AppShell` puts `connectionStatus` above both panes). B — `ConversationPage` renders
`RealtimeBanner` above `ConversationTimeline`; `AppShell` unchanged. C — `BANNER_GRACE_MS = 0`.

**Answer:** A

Applied: TRD 8.2, 8.7, steps 10.1.

### Q9 — The live region for new messages (TRD unclear)

TRD 7.8.6: "live region announces it when the conversation is not focused"; the guide: "a polite live region for
incoming messages in the open conversation". F4 (D-09) already says "New messages" when a new last row from someone else
arrives at the live end. Unclear: what "not focused" means, and what to say.

- **A (recommended):** keep F4's condition (the open conversation, a new last row from someone else, at the live end),
  whatever has keyboard focus, and say "New message from {name}" (TRD 8.11 name, no message text).
- **B:** A, plus the first 100 characters of the text ("@ines: Hello …").
- **C:** keep F4's "New messages".

Effect: A — as written (`Arrival` in `Timeline.tsx`, `timeline.newMessageFrom`). B — `Arrival` also takes the text (+ a
string with `{{text}}`; reading message text aloud is a product decision). C — no change to `Timeline.tsx`; drop the Q9
e2e test.

**Answer:** A

Applied: TRD 8.6, steps 10.2.

### Q10 — Liveness details (TRD unclear)

TRD 7.8.4 leaves four points open: what "treat `resume` like a wake-up" means; whether a long hide matters while waiting;
what a browser does with `heartbeatIntervalMs`; whether to use the Network Information API.

- **A (recommended):** `resume` after more than 30 s frozen = a wake-up (close, new ticket at once); visible after more
  than 60 s hidden while waiting = "Try now"; `heartbeatIntervalMs` is parsed and not used (pings are invisible); no
  Network Information API (Chromium only; `online` and the drift timer cover it).
- **B:** A, plus reconnect on `navigator.connection` `change` in Chromium while live.

Effect: A — as written. B — `LifecycleSignals` gets `connectionChange`, the client reconnects on it (+ 20 lines, a test;
other browsers ignore it).

**Answer:** A

Applied: TRD 7.8.4, steps 5.1, 5.2.

### Q11 — A close after `server.shutdown` that is not 1012 (Backend differs)

TRD 7.8.3 uses `reconnectAfterMs` only for 1012. The server always sends `server.shutdown` first, then flushes for at most
2 s and closes with 1012; a broken flush can end as 1006.

- **A (recommended):** after a `server.shutdown`, any close except 4001 and 4003 is treated as 1012: wait
  `reconnectAfterMs`, not a failure.
- **B:** only 1012 (the TRD as written); a 1006 after `server.shutdown` uses the backoff.

Effect: A — as written (`restart` in `#onClose`). B — `restart = code === 1012`; drop the Q11 unit test.

**Answer:** A

Applied: TRD 7.8.3, steps 4.2.

### Q12 — The smallest backoff (Backend differs)

TRD 7.8.3 and F0's `backoff.ts`: `random(0, min(30 s, 1 s × 2^attempt))`, at least 250 ms. Backend TRD 10.5: "jittered
exponential backoff from 1 s up to 30 s"; AsyncAPI: "1, 2, 4 seconds doubling up to 30".

- **A (recommended):** keep full jitter with a 250 ms floor (the ceilings are the backend's 1, 2, 4 … 30 s; only the
  spread below them differs).
- **B:** a 1 s floor (`minMs: 1_000`): fewer quick retries, slower recovery from a short blip.

Effect: A — none. B — `RECONNECT_BACKOFF.minMs = 1_000`; the expected delays in `realtime-client.test.ts` and
`backoff.test.ts` change.

**Answer:** A

Applied: TRD 7.8.3, steps 4.3.

### Q13 — Where real time sits in the module graph (Suggestion, TRD 6.2)

TRD 6.2 fixes the chat chain `composer → timeline → conversations → members → organizations` (F4 Q20) and does not
place `realtime`.

- **A (recommended):** `realtime → timeline → conversations → …`; `realtime` and `composer` never import each other;
  `timeline` and `conversations` export the event writers (one owner per cache entry); exits and session end come from
  `app/` as callbacks.
- **B:** the dispatcher lives in `app/` and imports the features; `features/realtime` keeps only the transport and the
  model.

Effect: A — as written; TRD 6.2 row updated. B — `dispatch.ts`, `reconcile.ts`, `polling.ts` move to `app/realtime/`;
`features/realtime` exports only the client and the schemas.

**Answer:** A

Applied: TRD 6.2, steps 7.1.

### Q14 — Load real time as a separate chunk (Suggestion)

The entry chunk is 154.6 KiB of 170 KiB.

- **A (recommended):** a tiny handle in the entry imports the feature on the first `start()`; measured: entry 155.7 KiB,
  `realtime` chunk 5.6 KiB.
- **B:** import it statically (simpler; the entry grows by about 6 KiB to about 161 KiB, leaving 9 KiB for F6–F9).

Effect: A — as written. B — `main.tsx` calls `createRealtime` directly; `realtime-handle.ts` keeps only the context.

**Answer:** A

Applied: TRD 6.1, steps 9.1.

### Q15 — Where the parser may differ from the JSON Schemas, and two backend requests (Contract)

See 4.6. Two schema rules conflict with the backend's own text: `system.type` is an enum of seven values, while REST's
`SystemEventResponse.type` says "Clients must accept new values"; the SYSTEM variant has `additionalProperties: false`,
while the AsyncAPI says "Ignore unknown … fields" and promises additive changes.

- **A (recommended):** the zod/mini parser follows "ignore unknown fields" and accepts any `system.type`; it does not
  repeat the "must not have this field" rules; it rejects unsafe integers. The contract test asserts each difference.
  **Backend request** (in section 11 of the TRD): accept any string for `system.type` in `message.created.json`, and
  remove `additionalProperties: false` from its SYSTEM variant.
- **B:** mirror the schemas exactly (`z.strictObject` for SYSTEM messages, the enum, refinements for the `not` rules).
  A new system type or field would then drop the frame until the app is updated.

Effect: A — as written; a BC row in TRD 11. B — `events.ts` + 15 lines; `knownDifferences` keeps only the unsafe `seq`.

**Answer:** A

Applied: TRD 7.8.6, 11, steps 1.1, 2.2.

### Q16 — Test-only dependencies (Process)

TRD 9.5 names Ajv. Ajv 8 (MIT) is needed for draft 2020-12; `ajv-formats` (MIT) checks `uuid` and `date-time`.
Transitive: MIT and BSD-3-Clause. Both are `devDependencies` and never reach the bundle (Step 2.1).

- **A (recommended):** add `ajv@8.20.0` and `ajv-formats@3.0.1`, exact versions.
- **B:** Ajv only, with `validateFormats: false` (Ajv then accepts any string as a UUID or a time).

Effect: A — as written. B — no `ajv-formats`; the invalid samples "eventId is not a UUID" and "occurredAt is not a
time" move to the known differences.

**Answer:** A

Applied: TRD 10.9, steps 2.1.

### Q17 — What fallback polling reloads (TRD unclear)

TRD 7.8.5: "poll the active conversation list and the open timeline's newest page every 30 s".

- **A (recommended):** every 30 s after 30 s down, refetch the conversation lists and timelines on screen (their query
  functions merge); nothing while offline; stop when live.
- **B:** A, plus `GET /v1/me` (notices a removal during a long outage; one more request per 30 s).

Effect: A — as written. B — `polling.ts` also refetches `queryKeys.me()`.

**Answer:** A

Applied: TRD 7.8.5, steps 8.2.

### Q18 — A fake real-time server for every e2e test (Process)

From PR 09 on, every signed-in page opens a socket.

- **A (recommended):** `FakeApi.install()` also installs `FakeRealtime` (tickets + `context.routeWebSocket`, automatic
  `session.ready` with the visible organizations). Older specs run with a live connection; those that count requests
  exactly may need small changes (Step 11.1, logged).
- **B:** opt-in per spec; all other specs run with failing tickets (banners, retries and polling in every old test).

Effect: A — as written. B — `FakeApi.install` without `realtime.install`; realtime specs call it themselves.

**Answer:** A

Applied: TRD 9.5, steps 11.1.

### Q19 — How to measure FQA-06 (TRD unclear)

The guide: "measured with `page.clock` and `performance.now()`". `page.clock` also fakes `performance`, and with a paused
clock nothing renders (TanStack Query notifies with `setTimeout(0)`).

- **A (recommended):** measure in the page with a test-side init script: a `message` listener on every WebSocket records
  `performance.now()` when the frame arrives, a `MutationObserver` records when its row appears; assert ≤ 100 ms. No clock
  is installed; no hook in the app.
- **B:** `page.clock.pauseAt`, send the frame, `runFor(100)`, assert the row: proves no timer longer than 100 ms is in the
  way, not a real latency.

Effect: A — as written. B — replace the init script with clock calls (shorter; weaker claim).

**Answer:** A

Applied: TRD 3, 9.5, steps 12.1.

### Q20 — What the integration test covers (Scope)

The guide: "two contexts, Mehmet sends, Ines sees it live in under 1 s; the integration test restarts nothing".

- **A (recommended):** Ines opens the seeded DM and waits for `session.ready`; Mehmet sends; the row appears on Ines's
  screen within 1 s of Mehmet's `201`; Ines asked for one ticket; Mehmet's own echo shows one row; axe on Ines's page.
  Each run adds one message to the seeded DM (like F4).
- **B:** A, plus ID-11 live (Owner removes Ines; her tab leaves Acme). This changes the seed roster: only on a disposable
  stack followed by `make reset` (backend TRD 14.9), so not in the default run.

Effect: A — as written. B — a second spec tagged `@disposable` that the default run skips.

**Answer:** A

Applied: TRD 9.5, steps 13.1.

### Q21 — Session end from real time (TRD unclear)

TRD 7.2.5 lists `4001` as a session end; ID-12 sends `session.revoked` before it.

- **A (recommended):** both call `auth.endSession('revoked')`, the F1 flow: stop real time, clear the cache, keep the
  draft for 10 minutes, show "Your session ended. Sign in again." The client stops itself too.
- **B:** a separate text for a disabled account ("Your account was disabled …"). The backend sends no reason, so the app
  cannot tell a disable from other revocations.

Effect: A — as written. B — a new `SessionEndReason` and screen text (+ F1 tests).

**Answer:** A

Applied: TRD 7.8.6, steps 9.1.

### Q22 — Small defaults (Suggestion; answer "OK" or change a line)

1. A `4xx` on the ticket other than 408 and 429 (401 after the client's refresh, 403, 409): retry after 60 s.
2. An invalid frame: `console.warn('Realtime frame dropped', { type })` (no content); when it names a conversation,
   mark that conversation's list and timeline stale (refetched if on screen; TRD 7.10).
3. At most 2,000 held events during a reconciliation; more → close and reconnect (the REST refresh is stuck).
4. A reconciliation step that fails (network): log it (`reportError(…, 'realtime')`), go live anyway; the failed queries
   keep their own error and retry behavior.
5. Real time starts even when the person has no organization (the backend keeps such sockets open).
6. The client always closes with 1000 and sends no reason.
7. The texts of 4.7 and "You are no longer in this conversation."; `realtime.retryIn` has no plural form ("Next try in
   1 s" reads fine).
8. `NotificationArea` gets an explicit `<Trans<ParseKeys>>` type argument against TS2590 (Step 10.1).
9. Contract values `'left'` carry `// rtl-check-ignore` because `npm run check:rtl` reads every string as a CSS class.

Effect: each line is one constant or one line of code in section 6.

**Answer:** OK

Applied: TRD 7.8, 8.2, steps 3.2, 4.2, 10.1.

### Q23 — Document drift (Process; answer "OK")

Doc fixes in Step 0.1: TRD 11 BC-02 is merged on backend `main` (`2c3946f`); the guide's F5 bullet "plus
`server.shutdown`, `session.revoked`, `membership.removed` from backend TRD 10.2" → all twelve schemas are in
`contracts/`; TRD 7.8.1 lists `membership.removed` among chat events while it is an organization event; TRD 7.8.6
`conversation.read` "(reads from my other devices only)" → "all my devices, the reading one too; maximum makes it
harmless"; TRD 9.5's example helper `openConversation(page, 'Ines')` → the real helpers; TRD 1.3 date; `AGENTS.md`: TanStack
Query 5.108 deprecates `fetchQuery` (use `queryClient.query()`), and `context.routeWebSocket` in the test rules; the
guide's gap example "41 then 44" → "N + 1, then N + 4" (the fake DM has 120 messages).

**Answer:** OK

Applied: TRD 1.3, 7.8, 9.5, 11, steps 0.1.

---

## 9. Reports

An agent implements F5 in one **unattended** run with the prompt [`prompts/milestone_f5.md`](prompts/milestone_f5.md):
six work packages ([section 5.1](#51-work-packages-for-one-agent)) on the branch `mf5/agent`, one commit each. Nobody
answers questions during the run. Where the plan, the TRD, the contracts, the code or a tool do not fit together, the
agent decides, records the decision in 9.2 with its effects on later steps, tests and documents, and carries those
effects through. The owner reads 9.1 first, then the decisions marked **review: high**.

A person who implements PR by PR adds one report per PR to 9.3 instead, and leaves 9.1 and 9.2 empty.

### 9.1 Milestone summary

**Status.** Done on `mf5/agent` (2026-12-21), not merged. WP7 resolved F5-R1 through F5-R5. The full gate passed in the working tree with 571 Vitest cases and 136 Chromium tests. All 16 integration tests passed on the local stack. See the [WP7 decisions](#d-23--wp7--step-81--behavior--review-high) and the last report in 9.3.

**Read first.** Fourteen of 28 decisions have high review priority. See [the decision log](#92-decision-log).

- D-23 waits for initial list and timeline requests before repairing either screen.
- D-24 preserves edits and deletions in the sidebar when creates arrive late.
- D-25 extends D-15 to admissions missed during an outage.
- D-26 preserves the next full list refresh after partial cache writes.
- D-27 reports failed requests after finishing independent repairs.
- D-17 routes history access errors through existing cache hooks. A missed removal now clears the conversation on reconnect.
- D-15 uses group membership sequence numbers and REST to recognize a valid rejoin.
- D-19 discards browser exceptions that might contain the socket address and retries safely.
- D-02 keeps the server’s ticket deadline through manual retries and browser wake-ups.
- D-13 paces integration sign-ins to respect the backend ticket quota. The full run took 3.4 minutes.
- D-14 requires both the matching push and the DOM row in the two-browser delivery test.
- D-21 adds a direct check for profile gating and sign-out.
- D-04 checks exactly one start during a repeated development mount.
- D-01 leaves the owner’s local editor settings untouched.

**Answers.** Q1–Q21 A and Q22–Q23 OK. No assumptions or answer deviations.

**Open items.** The previous local settings issue (D-01) was absent at the start of WP7. No settings changes are part of this package.

**Deliverable → test.** Rows follow section 7 in order. The file names and test titles are in that table. No skipped or fixme cases.

| Row | Deliverable | Result |
| --- | --- | --- |
| 1 | State machine: every close code | Pass |
| 2 | 1012 is not a failure; `server.shutdown` delay | Pass |
| 3 | Backoff bounds | Pass |
| 4 | `attempt` resets after 60 s live | Pass |
| 5 | Ticket rate limit honored | Pass |
| 6 | No ticket while offline | Pass |
| 7 | Never reuse a ticket | Pass |
| 8 | `session.ready` timeout | Pass |
| 9 | Sleep detection, visibility, freeze | Pass |
| 10 | Snapshot identity (useSyncExternalStore) | Pass |
| 11 | UI status and banner rules | Pass |
| 12 | Parse, validate, `toSeq` | Pass |
| 13 | Contract: Ajv and zod/mini agree | Pass |
| 14 | Dedupe (LRU 2,000), hold and replay | Pass |
| 15 | One queue per conversation | Pass |
| 16 | Dispatch to the F4 reducers | Pass |
| 17 | An event during the first page load | Pass |
| 18 | Reconciliation on every `session.ready` | Pass |
| 19 | Fallback polling after 30 s | Pass |
| 20 | RealtimeProvider starts after `/v1/me`, stops on sign-out | Pass |
| 21 | E2E FQA-07: 1012 with `server.shutdown` (TRD 9.5) | Pass |
| 22 | E2E duplicate event → one row | Pass |
| 23 | E2E updated before created → newest version | Pass |
| 24 | E2E gap → one fill request, in order | Pass |
| 25 | E2E `conversation.read` from another device | Pass |
| 26 | E2E `membership.removed` leaves the org | Pass |
| 27 | E2E close 4001 → "Your session ended" | Pass |
| 28 | E2E 429 on tickets waits `Retry-After` (`page.clock`) | Pass |
| 29 | E2E 4003 banner, offline, sleep | Pass |
| 30 | FQA-06 within 100 ms | Pass |
| 31 | Live region (polite) | Pass |
| 32 | Re-render test | Pass |
| 33 | Integration: two contexts, live in under 1 s | Pass |
| 34 | Accessibility of every new state | Pass |

**Documents.** TRD 0.6.1 and its changelog record all answers. The guide and TRD 1.3 mark F5 done. AGENTS.md covers the import chain, query API and socket mock. README describes live updates, integration pacing and test data.

**WP7 integration.** The five Lalo services were already running. BC-02 was present. Started the backend with `make run`, checked the expected 401 and ran `make seed`. All 16 tests passed in 3.4 minutes, including the live two-browser check. The suite exercised registration and invitations and added two messages to the seeded DM. Stopped the backend by PID and confirmed port 8080 closed. Left existing containers running.

**WP6 integration.** Keycloak, Mailpit, OpenSearch, Postgres and Valkey were already running. BC-02 was present. Only the backend was missing. Started it with `make run`, checked the expected 401 and ran `make seed`. The first `npm run test:integration` passed the live test but hit the ticket quota in four other cases. After D-13 and D-14 all 16 passed. Both runs added two DM messages each and exercised the existing registration and invitation flows. Stopped only the backend process started here. Verified the port closed and all five original containers stayed up. The later socket exception and lifecycle checks ran against fakes.

**Commits.**

- `9e770ef` F5 WP1: Foundations: answers, ports, fakes, schemas, contract, intake
- `5c2c85c` F5 WP2: Connection state machine, tickets, liveness, browser ports
- `c02a00c` F5 WP3: Cache writers, dispatcher, reconciliation, polling
- `74e8d59` F5 WP4: App wiring, banner, announcements
- `d92968c` F5 WP5: e2e fake server, specs, render isolation
- `450c9db` F5 WP6 contains integration coverage and fixes from independent review.
- F5 WP7 covers all five pre-merge findings (report at the end of 9.3).

**WP6 verification.** 564 Vitest cases and 134 Chromium tests passed. The full gate used the D-01 copy.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '3.0'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.2'   │
│ 2       │ 'lint'        │ 'passed' │ '10.0'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '12.3'  │
│ 7       │ 'build'       │ 'passed' │ '0.9'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '28.9'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Backend requests.** Both are schema changes for `message.created.json` (TRD 11, Q15).

- BC-13 — accept any string as `system.type`.
- BC-14 — remove `additionalProperties: false` on SYSTEM messages.

**Follow-ups.** F6 can use the group events for its screens. F7 should keep version checks and sender-only announcements for new message types. F10 can use the requirement IDs in section 7 for traceability and repeat latency and render checks on target hardware.

### 9.2 Decision log

One entry per decision, added while the work happens (not at the end), above the marker at the end of this section.
Small fixes that keep the planned behavior and the planned names (a compile error in the plan's code, a missing import,
a lint fix, a selector that needed `exact: true`) are not decisions; the WP report lists them in one line each.

Kinds:

| Kind | When |
| --- | --- |
| `interface` | A name, type, export, file path, query key, timing constant or `en.json` key that other steps use differs from the plan. |
| `behavior` | Something the person sees, or the network or the socket receives, differs from the plan's key code. |
| `test` | A test that the plan names gets another expectation, another file or another name, or an existing test changes. |
| `design change` | The code no longer matches the TRD (0.6.0 after Step 0.1), so the TRD and its changelog change in the same commit. |
| `answer deviation` | A recorded answer of section 8 cannot work as written; the closest behavior was built. |
| `assumed answer` | A question of section 8 had no answer when the run started; the agent applied option A. |
| `deferred` | A part is left unfinished (a `fixme` test, a missing step or an unchecked deliverable). |
| `environment` | A tool, the baseline, the local stack or the machine forced a choice. |

**review: high** for `design change`, `answer deviation`, `assumed answer`, `deferred`, anything that touches the security rules (HTML
sink, logs, storage, tokens, tickets), and any `behavior` or `test` entry that changes what a section 7 test checks.
Otherwise **review: normal**.

```markdown
#### D-<nn> · WP<n> · Step <x.y> · <kind> · review: high | normal

- **Context.** What did not fit, and where (plan step, TRD section, contract file, file, tool output).
- **Options.** At least two; one of them is the plan's text when the plan had one.
- **Choice and reason.** The option taken, and the rule of the decision order (prompt section 3) that decided it.
- **Downstream.** Every later step, test, document and earlier commit the choice touches, found by searching the plan
  and the code for the changed names; for each one, what changes.
- **Accounted for.** Where each downstream item was handled (file, test, TRD row, WP), or "open" with the reason and an
  item in 9.1.
- **Undo.** How the owner reverts it: which commit, file or TRD row.
```

#### D-01 · WP1 · Step 0.1 · environment · review: high

- **Context.** The owner has an edit in `.vscode/settings.json`. Baseline verify:fast failed only at format before reaching types.
- **Options.** Change settings or verify a copy with the committed settings.
- **Choice and reason.** Use a separate copy for all six gates. The owner’s edit must stay untouched.
- **Downstream.** No source or test depends on the settings. Direct verification in the working tree still stops at formatting.
- **Accounted for.** Done for branch verification using the copy. The local settings file still needs formatting for a direct run.
- **Undo.** After saving the editor change in Prettier format, run npm run verify directly.

#### D-02 · WP2 · Step 4.2 · behavior · review: high

- **Context.** Manual retry, visibility and network events bypassed the server’s Retry-After timer.
- **Options.** Keep the timer alone or check the deadline before every request.
- **Choice and reason.** TRD 7.8.3 requires waiting at least that long. Keep a deadline in the client, including across offline transitions.
- **Downstream.** All reconnect paths share #connect. The banner retry action can skip only local backoff. The section 7 rate limit test still applies.
- **Accounted for.** Done in realtime-client.ts and realtime-client.test.ts. No change to the handle or the 429 browser spec.
- **Undo.** Remove the deadline and its regression test from WP2.

#### D-03 · WP3 · Step 7.1 · behavior · review: normal

- **Context.** A queued event can start after membership.removed or resume after a conversation exit.
- **Options.** Check only on arrival or also at dispatch and after fetching details.
- **Choice and reason.** Check again to prevent stale writes after an exit, as required by Q6 and TRD 7.9.
- **Downstream.** The same queue handles messages and conversation refreshes. The app exit and section 7 removal tests keep their existing behavior.
- **Accounted for.** Done in dispatch.ts and dispatch.test.ts.
- **Undo.** Remove the extra guards and the queued removal test from WP3.

#### D-04 · WP4 · Step 9.1 · test · review: high

- **Context.** The planned StrictMode test says once but accepted multiple starts during one load.
- **Options.** Rely on idempotence or subscribe to the pending load once.
- **Choice and reason.** Share one completion and assert one start, matching Q14.
- **Downstream.** Only the handle and its test change. Provider and stop-before-load semantics stay the same.
- **Accounted for.** Done in realtime-handle.ts and realtime-handle.test.ts.
- **Undo.** Restore the step 9.1 load callbacks and assertion.

#### D-05 · WP4 · Step 9.2 · test · review: normal

- **Context.** AppProviders now requires a real-time handle.
- **Options.** Supply an inert handle as planned or allow tests to start a client.
- **Choice and reason.** Use inertRealtime so components never connect.
- **Downstream.** SignedInGate.test.tsx and withQuery callers receive the new context. Assertions stay unchanged.
- **Accounted for.** Done in SignedInGate.test.tsx and render-with-query.tsx.
- **Undo.** Remove the test providers only when reverting the context requirement.

#### D-06 · WP4 · Step 10.2 · behavior · review: normal

- **Context.** The example interpolates a nickname into an English sentence without isolation.
- **Options.** Plain interpolation or Trans with bdi.
- **Choice and reason.** Follow the direction rule in AGENTS.md. Isolate the sender and keep the sentence unchanged.
- **Downstream.** The translation fixture strips tags. The Q9 browser test can also check RTL isolation.
- **Accounted for.** Done in Timeline.tsx and en.json. Direction assertion done in WP5 (e2e/realtime/events.spec.ts).
- **Undo.** Restore the step 10.2 interpolation and catalog value.

#### D-07 · WP4 · Step 11.1 · interface · review: normal

- **Context.** Before the fake server, signed-in Chromium tests reported unexpected console errors from unhandled ticket requests.
- **Options.** Commit WP4 with failing browser tests or move 11.1 forward.
- **Choice and reason.** Install the planned fake alongside the provider so no test relies on a backend and the console guard remains strict.
- **Downstream.** WP4 now includes step 11.1. WP5 builds specs on the same fake. No production code, existing assertions or section 7 test changes.
- **Accounted for.** Done in e2e/support, with the old suite run before adding the new specs.
- **Undo.** Move the five support files back to WP5.

#### D-08 · WP4 · Step 11.1 · test · review: normal

- **Context.** ORG-02 now finds both notification and connection status regions.
- **Options.** Select the first region or require a notification inside the region.
- **Choice and reason.** Require a notification to avoid depending on DOM order. Keep the same role and expected text.
- **Downstream.** Only e2e/orgs/settings.spec.ts on the organization screen. Exit screens have one status and the new removal test already filters by text.
- **Accounted for.** Done in e2e/orgs/settings.spec.ts.
- **Undo.** Restore the single status selector after removing the connection region.

#### D-09 · WP4 · Step 11.1 · test · review: normal

- **Context.** ORG-08 now finds both notification and connection status regions.
- **Options.** Select the first region or require a notification inside the region.
- **Choice and reason.** Require a notification to avoid depending on DOM order. Keep the same role and expected text.
- **Downstream.** Only e2e/members/roles.spec.ts on the organization screen. Exit screens have one status and the new removal test already filters by text.
- **Accounted for.** Done in e2e/members/roles.spec.ts.
- **Undo.** Restore the single status selector after removing the connection region.

#### D-10 · WP4 · Step 11.1 · test · review: normal

- **Context.** ID-11 fastForward now wakes the socket and reconciliation can leave the organization before the switcher click.
- **Options.** Accept a different exit or remove the membership after switching away.
- **Choice and reason.** Move removal to immediately before going back. The test still exercises the stale query 403 and all original checks.
- **Downstream.** Only the query test in access-loss.spec.ts. WP5 tests push removal separately.
- **Accounted for.** Done in e2e/orgs/access-loss.spec.ts.
- **Undo.** Restore the original removal timing.

#### D-11 · WP5 · Step 12.1 · test · review: normal

- **Context.** FQA-06 returned NaN with a page script installed before socket routing.
- **Options.** Use the page wrapper first or install a context wrapper after FakeApi.
- **Choice and reason.** Wrap the routed socket in the same context after routing. This preserves Q19’s real frame-to-DOM measurement and 100 ms limit.
- **Downstream.** Only the FQA-06 setup in events.spec.ts. No application hooks or clock changes.
- **Accounted for.** Done in events.spec.ts. Five repeated runs passed.
- **Undo.** Restore the earlier init script order.

#### D-12 · WP5 · Step 11.2 · test · review: normal

- **Context.** Chromium reports intentional 429 and 503 responses through the console guard.
- **Options.** Let expected errors fail those cases or allow the specific status in each case.
- **Choice and reason.** Use the existing allowConsoleErrors fixture for the one simulated HTTP status per case. Keep all timing and request checks.
- **Downstream.** Only the two ticket failure scenarios. No change to global fixtures or application logging.
- **Accounted for.** Done in connection.spec.ts.
- **Undo.** Remove the two local allowances.

#### D-13 · WP6 · Step 13.1 · test · review: high

- **Context.** The first full integration run hit the backend limit of ten tickets per user per minute. Four older tests failed the console guard.
- **Options.** Ignore 429 errors or pace sign-ins before tests exhaust the shared quota.
- **Choice and reason.** Track only request times in the single worker and poll for room before signing in. Keep real requests and strict console assertions.
- **Downstream.** e2e-integration/support/keycloak.ts and README.md. The mocked tests are unchanged.
- **Accounted for.** Done in e2e-integration/support/keycloak.ts and README.md. The mocked tests are unchanged.
- **Undo.** Remove the integration pacing helper.

#### D-14 · WP6 · Step 13.1 · test · review: high

- **Context.** Waiting for ready after navigation could miss the frame. Overlapping REST could also satisfy the DOM check alone.
- **Options.** Use only DOM delivery or require the matching push too.
- **Choice and reason.** Register before navigation, count ticket requests without collecting URLs and check the matching create within the same second.
- **Downstream.** e2e-integration/realtime.spec.ts and section 7 integration row.
- **Accounted for.** Done in e2e-integration/realtime.spec.ts and section 7 integration row.
- **Undo.** Restore the step 13.1 waits.

#### D-15 · WP6 · Step 7.1 · behavior · review: high

- **Context.** Review found a permanent group block after a departure, even after re-addition (GRP-11).
- **Options.** Block forever or order membership events by sequence and verify newer joins over REST.
- **Choice and reason.** Honor a newer join after REST confirmation and ignore stale departures and joins.
- **Downstream.** WP3 dispatch.ts and dispatch.test.ts. F6 can use the same group flow.
- **Accounted for.** Done in WP3 dispatch.ts and dispatch.test.ts. F6 can use the same group flow.
- **Undo.** Restore the WP3 departure set.

#### D-16 · WP6 · Step 7.1 · behavior · review: normal

- **Context.** Review found that a first list response could omit a concurrent push.
- **Options.** Drop the event or join the in-flight GET as for the timeline.
- **Choice and reason.** Wait for the first list result before applying the event so the sidebar catches up.
- **Downstream.** WP3 dispatch.ts and dispatch.test.ts. No new query key or extra HTTP read.
- **Accounted for.** Done in WP3 dispatch.ts and dispatch.test.ts. No new query key or extra HTTP read.
- **Undo.** Remove the first list wait and test.

#### D-17 · WP6 · Step 8.1 · behavior · review: high

- **Context.** Review found that direct history reads could hide access loss as a large gap.
- **Options.** Keep the stale view or send keyed errors through the app exit handlers.
- **Choice and reason.** Follow TRD 7.9 for access loss on live history reads including reconciliation.
- **Downstream.** WP3 timeline/api/live.ts, realtime/api, WP4 main.tsx and recovery tests including the GRP-08 navigation and cache check.
- **Accounted for.** Done in WP3 timeline/api/live.ts, realtime/api, WP4 main.tsx and recovery tests including the GRP-08 navigation and cache check.
- **Undo.** Remove keyed error forwarding and the associated tests.

#### D-18 · WP6 · Step 8.1 · behavior · review: normal

- **Context.** A failed range refresh could skip inactive invalidation.
- **Options.** Stop at the first rejection or finish independent refreshes and mark stale.
- **Choice and reason.** Finish independent work before reporting failures as Q22 requires.
- **Downstream.** WP3 reconcile.ts and reconcile.test.ts.
- **Accounted for.** Done in WP3 reconcile.ts and reconcile.test.ts.
- **Undo.** Restore the original Promise.all and test coverage.

#### D-19 · WP6 · Step 4.2 · behavior · review: high

- **Context.** A synchronous browser socket construction failure could reject a promise with the attempted URL in the exception.
- **Options.** Propagate the exception or drop it and retry with a fresh ticket.
- **Choice and reason.** Discard the exception and follow ordinary backoff to protect the single-use credential (TRD 10.8).
- **Downstream.** WP2 client and fake socket harness. No changes to the URL format or UI.
- **Accounted for.** Done in realtime-client.ts and realtime-client.test.ts.
- **Undo.** Restore the direct call in the ticket success callback.

#### D-20 · WP6 · Step 13.2 · environment · review: normal

- **Context.** A concurrent targeted Chromium run could not start a second Vite preview in the integration directory.
- **Options.** Stop integration or run browser checks in the separate verification copy.
- **Choice and reason.** Keep the live test running. Use the independent preview for mocked checks.
- **Downstream.** Only the targeted GRP-08 run and WP6 verification.
- **Accounted for.** Done using the D-01 copy.
- **Undo.** Run the single spec after integration ends.

#### D-21 · WP6 · Step 13.2 · test · review: high

- **Context.** Section 7 row 20 cites the handle and session revocation but does not directly exercise sign-out with a live socket.
- **Options.** Rely on related tests or assert the full lifecycle.
- **Choice and reason.** Keep the planned tests and add an explicit check for a delayed profile, a single socket, and close 1000 on sign-out.
- **Downstream.** Section 7 provider row and WP5 connection spec.
- **Accounted for.** Done in connection.spec.ts and section 7.
- **Undo.** Remove the additional ID-04 case and its section 7 reference.

#### D-22 · WP6 · Step 11.1 · test · review: normal

- **Context.** FQA-04 sometimes captured a reconciliation read instead of the older page. One of five isolated repeats failed.
- **Options.** Count every request or hold only the older-page GET.
- **Choice and reason.** Wait for the newest row before scrolling and for a beforeSeq-only request before measuring. Keep the 2 px limit and list growth assertion.
- **Downstream.** Only the older-page case in e2e/timeline/history.spec.ts. The generic hold stays available to send tests.
- **Accounted for.** Done in history.spec.ts and fake-conversations.ts. A page route conflicted with the existing context route, so the fake holds this request directly.
- **Undo.** Restore the unfiltered hold and request count.

#### D-23 · WP7 · Step 8.1 · behavior · review: high

- **Context.** F5-R1. A page read before session.ready can omit a message sent before the connection opened.
- **Options.** Use the first response as final or wait for it and repair its snapshot.
- **Choice and reason.** Wait for the first page, then refresh the list or fill history. FQA-08 covers the interval before the socket was ready.
- **Downstream.** WP3 live.ts and reconcile.ts, WP5 events.spec.ts. The held-response tests check both the list and the timeline.
- **Accounted for.** WP7, section 7 and TRD 7.8.5–6.
- **Undo.** Remove the waits to restore the earlier first-load race.

#### D-24 · WP7 · Step 7.1 · behavior · review: high

- **Context.** F5-R2. A late create could show deleted text in the sidebar even when history had the deletion.
- **Options.** Repair only history or also load the current conversation summary.
- **Choice and reason.** Fetch the summary for changes ahead of a cached list and prefer newer history on a late create. AsyncAPI requires retaining deletions.
- **Downstream.** WP3 dispatch.ts and the REST fake, WP5 events.spec.ts and frames.ts. Assert edit and delete versions in detail, list and timeline.
- **Accounted for.** WP7, section 7 and TRD 7.8.5–6.
- **Undo.** Remove the extra summary read and version check to restore timeline-only repair.

#### D-25 · WP7 · Step 7.1 · behavior · review: high

- **Context.** F5-R3. D-15 required a join frame even after REST restored the group.
- **Options.** Wait for another join or recognize fresh REST evidence.
- **Choice and reason.** A restored group above the departure sequence confirms a new admission. Use that sequence to reject old departures under GRP-11.
- **Downstream.** WP3 dispatch.ts and dispatch.test.ts cover a missed join, a delayed departure and the next push. F6 inherits the same access check.
- **Accounted for.** WP7, section 7 and TRD 7.8.5–6.
- **Undo.** Restore the join-only rule of D-15.

#### D-26 · WP7 · Step 8.1 · behavior · review: high

- **Context.** F5-R4. Updating one conversation cleared the stale flag for the whole list.
- **Options.** Skip partial changes or preserve the flag after applying them.
- **Choice and reason.** Keep the changes and restore the flag. TRD 7.8.5 requires a full refresh on return.
- **Downstream.** Conversation writes, pagination, details and app exits share updateConversationList. The dispatcher test reopens the list and counts requests.
- **Accounted for.** WP7, section 7 and TRD 7.8.5–6.
- **Undo.** Return to direct list writes and lose the required refresh.

#### D-27 · WP7 · Step 8.1 · behavior · review: high

- **Context.** F5-R5. The query library swallowed failed profile and list refreshes.
- **Options.** Keep silent failures or forward them after independent work.
- **Choice and reason.** Request thrown errors, finish other repairs and pass the first failure to the safe reporter under Q22. A profile failure cannot prove removal.
- **Downstream.** WP3 reconcile.ts extends D-18. Two HTTP 500 tests check error propagation, history reads, inactive invalidation and access.
- **Accounted for.** WP7, section 7 and TRD 7.8.5–6.
- **Undo.** Remove error propagation and restore silent failures.

#### D-28 · WP7 · Step 11.2 · test · review: normal

- **Context.** The first full run counted four reads in the F4 edge retry test. Two bounded recovery reads also use beforeSeq.
- **Options.** Count all reads or identify older pages by the absence of afterSeq.
- **Choice and reason.** Follow the OpenAPI paging rules and D-22. Fail only the first older-page request. Assert one call before Retry and two after.
- **Downstream.** Only the CHT-08 case in e2e/timeline/history.spec.ts changes. Production recovery stays enabled.
- **Accounted for.** Five focused Chromium repeats passed.
- **Undo.** Removing the filter would let recovery requests consume the simulated failure again.

<!-- Next decision goes above this line. -->

### 9.3 Work package reports

The agent appends one report per work package, in order, at the end of the file.

```markdown
#### WP<n> — <title> · done | done with open items | partly done · <date> · commit "F5 WP<n>: <title>"

**What changed.** The behavior and the main files, in a few bullets. Plan steps covered.

**How it was done.** The order of work and the approach where it was not obvious. Small fixes to the plan's code in one
line each. Decisions by ID only (D-<nn>).

**Downstream check.** Decisions from earlier work packages that this one applied, and code from earlier commits that
this one changed (with the decision that caused it).

**Verification.** Targeted commands and results; new test files and the number of tests; the summary table of the last
`npm run verify`.

**Open points.** Known limits and follow-ups, each with its step. Anything the owner must do is also in 9.1.
```

**Milestone done when:** every row of section 7 passes (no `fixme`); `npm run verify` passes on the last commit;
`npm run test:integration` passes against a seeded local stack (the agent never runs `make reset`); the TRD and the
changelog reflect the answers and every `design change` decision; the guide's "At a glance" row for F5 says **Done**.

<!-- Work package reports start below this line. -->

#### WP1 — Foundations: answers, ports, fakes, schemas, contract, intake · done with open items · 2026-12-21 · commit "F5 WP1: Foundations: answers, ports, fakes, schemas, contract, intake"

**What changed.** Steps 0.1, 0.2, 1.1, 1.2, 2.1, 2.2, 3.1, 3.2, 3.3. Recorded all 23 answers and added ports, fakes, parser, samples, schema checks, deduplication, buffering and serial queues.

**How it was done.** Installed the two pinned dev dependencies and tested the parser against all twelve contract files. Decisions — D-01.

**Downstream check.** No prior packages. Keep using the separate verification copy.

**Verification.** Test Files  114 passed (114) · Tests  481 passed (481) · 117 passed (28.7s). Full npm run verify in the clean copy (D-01).

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.3'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.2'   │
│ 2       │ 'lint'        │ 'passed' │ '9.7'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.9'  │
│ 7       │ 'build'       │ 'passed' │ '0.9'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '29.5'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** See D-01 for the local formatting issue.

#### WP2 — Connection state machine, tickets, liveness, browser ports · done · 2026-12-21 · commit "F5 WP2: Connection state machine, tickets, liveness, browser ports"

**What changed.** Steps 4.1, 4.2, 4.3, 5.1, 5.2. Added the connection state machine, browser adapters, ticket fetcher, and status model.

**How it was done.** Injected time, sockets and browser signals. Targeted Vitest passed 124 tests across nine files including the new state, transport and browser tests. Decisions — D-02.

**Downstream check.** Uses WP1 ports and fake clock. No earlier behavior changed.

**Verification.** Test Files  117 passed (117) · Tests  531 passed (531) · 117 passed (25.5s). Full npm run verify in the clean copy (D-01).

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '3.0'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.5'   │
│ 2       │ 'lint'        │ 'passed' │ '9.8'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.1'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '13.8'  │
│ 7       │ 'build'       │ 'passed' │ '1.3'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '26.3'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP3 — Cache writers, dispatcher, reconciliation, polling · done · 2026-12-21 · commit "F5 WP3: Cache writers, dispatcher, reconciliation, polling"

**What changed.** Steps 6.1, 6.2, 7.1, 8.1, 8.2, 8.3. Added cache writers, per-conversation dispatch, REST reconciliation and fallback polling.

**How it was done.** Used updater callbacks for timeline writes. Targeted dispatch, reconcile and polling tests passed all 15 cases. Added live and visible-range tests and extended the list and window reducer suites. Decisions — D-03.

**Downstream check.** Reused WP1 queues and WP2 transport. Earlier tests gained cases without changing assertions.

**Verification.** Test Files  122 passed (122) · Tests  552 passed (552) · 117 passed (24.7s). Full npm run verify in the clean copy (D-01).

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.4'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.2'   │
│ 2       │ 'lint'        │ 'passed' │ '10.2'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.1'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.4'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '14.8'  │
│ 7       │ 'build'       │ 'passed' │ '0.9'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '25.5'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP4 — App wiring, banner, announcements · done · 2026-12-21 · commit "F5 WP4: App wiring, banner, announcements"

**What changed.** Steps 9.1, 9.2, 10.1, 10.2, 11.1. Wired session start and teardown, exits, the banner, sender announcement and visible range. Added the fake server for the existing browser suite.

**How it was done.** Handle and banner Vitest checks passed all five tests. Entry 155.7 KiB and separate real-time chunk 5.7 KiB. After the fake server fixed unhandled requests, narrowed notification selectors and timed the simulated removal to preserve the 403 path. Decisions — D-04–D-10.

**Downstream check.** Exports the banner from WP3’s public API. Kept the retry deadline and cache guards. WP5 uses the installed fake.

**Verification.** Test Files  124 passed (124) · Tests  557 passed (557) · 117 passed (27.9s). Full npm run verify in the clean copy (D-01).

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '3.1'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.3'   │
│ 2       │ 'lint'        │ 'passed' │ '9.9'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '14.7'  │
│ 7       │ 'build'       │ 'passed' │ '0.9'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '28.7'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP5 — e2e fake server, specs, render isolation · done · 2026-12-21 · commit "F5 WP5: e2e fake server, specs, render isolation"

**What changed.** Steps 11.2, 12.1, 12.2. Added 15 browser scenarios for connection recovery, cache updates, latency and accessibility. Added three render-isolation cases.

**How it was done.** The three render tests passed. The browser run found a missing timing mark. Five repeated FQA-06 runs passed after correcting the setup order. Decisions — D-11, D-12.

**Downstream check.** D-06 adds an RTL check for the speaker. D-07 put step 11.1 in WP4 so all 117 older browser tests already used the fake.

**Verification.** Test Files  125 passed (125) · Tests  560 passed (560) · 132 passed (29.3s). Full npm run verify in the clean copy (D-01).

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '3.1'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.3'   │
│ 2       │ 'lint'        │ 'passed' │ '10.7'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.4'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '13.0'  │
│ 7       │ 'build'       │ 'passed' │ '1.0'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '30.1'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP6 — Integration test and milestone close · done with open items · 2026-12-21 · commit "F5 WP6: Integration test and milestone close"

**What changed.** Steps 13.1, 13.2. Added the two-browser delivery test, documented the seeded data changes and checked all 34 deliverables. Closed the review findings on rejoining, access loss, first-load races, inactive lists and frame confirmation.

**How it was done.** All 16 integration tests passed. Targeted Vitest passed 149 real-time tests. The sign-out check passed three repeats and FQA-04 passed five after isolating its older-page request. The entry is 155.8 KiB and real time loads separately at 5.9 KiB. Decisions — D-13, D-14, D-15, D-16, D-17, D-18, D-19, D-20, D-21, D-22.

**Downstream check.** WP2 transport D-19, WP3 cache logic D-15–D-18, WP4 exit reporting D-17 and fake D-22, WP5 browser coverage D-17 and D-21. The independent reviewer found five issues, all addressed.

**Verification.** Test Files  125 passed (125) · Tests  564 passed (564) · 134 passed (28.1s). Full npm run verify in the clean copy (D-01).

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '3.0'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.2'   │
│ 2       │ 'lint'        │ 'passed' │ '10.0'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '12.3'  │
│ 7       │ 'build'       │ 'passed' │ '0.9'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '28.9'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** No milestone items. D-01 applies to direct checks with the local editor change.

#### WP7 — Repair reconnect and event ordering · done · 2026-12-21 · commit "F5 WP7: Repair reconnect and event ordering"

**What changed.** This package covers the five pre-merge findings in steps 7.1, 8.1 and 11.2.

| Finding | Change | Regression check |
| --- | --- | --- |
| R1 | Wait for first pages before repairing a list and timeline. | Hold older responses during connection. Check both screens reach sequence 41. |
| R2 | Refresh the summary for an early edit or deletion. Prefer a newer history row when a create arrives late. | Check version 2 in the list, detail and timeline. Also check a preview with no cached history. |
| R3 | Recognize a group that REST restored after a missed join. | Replay an old departure, then deliver a new message. |
| R4 | Keep the stale flag after changes to individual rows. | Reopen an inactive list after a push and count the full list requests. |
| R5 | Finish independent repairs before reporting a failed refresh. | Fail the profile and list separately with HTTP 500. Check history, inactive data and access. |

**How it was done.** Seven cases failed before the fixes. They included separate edit and delete cases and two failed reads. A further test covers an unopened conversation. Chromium holds a history response across session.ready and checks both places where a deleted message appears. The existing edit case now checks the sidebar too. Decisions D-23 through D-27.

**Downstream check.** WP3 dispatch and reconciliation extend D-15, D-16 and D-18. D-17 still handles access errors. WP4 conversation exits, detail updates and pagination use the same list writer. WP5 browser fixtures include deletion events. TRD 0.6.1 and section 7 describe these changes. The API contracts and query keys are unchanged.

**Verification.** All 25 real-time API tests and all 10 event browser cases passed. The existing test files gained seven Vitest cases net and two Chromium cases. No new test files. The fast gate passed. All 16 integration tests passed, including live delivery within one second. The preview logged broken pipes during navigation without a test failure. The first full gate passed 135 of 136 browser tests. D-28 isolated older-page reads, passed five repeats and left production code unchanged. The last full run passed all 571 Vitest cases and 136 Chromium cases. Total JavaScript was 357.9 KiB compressed against a 450 KiB limit.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.9'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.8'   │
│ 2       │ 'lint'        │ 'passed' │ '10.0'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.1'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '10.9'  │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '30.8'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None for the five review findings. The branch remains unmerged.
