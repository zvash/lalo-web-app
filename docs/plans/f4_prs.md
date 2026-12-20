# Milestone F4 — Direct messages over REST: PR plan

Status: **Done** on the branch `mf4/agent` (2026-12-21), not merged.

The owner chose the recommended option for Q1–Q25 on 21 December 2026 (Q22: OK), and
frontend TRD 0.5.0, `AGENTS.md` and the guide record the answers · Written 20 December 2026 for frontend TRD 0.4.2,
backend TRD 0.3.28 and backend PRD 0.4.1 · Revised 21 December 2026: answers and `Applied` lines in section 8, Step 0.1
done, [section 4.8](#48-trd-edits-for-your-answers-done), work packages for one agent in
[section 5.1](#51-work-packages-for-one-agent), and the summary, decision log and report forms in
[section 9](#9-reports). The agent prompt [`prompts/milestone_f4.md`](prompts/milestone_f4.md) runs unattended.

Sources read: `AGENTS.md`, `CLAUDE.md`; `docs/TRD.md` sections 1.3, 3, 6, 7.1, 7.3–7.7, 7.8.5, 7.8.6, 7.9–7.11, 8.1, 8.2,
8.4–8.11, 9.5–9.7, 10.7, 10.8, 11, 12, FE-ADR-003, FE-ADR-010; `docs/TRD-changelog.md`;
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (F4, F5, plan file structure, prompts, learning path);
`docs/plans/f3_prs.md` (structure, primer D1–D12, answers Q1–Q19, reports) and the F2 primer headings (C1–C17);
`contracts/openapi.json` (all `/v1/orgs/{orgId}/conversations…` paths; `ConversationResponse`,
`CursorPageConversationResponse`, `CreateDirectRequest`, `MessageResponse`, `MessagePreviewResponse`,
`MessagePageResponse`, `PersonResponse`, `SystemEventResponse`, `SendMessageRequest`, `EditMessageRequest`, `ReadRequest`,
`Problem`) and `contracts/realtime/schemas/{message.created,message.updated,message.deleted,conversation.read}.json`
(the F5 shapes that the F4 reducers must accept). The contracts are byte-identical to `../lalo-backend/api/` on `main`
(`5a77148`), so F4 needs **no contract sync**.
Code: all of `src/` that F4 touches — `main.tsx`, `app/{router,query-client,access-loss,org-exit,test-hooks}.ts(x)`,
`app/routes/{OrgLayout,OrgHomePage,MembersPage,ShellPreviewPage}.tsx`, `app/shell/*`, `shared/api/**`,
`shared/lib/{seq,ids,datetime,backoff,text,notifications,idempotent-attempt}.ts`, `shared/content/*`,
`shared/i18n/**`, `shared/ui/**`, `features/{timeline,composer,realtime,members,organizations,profile}/**`,
`mocks/sample-data.ts`, `test/**`; `e2e/**`, `e2e-integration/**`, `eslint.config.js`, `playwright*.config.ts`,
`vitest.config.ts`, `package.json`, `config/bundle-budget.json`. Installed libraries: `@tanstack/query-core` 5.108.7
(`mutationCache.canRun`/`runNext` for scopes, `mutation.execute` — `onMutate` runs at once even for a queued mutation —
`retryer` — `retry(failureCount)` starts at 0, retries pause while the tab is hidden or offline — and `onlineManager`,
which starts online and listens to `online`/`offline`), `@tanstack/react-virtual` 3.15.1 with `@tanstack/virtual-core`
3.21.1 (`anchorTo`, `followOnAppend` with trim detection, `isAtEnd(threshold)`, `scrollToIndex(…, { onSettled })`,
`directDomUpdates`).
Backend: `../lalo-backend/docs/TRD-v3.md` §§8.3 (send, read, edit, delete), 8.4, 9.1 (pagination, POST retry
policies), 9.2 (conversations, history, read state, response fields), 9.5 (conversation errors), 9.6 (limits), 10.2,
10.4, 12.7 (message text), 14.8 (seed); `../lalo-backend/docs/PRD-v3.md` CHT-01…CHT-15, flow F3, NFR-01, NFR-05;
`../lalo-backend/docs/m12_prs.md` (read privacy tests); `../lalo-backend/dev/seed/seed.sh` (seeded DMs).

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner) (E1–E15; the F2 primer
C1–C17 and the F3 primer D1–D12 still apply). Then read [Design](#4-design) and the
[open questions](#8-open-questions): twenty-five points where the TRD, the PRD or the contract was unclear, or where I
suggested another design. **The code in [section 6](#6-steps) implements your answers** (the recommended option of each
question); a step names the question where an answer shapes the code. The answers are already in the TRD (0.5.0), so
Step 0.1 only checks them.

**How the code in this plan was checked.** In a scratch copy (your working tree is unchanged), the pure TypeScript of
section 6 (all `model/` files, `shared/api/chat.ts`, the `shared/lib` helpers) and the data-layer hooks (queries,
mutations, the send pipeline, the LRU, the conversation exit) compiled with your `tsconfig.app.json` against the
generated API types, TanStack Query 5.108.7 and openapi-fetch 0.17.0, and a smoke script ran the reducers through the
main rules of TRD 7.5 and 7.6 (trims, stale pages, jump, gap fill, pending confirmation, row reuse, sort order). The
React components were not compiled: their class lists are shortened on purpose.

**Size.** F4 is the largest web milestone so far (the guide expects 2–3 weeks). The plan has 14 PRs for a person who
implements step by step; PRs 01–05 are pure TypeScript and test fakes, so you can learn the data model there before you
touch React. An agent that implements the whole milestone works in six larger work packages instead
([section 5.1](#51-work-packages-for-one-agent)) and reports per package ([section 9](#9-reports)).

---

## 1. Deliverable

From the F4 section of the development guide. Every point has a test that proves it. Test names start with the PRD or
FQA ID (TRD 6.4). [Section 7](#7-deliverable--test) maps each point to its file and command.

**End-to-end, mocked** (production build, project `chromium`, axe on every new screen and state)

- **CHT-07** — the first send attempt is aborted (`route.abort()`), the automatic retry succeeds: both request bodies
  carry the **same** `clientMessageId`, and the timeline shows **one** row. A manual **Retry** after five failed
  attempts (fake clock) sends the same ID again. Three quick sends while the first one waits reach the server in the
  order of sending (mutation scope). While the browser is offline nothing is sent; when it is online again exactly one
  request goes out. → `e2e/timeline/send.spec.ts`
- **CHT-06 / CHT-08 / CHT-09** — history loads in pages while you scroll up, and rows are in `seq` order; opening
  `?seq=1234` in a conversation of 5,000 messages shows that message in the viewport and highlighted; "Jump to latest"
  goes back to the newest message. The gap-fill function is unit-tested. → `e2e/timeline/history.spec.ts`,
  `timeline-window.test.ts`, `gap-fill.test.ts`
- **CHT-10 / CHT-11** — the sidebar shows unread counts; opening a conversation marks it read only when the tab is
  visible and focused and the newest message is on screen; a hidden tab or a reader who scrolled up sends nothing; one
  burst of changes sends **one** `PUT /read` (fake clock). → `e2e/conversations/read.spec.ts`
- **CHT-12** — a DM with a person who left: the header and the rows say "Removed member", the composer is disabled with
  the CHT-12 text; a `409 PARTICIPANT_NOT_ACTIVE` on a send marks the row failed and disables the composer.
  → `send.spec.ts`
- **CHT-14 / CHT-15** — edit and delete your own message: the change shows at once (optimistic), the server answer
  replaces it, an error rolls it back and says why; `MESSAGE_DELETED` on an edit refreshes the row; a deleted message
  keeps its row ("This message was deleted.") and the sidebar preview changes too. → `e2e/timeline/edit-delete.spec.ts`
- **CHT-01 / CHT-10** — start a DM from the member list (`POST /direct`, 201 for a new DM, 200 for an existing one);
  the sidebar lists DMs with the nickname, else `@username`, else "Removed member" (TRD 8.11), the last-message preview
  with "edited" and "This message was deleted.", and unread badges. Persian names and previews have `dir="auto"` and
  show right to left. → `e2e/conversations/list.spec.ts`
- **FQA-04** — 10,000 messages on the (fake) server: fewer than 80 rows in the DOM at any time; no overlapping rows after
  scrolling up 50 screens; when older messages are added on top, the top visible message stays within 2 px.
  → `history.spec.ts`
- **FQA-08** — a message that arrives from two sources (the send response and a history refetch) shows **once**.
  → `send.spec.ts`, `timeline-window.test.ts`

**Unit and component** (Vitest)

- Conversation list reducers of TRD 7.5: load and merge pages, `upsert` (maximum merge), `applyMessageCreated`,
  `applyMessageUpdated`/`Deleted`, `applyRead`, `remove`, reconcile (page 1 range rule); sort order with microsecond
  times. → `conversation-list.test.ts`
- Timeline window reducers of TRD 7.6: open, older (trim newest at 600), newer (trim oldest at 600), jump to `seq`,
  `message.created` (append, gap, ignore while `hasNewer`), `message.updated`/`deleted` (version gate, tombstone),
  send confirmed (pending removed, dedupe by `id` and by `clientMessageId`), the gap-fill function ready for F5.
  → `timeline-window.test.ts`, `pending.test.ts`, `gap-fill.test.ts`
- The row selector: day dividers in the profile time zone, sender grouping, the unread marker, pending and failed rows
  last, unchanged rows keep their object. → `timeline-rows.test.ts`
- The send pipeline with a real `QueryClient` and a fake `fetch`: the same `clientMessageId` on every attempt, one row,
  the failed state, `PARTICIPANT_NOT_ACTIVE`, offline pause. → `send.test.ts`
- Edit and delete with rollback; mark as read (gate, debounce, maximum merge); the timeline LRU (at most 20); the
  conversation exit for `CONVERSATION_NOT_FOUND`.
- **Render isolation (`React.Profiler`)**: a new message in conversation A re-renders no row of conversation B, and in
  A only the new row and A's list item render. → `render-isolation.test.tsx`

**End-to-end, integration** (`npm run test:integration`, real Keycloak and backend)

- `PRD F3 (integration): Mehmet sends to Ines; Ines sees it after a reload; read state stays private` — two browser
  contexts; Ines's unread badge goes to zero after she reads; Mehmet's responses never contain Ines's read position.

---

## 2. Baseline

### 2.1 What exists in the web app (F0–F3)

| Area | What exists | F4 reuses it for |
| --- | --- | --- |
| Timeline UI | `features/timeline/ui/Timeline.tsx`: `useVirtualizer` with `measureElement`, `getItemKey` (row key), `anchorTo: 'end'`, `followOnAppend: true`, `overscan: 8`, `useFlushSync: false`; scroll to the end when `conversationKey` changes; a `ResizeObserver` keeps the end pinned when the area shrinks; scroll to the end when the last row is a new own row. Rows are `<li data-index aria-setsize aria-posinset>`. `MessageRow` is `memo` and takes `row` + `formatTime`. | PR 04 changes the row type; PR 08 adds loading by scroll position, the pill, the jump target and the highlight. The virtualizer setup stays. |
| Row model | `features/timeline/model/timeline-row.ts`: `TimelineMessageRow` (`key`, `senderId`, **`senderName`**, `text`, `createdAt`, `edited`, `deleted`, `isOwn`, `status: 'sent' \| 'pending' \| 'failed'`, `continuesGroup`), `TimelineDayRow`, `estimateRowHeight()` | PR 04: names come from the people entry (TRD 8.11), so `senderName` goes; new `unread` row; status `sending \| retrying \| failed` |
| Composer | `features/composer`: Lexical `LexicalExtensionComposer` with plain text, Enter sends, Shift+Enter, IME-safe, `disabled` prop, `onSend(text)`; `prepareMessageText()` mirrors backend TRD 12.7 (CRLF → LF, blank rule, 10,000 code points) | PR 09 adds the send pipeline next to it (`features/composer/api/send.ts`, TRD 6.1) |
| Message rendering | `shared/content`: `MessageText` (markdown-it + DOMPurify, `dir="auto"` per paragraph, LRU of 1,000), `SafeHtml` | rows (unchanged) |
| Design preview | `/dev/preview`: 2,000 sample rows from `mocks/sample-data.ts`, the composer, a dialog; `e2e/preview-shell.spec.ts` checks < 80 rows, no overlap, content direction | PR 04 adapts the sample data to the new row type; the spec keeps passing |
| Names | `shared/api/people.ts`: the `['org', orgId, 'people']` entry, `mergePeople()` (newest wins, unchanged people keep their object), `writePeople()`, `markRemoved()`; `features/members`: `memberLabel()`, `labelText()`, `initialSource()`, `<MemberName>`, `usePerson(orgId, userId, fallback)` (a `select` on one person), `useLabelString()` | sidebar names, header, row senders |
| Members | `MemberList` + memo `MemberRow` with one `onAction` handler and `data-action`/`data-user-id` (D10) | PR 06 adds the "Message" action |
| API layer | `unwrap()`, `unwrapModel()`, `unwrapPage()`; `ApiError` (`status`, `code`, `retryAfterMs`); `ErrorCodes` has `CONVERSATION_NOT_FOUND`, `PARTICIPANT_NOT_ACTIVE`, `MESSAGE_NOT_FOUND`, `MESSAGE_DELETED` but **not** `NOT_ACTIVE_MEMBERS`; `en.json` has an `errors.<CODE>` text for every backend code | everything |
| Retry rules | `shouldRetryQuery`/`queryRetryDelay` (reads), `shouldRetryIdempotentWrite` (network, 408, 5xx; 3 retries), `writeRetryDelay` | edit, delete, read, DM open (TRD 7.3). Sends need their own rule (PR 00). |
| Keys | `queryKeys.conversations(orgId)`, `conversation(orgId, id)`, `timeline(orgId, id)` exist; no chat `mutationKeys` | PR 00 adds them |
| Models | `Conversation`, `MessagePreview`, `Message`, `MessagePage`, `Person` exist but `Strict<>` is **shallow**: `Conversation.otherUser`, `.lastMessage` and `Message.system` stay all-optional inside | PR 00 makes the nested objects strict (like `Member.details` in F3) |
| IDs and sequence numbers | `newClientMessageId()` (UUIDv7, branded `ClientMessageId`), `isUuid()`; `toSeq()`, `isSeq()`, `maxSeq()`, `UnsafeSequenceError` (FE-ADR-010) | send pipeline, boundary checks |
| Dates | `createTimeFormatter(tz)`, `createDayFormatter(tz)` (English, profile time zone) | PR 00 adds `createDayKey(tz)` |
| Errors and access loss | `app/access-loss.ts` (`createOrgExit`): the `QueryCache` and `MutationCache` `onError` call it with the request key; `NOT_A_MEMBER` and `ORGANIZATION_NOT_FOUND` leave the organization; `orgIdOfKey()` | every F4 key starts with `['org', orgId]`, so access loss already works. PR 07 adds the same for `CONVERSATION_NOT_FOUND`. |
| Shell | `OrgLayout` (sidebar: `OrgSwitcher`, `OrgNav`, `UserMenu`; main: `<Outlet/>`), `AppShell` (one pane below 768 px: `activePane()` shows the list only on the org home), `PaneHeader` (`h1` focus target, Back below 768 px), `OrgHomePage` ("No conversation is open.") | PR 06 puts the conversation list into the sidebar; PR 08 adds the conversation route |
| UI primitives | `Dialog`, `ConfirmDialog` (native `<dialog>`), `TextAreaField`, `InlineError`, `Avatar`, `NotificationArea` + `notifications.notify()` | edit dialog, delete confirmation, notices |
| Query client | `refetchOnWindowFocus: false`, `staleTime` 30 s, `gcTime` 5 min, mutations `retry: false` by default | timelines and the list use `staleTime: Infinity` (TRD 7.4) |
| e2e support | `FakeApi` (routes `/v1/me`, `/v1/orgs/**`; sub-paths `members`, `leave`, `invitations`), `FakeMembers` (Acme people: Olivia, احمد, Sara, Mehmet = me, Ines **LEFT**), `FakeKeycloak`, fixtures (`t()`, axe, CSP and page-error guard), `openAcmeAs()`, `enableTestHooks()`/`cachedKeys()` | PR 05 adds `FakeConversations` |
| Integration | `signInOnKeycloak()`, `tokenFor()`, `profileOf()`, `orgIdBySlug()` | PR 13 |
| Test setup | jest-dom, i18n, `withQuery(fetch)`; a `<dialog>` stand-in. **No `ResizeObserver` and no layout in jsdom** | PR 12 adds a small layout stub for the virtualizer in Vitest |

### 2.2 What the backend offers today (contract on `main`)

All routes need a verified account and the `CHAT_USE` permission (Owner, Admin, Member). IDs are lowercase UUIDs.
`seq`, `lastSeq`, `lastReadSeq` and `unreadCount` are 64-bit integers (FE-ADR-010).

| Operation | Request | Success | Errors the UI handles |
| --- | --- | --- | --- |
| `GET /v1/orgs/{orgId}/conversations?cursor&limit&kind` | `limit` 1–100 (50); `kind` `DIRECT` or `GROUP` (both when omitted) | `CursorPage<ConversationResponse>` sorted `lastMessageAt DESC NULLS LAST, id DESC`. **Pages are live**: a new message moves a conversation above the cursor; refresh from page 1 | 400 (cursor), access loss |
| `POST /v1/orgs/{orgId}/conversations/direct` | `{ userId }` | **201** new DM (`Location`) or **200** existing DM, both `ConversationResponse`. Works after the peer left (existing DM only) | `400 VALIDATION_FAILED` `SELF` on `userId`; **`422 NOT_ACTIVE_MEMBERS`** (new DM with a person who is not active); access loss |
| `GET /v1/orgs/{orgId}/conversations/{id}` | — | `ConversationResponse` | `404 CONVERSATION_NOT_FOUND`, access loss |
| `GET …/{id}/messages?beforeSeq&afterSeq&limit` | bounds exclusive; `limit` 1–100 (50) | `{ items, hasMore, people }`. No bounds or `beforeSeq`: **newest first**. `afterSeq`: **oldest first**. Both: oldest first within the gap; advance `afterSeq`, keep `beforeSeq`. `hasMore` = "another row in this direction". `afterSeq >= lastSeq` → empty. Reading never marks read | `404 CONVERSATION_NOT_FOUND`, 400 |
| `POST …/{id}/messages` | `{ clientMessageId, text }` (1–10,000 code points after normalization) | **201** new message, or **200** the stored message for a repeated `clientMessageId` (even with other text) | **`409 PARTICIPANT_NOT_ACTIVE`** (new DM send to a person who left), `404 CONVERSATION_NOT_FOUND`, `400`, `413`, **`429 RATE_LIMITED`** with `Retry-After` (10/s, 300/min per user, retries count), access loss |
| `PATCH …/{id}/messages/{messageId}` | `{ text }` | 200 the current message (`version` + 1, `editedAt`); the same text is a no-op 200 | `403 FORBIDDEN` (not my message, or SYSTEM), `404 MESSAGE_NOT_FOUND`, **`409 MESSAGE_DELETED`**, `400`, `413`, `429` |
| `DELETE …/{id}/messages/{messageId}` | — | 200 the tombstone (`text: null`, `deletedAt`, `version` + 1), also on repeat | `403 FORBIDDEN`, `404 MESSAGE_NOT_FOUND`, `429` |
| `PUT …/{id}/read` | `{ lastReadSeq }` (0 … 2^63−1) | 200 `ConversationResponse` of the caller, also on a no-op. The server stores `min(requested, lastSeq)` and only moves forward | `400`, `404 CONVERSATION_NOT_FOUND` |

**Response fields (backend TRD 9.2).** One `ConversationResponse` for list, detail, DM open and read: `id`, `kind`,
`createdAt`, `lastSeq`, `lastMessageAt` (null before the first message), `lastReadSeq` (**mine only**), `unreadCount`
(`lastSeq − lastReadSeq`), `otherUserId`, `otherUser` (`userId`, `username`, `nickname`, `status`; **REMOVED with null
names** after the peer left; `DELETED` from backend milestone 20), `lastMessage` (`id`, `seq`, `kind`, `senderId`,
`version`, `text` — at most 200 code points, null when deleted —, `textTruncated`, `createdAt`, `editedAt`, `deletedAt`,
`system`), and for groups `name`, `creatorId`, `memberCount`. A USER message: `id`, `seq`, `kind`, `senderId`,
`clientMessageId`, `text`, `version` (1 at creation), `createdAt`, `editedAt`, `deletedAt`, `system: null`. History
`people` lists every sender of the page once (`ACTIVE` with current names, or `REMOVED` with null names).

**Real-time shapes (F5, contract today).** `message.created` has the full message **without `clientMessageId`**.
`message.updated` has only `id`, `seq`, `version`, `text`, `editedAt`; `message.deleted` only `id`, `seq`, `version`,
`deletedAt`. `conversation.read` has `conversationId` and `lastReadSeq`. The F4 reducers take these partial shapes, so F5
only adds the transport.

### 2.3 Server rules the client mirrors

- **Order** comes from `seq` only. Equal `createdAt` values are valid (backend TRD 8.3). Sequence numbers have no holes:
  a rolled-back send consumes none, and system messages have numbers too.
- **Send deduplication** (8.3): the server looks up `(conversation, sender, clientMessageId)`. A repeat returns the
  stored message with 200 and changes nothing. That is why a retry must reuse the ID (CHT-07).
- **Read state** (8.3): `PUT /read` stores `min(requested, lastSeq)` only when it is higher; a send advances the sender's
  own read position. Read state is private (CHT-11, PRD Q5): no response or event ever carries another person's
  position.
- **Edit and delete** (8.3): only the sender, no time limit; a real change adds 1 to `version`; a deleted message keeps
  its `seq` and row, and its text never comes back.
- **Limits** (9.6): send, edit and delete share one bucket of 10 per second and 300 per minute per user; every attempt
  counts, retries too. `429` carries `Retry-After` in whole seconds. Reading and marking read cost nothing.
- **Text** (12.7): already mirrored by `prepareMessageText()`.

### 2.4 Seeded data for local checks (backend TRD 14.8)

Password `Local-dev-pass-1`. Acme Design has three DMs with 40 messages each: **Mehmet–Ines** (starts with "Welcome to
the team!"), Olivia–Ahmed and Sara–Ines, and the group "Release team" (Sara, Mehmet, Ines; 80 messages including one
system message). Ines and Mehmet have no nickname (`@ines`, `@mehmet`); Ahmed's nickname is **احمد**. Run the app
against it as in F3: `make up`, `make run`, `make seed` in `../lalo-backend`; `npm run dev` here.

### 2.5 What is missing

- Strict nested chat models, boundary checks for sequence numbers, chat mutation keys, `NOT_ACTIVE_MEMBERS`, a send retry
  rule, a time-zone day key, a timestamp comparison that keeps microseconds.
- The conversation list model and the timeline window model (TRD 7.5, 7.6), the pending-send reducers, the gap fill, the
  row selector.
- Queries, mutations, the LRU of timelines, the conversation exit, the send pipeline, edit and delete, mark as read.
- The sidebar list, the "Message" action in the member list, the `/o/:orgId/c/:conversationId` route and page, loading by
  scroll position, the pill, the jump, the row actions, the edit dialog.
- e2e fakes for conversations and messages; the two-context integration test.

### 2.6 Where the documents disagree or are silent (details in section 8)

- TRD 7.3 says "show the error" for `429` on user actions, but TRD 7.7 rule 4 says sends wait "at least `Retry-After`"
  (Q7).
- TRD 8.6 checks "< 80 rows with 2,000 messages"; FQA-04 and the guide say 10,000; TRD 7.4 caps a window at 600 (Q19).
- TRD 7.6 "send confirmed: insert by `seq`" does not say what happens when other people's messages came in between
  (Q4), or when the window does not touch the live end (Q6). "More than 5 pages → reset to the newest page and show
  'Jump to latest'" can be read two ways (Q5).
- TRD 8.1 says `/o/:orgId` shows an "empty state or last conversation" (Q2). TRD 8.8 gives `Alt+↑/↓` to F4 (Q21).
- TRD 7.4 gives every entry `gcTime` 5 minutes, which can drop a failed send 5 minutes after you leave the conversation
  (Q8).
- The contract still marks no property as required (FQ-03, BC-04, "F4 (nice)") (Q25).

---
## 3. Concepts primer (for the owner)

Read this first. Each entry: what it is, a backend analogy, where the plan uses it, an official link. Steps refer to
these entries as **E1 … E15**. The F2 primer (C1 keys, C2 `staleTime`/`gcTime`, C3 invalidation versus removal, C5
mutations, C6 writing answers into the cache, C12 focus, C13 live regions, C16 Playwright requests) and the F3 primer
(D2 optimistic versus invalidate, D3 the people entry, D10 one handler for many rows, D12 two browser contexts) still
apply.

### E1. `setQueryData` with immutable updates, and why reducers must not mutate

**What it is.** The conversation list and each timeline are **one cache entry each** (FE-ADR-003). Every change goes
through `queryClient.setQueryData(key, (current) => reducer(current, input))`. The updater receives the current value and
must return a **new** object for whatever changed and the **same** object for whatever did not. TanStack Query and React
decide "did anything change?" by comparing references (`Object.is`), not by looking inside. If a reducer changes the
cached array in place (`window.messages.push(m)`) and returns the same object, the cache thinks nothing changed: no
component re-renders, and the screen is wrong. Worse, every component that already holds that object now sees half of a
change. If a reducer copies **everything** (`messages.map((m) => ({ ...m }))`), every row gets a new object, every memo
row re-renders, and FR-04 (re-render storms) is back. So the rule is: copy the path to the change, reuse the rest.
`messages.map((m) => (m.id === id ? { ...m, text } : m))` creates one new message and one new array and keeps the other
499 objects. A test can prove both halves: `expect(next).not.toBe(before)` and `expect(next.messages[3]).toBe(before.messages[3])`.

One more rule comes from `async`: a function that awaits a request and then writes must **read the current cache value
after its last `await`**, never a copy taken before the request. Between "request sent" and "response read", other
writes (a send confirmation, an edit) may have changed the entry. The updater form of `setQueryData` gives you the
current value; a `queryFn` reads it with `client.getQueryData(queryKey)` after the `await` and returns synchronously.

**Backend analogy.** An event-sourced aggregate: `apply(state, event) → newState`, a pure function. Mutating the state
in place is like changing a row in the database without writing to the log: readers that compare versions never notice.
"Read after the last await" is optimistic concurrency: never write back a value you read before a slow call.

**Where.** PRs 01–03 (all reducers), Steps 6.1, 7.1, 9.1, 10.1, 11.2. **Docs.**
[`setQueryData`](https://tanstack.com/query/latest/docs/reference/QueryClient#queryclientsetquerydata) ·
[Updating arrays in state](https://react.dev/learn/updating-arrays-in-state)

### E2. Selectors with `select`, and structural sharing

**What it is.** A component that needs only part of a cache entry asks for it with `useQuery({ ...options, select })`.
TanStack runs `select(data)` when the data or the `select` function changes, and re-renders the component only when the
**result** changed. After `select`, TanStack applies **structural sharing**: it compares the new result with the
previous one, deep, and keeps every part that is equal, so an unchanged slice keeps its reference. Two details matter
here. First, `select` must be a stable function (defined at module scope or with `useCallback`); an inline arrow is a
new function on every render and runs again every time. Second, structural sharing compares arrays **by index**: when
older messages are prepended, every index shifts and every row looks "new". So the row selector (Step 4.1) keeps its
own map `key → previous row` and reuses a row object when its fields are equal — the same idea, by key instead of by
index. `usePerson()` (F3) is the small example: each name reads one person with `select`, so a new nickname re-renders
only the rows of that person.

**Backend analogy.** A materialized view with change detection: subscribers are notified only when *their* projection
changed, not when any row of the base table changed.

**Where.** Steps 4.1, 6.2, 8.3, 11.2, 12.2. **Docs.**
[Render optimizations (structural sharing, `select`)](https://tanstack.com/query/latest/docs/framework/react/guides/render-optimizations)

### E3. `React.memo` and stable props

**What it is.** React re-renders a component when its parent re-renders, by default. `memo(Component)` adds a check: if
every prop is the same as last time (`Object.is` per prop), React skips the component and its whole subtree. This only
works when the props really are the same: primitives (strings, numbers, booleans) are compared by value, but objects and
functions are compared by reference. `onClick={() => edit(row.key)}` is a new function on every render, so the memo
check always fails. The fixes used in this repository: (1) pass primitives (`highlighted={row.key === highlightKey}`,
not the whole highlight state); (2) pass objects that come from the cache and keep their reference (E1, E2); (3) pass
**one** stable handler for all rows (`useCallback`) and let the row say who it is with `data-*` attributes (F3 D10); (4)
create formatters once per time zone with `useMemo`. Memoized rows (`MessageRow`, `ConversationListItem`) are what keeps
a busy organization fast on a low-end phone (TRD 8.7, FR-04).

**Backend analogy.** An HTTP `ETag`: the client skips the body when the tag did not change. A new object with the same
content is a new ETag — the cache misses even though nothing changed.

**Where.** Steps 4.2, 6.2, 8.2, 10.2, 12.2. **Docs.** [`memo`](https://react.dev/reference/react/memo) ·
[`useCallback`](https://react.dev/reference/react/useCallback)

### E4. TanStack Virtual: virtual items, `measureElement`, `getItemKey`, `anchorTo: 'end'`, `followOnAppend`, `scrollToIndex`

**What it is.** A virtualizer renders only the rows that are on screen plus a few more (`overscan: 8`). It keeps a list
of **virtual items** — `{ key, index, start, end, size }` — and an empty spacer as tall as all rows together
(`getTotalSize()`), so the scroll bar looks right. `getVirtualItems()` returns the items to render now. Message heights
differ, so each rendered `<li>` gets `ref={virtualizer.measureElement}` and `data-index`; the virtualizer measures the
real height with a `ResizeObserver` and moves the rows below. `estimateSize` is only the first guess. `getItemKey`
returns the **message ID**, never the index: the virtualizer caches heights by key, and React keeps component state by
key, so a key that changes on prepend would throw away every measurement.

Two options keep a chat timeline still. **`anchorTo: 'end'`**: when rows are added or removed at the edges (older
messages on top, a trim), the virtualizer finds the row at the current scroll position *before* the change, finds the
same key *after* it and adjusts the scroll offset so that row does not move — the reader's place survives a prepend.
**`followOnAppend: true`**: when the reader is at the end (`isAtEnd()`, within `scrollEndThreshold`) and a new last row
appears, it scrolls to the new end; it also recognises "append and trim the oldest" as an append. **`scrollToIndex(i,
{ align: 'center' })`** scrolls to a row that may not be rendered or measured yet; it corrects itself while rows are
measured and calls `onSettled(reached)` when it is done. `scrollToEnd()` does the same for the last row. Two traps:
jsdom (Vitest) has no layout, so every row measures 0 px and a Vitest test must stub sizes (Step 12.1); and a row that
changes height after it was measured (an image, a font) must re-measure, which the `ResizeObserver` does.

**Backend analogy.** Keyset paging of the DOM: only the current page of rows exists, and the "cursor" is the scroll
offset. `anchorTo: 'end'` is "keep my cursor on the same row ID even when rows are inserted before it".

**Where.** Steps 4.2, 8.2, 8.4, 12.1. **Docs.**
[Virtualizer API](https://tanstack.com/virtual/latest/docs/api/virtualizer) ·
[Dynamic sizes example](https://tanstack.com/virtual/latest/docs/framework/react/examples/dynamic)

### E5. Mutation scope, and retries with a fixed client ID

**What it is.** A mutation is a tracked async write with retries (F2 C5). Four mutation features carry the send
pipeline:

1. **The ID lives in the variables.** `send(text)` creates `clientMessageId` with `newClientMessageId()` **once**, then
   calls `mutate({ clientMessageId, text })`. TanStack calls `mutationFn(variables)` again for every retry with the
   *same* variables, so every attempt sends the same ID and the server stores the message once (CHT-07). Creating the ID
   inside `mutationFn` would make each retry a new message.
2. **Scope.** `scope: { id: 'send:' + conversationId }` puts all sends of one conversation in a queue: TanStack starts
   a scoped mutation only when no other mutation of the same scope is running (`mutationCache.canRun`). Messages reach
   the server in the order you typed them, even when the first one needs four retries. A queued mutation still runs
   `onMutate` **at once**, so its pending row appears immediately.
3. **Retry rules.** `retry: (failureCount, error) => …` decides per error (network, timeout, 5xx: yes; 409: no);
   `failureCount` is 0 at the first failure. `retryDelay` waits 1, 2, 4, 8 s plus jitter, never less than
   `Retry-After`. While the browser is **offline** (`networkMode: 'online'`, `onlineManager`) or the **tab is hidden**
   (`focusManager`), a waiting retry pauses and continues later; a mutation that starts offline is "paused" from the
   start and runs when the `online` event fires.
4. **Callbacks in the options survive the component.** Callbacks given to `useMutation({ onMutate, onSuccess, onError
   })` are stored with the mutation, so they still run when you leave the conversation before the server answers.
   Callbacks given to `mutate(vars, { onSuccess })` belong to the component and are dropped on unmount. The cache writes
   therefore live in the options.

The plan also uses mutations for **reads that write into another entry** (load older, load newer, jump to `seq`, load
more conversations, Q16): they get the same retries, global error handling (access loss) and — with scope
`history:<id>` — ordering, so a jump never mixes with an older page that was still on its way.

**Backend analogy.** An outbox with an idempotency key per message, processed by one worker per conversation
(partitioned queue): retries reuse the key, the consumer deduplicates, and per-partition order holds.

**Where.** Steps 0.3, 6.1, 7.1, 9.1, 9.4, 10.1. **Docs.** [Mutations (scopes)](https://tanstack.com/query/latest/docs/framework/react/guides/mutations#mutation-scopes) ·
[Network mode](https://tanstack.com/query/latest/docs/framework/react/guides/network-mode) ·
[`onlineManager`](https://tanstack.com/query/latest/docs/reference/onlineManager)

### E6. The Page Visibility API (and window focus)

**What it is.** `document.visibilityState` is `'visible'` when the tab is the active tab of a window that is not
minimized, and `'hidden'` otherwise; the `visibilitychange` event fires when it changes. `document.hasFocus()` says
whether this page has the keyboard focus (another window, the address bar or devtools take it away); the `focus` and
`blur` events on `window` tell you when it changes. TRD 7.7 marks a conversation read only when the person can really
see it: visible **and** focused **and** at the newest message. A small store (Step 11.1) listens to the three events and
React reads it with `useSyncExternalStore` (F2 C13), so only the components that care re-render. A Playwright test makes
the page "hidden" by redefining `document.visibilityState` and dispatching `visibilitychange` in `page.evaluate()` — the
app cannot tell the difference, and no test-only code is needed.

**Backend analogy.** A health signal from the client: you only acknowledge a message (commit the consumer offset) when
the consumer really processed it, not when it was merely delivered.

**Where.** Steps 11.1, 11.2, 11.4. **Docs.**
[Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) ·
[`Document.hasFocus()`](https://developer.mozilla.org/en-US/docs/Web/API/Document/hasFocus) ·
[`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore)

### E7. Optimistic updates with rollback

**What it is.** F3 used no optimistic updates (D2). Edit and delete of your **own** message are different: the server
almost always agrees, and a chat that waits 300 ms before your edit shows feels broken. So `onMutate` changes the cache
**before** the request (the new text, or the tombstone), returns a **snapshot** of the message, and `onError` puts the
snapshot back. Three details make rollback safe. (1) **Version-aware rollback**: the optimistic change keeps the old
`version`; the rollback writes the snapshot only when the cached message still has that version. If a newer version
arrived in the meantime (another device, F5), the rollback leaves it alone. (2) **The server answer replaces the guess**:
`onSuccess` applies the returned message through the normal version gate (`version` is now one higher), so the
`editedAt` time and the normalized text are the server's. (3) **One queue per conversation**: edit and delete share `scope: { id: 'change:' +
conversationId }` (a scope is fixed per `useMutation`, not per call), so two quick changes run one after another and the
second snapshot is taken after the first change. The list preview gets the same treatment when the message is the last
one.

**Backend analogy.** A compensating transaction in a saga: apply locally, call the remote service, and on failure
compensate — but only if nobody changed the record since (a compare-and-set on the version).

**Where.** Steps 10.1, 10.3. **Docs.**
[Optimistic updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates)

### E8. How `React.Profiler` counts renders in a test

**What it is.** `<Profiler id="x" onRender={callback}>` wraps a part of the tree. In development builds (Vitest uses
them) React calls `onRender(id, phase, actualDuration, …)` after every commit in which a component **inside** that
Profiler rendered. Production builds call nothing, so this works in Vitest, not in the Playwright production build. The
trap: a Profiler in the parent's `map()` renders every time the parent renders, even when the memo row inside it is
skipped, so it would count renders that did not happen. The Profiler must sit **inside** the memo boundary: if the row
is skipped, React never reaches its Profiler, and `onRender` is not called. Step 12.1 adds `<RenderProbe id={key}>`, a
Profiler that exists only when `import.meta.env.MODE === 'test'` (Vitest); in builds the condition is false and the
bundler removes it. The test then (1) renders the sidebar and a timeline, (2) clears the counts, (3) applies one
"new message in A" through the real reducers with `setQueryData` inside `act()`, and (4) asserts which ids rendered:
`['conversation:A', 'message:<new id>']` and nothing of B. jsdom has no layout, so the test stubs element sizes to let
the virtualizer render rows (Step 12.1).

**Backend analogy.** Counting database queries in an integration test ("this endpoint runs exactly 2 SELECTs") to
catch N+1 problems: you measure the work, not only the result.

**Where.** Steps 12.1, 12.2. **Docs.** [`<Profiler>`](https://react.dev/reference/react/Profiler) ·
[`act()`](https://react.dev/reference/react/act)

### E9. A window instead of an infinite query (FE-ADR-003)

**What it is.** F3 used `useInfiniteQuery` for read-mostly lists (D1). A timeline is not read-mostly: messages arrive at
the end, edits change rows in the middle, a search jumps into the middle, and memory must stay bounded. So a timeline is
one object, the **window** (TRD 7.6): `messages` (confirmed, sorted by `seq`, unique by `id`), `hasOlder` (more history
before the first message), `hasNewer` (`false` means "the window touches the live end"), `pending` (my unconfirmed
sends) and `highestSeq`. Loading older messages prepends a page; when the window would hold more than 600 messages it
**trims the side far from the reader** and sets the flag of that side (`hasNewer = true` after trimming the newest
side). A jump replaces the window with 25 messages on each side of the target. Every operation is a pure function
`(window, input) → window` (E1), so each rule of TRD 7.6 is one unit test, and F5 can feed real-time events into the
same functions.

**Backend analogy.** A sliding window over a Kafka partition: you hold offsets `[a, b]`, you can seek, page backwards
or forwards, and you drop the far end when the buffer is full. `seq` is the offset; `hasNewer = false` means "I am at the
high-water mark".

**Where.** PRs 02 and 03, Steps 7.1, 8.3. **Docs.**
[TRD 7.6](../TRD.md#76-timeline-window-model) · [FE-ADR-003](../TRD.md#fe-adr-003-tanstack-query-is-the-only-server-state-store-real-time-collections-are-reducer-managed-entries)

### E10. Debouncing, and fake clocks in tests

**What it is.** "Mark as read, debounced 1 s" means: when the conditions become true, wait one second; if anything
changes during that second, start the second again; send only when one quiet second has passed. A burst of changes
(three messages become visible, the tab flickers) therefore sends **one** request with the final value. In React the
timer lives in an effect: the effect starts `setTimeout`, and its cleanup clears it when the inputs change or the
component goes away. Tests never wait for real time (AGENTS.md): Vitest's `vi.useFakeTimers()` with
`vi.advanceTimersByTimeAsync(1_000)`, and Playwright's `page.clock.install()` with `page.clock.runFor(1_000)`, move a fake
clock. The same fake clock skips the 1 + 2 + 4 + 8 s retry delays of a send.

**Backend analogy.** Write coalescing (a Nagle-like buffer): collect changes for a short time, flush once.

**Where.** Steps 9.4, 11.2, 11.4. **Docs.** [Vitest fake timers](https://vitest.dev/api/vi#vi-usefaketimers) ·
[Playwright clock](https://playwright.dev/docs/clock)

### E11. A `QueryCache` subscription (the LRU of timelines)

**What it is.** `queryClient.getQueryCache().subscribe(listener)` calls `listener(event)` for every change in the cache:
`added`, `removed`, `updated`, `observerAdded` (a component started to use a query), `observerRemoved`. TRD 7.4 limits
the app to 20 cached timelines. A small subscriber (Step 7.2) keeps the timeline keys in "last used" order — a `Map`
keeps insertion order, so "touch" is delete-then-set — and when there are more than 20, removes the oldest ones that no
screen uses and that hold no unsent message. Timelines then use `gcTime: Infinity` (Q8): the LRU is the only thing that
evicts them.

**Backend analogy.** A Caffeine or Redis `maxmemory-policy allkeys-lru` cache, with pinned entries that eviction skips.

**Where.** Steps 7.2, 9.3. **Docs.**
[`QueryCache.subscribe`](https://tanstack.com/query/latest/docs/reference/QueryCache#querycachesubscribe)

### E12. The `beforeunload` event

**What it is.** When a page is about to be unloaded (reload, close the tab, type another address), the browser fires
`beforeunload`. A listener that calls `event.preventDefault()` asks the browser to show its own "Leave site? Changes you
made may not be saved." dialog; the page cannot choose the text. Navigations **inside** the app (React Router) do not
unload the page, so they do not fire it — and they do not need to, because the send pipeline keeps working. Pending
sends are memory only in Phase 1 (TRD 7.1), so a reload loses them; the warning gives the person a chance to wait. Add
the listener only while something is pending, because some browsers treat any `beforeunload` listener as a reason to
skip the fast back-forward cache.

**Backend analogy.** A graceful-shutdown hook that refuses `SIGTERM` while the outbox still holds unsent rows — except
that the user decides.

**Where.** Steps 9.3, 9.4. **Docs.**
[`beforeunload`](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event) ·
[Playwright: beforeunload dialogs](https://playwright.dev/docs/dialogs#beforeunload-dialog)

### E13. A disclosure inside a virtualized row (row actions)

**What it is.** Each of your messages needs "Edit" and "Delete". Two buttons on each of 30 visible rows would add 60 tab
stops. The plan uses one "More actions" button per own message that shows the two buttons **inside the row**, below the
text (Q15). This is the ARIA **disclosure** pattern you know from the organization switcher (F2 C14): a real `button`
with `aria-expanded` and `aria-controls`, and content that appears and disappears. Three things are new in a
virtualized list. (1) The open/closed state is `useState` **inside** the memo row, so opening one row re-renders only
that row. (2) The row grows when it opens; `measureElement` sees the new height through the `ResizeObserver` and moves
the rows below — nothing to do by hand, but it is why rows must never have a fixed height. (3) A row that scrolls out of
view is unmounted and its state is lost, so the disclosure closes: acceptable for a small menu, and the reason the edit
form is a `Dialog` (Q14), which lives outside the list. `Esc` closes the disclosure and returns focus to its button.
Destructive actions still use the `ConfirmDialog` from F3. (The HTML Popover API would float the menu above the list,
but positioning it next to its button needs CSS anchor positioning, which not every browser of FQA-11 supports yet.)

**Backend analogy.** None really; think of an expandable row in an admin table.

**Where.** Step 10.2. **Docs.** [ARIA disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) ·
[`aria-expanded`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-expanded)

### E14. Timestamps with microseconds, compared as text

**What it is.** The conversation list is sorted by `lastMessageAt`, which the server sends with database microseconds
(`2026-12-08T09:30:00.123456Z`), and the server breaks ties by `id`. Two easy mistakes: `Date.parse()` keeps only
milliseconds, so `…00.123456Z` and `…00.123999Z` become equal and the tie-break by `id` gives the wrong order; and
comparing the strings directly fails when the number of fraction digits differs (`.12Z` sorts **after** `.123Z` because
`Z` > `3`). `compareInstants()` (Step 0.2) pads the fraction to nine digits and then compares the strings, which is exact
for the RFC 3339 UTC form the backend always sends. Message order never uses time at all: only `seq` (backend TRD 8.3).

**Backend analogy.** `ORDER BY last_message_at DESC, id DESC` on a `timestamptz(6)` column, done in the client.

**Where.** Steps 0.4, 1.1. **Docs.** [RFC 3339 §5.6](https://www.rfc-editor.org/rfc/rfc3339#section-5.6)

### E15. Playwright techniques for this milestone

**What it is.** The mocked e2e tests are the server (TRD 9.5), so they can create situations that are hard to produce
with a real backend:

- **Abort a request**: `route.abort()` makes `fetch` fail like a dropped connection (status 0 in `ApiError`).
- **Hold a response**: the route handler awaits a promise that the test resolves later; meanwhile the test checks the
  pending row, or triggers a second source of the same message (FQA-08), or measures a row before a prepend (FQA-04).
- **Go offline**: `context.setOffline(true)` fires the browser's `offline` event and fails requests; `setOffline(false)`
  fires `online`.
- **Fake time**: `page.clock.install()` before `goto`, then `page.clock.runFor(ms)` (E10).
- **Hide the page**: redefine `document.visibilityState` and dispatch `visibilitychange` in `page.evaluate()` (E6).
- **beforeunload**: `page.close({ runBeforeUnload: true })` fires it; `page.on('dialog')` sees a dialog of type
  `beforeunload` (E12).
- **Geometry**: `locator.evaluateAll(items => items.map(i => i.getBoundingClientRect()))` reads row positions for the
  overlap and "within 2 px" checks — a measurement, not a screenshot (TRD 9.5).

**Backend analogy.** WireMock with fault injection (`Fault.CONNECTION_RESET_BY_PEER`), fixed delays and a controllable
clock.

**Where.** PR 05 and every e2e step. **Docs.** [Mock APIs](https://playwright.dev/docs/mock) ·
[`route.abort()`](https://playwright.dev/docs/api/class-route#route-abort) ·
[`browserContext.setOffline()`](https://playwright.dev/docs/api/class-browsercontext#browser-context-set-offline) ·
[Clock](https://playwright.dev/docs/clock) · [Dialogs](https://playwright.dev/docs/dialogs)

---
## 4. Design

### 4.1 Route tree (new parts in bold)

```text
/o/:orgId                                OrgLayout — sidebar: OrgSwitcher, **ConversationList**, OrgNav, UserMenu
  (index)                                OrgHomePage — "No conversation is open." (Q2: no automatic open)
  **c/:conversationId**                  **ConversationPage (lazy)** — header, timeline, composer; ?seq=<n> (Q13)
  members                                MemberList — **"Message" on active members other than me** (CHT-01)
  invitations, settings                  unchanged
```

Below 768 px the conversation page is a main-pane page: the sidebar is hidden and the header has the Back arrow to
`/o/:orgId` (`activePane()` needs no change: only the org home shows the list).

### 4.2 Screens

```text
Sidebar (≥ 768 px, and the org home on a phone)          Conversation page
┌──────────────────────────────┐   ┌────────────────────────────────────────────────────────────┐
│ Acme Design ▾                │   │ ←  احمد                                     (h1, dir=auto)   │
│ DIRECT MESSAGES              │   ├────────────────────────────────────────────────────────────┤
│ (A) احمد                  3  │   │ ──────── Tuesday, December 15, 2026 ────────                │
│     سلام! جلسه‌ی فردا …        │   │ (A) احمد   09:12                                            │
│ (S) Sara                     │   │     سلام! جلسه‌ی فردا ساعت ۱۰ صبح است.                         │
│     You: Deploy done.        │   │ ─────────────── New messages ───────────────                │
│ (?) Removed member           │   │ (M) @mehmet  09:15                                    [⋯]   │
│     This message was deleted.│   │     Thanks! 🙏  (edited)                                     │
│ [Show more]                  │   │     Kick-off at 10:00            Sending…                    │
│ Members · Settings           │   │     Second line                  Not sent. [Retry] [Delete]  │
│ @mehmet                      │   │                               [ ↓ New messages | Jump to latest ]│
└──────────────────────────────┘   ├────────────────────────────────────────────────────────────┤
                                   │ You are offline. Messages will be sent when you are back online.│
                                   │ [ Write a message …                               ] [Send] │
                                   └────────────────────────────────────────────────────────────┘
```

- **Sidebar item** (`ConversationListItem`, memo): avatar initial and name from `memberLabel()` via the people entry
  (TRD 8.11; "Removed member" for a peer who left); the preview on a second line, plain text, one line, `dir="auto"`,
  `truncate`; "You: " before my own last message (Q22); "This message was deleted." when `deletedAt` is set, else
  " (edited)" after the text when `editedAt` is set (backend TRD 9.2); an unread badge (`99+` above 99) with the
  screen-reader text "3 unread messages"; the name is bold when unread. `NavLink` with `aria-current="page"` for the open
  conversation. Only `DIRECT` items show in F4 (Q1).
- **Conversation page**: `PaneHeader` with the peer's label (`<MemberName>`, `h1` is the focus target after navigation,
  F2 C12); the virtualized `Timeline` (a labelled `section`, "Messages with {{name}}"); a note line above the composer
  (offline, or the CHT-12 text); the composer ("Message to {{name}}").
- **Rows**: a day divider per day in the **profile time zone** (TRD 7.11); the "New messages" divider frozen at open
  (Q12); sender header (avatar, name, time) only when the previous row is not from the same sender within 5 minutes
  (Q22); "(edited)"; "This message was deleted." in place of the text; own pending rows "Sending…" / "Sending again…";
  failed rows "Not sent." with **Retry** (Q9) and **Delete**; a "More actions" button on own confirmed, not deleted
  messages (Q15). The row of a `?seq=` jump is highlighted (`data-highlighted`, `bg-accent-soft`, `aria-current="true"`).
- **The pill** (bottom end of the timeline): "Jump to latest" while the window does not touch the live end
  (`hasNewer`); "New messages" when rows were added at the end while the reader was scrolled up. Click → newest page or
  `scrollToEnd()`.

### 4.3 Modules, files and dependency direction

```mermaid
flowchart LR
    app["app/ (routes, shell, main.tsx)"] --> composer
    app --> timeline
    app --> conversations
    app --> members
    composer["features/composer<br/>send pipeline"] --> timeline
    composer --> conversations
    timeline["features/timeline<br/>window, rows, history, edit, delete, LRU"] --> conversations
    timeline --> members
    conversations["features/conversations<br/>list, DM open, read state"] --> members
    members --> organizations
    composer & timeline & conversations & members --> shared["shared/ (api, lib, ui, content)"]
```

Feature imports go one way (Q20, a new row in TRD 6.2): `composer → timeline → conversations → members →
organizations`. The member list gets the "Message" action as a callback from `app/routes/MembersPage.tsx`, so `members`
never imports `conversations`. The conversation page in `app/` wires the timeline's "readable sequence number" to the
conversations' `useMarkRead()`.

| Module | New or changed files |
| --- | --- |
| `shared/api` | `models.ts` (nested strict chat types), **`chat.ts`** (sequence checks at the boundary, history page reader), `query-keys.ts` (chat mutation keys, `conversationOfKey()`), `problem.ts` (`NOT_ACTIVE_MEMBERS`), `retry-policy.ts` (send rule), `index.ts` |
| `shared/lib` | `datetime.ts` (`createDayKey`), **`instants.ts`** (`compareInstants`), **`page-attention.ts`** (visible and focused store) |
| `shared/ui` | **`use-page-attention.ts`**, **`RenderProbe.tsx`** (test-only Profiler, Q18) |
| `features/conversations` | **`model/conversation-list.ts`**, **`model/read-gate.ts`**, **`model/preview.ts`**; **`api/queries.ts`**, **`api/mutations.ts`** (load more, open DM, read), **`api/cache.ts`** (write a conversation into list, detail and people), **`api/use-mark-read.ts`**; **`ui/ConversationList.tsx`**, **`ui/ConversationListItem.tsx`**, **`ui/ConversationHeader.tsx`**; `index.ts` |
| `features/timeline` | **`model/timeline-window.ts`**, **`model/pending.ts`**, **`model/gap-fill.ts`**, `model/timeline-row.ts` (types), **`model/timeline-rows.ts`** (row builder), **`model/pill.ts`**, **`model/seq-param.ts`**; **`api/history-api.ts`** (GET pages), **`api/queries.ts`**, **`api/history.ts`**, **`api/lru.ts`**, **`api/message-changes.ts`** (edit, delete); `ui/Timeline.tsx`, `ui/MessageRow.tsx`, **`ui/SenderName.tsx`**, **`ui/ConversationTimeline.tsx`**, **`ui/TimelinePill.tsx`**, **`ui/MessageActions.tsx`**, **`ui/EditMessageDialog.tsx`**; `index.ts` |
| `features/composer` | **`api/send.ts`**, **`ui/ComposerNote.tsx`**; `index.ts` |
| `features/members` | `model/member-actions.ts` (`canMessage`), `ui/MemberRow.tsx` (Message button), `ui/MemberList.tsx` (`onMessage` prop) |
| `app` | **`routes/ConversationPage.tsx`**, **`conversation-exit.ts`**, **`shell/use-pending-sends-guard.ts`**, **`shell/use-conversation-keys.ts`** (Q21), `router.tsx`, `main.tsx`, `routes/{OrgLayout,MembersPage,ShellPreviewPage}.tsx` |
| `mocks` | `sample-data.ts` (new row type, sample people) |
| `e2e` | **`support/fake-conversations.ts`**, **`support/chat-data.ts`**, **`support/timeline.ts`** (row geometry), **`support/page-state.ts`** (visibility), `support/fake-api.ts`, `support/auth-flow.ts`; **`conversations/{list,read}.spec.ts`**, **`timeline/{history,send,edit-delete}.spec.ts`** |
| `e2e-integration` | **`messages.spec.ts`** |

All rules of AGENTS.md hold: `model/` files are pure TypeScript (the gap fill takes the fetch function as an argument);
only `shared/api` calls `fetch`; no new storage key (pending sends are memory only, TRD 7.1); no new HTML sink (rows
use `MessageText`); no new dependency.

### 4.4 Cache keys, mutation keys and scopes

| Query key | Holds | `staleTime` / `gcTime` | Written by |
| --- | --- | --- | --- |
| `['org', o, 'conversations']` | `ConversationListState` (TRD 7.5) | ∞ / 5 min (the sidebar always observes it) | `queryFn` (page 1, merged into what is cached: reconcile), load more, DM open, send confirmed, edit/delete confirmed (preview), read confirmed, conversation exit |
| `['org', o, 'conversation', id]` | `Conversation` detail | 30 s / 5 min | `queryFn`, DM open, read confirmed, send confirmed (same writer as the list, `api/cache.ts`) |
| `['org', o, 'conversation', id, 'timeline']` | `TimelineWindow` (TRD 7.6) | ∞ / **∞**, at most 20 entries (LRU, Q8) | `queryFn` (open, or merge the newest page on every open, Q3), history mutations, send pipeline, edit/delete, conversation exit |
| `['org', o, 'people']` | names (TRD 8.11) | ∞ | history `people`, `otherUser` of every conversation response, `PARTICIPANT_NOT_ACTIVE` (`markRemoved`) |

| Mutation | `mutationKey` | `scope.id` | Retry (TRD 7.3) |
| --- | --- | --- | --- |
| Load more conversations | `['org', o, 'conversations', 'more']` | `conversations:<o>` | reads |
| Open a DM | `['org', o, 'conversations', 'direct']` | — | network, 408, 5xx; 3 |
| Older, newer, jump, latest | `['org', o, 'conversation', id, 'history']` | `history:<id>` | reads (Q16) |
| Send | `['org', o, 'conversation', id, 'send']` | `send:<id>` | send rule: network, timeout, 408, 429 (Q7), 5xx; 5 attempts; 1, 2, 4, 8 s + jitter, at least `Retry-After` |
| Edit, delete | `['org', o, 'conversation', id, 'edit' \| 'delete']` | `change:<id>` | network, 408, 5xx; 3 |
| Mark as read | `['org', o, 'conversation', id, 'read']` | `read:<id>` | network, 408, 5xx; 3 |

Every key starts with `['org', orgId]`, so the F2 access-loss handler sees every failure. Every conversation key has
the conversation ID at index 3, so the new conversation exit (Step 7.3) sees `CONVERSATION_NOT_FOUND` with its ID.

### 4.5 Flows

**Open a conversation** (Q3: one request per open brings a cached timeline up to date)

```mermaid
sequenceDiagram
    participant U as Person
    participant P as ConversationPage
    participant Q as Query cache
    participant B as Backend
    U->>P: click "احمد" in the sidebar
    P->>Q: useQuery(detail) · useQuery(timeline, refetchOnMount: 'always')
    alt timeline not cached
        Q->>B: GET /messages?limit=50 (newest first)
        B-->>Q: items, hasMore, people
        Q->>Q: openWindow(): reverse to seq ASC, hasOlder = hasMore, hasNewer = false
    else cached at the live end
        Q->>B: GET /messages?limit=50
        Q->>Q: refreshNewest(current after the await): merge by id, or replace when the gap is larger than a page
    end
    Q-->>P: rows via select (row builder reuses unchanged rows)
    P->>P: Timeline scrolls to the end, the unread marker is frozen (Q12)
    Note over P: visible + focused + newest row on screen → after 1 s: PUT /read
```

**Send with an automatic retry** (TRD 7.7; CHT-07)

```mermaid
sequenceDiagram
    participant C as Composer
    participant S as useSendMessage
    participant Q as Query cache
    participant B as Backend
    C->>S: send("Kick-off at 10:00")
    S->>S: clientMessageId = newClientMessageId() — ONCE
    S->>Q: onMutate: addPending({clientMessageId, text, sending})
    S->>B: POST /messages {clientMessageId, text}
    Note over S,B: connection drops (status 0)
    S->>Q: markPending(retrying)
    S->>S: wait 1 s + jitter (pauses while offline or hidden)
    S->>B: POST /messages {SAME clientMessageId, text}
    B-->>S: 201 (or 200: stored earlier)
    S->>Q: confirmSend: remove pending, insert by seq (dedupe by id)
    alt seq > last + 1 (others wrote meanwhile, Q4)
        S->>B: GET ?afterSeq=last&beforeSeq=seq (gap fill, ≤ 5 pages)
        S->>Q: applyGapFill
    end
    S->>Q: list: applyMessageCreated(me) → moves to top, my read position = seq
```

**Load older messages** (TRD 7.6, 8.6; FQA-04)

```mermaid
sequenceDiagram
    participant T as Timeline
    participant H as history mutation (scope history:id)
    participant Q as Query cache
    participant B as Backend
    T->>T: first rendered index < 10 and hasOlder
    T->>H: loadOlder()
    H->>Q: read window: beforeSeq = messages[0].seq
    H->>B: GET ?beforeSeq=<first>&limit=50
    B-->>H: 50 older (newest first)
    H->>Q: prependOlder(current, page, requestedBeforeSeq) → ignored if the window moved meanwhile
    Q-->>T: rows (+50 on top, maybe −50 at the end with hasNewer = true)
    T->>T: anchorTo 'end' keeps the top visible row still (±2 px)
```

**Edit with rollback** (E7; CHT-14)

```mermaid
sequenceDiagram
    participant R as Row actions
    participant E as useEditMessage (scope change:id)
    participant Q as Query cache
    participant B as Backend
    R->>E: edit(messageId, newText)
    E->>Q: onMutate: snapshot = message, then applyLocalEdit (same version)
    E->>B: PATCH /messages/{messageId} {text}
    alt 200
        B-->>E: message (version + 1)
        E->>Q: applyMessagePatch (version gate) · list preview if it is the last message
    else error (403, 429, 5xx after retries)
        E->>Q: restoreMessage(snapshot) only if version is still the snapshot's
        E->>R: notice with the error text
    else 409 MESSAGE_DELETED
        E->>Q: restore, then reload that one row: GET ?afterSeq=seq−1&beforeSeq=seq+1
    end
```

### 4.6 A pending row

```mermaid
stateDiagram-v2
    [*] --> sending: send(text) · onMutate
    sending --> retrying: retryable failure (network, 408, 429, 5xx)
    retrying --> retrying: another retryable failure (≤ 5 attempts)
    sending --> confirmed: 200 / 201
    retrying --> confirmed: 200 / 201
    sending --> confirmed: the same clientMessageId arrives in a history page (FQA-08)
    retrying --> confirmed: the same clientMessageId arrives in a history page
    sending --> failed: non-retryable error, or the 5th attempt failed
    retrying --> failed
    failed --> sending: Retry (same clientMessageId)
    failed --> [*]: Delete (local only)
    confirmed --> [*]: row becomes a normal message (key changes to the message id)
```

Offline is not a state of the row: the mutation is paused, the row says "Sending…", and the note above the composer
says that the browser is offline.

### 4.7 Error codes in F4

| Code | Where | What the person sees | Cache |
| --- | --- | --- | --- |
| `NOT_A_MEMBER`, `ORGANIZATION_NOT_FOUND` | any | F2 access loss: back to `/orgs`, notice | `['org', o]` removed |
| `CONVERSATION_NOT_FOUND` | detail, history, send, edit, delete, read | back to `/o/:orgId` if that conversation is open; notice "We could not find this conversation." | list item and every `['org', o, 'conversation', id, …]` removed (Q17) |
| `NOT_ACTIVE_MEMBERS` (422) | DM open | notice "Some people are not active members of this organization." | none |
| `PARTICIPANT_NOT_ACTIVE` (409) | send | the row fails ("Not sent.", text of the code), Retry hidden; composer disabled with the CHT-12 text | `markRemoved(peer)` |
| `MESSAGE_DELETED` (409) | edit | notice; the row is reloaded and shows "This message was deleted." | that message replaced |
| `FORBIDDEN` (403), `MESSAGE_NOT_FOUND` (404) | edit, delete | notice; rollback | rollback |
| `RATE_LIMITED` (429) | send | automatic retry after `Retry-After` (Q7); after the 5th attempt the row fails | — |
| `RATE_LIMITED` (429) | edit, delete | notice; rollback | rollback |
| `VALIDATION_FAILED`, `PAYLOAD_TOO_LARGE` | send | the row fails with the code's text; Retry hidden (Q9) | — |
| network, 5xx | reads | TanStack retries; then `InlineError` with "Try again" (timeline) or the row stays failed (send) | — |
| `UnsafeSequenceError` (not an `ApiError`) | any chat response | `errorFallback.server` text; the response is dropped (FE-ADR-010) | none |

### 4.8 TRD edits for your answers (done)

Recorded on 21 December 2026, during planning. Frontend TRD 0.5.0 changes: 6.2 (feature import direction, Q20); 7.4 (timelines
`gcTime: Infinity` and the LRU rules, Q8; F4 mutation keys and scopes; history loads as mutations, Q16); 7.5 (`pages` in
the list state, reconcile keeps the cursor of later pages; `kind` not filtered, Q1); 7.6 (catch-up on open, Q3; a
confirmed send with a gap is gap-filled, Q4; the "more than 5 pages" rule, Q5; sending while `hasNewer`, Q6; a
confirmed REST message removes the pending item with the same `clientMessageId`); 7.3 and 7.7 (429 on sends, Q7; manual
Retry only for transient errors, Q9; `beforeunload` also for failed rows, Q11; composer disabled for a peer who left,
Q10); 7.9 (`CONVERSATION_NOT_FOUND` as a global conversation exit, Q17); 8.1 (`/o/:orgId` shows the empty state, Q2;
`?seq=` lifecycle, Q13); 8.6 (FQA-04 with 10,000 messages and the 600 window, Q19; pill rules; highlight); 8.7
(`RenderProbe`, Q18); 8.8 (`Alt+↑/↓`, Q21); 9.5 (visibility in e2e, render counts); 11 and 12.2 (BC-04 and FQ-03
stay open, Q25); 3 (FQA-04 wording). The changelog has the 0.5.0 entry. `AGENTS.md` gained: the one-way chat imports
(Q20), effects that only start a cache mutation (Q16), the reducer and "read after the last `await`" rules, `RenderProbe`
and hiding a page in e2e (Q18, E6), and work packages from a milestone prompt. The guide gained the F4 decisions, the
agent prompt link, notes in F5, F6 and F7, a learning-path row and the moved FQ-03 row.

---

## 5. PR order

Each PR is one branch (`mf4/pr<NN>`), about 400 changed lines or fewer (generated files, locale JSON and docs
excluded), and ends with `npm run verify` green and a report in section 9. After PR 00, PRs 01, 02 and 05 can run in
parallel; PR 04 needs only PR 02.

| PR | Title | Main files | Est. lines | Depends on | Status |
| --- | --- | --- | --- | --- | --- |
| 00 | Answers, models, keys and shared helpers | `shared/api/{models,chat,query-keys,problem,retry-policy,index}.ts`; `shared/lib/{datetime,instants,equal}.ts`; `en.json` (+ tests) | 300 | — | Step 0.1 done in planning |
| 01 | Conversation list model | `features/conversations/model/{conversation-list,preview}.ts` (+ tests), `index.ts` | 420 | 00 | |
| 02 | Timeline window model | `features/timeline/model/timeline-window.ts` (+ test) | 430 | 00 | |
| 03 | Pending sends and the gap fill | `features/timeline/model/{pending,gap-fill}.ts` (+ tests), `timeline-window.ts` | 330 | 02 | |
| 04 | The row selector | `features/timeline/model/{timeline-row,timeline-rows}.ts` (+ test), `ui/{MessageRow,SenderName,Timeline}.tsx`, `mocks/sample-data.ts`, `ShellPreviewPage.tsx` | 420 | 02 | |
| 05 | e2e fakes for conversations | `e2e/support/{fake-conversations,chat-data,fake-api,auth-flow}.ts` | 420 | 00 | |
| 06 | Sidebar list and starting a DM | `features/conversations/{api/*,ui/*,index}`, `app/routes/{OrgLayout,MembersPage}.tsx`, `features/members/{model/member-actions,ui/MemberRow,ui/MemberList}`, `e2e/conversations/list.spec.ts` | 450 | 01, 05 | |
| 07 | Timeline data layer | `features/timeline/api/{history-api,queries,history,lru}.ts` (+ tests), `app/conversation-exit.ts` (+ test), `main.tsx` | 420 | 03, 06 | |
| 08 | Conversation page and the virtualized timeline | `app/router.tsx`, `app/routes/ConversationPage.tsx`, `features/timeline/{model/{pill,seq-param},ui/{ConversationTimeline,Timeline,TimelinePill}}`, `features/conversations/ui/ConversationHeader.tsx`, `e2e/timeline/history.spec.ts` | 480 | 04, 07 | |
| 09 | The send pipeline | `features/composer/{api/send,ui/ComposerNote}` (+ test), `MessageRow.tsx` (pending, failed), `ConversationPage.tsx`, `app/shell/use-pending-sends-guard.ts`, `e2e/timeline/send.spec.ts` | 470 | 08 | |
| 10 | Edit and delete | `features/timeline/{api/message-changes,ui/MessageActions,ui/EditMessageDialog}` (+ test), `timeline-window.ts`, `ConversationTimeline.tsx`, `shared/lib/message-text.ts` (moved from the composer), `e2e/timeline/edit-delete.spec.ts` | 450 | 09 | |
| 11 | Mark as read and keyboard navigation | `shared/lib/page-attention.ts`, `shared/ui/use-page-attention.ts`, `features/conversations/{model/read-gate,api/use-mark-read}` (+ tests), `ConversationPage.tsx`, `app/shell/use-conversation-keys.ts`, `e2e/conversations/read.spec.ts` | 430 | 08 | |
| 12 | Render isolation | `shared/ui/RenderProbe.tsx`, `src/test/fake-layout.ts`, `features/timeline/ui/render-isolation.test.tsx` | 240 | 09, 11 | |
| 13 | Integration test and milestone close | `e2e-integration/messages.spec.ts`, guide, `README.md`, this plan | 220 | 10, 11, 12 | |

### 5.1 Work packages for one agent

The PRs above suit a person who types the code and learns on the way. An agent that implements the whole milestone
loads less context when it groups work by the files it touches. The agent prompt
[`prompts/milestone_f4.md`](prompts/milestone_f4.md) runs unattended: it uses these six work packages on one branch,
one commit each, decides where the documents do not fit and logs each decision with its effects ([section
9](#9-reports)). Every plan step belongs to exactly one package.

| WP | Title | Plan steps | Ends with |
| --- | --- | --- | --- |
| 1 | Data foundations (pure TypeScript, plus the row UI that the new row type needs) | 0.1 (check), 0.2, 0.3, 0.4, 1.1, 1.2, 2.1, 2.2, 3.1, 3.2, 4.1, 4.2, 8.1, and the `model/` or `shared/lib` parts of 9.2 (`PERMANENT_SEND_ERRORS`, `canRetrySend`), 10.1 (`findMessage`, `applyLocalEdit`, `applyLocalDelete`, `restoreMessage`), 10.2 (`message-text.ts` moves to `shared/lib`), 11.1 (`page-attention.ts`), 11.2 (`read-gate.ts`), 11.3 (`neighbour.ts`) | `npm run verify` |
| 2 | e2e fakes, sidebar list, starting a DM, the conversation route | 5.1, 6.1, 6.2, 6.3, 6.4 | `npm run verify` |
| 3 | Timeline data layer, conversation page, virtualized timeline | 7.1, 7.2, 7.3, 8.2, 8.3, 8.4 | `npm run verify` |
| 4 | Sending, editing, deleting | 9.1, 9.2, 9.3, 9.4, 10.1 (hook), 10.2 (UI), 10.3 | `npm run verify` |
| 5 | Mark as read, keyboard, render isolation | 11.1 (hook), 11.2 (hooks), 11.3 (wiring, keys), 11.4, 12.1, 12.2 | `npm run verify` |
| 6 | Integration test and milestone close | 13.1, 13.2, the milestone report | `npm run verify`, `npm run test:integration` |

---
## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR (or work package, 5.1) ends with `npm run verify` green and
a report in section 9. The code implements **your answers** of section 8 (the recommended option of each question); a
step names the question where an answer shaped the code. Code that is only styling (long class lists) is shortened;
logic is complete.

**How to run the app against the local backend** (used in many "How to check it yourself" parts): in `../lalo-backend`
run `make up`, `make run`, then `make seed` in a second terminal; here run `npm run dev` and open
<http://127.0.0.1:3000>. Sign in as `mehmet@acme.test` or `ines@acme.test` (password `Local-dev-pass-1`); the seed gives
them a DM with 40 messages. The TanStack Query Devtools button is at the bottom start corner in `npm run dev`: open it,
filter by `timeline` or `conversations`, and click an entry to see the window or the list state. React DevTools
(browser extension) → Components → ⚙ → "Highlight updates when components render" shows re-renders as flashing boxes.

### PR 00 — Answers, models, keys and shared helpers (`mf4/pr00`)

#### Step 0.1 — Check the recorded answers (done in planning)

**Why.** The TRD wins over the plan (AGENTS.md). Your answers were written into frontend TRD 0.5.0, its changelog,
`AGENTS.md` and the guide on 21 December 2026, during planning ([4.8](#48-trd-edits-for-your-answers-done)). This step
makes sure nothing drifted before code depends on it. F3 PR 01 did the same.

**Concepts.** None new.

**Files.** None, unless a check fails: then `docs/TRD.md`, `docs/TRD-changelog.md`, `AGENTS.md` or
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md`.

**Key code.** No code. The checklist:

- The TRD header says 0.5.0 and 21 December 2026; `docs/TRD-changelog.md` starts with the 0.5.0 entry.
- For each question in section 8, the TRD sections in its `Applied` line say what the answer says.
- `AGENTS.md` has the one-way chat imports, the effect rule, the reducer rule, `RenderProbe` and the work-package note.
- The guide's "At a glance" row for F4 and its F4 "Decisions" paragraph match section 8.

**Tests.** None (documents).

**How to check it yourself.** Before the first commit of F4: `git diff -- docs AGENTS.md` shows exactly the planning
changes (TRD, changelog, guide, `AGENTS.md`) and the new `docs/plans/f4_prs.md`. Search the TRD for "F4 Q" — every
hit names a question whose answer is in section 8.

**Common mistakes.** "Fixing" the TRD to match code that drifted later (fix the code); committing
`docs/plans/prompts/` (git-ignored on purpose).

**Review checklist.** The planning documents go into the first F4 commit together, unchanged unless a check failed.

#### Step 0.2 — Strict chat models and sequence checks at the boundary

**Why.** The generated types mark every response field optional (FQ-03), and `Strict<>` in `models.ts` is shallow: today
`conversation.otherUser.username` has the type `string | null | undefined`, and nothing checks that `seq` is a safe
integer. F4 reads these fields in every row, so the models must say what the backend always sends (backend TRD 9.2),
and every sequence number must pass `toSeq()` once, where it enters the app (FE-ADR-010).

**Concepts.** TRD 7.3 (strict models), FE-ADR-010 (`toSeq()` throws `UnsafeSequenceError` for a value that is not a safe
non-negative integer; the request then fails like a contract error and nothing reaches the cache), F3 Step 0.1 (nested
strict types).

**Files.** `src/shared/api/models.ts`, **`src/shared/api/chat.ts`** (+ `chat.test.ts`), `src/shared/api/index.ts`.

**Key code.**

```ts
// src/shared/api/models.ts — replace the chat types (the nested objects are strict too)
export type SystemEvent = Strict<Schemas['SystemEventResponse']>;
export type Person = Strict<Schemas['PersonResponse']>;
export type MessagePreview = Strict<Omit<Schemas['MessagePreviewResponse'], 'system'>> & {
  readonly system: SystemEvent | null;
};
export type Message = Strict<Omit<Schemas['MessageResponse'], 'system'>> & {
  readonly system: SystemEvent | null;
};
export type Conversation = Strict<
  Omit<Schemas['ConversationResponse'], 'otherUser' | 'lastMessage'>
> & {
  readonly otherUser: Person | null; // null in groups
  readonly lastMessage: MessagePreview | null; // null before the first message
};
/** History page (backend TRD 9.2): no cursor; `hasMore` means "another message in this direction". */
export interface MessagePage {
  readonly items: readonly Message[];
  readonly hasMore: boolean;
  readonly people: readonly Person[];
}
```

```ts
// src/shared/api/chat.ts
import { toSeq, type Seq } from '@/shared/lib/seq';
import type { Conversation, Message, MessagePage, Person } from './models';
import type { PersonName } from './people';

/**
 * Chat responses at the boundary (FE-ADR-010, TRD 7.10). Every sequence number must be a safe integer, or toSeq()
 * throws UnsafeSequenceError: the request fails like a contract error and nothing reaches the cache.
 * The checks return the same object, so they cost nothing for the cache (E1).
 */
export function checkMessage<M extends { readonly seq: number }>(message: M): M {
  toSeq(message.seq);
  return message;
}

export function checkConversation(conversation: Conversation): Conversation {
  toSeq(conversation.lastSeq);
  toSeq(conversation.lastReadSeq);
  toSeq(conversation.unreadCount);
  if (conversation.lastMessage !== null) toSeq(conversation.lastMessage.seq);
  return conversation;
}

export function checkPage(page: MessagePage): MessagePage {
  for (const message of page.items) checkMessage(message);
  return page;
}

export function personName(person: Person): PersonName {
  return {
    userId: person.userId,
    username: person.username,
    nickname: person.nickname,
    status: person.status,
  };
}

/** The changes that F5 events and the edit and delete answers carry (contracts/realtime/schemas). */
export interface MessageEdit {
  readonly id: string;
  readonly seq: Seq;
  readonly version: number;
  readonly text: string;
  readonly editedAt: string;
}
export interface MessageDeletion {
  readonly id: string;
  readonly seq: Seq;
  readonly version: number;
  readonly deletedAt: string;
}
export type MessageChange = MessageEdit | MessageDeletion;

/** A full message (an edit or delete answer) as the change it carries. */
export function changeOf(message: Message): MessageChange {
  const { id, seq, version } = message;
  if (message.deletedAt !== null) return { id, seq, version, deletedAt: message.deletedAt };
  return { id, seq, version, text: message.text ?? '', editedAt: message.editedAt ?? message.createdAt };
}
```

Export the new names from `shared/api/index.ts` (`export * from './chat';`).

**Tests** (`chat.test.ts`).

- `FE-ADR-010: a message with an unsafe seq throws UnsafeSequenceError` — `seq: 2 ** 53` and `seq: -1`.
- `FE-ADR-010: a conversation checks lastSeq, lastReadSeq, unreadCount and the preview seq` — one bad field at a time.
- `FE-ADR-010: a valid page comes back as the same object` — `expect(checkPage(page)).toBe(page)`.
- `CHT-15: changeOf turns a tombstone into a deletion and a live message into an edit`.

**How to check it yourself.** `npm run typecheck`. In your editor, hover `Conversation['otherUser']`: it shows
`Person | null`, and `Person['username']` shows `string | null` (no `undefined`).

**Common mistakes.** `as Conversation` casts in callers instead of the one documented assumption in `unwrapModel()`;
copying the object in a check (`{ ...m, seq: toSeq(m.seq) }`), which gives every message a new reference (E1);
forgetting that `unreadCount` is an `int64` too.

**Review checklist.** No `as` outside `unwrapModel`/`unwrapPage`; the checks return their input; the nested types
match `contracts/openapi.json`.

#### Step 0.3 — Keys, the error code and the send retry rule

**Why.** Every F4 request needs a key that starts with `['org', orgId]` (access loss, TRD 7.9) and, for conversation
requests, the conversation ID at index 3 (conversation exit, Q17). The DM open can fail with `NOT_ACTIVE_MEMBERS`,
which `ErrorCodes` lacks. Sends need their own retry rule (TRD 7.3, 7.7): more attempts than other writes, and
`429` included (Q7).

**Concepts.** F2 C1 (key factory), F2 C5 and E5 (retry functions, `failureCount` starts at 0), TRD 7.3.

**Files.** `src/shared/api/query-keys.ts` (+ test), `src/shared/api/problem.ts`, `src/shared/api/retry-policy.ts`
(+ test), `src/shared/api/index.ts`.

**Key code.**

```ts
// src/shared/api/query-keys.ts — additions to mutationKeys
  moreConversations: (orgId: string) => ['org', orgId, 'conversations', 'more'] as const,
  openDirect: (orgId: string) => ['org', orgId, 'conversations', 'direct'] as const,
  history: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'history'] as const,
  send: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'send'] as const,
  editMessage: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'edit'] as const,
  deleteMessage: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'delete'] as const,
  markRead: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'read'] as const,
```

```ts
// src/shared/api/query-keys.ts — new helpers
/** ['org', orgId, 'conversation', id, …] → both IDs; any other key → null (TRD 7.9, Q17). */
export function conversationOfKey(
  key: readonly unknown[] | undefined,
): { readonly orgId: string; readonly conversationId: string } | null {
  if (key?.[0] !== 'org' || key[2] !== 'conversation') return null;
  const orgId = key[1];
  const conversationId = key[3];
  return typeof orgId === 'string' && typeof conversationId === 'string'
    ? { orgId, conversationId }
    : null;
}

/** ['org', orgId, 'conversation', id, 'timeline'] (TRD 7.4): the LRU and the beforeunload guard look for these. */
export function isTimelineKey(key: readonly unknown[]): boolean {
  return key.length === 5 && key[0] === 'org' && key[2] === 'conversation' && key[4] === 'timeline';
}
```

```ts
// src/shared/api/problem.ts — add to ErrorCodes
  /** 422 on POST /direct: the person is not an active member (backend TRD 9.5). */
  NOT_ACTIVE_MEMBERS: 'NOT_ACTIVE_MEMBERS',
```

```ts
// src/shared/api/retry-policy.ts — additions
/** TRD 7.7 rule 4: up to 5 attempts (1 + 4 retries). */
export const MAX_SEND_ATTEMPTS = 5;

/**
 * A send failure that may work later: network or timeout (status 0), 408, 429 (Q7: wait for Retry-After) and 5xx.
 * The server deduplicates by clientMessageId (CHT-07), so a repeat is always safe. Also decides whether a failed row
 * offers "Retry" (Q9).
 */
export function isTransientSendError(error: unknown): boolean {
  if (!isApiError(error)) return false;
  const { status } = error;
  return status === 0 || status === 408 || status === 429 || (status >= 500 && status < 600);
}

export function shouldRetrySend(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_SEND_ATTEMPTS - 1 && isTransientSendError(error);
}

/** 1, 2, 4, 8 s plus up to 0.5 s jitter (TRD 7.7), never less than Retry-After. `failureCount` starts at 0. */
export function sendRetryDelay(
  failureCount: number,
  error: unknown,
  random: () => number = Math.random,
): number {
  const backoff = 1_000 * 2 ** Math.min(failureCount, 3) + Math.floor(random() * 500);
  return isApiError(error) && error.retryAfterMs !== null
    ? Math.max(error.retryAfterMs, backoff)
    : backoff;
}
```

```ts
// src/shared/api/index.ts — the index uses named exports: add the new names to the existing lines
export { queryKeys, mutationKeys, orgIdOfKey, conversationOfKey, isTimelineKey } from './query-keys';
export {
  queryRetryDelay,
  shouldRetryQuery,
  writeRetryDelay,
  shouldRetryIdempotentWrite,
  shouldRetryIdempotentPost,
  MAX_SEND_ATTEMPTS,
  isTransientSendError,
  shouldRetrySend,
  sendRetryDelay,
} from './retry-policy';
```

**Tests.**

- `query-keys.test.ts` → `TRD 7.9: every chat mutation key starts with ['org', orgId] and carries the conversation ID`;
  `conversationOfKey reads the IDs and ignores other keys`; `isTimelineKey matches only timeline keys`.
- `retry-policy.test.ts` → `CHT-07: a send retries network errors, timeouts, 408, 429 and 5xx`;
  `CHT-07: a send stops after 5 attempts` (`shouldRetrySend(3, e)` true, `(4, e)` false);
  `CHT-12: 409 PARTICIPANT_NOT_ACTIVE is never retried`; `TRD 7.7: delays are 1, 2, 4, 8 s plus jitter` (inject
  `random: () => 0` and `() => 0.999`); `TRD 7.7: never shorter than Retry-After`.

**How to check it yourself.** `npm test -- retry-policy query-keys`. Read the test names aloud: they are the rules of
TRD 7.3 and 7.7.

**Common mistakes.** Counting attempts from 1 (`failureCount` is 0 at the first failure, so `< 4` means 5 attempts);
retrying `400`, `409` or `413` (the same body fails again); putting the jitter random call at module load (one delay for
everyone).

**Review checklist.** The send rule is the only one that retries 429; every new key starts with `['org', orgId]`.

#### Step 0.4 — Day keys, timestamp order, deep equality and the UI strings

**Why.** Day dividers need "which calendar day is this instant in the profile time zone" (TRD 7.11). The conversation
list sorts by `lastMessageAt` with microseconds (E14). The reducers must keep objects that did not change (E1), which
needs a small deep comparison. And every new UI string must be in `en.json` first.

**Concepts.** E14, E1; TRD 7.11 (`Intl.DateTimeFormat` with `en` and the profile time zone, created once per zone).

**Files.** `src/shared/lib/datetime.ts` (+ test), **`src/shared/lib/instants.ts`** (+ test), **`src/shared/lib/equal.ts`**
(+ test), `src/shared/i18n/locales/en.json`.

**Key code.**

```ts
// src/shared/lib/datetime.ts — addition
/** 'YYYY-MM-DD' of an instant in a time zone: the key of the day dividers (TRD 7.11). Create once per time zone. */
export function createDayKey(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => {
    const parts = format.formatToParts(new Date(iso));
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  };
}
```

```ts
// src/shared/lib/instants.ts
const UTC_INSTANT = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/;

/** RFC 3339 UTC as text that sorts by time: always nine fraction digits (E14). */
function sortable(iso: string): string | null {
  const match = UTC_INSTANT.exec(iso);
  return match === null ? null : `${match[1] ?? ''}.${(match[2] ?? '').padEnd(9, '0')}`;
}

/** Negative when a is earlier than b. Keeps the backend's microseconds (Date.parse keeps only milliseconds). */
export function compareInstants(a: string, b: string): number {
  const left = sortable(a);
  const right = sortable(b);
  if (left === null || right === null) return Date.parse(a) - Date.parse(b); // another offset form: ms are enough
  return left < right ? -1 : left > right ? 1 : 0;
}
```

```ts
// src/shared/lib/equal.ts
/** Deep equality for plain JSON data (API objects, reducer state). Reducers use it to keep unchanged objects (E1). */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  return (
    keysA.length === keysB.length &&
    keysA.every((key) => Object.hasOwn(b, key) && deepEqual(Reflect.get(a, key), Reflect.get(b, key)))
  );
}
```

New strings in `en.json` (simple English, NFR-15; `{{name}}` values are wrapped in `<bdi>` by the components):

```json
{
  "conversations": {
    "title": "Direct messages",
    "loading": "Loading conversations…",
    "empty": "No direct messages yet. Open Members to start one.",
    "showMore": "Show more",
    "loadingMore": "Loading…",
    "you": "You:",
    "edited": "(edited)",
    "noMessages": "No messages yet",
    "badgeMore": "99+"
  },
  "timeline": {
    "label": "Messages with {{name}}",
    "loading": "Loading messages…",
    "newMessages": "New messages",
    "jumpToLatest": "Jump to latest",
    "sending": "Sending…",
    "retrying": "Sending again…",
    "notSent": "Not sent.",
    "retry": "Retry",
    "discard": "Delete",
    "discardLabel": "Delete this unsent message",
    "moreActions": "More actions for your message",
    "edit": "Edit",
    "delete": "Delete",
    "editTitle": "Edit message",
    "editField": "Message",
    "save": "Save",
    "deleteTitle": "Delete this message?",
    "deleteBody": "Everyone in this conversation will see “This message was deleted.” You cannot undo this.",
    "loadFailed": "We could not load more messages."
  },
  "composer": { "offline": "You are offline. Your messages will be sent when you are back online." },
  "members": { "message": "Message", "messageTo": "Send a message to {{name}}" }
}
```

(Merge these keys into the existing objects; `timeline.edited`, `timeline.deleted`, `people.removedMember`,
`shell.unread_one`/`_other` and `errors.*` exist already.)

**Tests.**

- `datetime.test.ts` → `TRD 7.11: the day key follows the time zone` — `2026-12-15T21:00:00Z` is `2026-12-15` in UTC and
  `2026-12-16` in `Asia/Tehran` (UTC+3:30).
- `instants.test.ts` → `E14: microseconds decide the order`, `E14: a shorter fraction is padded, not compared as text`
  (`.12Z` before `.123Z`), `E14: equal instants compare as 0`.
- `equal.test.ts` → objects, arrays, `null` versus `{}`, nested differences.
- `locales.test.ts` (exists) checks that no string is empty and variables are well-formed.

**How to check it yourself.** `npm test -- datetime instants equal locales`. In the browser console:
`new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date('2026-12-15T21:00:00Z'))`
shows day `16`.

**Common mistakes.** Deriving the day from `iso.slice(0, 10)` (that is the UTC day, not the profile's); creating a
formatter per message (slow); comparing ISO strings without padding (E14).

**Review checklist.** Formatters are created once per time zone; `en.json` changes only add keys; `npm run verify`
green. Write the PR report.

### PR 01 — Conversation list model (`mf4/pr01`)

#### Step 1.1 — The list state, its order and its merge rules

**Why.** The sidebar list is one cache entry (FE-ADR-003, TRD 7.5) that many things change: page 1, "Show more", a DM
open, a send, a read, and in F5 events. Pages are **live** (backend TRD 9.2): a new message moves a conversation above
the cursor, so pages overlap and must be merged by `id`. A pure model with tests is the only way to keep these rules
straight.

**Concepts.** E1 (immutable updates, unchanged items keep their object), E9 (an explicit state instead of an infinite
query), E14 (sort with microseconds).

**Files.** **`src/features/conversations/model/conversation-list.ts`** (+ `conversation-list.test.ts`),
**`src/features/conversations/index.ts`**.

**Key code.**

```ts
// src/features/conversations/model/conversation-list.ts (part 1)
import type { Conversation } from '@/shared/api';
import { deepEqual } from '@/shared/lib/equal';
import { compareInstants } from '@/shared/lib/instants';
import { maxSeq, type Seq } from '@/shared/lib/seq';

/** TRD 7.5: one cache entry per organization, changed only by these pure functions (E1). */
export interface ConversationListState {
  readonly items: readonly Conversation[]; // lastMessageAt DESC NULLS LAST, id DESC
  readonly nextCursor: string | null;
  /** Pages loaded so far. A reconcile keeps the cursor of page 2 and later (TRD 7.5, Step 1.1). */
  readonly pages: number;
  readonly loadedAt: number;
}
export interface ConversationPage {
  readonly items: readonly Conversation[];
  readonly nextCursor: string | null;
}

/** The server's order (backend TRD 9.2): newest message first, empty conversations last, then id DESC. */
export function compareConversations(a: Conversation, b: Conversation): number {
  if (a.lastMessageAt !== b.lastMessageAt) {
    if (a.lastMessageAt === null) return 1;
    if (b.lastMessageAt === null) return -1;
    const byTime = compareInstants(b.lastMessageAt, a.lastMessageAt);
    if (byTime !== 0) return byTime;
  }
  return a.id === b.id ? 0 : a.id < b.id ? 1 : -1; // lowercase UUIDs sort like PostgreSQL uuid (TRD 7.10)
}

const sorted = (items: readonly Conversation[]): readonly Conversation[] =>
  [...items].sort(compareConversations);

export const unreadOf = (lastSeq: Seq, lastReadSeq: Seq): number => Math.max(0, lastSeq - lastReadSeq);

/**
 * TRD 7.5 upsert rule. Names, counts and the peer come from the response that arrived last (TRD 8.11). The message
 * fields come from the side with the higher lastSeq, so a late, older response never moves the list back. The read
 * position is the maximum (read state only moves forward). Equal data → the old object (E1).
 */
export function mergeConversation(old: Conversation, incoming: Conversation): Conversation {
  const newer = incoming.lastSeq >= old.lastSeq ? incoming : old;
  const keepOldPreview =
    incoming.lastSeq === old.lastSeq &&
    old.lastMessage !== null &&
    incoming.lastMessage !== null &&
    old.lastMessage.id === incoming.lastMessage.id &&
    old.lastMessage.version > incoming.lastMessage.version; // a stale copy never brings an edited text back
  const lastReadSeq = maxSeq(old.lastReadSeq, incoming.lastReadSeq);
  const next: Conversation = {
    ...incoming,
    lastSeq: newer.lastSeq,
    lastMessageAt: newer.lastMessageAt,
    lastMessage: keepOldPreview ? old.lastMessage : newer.lastMessage,
    lastReadSeq,
    unreadCount: unreadOf(newer.lastSeq, lastReadSeq),
  };
  return deepEqual(old, next) ? old : next;
}

/** Merge many by id and sort once. Returns `items` itself when nothing changed. */
function mergeAll(
  items: readonly Conversation[],
  incoming: readonly Conversation[],
): readonly Conversation[] {
  const byId = new Map(items.map((c) => [c.id, c]));
  let changed = false;
  for (const conversation of incoming) {
    const old = byId.get(conversation.id);
    const merged = old === undefined ? conversation : mergeConversation(old, conversation);
    if (merged !== old) {
      byId.set(conversation.id, merged);
      changed = true;
    }
  }
  return changed ? sorted([...byId.values()]) : items;
}

export function firstPage(page: ConversationPage, now: number): ConversationListState {
  return { items: sorted(page.items), nextCursor: page.nextCursor, pages: 1, loadedAt: now };
}

/** "Show more": merge by id, because pages are live and overlap (backend TRD 9.2). */
export function appendPage(state: ConversationListState, page: ConversationPage): ConversationListState {
  return {
    ...state,
    items: mergeAll(state.items, page.items),
    nextCursor: page.nextCursor,
    pages: state.pages + 1,
  };
}

/** TRD 7.5 upsert: one conversation from any response. */
export function upsert(state: ConversationListState, incoming: Conversation): ConversationListState {
  const items = mergeAll(state.items, [incoming]);
  return items === state.items ? state : { ...state, items };
}

/**
 * TRD 7.5 reconcile (also the queryFn on every refetch, Step 6.1): merge page 1 by id. A cached item that page 1 does
 * not contain is gone only if it would sort inside page 1's range — or anywhere, when page 1 is the whole list.
 * Items beyond page 1 stay with the cursor that loaded them.
 */
export function reconcile(
  state: ConversationListState | undefined,
  page: ConversationPage,
  now: number,
): ConversationListState {
  if (state === undefined) return firstPage(page, now);
  const seen = new Set(page.items.map((c) => c.id));
  const last = page.items.at(-1);
  const insidePageOne = (c: Conversation) =>
    page.nextCursor === null || (last !== undefined && compareConversations(c, last) <= 0);
  const kept = state.items.filter((c) => seen.has(c.id) || !insidePageOne(c));
  return {
    items: mergeAll(kept.length === state.items.length ? state.items : kept, page.items),
    nextCursor: state.pages <= 1 ? page.nextCursor : state.nextCursor,
    pages: Math.max(1, state.pages),
    loadedAt: now,
  };
}

export function removeConversation(state: ConversationListState, conversationId: string): ConversationListState {
  const items = state.items.filter((c) => c.id !== conversationId);
  return items.length === state.items.length ? state : { ...state, items };
}
```

**Tests** (`conversation-list.test.ts`, with a small `conversation({ id, lastSeq, lastMessageAt, … })` builder).

- `CHT-10: sorts by lastMessageAt DESC with microseconds, empty conversations last, then id DESC`.
- `CHT-10: Show more merges by id: a conversation that moved up is not listed twice`.
- `TRD 7.5: upsert keeps the higher lastSeq and the maximum lastReadSeq` — an older response after a newer one.
- `TRD 8.11: upsert takes the peer's newest names from the response that arrived last`.
- `E1: an equal response keeps the item and the state object` — `expect(upsert(s, copy)).toBe(s)`.
- `E1: a change creates a new item and keeps the other items` — `next.items[1]` is `toBe` the old one.
- `TRD 7.5: reconcile drops an item that page 1 should contain`, `TRD 7.5: reconcile keeps an item below page 1's
  range`, `TRD 7.5: reconcile drops everything missing when page 1 is the whole list`, `TRD 7.5: reconcile keeps the
  cursor of page 3 after three pages`.

**How to check it yourself.** `npm test -- conversation-list`. Then break the model on purpose: change
`mergeConversation` to `return next` without the `deepEqual` check and watch the two E1 tests fail. That is the safety
net for re-render discipline.

**Common mistakes.** Replacing the list with page 1 on refetch (loaded pages disappear, and items that moved up are
lost); `Array.prototype.sort` on `state.items` (sorts in place: a mutation, E1); dropping missing items outside page 1's
range (they are only on later pages).

**Review checklist.** No function changes its input; every function returns its input when nothing changed; the sort
compares with `compareInstants`, never `Date.parse`.

#### Step 1.2 — New messages, edits, deletions, reads and the preview line

**Why.** A send moves its conversation to the top and keeps my unread count at zero; an edit or a deletion of the last
message changes the preview; a read lowers the badge. In F5 the same functions handle events. The sidebar also needs to
decide what the second line says: my message, a deletion, an edit, or nothing yet.

**Concepts.** E1; TRD 7.5 rows `applyMessageCreated`, `applyMessageUpdated/Deleted`, `applyRead`; backend TRD 9.2
("This message was deleted" when `deletedAt` is set, otherwise "edited" when `editedAt` is set).

**Files.** `src/features/conversations/model/conversation-list.ts` (part 2), **`model/preview.ts`** (+ tests), `index.ts`.

**Key code.**

```ts
// src/features/conversations/model/conversation-list.ts (part 2)
import type { Message, MessageDeletion, MessageEdit, MessagePreview } from '@/shared/api';

/** The list preview of a full message. The sidebar truncates with CSS, so the whole text is kept. */
export function previewOf(message: Message): MessagePreview {
  const { id, seq, kind, senderId, version, text, createdAt, editedAt, deletedAt, system } = message;
  return { id, seq, kind, senderId, version, text, textTruncated: false, createdAt, editedAt, deletedAt, system };
}

/** One conversation after a message (TRD 7.5): also used for the cached detail (Step 6.1). */
export function conversationAfterMessage(item: Conversation, message: Message, meId: string): Conversation {
  const isNewest = message.seq >= item.lastSeq;
  const lastSeq = maxSeq(item.lastSeq, message.seq);
  const lastReadSeq = message.senderId === meId ? maxSeq(item.lastReadSeq, message.seq) : item.lastReadSeq;
  const replacesPreview =
    isNewest &&
    (item.lastMessage === null ||
      item.lastMessage.id !== message.id ||
      message.version > item.lastMessage.version);
  const next: Conversation = {
    ...item,
    lastSeq,
    lastMessageAt: isNewest ? message.createdAt : item.lastMessageAt,
    lastMessage: replacesPreview ? previewOf(message) : item.lastMessage,
    lastReadSeq,
    unreadCount: unreadOf(lastSeq, lastReadSeq),
  };
  return deepEqual(item, next) ? item : next;
}

function replaceItem(state: ConversationListState, old: Conversation, next: Conversation): ConversationListState {
  if (next === old) return state;
  return { ...state, items: sorted(state.items.map((c) => (c === old ? next : c))) };
}

/**
 * TRD 7.5: a new message moves its conversation to the top; my own message advances my read position. An unknown
 * conversation is left alone: the caller upserts its detail first (Step 6.1; F5 fetches it).
 */
export function applyMessageCreated(
  state: ConversationListState,
  conversationId: string,
  message: Message,
  meId: string,
): ConversationListState {
  const item = state.items.find((c) => c.id === conversationId);
  return item === undefined ? state : replaceItem(state, item, conversationAfterMessage(item, message, meId));
}

/** TRD 7.5: change the preview only when it shows this message and the version is newer. */
function patchPreview(
  state: ConversationListState,
  conversationId: string,
  change: { readonly id: string; readonly version: number },
  apply: (preview: MessagePreview) => MessagePreview,
): ConversationListState {
  const item = state.items.find((c) => c.id === conversationId);
  const preview = item?.lastMessage ?? null;
  if (item === undefined || preview === null || preview.id !== change.id || change.version <= preview.version)
    return state;
  return replaceItem(state, item, { ...item, lastMessage: apply(preview) });
}

export function applyMessageUpdated(state: ConversationListState, conversationId: string, edit: MessageEdit) {
  return patchPreview(state, conversationId, edit, (p) => ({
    ...p,
    version: edit.version,
    text: edit.text,
    textTruncated: false,
    editedAt: edit.editedAt,
  }));
}

export function applyMessageDeleted(state: ConversationListState, conversationId: string, deletion: MessageDeletion) {
  return patchPreview(state, conversationId, deletion, (p) => ({
    ...p,
    version: deletion.version,
    text: null,
    textTruncated: false,
    deletedAt: deletion.deletedAt,
  }));
}

/** TRD 7.5 / CHT-11: read positions only move forward (maximum). */
export function applyRead(state: ConversationListState, conversationId: string, lastReadSeq: Seq) {
  const item = state.items.find((c) => c.id === conversationId);
  if (item === undefined || lastReadSeq <= item.lastReadSeq) return state;
  return replaceItem(state, item, { ...item, lastReadSeq, unreadCount: unreadOf(item.lastSeq, lastReadSeq) });
}
```

```ts
// src/features/conversations/model/preview.ts
import type { MessagePreview } from '@/shared/api';

/** What the second line of a sidebar item says (backend TRD 9.2; Q22 for "You:"). */
export type PreviewLine =
  | { readonly kind: 'none' } // no message yet
  | { readonly kind: 'system' } // groups (F6)
  | { readonly kind: 'deleted'; readonly own: boolean }
  | { readonly kind: 'text'; readonly text: string; readonly own: boolean; readonly edited: boolean };

export function previewLine(preview: MessagePreview | null, meId: string): PreviewLine {
  if (preview === null) return { kind: 'none' };
  if (preview.kind !== 'USER') return { kind: 'system' };
  const own = preview.senderId === meId;
  if (preview.deletedAt !== null || preview.text === null) return { kind: 'deleted', own };
  return { kind: 'text', text: preview.text, own, edited: preview.editedAt !== null };
}
```

`index.ts` exports the state type, the reducers, `previewLine` and (from PR 06) the hooks and components.

**Tests.**

- `CHT-10: a new message moves the conversation to the top and raises the unread count`.
- `CHT-11: my own message advances my read position, so the unread count does not grow`.
- `FQA-08: the same message twice changes nothing the second time` (`toBe`).
- `TRD 7.5: an older message (lower seq) does not replace the preview`.
- `CHT-14: a newer edit changes the preview text; an older version does not`.
- `CHT-15: a deletion clears the preview text and sets deletedAt`.
- `CHT-11: applyRead takes the maximum; a lower value keeps the state object`.
- `preview.test.ts` → `none`, `system`, `deleted` (own and not), `text` with `edited`.

**How to check it yourself.** `npm test -- conversations`. Read `conversation-list.test.ts` top to bottom: it is the
TRD 7.5 table as code.

**Common mistakes.** Recomputing `unreadCount` from the server value instead of `lastSeq − lastReadSeq`; treating an
edit event as newer by time instead of by `version`; comparing user IDs with different case (TRD 7.10: all lowercase).

**Review checklist.** Every reducer returns `state` itself when nothing changed; no reducer reads time or the browser.
Write the PR report.

### PR 02 — Timeline window model (`mf4/pr02`)

#### Step 2.1 — Open, older, newer, jump and the newest page again

**Why.** The timeline window (TRD 7.6, E9) is the core of the milestone: it must stay sorted by `seq`, unique by `id`,
bounded at 600 messages, and correct when the same message arrives twice (FQA-08) or a page arrives late. Each rule is a
pure function you can test without a browser.

**Concepts.** E9, E1; backend TRD 9.2 (history directions and exclusive bounds).

**Files.** **`src/features/timeline/model/timeline-window.ts`** (+ `timeline-window.test.ts`).

**Key code.**

```ts
// src/features/timeline/model/timeline-window.ts (part 1)
import type { Message, MessagePage } from '@/shared/api';
import type { ClientMessageId } from '@/shared/lib/ids';
import { maxSeq, type Seq } from '@/shared/lib/seq';

export const MAX_WINDOW_MESSAGES = 600; // TRD 7.4
export const PAGE_SIZE = 50;
export const JUMP_HALF = 25; // TRD 7.6: 25 on each side of the target

export type PendingState = 'sending' | 'retrying' | 'failed';
export interface PendingMessage {
  readonly clientMessageId: ClientMessageId;
  readonly text: string;
  readonly createdAt: string; // local time, for display only
  readonly state: PendingState;
  readonly error: string | null; // ApiError code
}
export interface TimelineWindow {
  readonly messages: readonly Message[]; // confirmed, seq ASC, unique by id
  readonly hasOlder: boolean;
  readonly hasNewer: boolean; // false = the window touches the live end
  readonly pending: readonly PendingMessage[]; // my unconfirmed sends, in send order
  readonly highestSeq: Seq;
}

const ascending = (items: readonly Message[]): readonly Message[] =>
  [...items].sort((a, b) => a.seq - b.seq);
const highestOf = (start: Seq, items: readonly Message[]): Seq =>
  items.reduce((highest, m) => maxSeq(highest, m.seq), start);

/**
 * Merge by id (FQA-08). A higher version wins; an equal version keeps the cached object (E1), so a refetch of the same
 * page changes nothing. Returns `current` itself when nothing changed.
 */
export function mergeMessages(current: readonly Message[], incoming: readonly Message[]): readonly Message[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  let changed = false;
  for (const message of incoming) {
    const old = byId.get(message.id);
    if (old !== undefined && old.version >= message.version) continue;
    byId.set(message.id, message);
    changed = true;
  }
  return changed ? ascending([...byId.values()]) : current;
}

/** FQA-08: a confirmed message from any REST source removes my pending item with the same clientMessageId. */
function withoutConfirmed(
  pending: readonly PendingMessage[],
  messages: readonly Message[],
): readonly PendingMessage[] {
  if (pending.length === 0) return pending;
  const confirmed = new Set(messages.map((m) => m.clientMessageId));
  const left = pending.filter((p) => !confirmed.has(p.clientMessageId));
  return left.length === pending.length ? pending : left;
}

/** Put confirmed messages into the window: merge, forget confirmed pending items, raise highestSeq. */
export function settleMessages(current: TimelineWindow, incoming: readonly Message[]): TimelineWindow {
  const messages = mergeMessages(current.messages, incoming);
  const pending = withoutConfirmed(current.pending, incoming);
  const highestSeq = highestOf(current.highestSeq, incoming);
  if (messages === current.messages && pending === current.pending && highestSeq === current.highestSeq)
    return current;
  return { ...current, messages, pending, highestSeq };
}

/** TRD 7.4: at most 600. Trim the side far from the reader and set that side's flag. */
export function trimNewest(w: TimelineWindow): TimelineWindow {
  return w.messages.length <= MAX_WINDOW_MESSAGES
    ? w
    : { ...w, messages: w.messages.slice(0, MAX_WINDOW_MESSAGES), hasNewer: true };
}
export function trimOldest(w: TimelineWindow): TimelineWindow {
  return w.messages.length <= MAX_WINDOW_MESSAGES
    ? w
    : { ...w, messages: w.messages.slice(-MAX_WINDOW_MESSAGES), hasOlder: true };
}

/** TRD 7.6 Open (also "Jump to latest"): the newest page, newest first from the server. Pending items stay. */
export function openWindow(page: MessagePage, previous?: TimelineWindow): TimelineWindow {
  const messages = ascending(page.items);
  return {
    messages,
    hasOlder: page.hasMore,
    hasNewer: false,
    pending: withoutConfirmed(previous?.pending ?? [], messages),
    highestSeq: highestOf(previous?.highestSeq ?? 0, messages),
  };
}

/**
 * Q3: the newest page again for a cached window (every open; F5 polling). When the page reaches back to the window's
 * last message (or holds the whole conversation), merge. Otherwise the gap is larger than one page: start over from the
 * newest page (pending kept). A window away from the live end stays where the reader is; only highestSeq moves.
 */
export function refreshNewest(current: TimelineWindow | undefined, page: MessagePage): TimelineWindow {
  if (current === undefined) return openWindow(page);
  const newest = ascending(page.items);
  if (current.hasNewer) {
    const highestSeq = highestOf(current.highestSeq, newest);
    return highestSeq === current.highestSeq ? current : { ...current, highestSeq };
  }
  const oldestNew = newest[0]?.seq;
  if (oldestNew === undefined) return current;
  const last = current.messages.at(-1)?.seq ?? 0;
  if (oldestNew > last + 1 && page.hasMore) return openWindow(page, current);
  return trimOldest(settleMessages(current, newest));
}

/** TRD 7.6 Load older: prepend. A page for a window that moved meanwhile (a jump) is dropped. */
export function prependOlder(current: TimelineWindow, page: MessagePage, requestedBeforeSeq: Seq): TimelineWindow {
  if (current.messages[0]?.seq !== requestedBeforeSeq) return current;
  return trimNewest({ ...settleMessages(current, page.items), hasOlder: page.hasMore });
}

/** TRD 7.6 Load newer: append. A page for a window that moved meanwhile is dropped. */
export function appendNewer(current: TimelineWindow, page: MessagePage, requestedAfterSeq: Seq): TimelineWindow {
  if (current.messages.at(-1)?.seq !== requestedAfterSeq) return current;
  return trimOldest({ ...settleMessages(current, page.items), hasNewer: page.hasMore });
}

/**
 * TRD 7.6 Jump to seq (CHT-09): `before` = GET ?beforeSeq=seq+1&limit=25 (newest first, includes seq), `after` =
 * GET ?afterSeq=seq&limit=25 (oldest first). Replaces the window; my pending items stay.
 */
export function jumpWindow(
  current: TimelineWindow | undefined,
  before: MessagePage,
  after: MessagePage,
): TimelineWindow {
  const messages = mergeMessages(ascending(before.items), after.items);
  return {
    messages,
    hasOlder: before.hasMore,
    hasNewer: after.hasMore,
    pending: withoutConfirmed(current?.pending ?? [], messages),
    highestSeq: highestOf(current?.highestSeq ?? 0, messages),
  };
}
```

**Tests** (`timeline-window.test.ts`; builders `message(seq, overrides)` and `page(seqs, hasMore)`).

- `CHT-08: open reverses the newest page to seq order; hasOlder = hasMore; hasNewer = false`.
- `CHT-08: an older page is prepended in seq order`; `CHT-08: an older page for a window that moved is ignored`.
- `TRD 7.4: over 600 after a prepend, the newest side is trimmed and hasNewer = true`.
- `TRD 7.4: over 600 after an append, the oldest side is trimmed and hasOlder = true`.
- `CHT-09: a jump holds 25 messages on each side of seq; the flags come from hasMore`.
- `FQA-08: the same message from two pages appears once; a higher version wins; an equal version keeps the object`.
- `FQA-08: a confirmed message removes the pending item with the same clientMessageId`.
- `Q3: refreshNewest merges a page that reaches the last message`, `Q3: … starts over after a gap larger than a page and
  keeps pending items`, `Q3: … leaves a window with hasNewer where it is`, `Q3: … returns the same object when nothing
  is new`.

**How to check it yourself.** `npm test -- timeline-window --coverage` (Vitest prints line coverage for the file; aim for
every branch). Then set `MAX_WINDOW_MESSAGES = 5` in a scratch copy of a test and watch the trims.

**Common mistakes.** Forgetting that history without `afterSeq` is newest first (a page appended in server order is
reversed); trimming the side near the reader; computing `hasNewer` from the count instead of `hasMore`; sorting
`current.messages` in place.

**Review checklist.** Each exported function matches one row of TRD 7.6; stale pages are detected by the requested
bound, not by timing.

#### Step 2.2 — Real-time shapes: created, updated and deleted

**Why.** TRD 7.6 defines what a `message.created`, `message.updated` or `message.deleted` does to the window. F4 uses
the "created" rule for its own confirmed sends (Q4) and the "updated/deleted" rule for the edit and delete answers; F5
feeds events into the same functions. A tombstone must never get its text back.

**Concepts.** E1, E9; the version gate (backend TRD 8.3, 10.4).

**Files.** `src/features/timeline/model/timeline-window.ts` (part 2) and its test.

**Key code.**

```ts
// src/features/timeline/model/timeline-window.ts (part 2)
import type { MessageChange } from '@/shared/api';

export interface Gap {
  readonly afterSeq: Seq; // exclusive bounds, as the API takes them
  readonly beforeSeq: Seq;
}
export interface Applied {
  readonly window: TimelineWindow;
  readonly gap: Gap | null; // non-null: fill (afterSeq, beforeSeq) first, then applyGapFill (Step 3.2)
}

/** TRD 7.6 message.created — also my own confirmed send (Q4, Step 3.1). */
export function applyMessageCreated(current: TimelineWindow, message: Message): Applied {
  if (current.messages.some((m) => m.id === message.id))
    return { window: settleMessages(current, [message]), gap: null }; // a repeat: version gate only
  if (current.hasNewer) {
    // TRD 7.6: not inserted while the window is away from the live end; the list shows the unread count.
    const highestSeq = maxSeq(current.highestSeq, message.seq);
    const pending = withoutConfirmed(current.pending, [message]);
    return {
      window: highestSeq === current.highestSeq && pending === current.pending ? current : { ...current, highestSeq, pending },
      gap: null,
    };
  }
  const last = current.messages.at(-1)?.seq ?? 0;
  if (message.seq === last + 1) return { window: trimOldest(settleMessages(current, [message])), gap: null };
  if (message.seq > last + 1)
    return {
      window: { ...current, highestSeq: maxSeq(current.highestSeq, message.seq) },
      gap: { afterSeq: last, beforeSeq: message.seq },
    };
  const first = current.messages[0]?.seq;
  // Inside the window's range but missing: insert by seq. Older than the window: not ours to show.
  return {
    window: first !== undefined && message.seq > first ? settleMessages(current, [message]) : current,
    gap: null,
  };
}

/**
 * TRD 7.6 message.updated / message.deleted, and the edit and delete answers: only a higher version changes the
 * row. A deleted message keeps its row and its text never comes back (backend TRD 8.3).
 */
export function applyMessagePatch(current: TimelineWindow, change: MessageChange): TimelineWindow {
  const index = current.messages.findIndex((m) => m.id === change.id);
  const old = current.messages[index];
  if (old === undefined || change.version <= old.version) return current;
  const next: Message =
    'deletedAt' in change
      ? { ...old, version: change.version, text: null, deletedAt: change.deletedAt }
      : { ...old, version: change.version, text: change.text, editedAt: change.editedAt };
  const messages = current.messages.slice();
  messages[index] = next;
  return { ...current, messages };
}
```

**Tests.**

- `TRD 7.6: message.created with seq = last + 1 appends (and trims the oldest over 600)`.
- `TRD 7.6: message.created with a gap returns the gap and inserts nothing yet`.
- `TRD 7.6: message.created while hasNewer only raises highestSeq`.
- `FQA-08: message.created for a message already in the window changes nothing` (`toBe`).
- `CHT-14: an edit with a higher version replaces the text and sets editedAt; an equal or lower version is ignored`.
- `CHT-15: a deletion keeps the row, clears the text, and a later edit with a lower version does not bring it back`.
- `F5 shapes: a message.updated payload without clientMessageId or createdAt applies` (the `MessageEdit` type is the
  event's `message` object).

**How to check it yourself.** `npm test -- timeline-window`. Open `contracts/realtime/schemas/message.updated.json` next
to `MessageEdit`: the required fields are the same.

**Common mistakes.** Treating `seq <= last` as a duplicate (an edit keeps its `seq`, and a missing message can be inside
the range); using `'text' in change` to detect a deletion (a deletion never has `text`, but an edit always has it — test
the deletion field); applying an edit to a tombstone.

**Review checklist.** The version gate is `>` everywhere; `applyMessageCreated` never inserts across a gap. Write the PR
report.

### PR 03 — Pending sends and the gap fill (`mf4/pr03`)

#### Step 3.1 — Pending items and the confirmed send

**Why.** TRD 7.6 keeps my unconfirmed sends in the window (`pending`) so the row appears at once, survives retries and
can fail visibly. A manual Retry reuses the same `clientMessageId` (CHT-07), so it must not create a second row. When
the server confirms a send and other people's messages came in between (no push in F4), the gap must be filled before
the message is inserted, or the window silently skips messages (Q4).

**Concepts.** E1, E5 (the ID in the variables), E9.

**Files.** **`src/features/timeline/model/pending.ts`** (+ `pending.test.ts`).

**Key code.**

```ts
// src/features/timeline/model/pending.ts
import type { Message } from '@/shared/api';
import type { ClientMessageId } from '@/shared/lib/ids';
import {
  applyMessageCreated,
  type Applied,
  type PendingState,
  type TimelineWindow,
} from './timeline-window';

/** onMutate of a send (TRD 7.7). A manual Retry with the same clientMessageId keeps the row and its place. */
export function addPending(
  w: TimelineWindow,
  item: { readonly clientMessageId: ClientMessageId; readonly text: string; readonly createdAt: string },
): TimelineWindow {
  if (w.pending.some((p) => p.clientMessageId === item.clientMessageId))
    return markPending(w, item.clientMessageId, 'sending', null);
  if (w.messages.some((m) => m.clientMessageId === item.clientMessageId)) return w; // already confirmed
  return { ...w, pending: [...w.pending, { ...item, state: 'sending', error: null }] };
}

/** Change the state of an existing item only: a send that was confirmed meanwhile (FQA-08) never shows a failed row. */
export function markPending(
  w: TimelineWindow,
  clientMessageId: ClientMessageId,
  state: PendingState,
  error: string | null,
): TimelineWindow {
  const item = w.pending.find((p) => p.clientMessageId === clientMessageId);
  if (item === undefined || (item.state === state && item.error === error)) return w;
  return { ...w, pending: w.pending.map((p) => (p === item ? { ...p, state, error } : p)) };
}

/** "Delete" on a failed row: forget the local copy only (TRD 7.7 rule 4). */
export function removePending(w: TimelineWindow, clientMessageId: ClientMessageId): TimelineWindow {
  const pending = w.pending.filter((p) => p.clientMessageId !== clientMessageId);
  return pending.length === w.pending.length ? w : { ...w, pending };
}

/**
 * TRD 7.6 "send confirmed" (201 or 200): insert by seq, dedupe by id, forget the pending item. With a gap before the
 * message (Q4) the pending row stays until the gap fill inserts both (no flicker).
 */
export function confirmSend(w: TimelineWindow, message: Message): Applied {
  return applyMessageCreated(w, message);
}

/** Any cached value with unsent messages. Takes `unknown`, because the LRU and the unload guard read the query cache. */
export function hasPendingSends(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    'pending' in data &&
    Array.isArray(data.pending) &&
    data.pending.length > 0
  );
}
```

**Tests** (`pending.test.ts`).

- `CHT-07: adding the same clientMessageId twice keeps one row (manual Retry) and sets it back to sending`.
- `CHT-07: a Retry for a message that was confirmed meanwhile adds no row`.
- `TRD 7.7: markPending changes only an existing item; a confirmed send shows no failed row`.
- `TRD 7.7: Delete removes only the local item`.
- `Q4: a confirmed send right after the last message appends and removes the pending row`.
- `Q4: a confirmed send after a gap keeps the pending row and returns the gap`.
- `TRD 7.6: a confirmed send while hasNewer removes the pending item and only raises highestSeq`.

**How to check it yourself.** `npm test -- pending`.

**Common mistakes.** Removing the pending item before the gap is filled (the row disappears and comes back); appending a
second pending item on Retry; letting `markPending` create an item.

**Review checklist.** `addPending` is idempotent by `clientMessageId`.

#### Step 3.2 — The gap fill (ready for F5)

**Why.** CHT-09 and backend TRD 8.4: when a message arrives with `seq > last + 1`, the app asks for exactly the missing
range, paging forward with `afterSeq` and a fixed `beforeSeq`. F4 needs it for a confirmed send after a gap (Q4); F5 for
every real-time gap. More than 5 pages means "too far behind": keep the reader's place and offer "Jump to latest" (Q5).

**Concepts.** E9; backend TRD 9.2 history table (both bounds: oldest first, advance `afterSeq`, keep `beforeSeq`). The
function takes the fetch as an argument, so it stays pure TypeScript in `model/` (AGENTS.md) and the test needs no HTTP.

**Files.** **`src/features/timeline/model/gap-fill.ts`** (+ `gap-fill.test.ts`), `model/timeline-window.ts`
(`applyGapFill`).

**Key code.**

```ts
// src/features/timeline/model/gap-fill.ts
import type { Message, MessagePage, Person } from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';

export const MAX_GAP_PAGES = 5; // TRD 7.6

/** GET …/messages?afterSeq=<afterSeq>&beforeSeq=<beforeSeq> (exclusive bounds, oldest first). */
export type FetchRange = (afterSeq: Seq, beforeSeq: Seq) => Promise<MessagePage>;

export type GapFill =
  | {
      readonly kind: 'filled';
      readonly afterSeq: Seq;
      readonly messages: readonly Message[];
      readonly people: readonly Person[];
    }
  | { readonly kind: 'tooLarge'; readonly afterSeq: Seq };

/** CHT-09, backend TRD 8.4: page forward through (afterSeq, beforeSeq); give up after 5 pages (Q5). */
export async function fillGap(
  fetchRange: FetchRange,
  afterSeq: Seq,
  beforeSeq: Seq,
  maxPages: number = MAX_GAP_PAGES,
): Promise<GapFill> {
  const messages: Message[] = [];
  const people: Person[] = [];
  let cursor = afterSeq;
  for (let pages = 0; pages < maxPages; pages++) {
    const page = await fetchRange(cursor, beforeSeq);
    messages.push(...page.items);
    people.push(...page.people);
    const last = page.items.at(-1);
    if (!page.hasMore || last === undefined) return { kind: 'filled', afterSeq, messages, people };
    cursor = last.seq; // advance afterSeq, keep beforeSeq fixed
  }
  return { kind: 'tooLarge', afterSeq };
}
```

```ts
// src/features/timeline/model/timeline-window.ts (part 3)
import type { GapFill } from './gap-fill';

/**
 * After a gap fill. `message` is the one that revealed the gap (my confirmed send, or an F5 event).
 * - filled, and the window still reaches the start of the gap: insert everything.
 * - tooLarge (Q5), a failed fill, or a window that moved: keep the reader's place; the live end is now ahead
 *   (hasNewer = true → "Jump to latest").
 */
export function applyGapFill(current: TimelineWindow, fill: GapFill, message: Message | null): TimelineWindow {
  const incoming = message === null ? [] : [message];
  const last = current.messages.at(-1)?.seq ?? 0;
  if (fill.kind === 'filled' && !current.hasNewer && last >= fill.afterSeq)
    return trimOldest(settleMessages(current, [...fill.messages, ...incoming]));
  const seen = fill.kind === 'filled' ? [...fill.messages, ...incoming] : incoming;
  return {
    ...current,
    hasNewer: true,
    pending: withoutConfirmed(current.pending, incoming),
    highestSeq: highestOf(current.highestSeq, seen),
  };
}
```

**Tests** (`gap-fill.test.ts`, with a fake `fetchRange` that records its arguments and serves a 300-message range).

- `CHT-09: fills a gap of 3 in one request with afterSeq = last and beforeSeq = the new seq`.
- `CHT-09: pages forward: afterSeq advances to the last returned seq, beforeSeq stays fixed`.
- `CHT-09: an empty gap (afterSeq + 1 = beforeSeq) makes one request and returns filled []`.
- `Q5: stops after 5 pages with tooLarge (no sixth request)`.
- `Q5: applyGapFill with tooLarge keeps the window, sets hasNewer and removes the confirmed pending item`.
- `CHT-09: applyGapFill with filled inserts the gap and the message in seq order`.

**How to check it yourself.** `npm test -- gap-fill`. Read the calls the fake recorded in the paging test: they are the
exact URLs the app will send in F5.

**Common mistakes.** Advancing `beforeSeq` instead of `afterSeq`; asking for `afterSeq=last+1` (bounds are exclusive);
an endless loop when a page returns `hasMore` with no items.

**Review checklist.** `model/` imports no fetch and no React; the loop has a hard limit. Write the PR report.

### PR 04 — The row selector (`mf4/pr04`)

#### Step 4.1 — From a window to rows

**Why.** The virtualized list shows rows, not messages: day dividers, the "New messages" divider, grouped senders,
pending and failed rows (TRD 7.6, last paragraph). Building rows on every change is cheap; giving every row a **new
object** on every change is not, because every memo row would re-render (E2, E3). The builder therefore reuses the
previous row object when its fields are equal, by key.

**Concepts.** E2 (select and reuse by key), E3; TRD 7.11 (profile time zone), Q12 (marker frozen at open), Q22 (group
gap of 5 minutes).

**Files.** `src/features/timeline/model/timeline-row.ts` (types, `estimateRowHeight`), **`model/timeline-rows.ts`**
(+ `timeline-rows.test.ts`), `index.ts`.

**Key code.**

```ts
// src/features/timeline/model/timeline-row.ts — new row types (senderName goes: names come from the people entry)
import type { Seq } from '@/shared/lib/seq';

export type TimelineRowStatus = 'sent' | 'sending' | 'retrying' | 'failed';
export interface TimelineMessageRow {
  readonly kind: 'message';
  /** Virtualizer and React key (TRD 8.6): the message id, or the clientMessageId while pending. */
  readonly key: string;
  readonly messageId: string | null; // null while pending
  readonly seq: Seq | null;
  readonly senderId: string | null; // null for SYSTEM
  readonly system: boolean;
  readonly text: string | null; // null when deleted
  readonly createdAt: string;
  readonly edited: boolean;
  readonly deleted: boolean;
  readonly isOwn: boolean;
  readonly status: TimelineRowStatus;
  readonly errorCode: string | null;
  readonly continuesGroup: boolean;
}
export interface TimelineDayRow {
  readonly kind: 'day';
  readonly key: string; // `day-YYYY-MM-DD`
  readonly label: string;
}
export interface TimelineUnreadRow {
  readonly kind: 'unread';
  readonly key: 'unread';
}
export type TimelineRow = TimelineMessageRow | TimelineDayRow | TimelineUnreadRow;

/** First guess of a row's height in pixels. The virtualizer measures the real height (E4). */
export function estimateRowHeight(row: TimelineRow): number {
  if (row.kind !== 'message') return 40;
  if (row.system) return 32;
  const header = row.continuesGroup ? 0 : 24;
  const status = row.status === 'sent' ? 0 : 20;
  const length = row.text?.length ?? 30;
  const lines = Math.max(1, Math.ceil(length / 80)) + (row.text?.split('\n').length ?? 1) - 1;
  return 12 + header + status + lines * 24;
}
```

```ts
// src/features/timeline/model/timeline-rows.ts
import type { Seq } from '@/shared/lib/seq';
import type { TimelineRow } from './timeline-row';
import type { TimelineWindow } from './timeline-window';

export interface RowContext {
  readonly meId: string;
  /** Q12: my read position when the conversation opened; null = no marker. */
  readonly unreadAfterSeq: Seq | null;
  /** 'YYYY-MM-DD' in the profile time zone (createDayKey) and the divider text (createDayFormatter). */
  readonly dayKey: (iso: string) => string;
  readonly dayLabel: (iso: string) => string;
}
export const GROUP_GAP_MS = 5 * 60_000; // Q22

function sameRow(a: TimelineRow, b: TimelineRow): boolean {
  const keys = Object.keys(b);
  return (
    keys.length === Object.keys(a).length &&
    keys.every((key) => Object.is(Reflect.get(a, key), Reflect.get(b, key)))
  );
}
const sameList = (a: readonly TimelineRow[], b: readonly TimelineRow[]) =>
  a.length === b.length && a.every((row, i) => row === b[i]);

/**
 * One builder per mounted timeline (useState in the component, Step 8.1). It remembers the rows it built last time and
 * returns the same object for a row whose fields did not change — by key, so a prepend does not change the old rows
 * (structural sharing compares by index, E2). The same rows give the same array.
 */
export function createRowBuilder(): (window: TimelineWindow, ctx: RowContext) => readonly TimelineRow[] {
  let previousRows = new Map<string, TimelineRow>();
  let previousResult: readonly TimelineRow[] = [];

  return (window, ctx) => {
    const rows: TimelineRow[] = [];
    let day: string | null = null;
    let before: { readonly senderId: string | null; readonly at: number; readonly system: boolean } | null = null;
    let unreadPlaced = false;

    const add = (row: TimelineRow) => {
      const old = previousRows.get(row.key);
      rows.push(old !== undefined && sameRow(old, row) ? old : row);
    };
    const divideDays = (iso: string) => {
      const key = ctx.dayKey(iso);
      if (key === day) return;
      add({ kind: 'day', key: `day-${key}`, label: ctx.dayLabel(iso) });
      day = key;
      before = null; // a new day starts a new sender group
    };
    const continues = (senderId: string | null, at: number, system: boolean) =>
      !system &&
      before !== null &&
      !before.system &&
      before.senderId === senderId &&
      at - before.at < GROUP_GAP_MS;

    for (const m of window.messages) {
      divideDays(m.createdAt);
      if (!unreadPlaced && ctx.unreadAfterSeq !== null && m.seq > ctx.unreadAfterSeq) {
        add({ kind: 'unread', key: 'unread' });
        unreadPlaced = true;
        before = null;
      }
      const at = Date.parse(m.createdAt);
      const system = m.kind !== 'USER';
      add({
        kind: 'message',
        key: m.id,
        messageId: m.id,
        seq: m.seq,
        senderId: m.senderId,
        system,
        text: m.text,
        createdAt: m.createdAt,
        edited: m.editedAt !== null,
        deleted: m.deletedAt !== null,
        isOwn: m.senderId === ctx.meId,
        status: 'sent',
        errorCode: null,
        continuesGroup: continues(m.senderId, at, system),
      });
      before = { senderId: m.senderId, at, system };
    }

    // TRD 7.6: pending rows are always last. While the window is away from the live end they would sit after old
    // messages, so they wait until the window touches the end again (Q6 moves it there before a send).
    if (!window.hasNewer)
      for (const p of window.pending) {
        divideDays(p.createdAt);
        const at = Date.parse(p.createdAt);
        add({
          kind: 'message',
          key: p.clientMessageId,
          messageId: null,
          seq: null,
          senderId: ctx.meId,
          system: false,
          text: p.text,
          createdAt: p.createdAt,
          edited: false,
          deleted: false,
          isOwn: true,
          status: p.state,
          errorCode: p.error,
          continuesGroup: continues(ctx.meId, at, false),
        });
        before = { senderId: ctx.meId, at, system: false };
      }

    previousRows = new Map(rows.map((row) => [row.key, row]));
    if (!sameList(previousResult, rows)) previousResult = rows;
    return previousResult;
  };
}
```

**Tests** (`timeline-rows.test.ts`).

- `TRD 7.11: day dividers follow the profile time zone` — messages at 20:00Z and 21:00Z on 15 December: one divider in
  UTC, two in `Asia/Tehran`.
- `TRD 8.6: a sender header shows again after 5 minutes, after another sender, after a divider and after the unread
  marker`.
- `Q12: the "New messages" divider sits before the first message after unreadAfterSeq, once`; `… no divider when
  unreadAfterSeq is null`.
- `TRD 7.6: pending and failed rows come last, keyed by clientMessageId, with their state and error code`;
  `… hidden while hasNewer`.
- `E2: after a prepend every old row keeps its object, except the old first row when it now continues a group` — build,
  prepend 50, build again, compare by key with `toBe` (the old first message may get `continuesGroup: true` because
  the message before it is now loaded — a real change).
- `E2: the same window gives the same array` — `expect(build(w, ctx)).toBe(build(w, ctx))`.
- `E2: an edited message gets a new row object; its neighbours keep theirs`.
- `a SYSTEM message is a row without sender grouping`.

**How to check it yourself.** `npm test -- timeline-rows`. The E2 tests are the ones that protect performance: break
`sameRow` (return `false`) and watch them fail.

**Common mistakes.** Building dividers from `createdAt.slice(0, 10)` (UTC); keying day rows by label (two time zones,
two labels); computing the unread marker from the live read position (it would vanish one second after you open the
conversation, Q12); returning a new array when nothing changed.

**Review checklist.** The builder is pure (no `Date.now()`); `previousRows` is replaced, never mutated after the build.

#### Step 4.2 — Rows read names from the people entry; the preview keeps working

**Why.** TRD 8.11: a row must show the newest name of its sender, so it reads the person from the people entry instead
of carrying a name. The design preview (`/dev/preview`) and its e2e checks use the same components and must keep
passing.

**Concepts.** E3; F3 D3 (`usePerson` with `select`).

**Files.** `src/features/timeline/ui/MessageRow.tsx`, `ui/Timeline.tsx` (new `orgId` prop, the unread row),
`src/mocks/sample-data.ts`, `src/app/routes/ShellPreviewPage.tsx`, `features/timeline/model/timeline-row.test.ts`.

**Key code.**

```tsx
// src/features/timeline/ui/MessageRow.tsx
export interface MessageRowProps {
  readonly orgId: string;
  readonly row: TimelineMessageRow;
  readonly formatTime: (iso: string) => string;
  readonly highlighted: boolean; // a primitive, not the highlight state (E3)
  readonly onAction: MouseEventHandler<HTMLButtonElement>; // ONE stable handler for all rows (F3 D10), PR 09/10
}

/** One message. memo: it renders again only when its own props change (TRD 8.7). */
export const MessageRow = memo(function MessageRow({ orgId, row, formatTime, highlighted }: MessageRowProps) {
  const { t } = useTranslation();
  // TRD 8.11: the newest name of the sender; a select on ONE person, so a new nickname re-renders only these rows.
  const person = usePerson(orgId, row.senderId ?? '');
  if (row.system) return <p className="px-4 py-1 text-sm text-ink-muted">{t('timeline.systemChange')}</p>;
  const label = person === undefined ? null : memberLabel(person);
  return (
    <div
      className="group flex gap-3 px-4 py-1 hover:bg-surface-muted data-[highlighted]:bg-accent-soft"
      data-status={row.status}
      data-highlighted={highlighted ? '' : undefined}
    >
      <div className="w-9 shrink-0">
        {!row.continuesGroup && (
          <Avatar id={row.senderId ?? row.key} name={label === null ? '?' : initialSource(label)} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {!row.continuesGroup && (
          <div className="flex items-baseline gap-2">
            <span className="truncate font-semibold text-ink">
              {person === undefined ? t('people.removedMember') : <MemberName person={person} />}
            </span>
            <time dateTime={row.createdAt} className="shrink-0 text-xs text-ink-muted">
              {formatTime(row.createdAt)}
            </time>
          </div>
        )}
        {row.deleted || row.text === null ? (
          <p className="text-ink-muted italic">{t('timeline.deleted')}</p>
        ) : (
          <MessageText text={row.text} />
        )}
        {row.edited && !row.deleted && (
          <span className="text-xs text-ink-muted">({t('timeline.edited')})</span>
        )}
      </div>
    </div>
  );
});
```

In `Timeline.tsx` add the `orgId` prop and pass it to `MessageRow`; render `kind: 'unread'` as a divider like the day
row with `t('timeline.newMessages')` and the accent color; pass `highlighted={false}` and a no-op `onAction` until
PR 08. Add `"systemChange": "The group changed."` to `timeline` in `en.json` (a neutral text for group system
messages that someone opens by URL before F6, Q1).

In `mocks/sample-data.ts` export `SAMPLE_PEOPLE: readonly PersonName[]` (Mehmet as `@mehmet`, Ines, Sara, Olivia, and
نسرین as a nickname) and build rows of the new type (`messageId`, `seq`, `system: false`, `errorCode: null`, no
`senderName`). `ShellPreviewPage` writes the sample people into the people entry of a fixed preview organization once:

```tsx
// src/app/routes/ShellPreviewPage.tsx — the sample names go where real names go (TRD 8.11)
const PREVIEW_ORG = 'preview';
const queryClient = useQueryClient();
useState(() => {
  writePeople(queryClient, PREVIEW_ORG, SAMPLE_PEOPLE); // a lazy initializer runs once, before the first render
  return null;
});
// …
<Timeline orgId={PREVIEW_ORG} rows={rows} … />
```

**Tests.** Update `timeline-row.test.ts` for the new type (`estimateRowHeight` grows with text, is smaller for a
continued group, counts a status line). `e2e/preview-shell.spec.ts` stays unchanged and must pass: it proves the row
type change did not break virtualization, direction or the composer.

**How to check it yourself.** `npm run dev`, open <http://127.0.0.1:3000/dev/preview>: names show as before, the Persian
name نسرین shows right to left. React DevTools → Components → select a `MessageRow`: its props are `orgId`, `row`,
`formatTime`, `highlighted`, `onAction` — no inline objects.

**Common mistakes.** Calling `usePerson` only when the header shows (a hook inside a condition breaks the rules of
hooks); passing `{ ...row }` to the row (a new object each render); forgetting that `MemberName` already sets `dir`.

**Review checklist.** `MessageRow` props are primitives, cached objects or stable functions; `npm run test:e2e --
preview-shell` passes. Write the PR report.

### PR 05 — e2e fakes for conversations (`mf4/pr05`)

#### Step 5.1 — Chat fixtures and the fake server

**Why.** The mocked e2e tests are the server (TRD 9.5). They need conversations and messages that follow the backend
rules exactly: history directions and exclusive bounds, deduplication by `clientMessageId`, private read state,
`PARTICIPANT_NOT_ACTIVE`, version increments, and knobs to abort, lose or hold responses (E15).

**Concepts.** E15; F3 Step 5.1 (fake routing by path).

**Files.** **`e2e/support/chat-data.ts`**, **`e2e/support/fake-conversations.ts`**, `e2e/support/fake-api.ts` (route
`conversations`), `e2e/support/auth-flow.ts` (`openConversation`).

**Key code.**

```ts
// e2e/support/chat-data.ts — deterministic data, in English and Persian (TRD 9.6)
import { ME_ID } from './people';

export const OLIVIA = '00000000-0000-4000-8000-100000000001';
export const AHMED = '00000000-0000-4000-8000-100000000002'; // nickname احمد
export const SARA = '00000000-0000-4000-8000-100000000003';
export const INES = '00000000-0000-4000-8000-100000000005'; // LEFT in FakeMembers
export const DM_AHMED = '0193a2c4-0000-7000-8000-00000000c001';
export const DM_SARA = '0193a2c4-0000-7000-8000-00000000c002';
export const DM_INES = '0193a2c4-0000-7000-8000-00000000c003';
export const GROUP_RELEASE = '0193a2c4-0000-7000-8000-00000000c004'; // hidden in F4 (Q1)

export interface FakeMessage {
  id: string;
  seq: number;
  kind: 'USER' | 'SYSTEM';
  senderId: string | null;
  clientMessageId: string | null;
  text: string | null;
  version: number;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  system: { type: string; actorId: string | null; userIds: string[]; name: string | null } | null;
}
export interface FakeConversation {
  id: string;
  kind: 'DIRECT' | 'GROUP';
  peerId: string | null;
  name: string | null;
  createdAt: string;
  messages: FakeMessage[]; // seq ASC, seq = index + 1
  myReadSeq: number; // read state is private: the fake keeps only mine
}

export const TEXTS = [
  'Welcome to the team!',
  'سلام! جلسه‌ی فردا ساعت ۱۰ صبح است.',
  'Kick-off at 10:00. Please bring the release checklist.',
  'خط اول به فارسی\nSecond line in English\nخط سوم',
  'Here is the query:\n```\nSELECT id, seq\nFROM chat.message;\n```',
  'This is a long message to test row heights. The virtual list must measure the real height of every row, so that messages never overlap when older messages are added on top. '.repeat(3),
  'Thanks! 🙏',
  'OK',
] as const;

/** UUID-shaped, unique per conversation number and seq. */
export const messageIdOf = (n: number, seq: number) =>
  `0193b000-0000-7000-8${String(n).padStart(3, '0')}-${seq.toString(16).padStart(12, '0')}`;

export function makeMessages(n: number, count: number, senders: readonly [string, string], start: string): FakeMessage[] {
  const base = Date.parse(start);
  return Array.from({ length: count }, (_, i) => {
    const seq = i + 1;
    return {
      id: messageIdOf(n, seq),
      seq,
      kind: 'USER',
      senderId: senders[seq % 2] ?? ME_ID,
      clientMessageId: `0193c000-0000-7000-8${String(n).padStart(3, '0')}-${seq.toString(16).padStart(12, '0')}`,
      text: TEXTS[seq % TEXTS.length] ?? 'OK',
      version: 1,
      createdAt: new Date(base + seq * 7 * 60_000).toISOString(),
      editedAt: null,
      deletedAt: null,
      system: null,
    };
  });
}

export function seedChats(): FakeConversation[] {
  const ahmed = makeMessages(1, 120, [ME_ID, AHMED], '2026-12-10T08:00:00Z');
  for (const m of ahmed.slice(-3)) m.senderId = AHMED; // the last three are Ahmed's and unread
  const sara = makeMessages(2, 60, [SARA, ME_ID], '2026-12-09T08:00:00Z');
  const lastSara = sara.at(-1);
  if (lastSara) Object.assign(lastSara, { senderId: ME_ID, version: 2, editedAt: lastSara.createdAt });
  const ines = makeMessages(3, 10, [ME_ID, INES], '2026-12-05T08:00:00Z');
  const lastInes = ines.at(-1);
  if (lastInes) Object.assign(lastInes, { text: null, version: 2, deletedAt: lastInes.createdAt });
  const dm = (id: string, peerId: string, messages: FakeMessage[], myReadSeq: number): FakeConversation => ({
    id, kind: 'DIRECT', peerId, name: null, createdAt: messages[0]?.createdAt ?? '2026-12-01T08:00:00Z', messages, myReadSeq,
  });
  return [
    dm(DM_AHMED, AHMED, ahmed, 117),
    dm(DM_SARA, SARA, sara, 60),
    dm(DM_INES, INES, ines, 10),
    { id: GROUP_RELEASE, kind: 'GROUP', peerId: null, name: 'Release team', createdAt: '2026-12-08T08:00:00Z',
      messages: makeMessages(4, 5, [SARA, ME_ID], '2026-12-11T08:00:00Z'), myReadSeq: 2 },
  ];
}
```

```ts
// e2e/support/fake-conversations.ts — the rules of backend TRD 8.3 and 9.2
import type { Route } from '@playwright/test';
import type { FakeOrg } from './fake-api'; // type only: fake-api imports this file
import { pageOf, problem, type FakeMembers, type Problem } from './fake-members';
import { ME_ID } from './people';
import { makeMessages, seedChats, type FakeConversation, type FakeMessage } from './chat-data';

/** The list preview of a message (backend TRD 9.2): no clientMessageId, plus textTruncated. */
const previewOf = (m: FakeMessage) => ({
  id: m.id, seq: m.seq, kind: m.kind, senderId: m.senderId, version: m.version, text: m.text,
  textTruncated: false, createdAt: m.createdAt, editedAt: m.editedAt, deletedAt: m.deletedAt, system: m.system,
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
  holdNextSend: Hold | null = null;
  holdNextHistory: Hold | null = null;
  /** The next PATCH, DELETE or POST /messages answers this problem. */
  problemNext: Problem | null = null;
  readonly members: FakeMembers;
  #ids = 0x100;

  constructor(members: FakeMembers) {
    this.members = members;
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

  async handle(route: Route, org: FakeOrg, rest: string[]): Promise<void> {
    const method = route.request().method();
    const [, id, sub, messageId] = rest; // ['conversations', id?, 'messages' | 'read'?, messageId?]
    if (org.slug !== 'acme-design') return route.fulfill({ json: { items: [], nextCursor: null } }); // chats only in Acme
    if (id === undefined) return method === 'GET' ? this.#list(route) : route.fallback();
    if (id === 'direct' && method === 'POST') return this.#direct(route, org);
    const c = this.list.find((x) => x.id === id);
    if (c === undefined) return problem(route, 404, 'CONVERSATION_NOT_FOUND');
    if (sub === undefined) return route.fulfill({ json: this.#view(c) });
    if (sub === 'read' && method === 'PUT') return this.#read(route, c);
    if (sub === 'messages' && messageId === undefined)
      return method === 'GET' ? this.#history(route, c) : this.#send(route, c);
    if (sub === 'messages' && messageId !== undefined) return this.#change(route, c, messageId, method);
    return route.fallback();
  }

  #peerActive(c: FakeConversation): boolean {
    return this.members.list.some((m) => m.userId === c.peerId && m.status === 'ACTIVE');
  }

  #person(userId: string) {
    const m = this.members.list.find((x) => x.userId === userId);
    const active = m?.status === 'ACTIVE';
    return { userId, username: active ? m.username : null, nickname: active ? m.nickname : null, status: active ? 'ACTIVE' : 'REMOVED' };
  }

  #view(c: FakeConversation) {
    const last = c.messages.at(-1);
    const lastSeq = last?.seq ?? 0;
    return {
      id: c.id, kind: c.kind, createdAt: c.createdAt, creatorId: null, name: c.name,
      memberCount: c.kind === 'DIRECT' ? 2 : 3,
      lastSeq, lastMessageAt: last?.createdAt ?? null,
      lastReadSeq: c.myReadSeq, unreadCount: lastSeq - c.myReadSeq,
      otherUserId: c.peerId, otherUser: c.peerId === null ? null : this.#person(c.peerId),
      lastMessage: last === undefined ? null : previewOf(last),
    };
  }

  async #list(route: Route): Promise<void> {
    const at = (c: FakeConversation) => c.messages.at(-1)?.createdAt ?? '';
    const sorted = [...this.list].sort((a, b) => at(b).localeCompare(at(a)) || b.id.localeCompare(a.id));
    await pageOf(route, sorted.map((c) => this.#view(c)), this.pageSize);
  }

  /** backend TRD 9.2: newest first without afterSeq; oldest first with it; exclusive bounds; hasMore by lookahead. */
  async #history(route: Route, c: FakeConversation): Promise<void> {
    const q = new URL(route.request().url()).searchParams;
    this.historyQueries.push(q);
    const hold = this.holdNextHistory;
    this.holdNextHistory = null;
    if (hold) await hold.done;
    const bound = (name: string) => (q.get(name) === null ? null : Number(q.get(name)));
    const before = bound('beforeSeq');
    const after = bound('afterSeq');
    const limit = Math.min(Number(q.get('limit') ?? '50'), 100);
    const range = c.messages.filter((m) => (after === null || m.seq > after) && (before === null || m.seq < before));
    const ordered = after === null ? range.reverse() : range;
    const items = ordered.slice(0, limit);
    const people = [...new Set(items.flatMap((m) => (m.senderId === null ? [] : [m.senderId])))].map((id) => this.#person(id));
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
    const stored = c.messages.find((m) => m.senderId === ME_ID && m.clientMessageId === body.clientMessageId);
    if (stored) return route.fulfill({ status: 200, json: stored }); // CHT-07: the stored message, even with other text
    if (c.kind === 'DIRECT' && !this.#peerActive(c)) return problem(route, 409, 'PARTICIPANT_NOT_ACTIVE');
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

  async #change(route: Route, c: FakeConversation, messageId: string, method: string): Promise<void> {
    this.writes.push({ method, path: new URL(route.request().url()).pathname });
    if (await this.#takeProblem(route)) return;
    const m = c.messages.find((x) => x.id === messageId);
    if (m === undefined) return problem(route, 404, 'MESSAGE_NOT_FOUND');
    if (m.senderId !== ME_ID || m.kind !== 'USER') return problem(route, 403, 'FORBIDDEN');
    const now = new Date().toISOString();
    if (method === 'DELETE') {
      if (m.deletedAt === null) Object.assign(m, { text: null, deletedAt: now, version: m.version + 1 });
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
    const created: FakeConversation = { id: this.#uuid(), kind: 'DIRECT', peerId: userId, name: null, createdAt: new Date().toISOString(), messages: [], myReadSeq: 0 };
    this.list.push(created);
    await route.fulfill({ status: 201, headers: { Location: `/v1/orgs/${org.id}/conversations/${created.id}` }, json: this.#view(created) });
  }

  #append(c: FakeConversation, senderId: string, body: { clientMessageId: string; text: string }): FakeMessage {
    const seq = (c.messages.at(-1)?.seq ?? 0) + 1;
    const message: FakeMessage = { id: this.#uuid(), seq, kind: 'USER', senderId, clientMessageId: body.clientMessageId, text: body.text, version: 1, createdAt: new Date().toISOString(), editedAt: null, deletedAt: null, system: null };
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
```

`readSend`, `readText`, `readSeq` and `readUserId` are small guards at the bottom of the file that use `Reflect.get` on
`unknown` and throw on a wrong shape (the F3 style: no `as` casts on request bodies).

```ts
// e2e/support/fake-api.ts — additions
readonly conversations = new FakeConversations(this.members);
// in #orgs(), before the other sub-paths:
if (rest[0] === 'conversations') return this.conversations.handle(route, org, rest);
```

```ts
// e2e/support/auth-flow.ts — addition
/** Sign in as a Member of Acme Design and open one conversation (optionally with `?seq=`). */
export async function openConversation(page: Page, api: FakeApi, t: Translate, id: string, query = ''): Promise<void> {
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${id}${query}`);
  await expect(page.getByTestId('timeline')).toBeVisible();
}
```

**Tests.** The fake has no tests of its own; PR 06 is its first user. Run `npx tsc -p tsconfig.node.json --noEmit` (the
e2e files compile with the node project) and `npm run lint`.

**How to check it yourself.** In a scratch test (do not commit), `await page.request.get('/v1/orgs/<acme>/conversations/<DM_AHMED>/messages?afterSeq=100&beforeSeq=105')`
through a routed page returns seq 101–104 oldest first with `hasMore: false`; without bounds it returns 120…71 with
`hasMore: true`.

**Common mistakes.** Returning history oldest first without `afterSeq`; making `hasMore` "there are more messages at all"
instead of "in this direction"; letting a repeated `clientMessageId` create a second message; returning the peer's read
position anywhere (read state is private).

**Review checklist.** Every rule cites the backend TRD; no response contains another person's read position; the
knobs reset themselves after one use. Write the PR report.

### PR 06 — Sidebar list and starting a DM (`mf4/pr06`)

#### Step 6.1 — Conversation queries and one writer for conversation responses

**Why.** The list, the detail and the people entry all receive `ConversationResponse` objects (page 1, "Show more",
the detail, the DM open, `PUT /read`). One function writes them everywhere with the maximum-merge rule, so no caller can
forget the people entry or merge read positions wrongly.

**Concepts.** E1 (read after the last `await`: the `queryFn` merges page 1 into what is cached), E5 (load more as a
mutation, Q16), F3 D3 (people entry).

**Files.** **`src/features/conversations/api/queries.ts`**, **`api/cache.ts`**, **`api/mutations.ts`** (+
`mutations.test.ts`), `index.ts`.

**Key code.**

```ts
// src/features/conversations/api/queries.ts
const PAGE_SIZE = 50;

export async function fetchConversations(
  api: LaloApiClient,
  orgId: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<ConversationPage> {
  const page = await unwrapPage<Conversation>(
    api.GET('/v1/orgs/{orgId}/conversations', {
      // Q1: no `kind` filter. One list for both kinds; the sidebar shows DIRECT until F6.
      params: { path: { orgId }, query: { limit: PAGE_SIZE, ...(cursor === null ? {} : { cursor }) } },
      signal,
    }),
  );
  return { items: page.items.map(checkConversation), nextCursor: page.nextCursor };
}

export const peopleOf = (items: readonly Conversation[]) =>
  items.flatMap((c) => (c.otherUser === null ? [] : [personName(c.otherUser)]));

/** TRD 7.4: ['org', orgId, 'conversations'], kept fresh by writes; a refetch reconciles (TRD 7.5). */
export function conversationsQuery(api: LaloApiClient, orgId: string) {
  return queryOptions({
    queryKey: queryKeys.conversations(orgId),
    queryFn: async ({ signal, client, queryKey }) => {
      const page = await fetchConversations(api, orgId, null, signal);
      writePeople(client, orgId, peopleOf(page.items));
      // E1: read the cached state AFTER the await, then return synchronously.
      return reconcile(client.getQueryData<ConversationListState>(queryKey), page, Date.now());
    },
    staleTime: Infinity,
  });
}

export function conversationQuery(api: LaloApiClient, orgId: string, conversationId: string) {
  return queryOptions({
    queryKey: queryKeys.conversation(orgId, conversationId),
    queryFn: async ({ signal, client, queryKey }) => {
      const conversation = checkConversation(
        await unwrapModel<Conversation>(
          api.GET('/v1/orgs/{orgId}/conversations/{id}', { params: { path: { orgId, id: conversationId } }, signal }),
        ),
      );
      writePeople(client, orgId, peopleOf([conversation]));
      client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) => s && upsert(s, conversation));
      const cached = client.getQueryData<Conversation>(queryKey);
      return cached === undefined ? conversation : mergeConversation(cached, conversation);
    },
    staleTime: 30_000,
  });
}
```

```ts
// src/features/conversations/api/cache.ts — every conversation response goes through here
export function writeConversation(client: QueryClient, orgId: string, conversation: Conversation): void {
  writePeople(client, orgId, peopleOf([conversation]));
  client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) => s && upsert(s, conversation));
  client.setQueryData<Conversation>(queryKeys.conversation(orgId, conversation.id), (old) =>
    old === undefined ? conversation : mergeConversation(old, conversation),
  );
}

/** A message I sent (Step 9.1) or, in F5, any new message: list and detail. */
export function writeMessageCreated(client: QueryClient, orgId: string, conversationId: string, message: Message, meId: string): void {
  const detail = client.getQueryData<Conversation>(queryKeys.conversation(orgId, conversationId));
  client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) => {
    if (s === undefined) return s;
    // TRD 7.5: an unknown conversation (opened by URL, beyond the loaded pages) is upserted from its detail first.
    const known = s.items.some((c) => c.id === conversationId) || detail === undefined ? s : upsert(s, detail);
    return applyMessageCreated(known, conversationId, message, meId);
  });
  client.setQueryData<Conversation>(queryKeys.conversation(orgId, conversationId), (d) =>
    d === undefined ? d : conversationAfterMessage(d, message, meId),
  );
}

/** An edit or delete answer (Step 10.1) or, in F5, an event: the preview, if it shows this message. */
export function writeMessageChanged(client: QueryClient, orgId: string, conversationId: string, change: MessageChange): void {
  client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) =>
    s === undefined ? s : 'deletedAt' in change ? applyMessageDeleted(s, conversationId, change) : applyMessageUpdated(s, conversationId, change),
  );
}
```

```ts
// src/features/conversations/api/mutations.ts
/** "Show more" (Q16: a read that writes into the list entry). */
export function useLoadMoreConversations(orgId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.moreConversations(orgId),
    scope: { id: `conversations:${orgId}` },
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
    mutationFn: async () => {
      const key = queryKeys.conversations(orgId);
      const cursor = client.getQueryData<ConversationListState>(key)?.nextCursor ?? null;
      if (cursor === null) return;
      const page = await fetchConversations(api, orgId, cursor);
      writePeople(client, orgId, peopleOf(page.items));
      // A reconcile may have replaced the cursor meanwhile: then this page is stale.
      client.setQueryData<ConversationListState>(key, (s) => (s?.nextCursor === cursor ? appendPage(s, page) : s));
    },
  });
}

/** CHT-01: get or create a DM. 200 and 201 both return the conversation (TRD 7.3: retry like a PATCH). */
export function useOpenDirectMutation(orgId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.openDirect(orgId),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    mutationFn: async (userId: string) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.POST('/v1/orgs/{orgId}/conversations/direct', { params: { path: { orgId } }, body: { userId } }),
        ),
      ),
    onSuccess: (conversation) => {
      writeConversation(client, orgId, conversation);
    },
    onError: (error) => {
      // 422 NOT_ACTIVE_MEMBERS and other errors: a notice (access loss is handled globally).
      if (accessLossCode(error)) return;
      notifications.notify({ kind: 'error', key: errorKey(error) });
    },
  });
}
```

(`accessLossCode(error)` is `isApiError(error) && (error.is(ErrorCodes.NOT_A_MEMBER) || error.is(ErrorCodes.ORGANIZATION_NOT_FOUND))`,
so the global handler's notice is not shown twice.)

**Tests** (`mutations.test.ts`, with `withQuery(fetch)` and a fake `fetch`).

- `CHT-01: opening a DM writes it into the list, the detail and the people entry` (201 and 200).
- `CHT-01: NOT_ACTIVE_MEMBERS shows a notice and writes nothing`.
- `TRD 7.5: Show more appends the next page and merges by id`; `… a stale cursor is ignored`.
- `TRD 7.5: a refetch of page 1 keeps the loaded pages` (call `queryClient.refetchQueries`).
- `TRD 8.11: the peer's names from a conversation response reach the people entry`.

**How to check it yourself.** `npm test -- conversations`. With the local backend: sign in as Mehmet, open the TanStack
Query Devtools, select `["org","…","conversations"]`: `items` holds the DMs and the group, `pages: 1`, `nextCursor:
null`.

**Common mistakes.** `queryFn` returning `firstPage(page)` (a refetch would drop "Show more" pages); writing the list
from a copy read before the `await`; filtering `kind=DIRECT` on the server (the list would need a second entry for
groups in F6).

**Review checklist.** Every conversation response passes `checkConversation` and `writeConversation`; no component
calls `setQueryData` on these keys directly.

#### Step 6.2 — The sidebar list

**Why.** CHT-10: the person sees their DMs with the other person's name, the last message and the unread count. The list
must not re-render every item when one conversation changes (TRD 8.7).

**Concepts.** E2 (a module-level `select`), E3 (memo items, primitive and cached props), F2 C11 and C15 (direction,
names inside sentences), TRD 8.11.

**Files.** **`src/features/conversations/ui/ConversationList.tsx`**, **`ui/ConversationListItem.tsx`** (+ test),
`index.ts`, `src/app/routes/OrgLayout.tsx` (sidebar).

**Key code.**

```tsx
// src/features/conversations/ui/ConversationList.tsx
const selectDirect = (s: ConversationListState) => s.items.filter((c) => c.kind === 'DIRECT'); // Q1
const selectHasMore = (s: ConversationListState) => s.nextCursor !== null;

export function ConversationList({ orgId, meId }: { readonly orgId: string; readonly meId: string }) {
  const { t } = useTranslation();
  const api = useApiClient();
  const headingId = useId();
  // Two small selects: the list re-renders only when the DM items or the "more" flag change (E2).
  const items = useQuery({ ...conversationsQuery(api, orgId), select: selectDirect });
  const hasMore = useQuery({ ...conversationsQuery(api, orgId), select: selectHasMore }).data ?? false;
  const more = useLoadMoreConversations(orgId);
  return (
    <section aria-labelledby={headingId} className="px-2 py-3">
      <h2 id={headingId} className="px-2 pb-1 text-xs font-semibold tracking-wide text-sidebar-ink-muted uppercase">
        {t('conversations.title')}
      </h2>
      {items.isPending ? (
        <p aria-busy="true" className="px-2 text-sm">{t('conversations.loading')}</p>
      ) : items.isError ? (
        <InlineError
          error={items.error}
          onRetry={() => {
            void items.refetch();
          }}
        />
      ) : items.data.length === 0 ? (
        <p className="px-2 text-sm text-sidebar-ink-muted">{t('conversations.empty')}</p>
      ) : (
        <ul>
          {items.data.map((c) => (
            <ConversationListItem key={c.id} orgId={orgId} meId={meId} conversation={c} />
          ))}
        </ul>
      )}
      {hasMore && (
        <button type="button" disabled={more.isPending} onClick={() => more.mutate()} className="…">
          {more.isPending ? t('conversations.loadingMore') : t('conversations.showMore')}
        </button>
      )}
    </section>
  );
}
```

```tsx
// src/features/conversations/ui/ConversationListItem.tsx
/** memo (TRD 8.7): `conversation` is the cached object, which keeps its reference while unchanged (E1). */
export const ConversationListItem = memo(function ConversationListItem({
  orgId,
  meId,
  conversation,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly conversation: Conversation;
}) {
  const { t } = useTranslation();
  const peerId = conversation.otherUserId ?? '';
  const fallback = conversation.otherUser === null ? undefined : personName(conversation.otherUser);
  const peer = usePerson(orgId, peerId, fallback); // TRD 8.11: the newest name
  const label = peer === undefined ? null : memberLabel(peer);
  const line = previewLine(conversation.lastMessage, meId);
  const unread = conversation.unreadCount;
  return (
    <li>
      <NavLink to={`/o/${orgId}/c/${conversation.id}`} className="flex items-center gap-2 rounded-md px-2 py-1.5 … aria-[current=page]:bg-sidebar-active">
        <Avatar id={peerId || conversation.id} name={label === null ? '?' : initialSource(label)} />
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${unread > 0 ? 'font-semibold' : ''}`}>
            {peer === undefined ? t('people.removedMember') : <MemberName person={peer} />}
          </span>
          <PreviewText line={line} />
        </span>
        {unread > 0 && (
          <span className="shrink-0 rounded-full bg-accent-soft px-2 text-xs font-semibold text-on-accent-soft">
            <span aria-hidden="true">{unread > 99 ? t('conversations.badgeMore') : unread}</span>
            <span className="sr-only">{t('shell.unread', { count: unread })}</span>
          </span>
        )}
      </NavLink>
    </li>
  );
});

function PreviewText({ line }: { readonly line: PreviewLine }) {
  const { t } = useTranslation();
  const own = (line.kind === 'text' || line.kind === 'deleted') && line.own;
  return (
    <span className="block truncate text-xs text-sidebar-ink-muted">
      {own && <>{t('conversations.you')} </>}
      {line.kind === 'none' && t('conversations.noMessages')}
      {line.kind === 'system' && t('timeline.systemChange')}
      {line.kind === 'deleted' && t('timeline.deleted')}
      {line.kind === 'text' && (
        <>
          <bdi>{line.text}</bdi>
          {line.edited && <> {t('conversations.edited')}</>}
        </>
      )}
    </span>
  );
}
```

The preview text is plain text, never Markdown (Q22): the sidebar does not render HTML, and `<bdi>` gives the text its
own direction inside the English line (F2 C15). `NavLink` sets `aria-current="page"` on the open conversation.

`OrgLayout` puts `<ConversationList orgId={orgId} meId={me.userId} />` between `OrgSwitcher` and `OrgNav` (inside the
sidebar's `FeatureErrorBoundary`).

**Tests** (`ConversationListItem.test.tsx`).

- `TRD 8.11: shows the nickname, else @username, else "Removed member"` (people entry wins over the response's
  `otherUser`).
- `CHT-10: shows "You:" before my own last message, "(edited)", and "This message was deleted."`.
- `CHT-10: the badge shows 99+ above 99 and a screen-reader text with the exact count`.
- `TRD 8.4: a Persian preview sits in <bdi>`.

**How to check it yourself.** With the local backend, sign in as Mehmet: the sidebar shows "@ines" with "You: …" or
Ines's last text. In DevTools → Elements, the preview is inside `<bdi>`. With React DevTools "Highlight updates" on,
switch conversations: only the two items whose `aria-current` changed flash.

**Common mistakes.** Defining `select` inline (`select: (s) => …` inside the component), which re-runs it on every
render; rendering the preview with `MessageText` (a second Markdown pass for a 200-character prefix that may cut a
Markdown mark in half); putting "You: " and the text in one translated string (the direction of the whole line then
follows "Y").

**Review checklist.** `ConversationListItem` props are a string, a string and the cached conversation; no names other
than TRD 8.11 labels; `dir`/`<bdi>` on user content.

#### Step 6.3 — "Message" in the member list (CHT-01)

**Why.** Until search arrives in F8, the member list is the people picker (guide F4). An active member other than me
gets a "Message" button; it opens the DM (new or existing) and navigates to it.

**Concepts.** F3 D10 (one handler with `data-*`), the one-way feature imports (Q20): `members` gets a callback and
does not import `conversations`.

**Files.** `src/features/members/model/member-actions.ts` (+ test), `ui/MemberRow.tsx`, `ui/MemberList.tsx`,
`src/app/routes/MembersPage.tsx`.

**Key code.**

```ts
// src/features/members/model/member-actions.ts — addition to rowActions()
/** CHT-01: a DM with any active member except me. Members only see active rows; Owners and Admins see all. */
canMessage: member.userId !== viewer.userId && (member.details?.status ?? 'ACTIVE') === 'ACTIVE',
```

```tsx
// src/features/members/ui/MemberRow.tsx — one more action button (same handler, D10)
{props.canMessage && (
  <button
    type="button"
    className="rounded px-2 py-1 text-sm font-medium text-accent hover:underline disabled:opacity-60"
    data-action="message"
    data-user-id={member.userId}
    disabled={props.messagePending}
    onClick={props.onAction}
    aria-label={t('members.messageTo', { name })}
  >
    {t('members.message')}
  </button>
)}
```

```tsx
// src/features/members/ui/MemberList.tsx — new props; the existing onAction gains one branch
interface MemberListProps {
  // … existing props
  /** CHT-01, from the page (members never imports conversations, Q20). */
  readonly onMessage?: (userId: string) => void;
  readonly messagePendingFor?: string | null;
}
// inside onAction:
if (action === 'message' && userId !== undefined) onMessageRef.current?.(userId);
```

(`onMessageRef` is a ref updated in an effect, so `onAction` keeps its identity even when the page passes a new
callback; `messagePending={props.messagePendingFor === member.userId}` is a boolean prop.)

```tsx
// src/app/routes/MembersPage.tsx
const navigate = useNavigate();
const openDirect = useOpenDirectMutation(orgId);
const { mutate } = openDirect;
const onMessage = useCallback(
  (userId: string) => {
    mutate(userId, { onSuccess: (c) => void navigate(`/o/${orgId}/c/${c.id}`) });
  },
  [mutate, navigate, orgId],
);
// <MemberList … onMessage={onMessage} messagePendingFor={openDirect.isPending ? openDirect.variables : null} />
```

**Tests.** `member-actions.test.ts` → `CHT-01: Message for active members except me; none for LEFT or REMOVED rows`.
`MemberRow.test.tsx` → `CHT-01: the Message button has the accessible name "Send a message to احمد"` (name in `<bdi>`
via the catalog).

**How to check it yourself.** Local backend, Mehmet → Members → "Message" on `@ines`: the URL becomes
`/o/<acme>/c/<id>`, DevTools Network shows `POST …/conversations/direct` with **200** (the seeded DM). Olivia →
"Message" on Sara: **200**; on Mehmet: **201** the first time, 200 after that.

**Common mistakes.** Navigating in the mutation's `onSuccess` option (the hook does not know the router; keep
navigation in the page's `mutate` callback, which is dropped if you already left the page, E5); offering "Message" on
your own row (the server answers `400 SELF`).

**Review checklist.** `members` does not import `conversations`; the row's props stay primitive.

#### Step 6.4 — The conversation route with its header; e2e for the list

**Why.** The sidebar and the member list link to `/o/:orgId/c/:conversationId`, which does not exist yet. This step adds
the route with the header (the timeline follows in PR 08), so the list and the DM open can be tested end to end.

**Concepts.** F2 C7 (nested lazy routes), F2 C12 (focus the `h1` after navigation), TRD 8.2 (phone: one pane, Back).

**Files.** `src/app/router.tsx`, **`src/app/routes/ConversationPage.tsx`**,
**`src/features/conversations/ui/ConversationHeader.tsx`**, **`e2e/conversations/list.spec.ts`**.

**Key code.**

```tsx
// src/app/router.tsx — a child of 'o/:orgId'
{
  path: 'c/:conversationId',
  lazy: async () => ({ Component: (await import('./routes/ConversationPage')).ConversationPage }),
},
```

```tsx
// src/app/routes/ConversationPage.tsx (PR 06 version; PR 08 adds the timeline, PR 09 the composer, PR 11 the read)
export function ConversationPage() {
  const { orgId = '', conversationId = '' } = useParams();
  if (!isUuid(conversationId)) return <NotFoundPage />; // no request for /c/not-an-id
  const id = conversationId.toLowerCase(); // TRD 7.10: IDs compare as lowercase strings
  // key: another conversation starts with fresh UI state (marker, dialogs, scroll target)
  return <ConversationView key={id} orgId={orgId} conversationId={id} />;
}

function ConversationView({ orgId, conversationId }: { readonly orgId: string; readonly conversationId: string }) {
  const api = useApiClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const detail = useQuery(conversationQuery(api, orgId, conversationId));
  return (
    <>
      <ConversationHeader orgId={orgId} conversation={detail.data} headingRef={heading} />
      {detail.isError && !isConversationGone(detail.error) && (
        <InlineError
          error={detail.error}
          onRetry={() => {
            void detail.refetch();
          }}
        />
      )}
    </>
  );
}
```

```tsx
// src/features/conversations/ui/ConversationHeader.tsx
export function ConversationHeader({ orgId, conversation, headingRef }: {
  readonly orgId: string;
  readonly conversation: Conversation | undefined;
  readonly headingRef: Ref<HTMLHeadingElement>;
}) {
  const { t } = useTranslation();
  const peer = usePerson(orgId, conversation?.otherUserId ?? '',
    conversation?.otherUser ? personName(conversation.otherUser) : undefined);
  const title =
    conversation === undefined ? '' :
    conversation.kind === 'GROUP' ? <span dir="auto">{conversation.name}</span> :
    peer === undefined ? t('people.removedMember') : <MemberName person={peer} />;
  return <PaneHeader title={title} back={{ to: `/o/${orgId}`, label: t('shell.back') }} headingRef={headingRef} />;
}
```

(`isConversationGone(error)` is `isApiError(error) && error.is(ErrorCodes.CONVERSATION_NOT_FOUND)`: the conversation exit
of Step 7.3 leaves the page for that code.)

**Tests** (`e2e/conversations/list.spec.ts`).

- `CHT-10: the sidebar lists direct messages with names, previews and unread badges` — احمد first with "3 unread
  messages" and a Persian preview that matches `:dir(rtl)`; Sara with "You:" and "(edited)"; "Removed member" with
  "This message was deleted."; no "Release team" (Q1); axe.
- `CHT-10: Show more loads the next page` — `api.conversations.pageSize = 2`.
- `CHT-01: Message opens a new DM (201) and lists it` — Olivia has no DM: URL `/c/<new id>`, `h1` "Olivia", the sidebar
  shows Olivia.
- `CHT-01: Message on a person with a DM opens the same conversation (200)` — Sara → `DM_SARA`.
- `CHT-01: a person who left meanwhile gets NOT_ACTIVE_MEMBERS` — after the member list loads, set Olivia's fake status
  to `LEFT`; click → the notice text of `errors.NOT_ACTIVE_MEMBERS`; the URL stays on Members.
- `TRD 8.2: on a phone the conversation shows only the main pane with Back` — viewport 390 × 844.

**How to check it yourself.** `npm run test:e2e -- list.spec`. In the browser, open a conversation URL with an uppercase
ID: it works (lowercased). Open `/o/<acme>/c/not-an-id`: the "not found" page, and DevTools Network shows no request.

**Common mistakes.** Forgetting `key={id}` (UI state of one conversation leaks into the next); a header that shows the
profile name (TRD 8.11).

**Review checklist.** The route is lazy (bundle budget); no request for an invalid ID; axe clean. Write the PR report.

### PR 07 — Timeline data layer (`mf4/pr07`)

#### Step 7.1 — History reads, the timeline query and the history operations

**Why.** The window needs four reads: the newest page (open, and again on every open, Q3), an older page, a newer page,
and the two halves of a jump. Each read must write through the reducers of PR 02, carry its people into the people
entry, survive a retry, and never apply a page to a window that moved meanwhile.

**Concepts.** E1 (read after the last `await`), E5 (history operations as mutations with a scope, Q16), E9, E11 (gcTime
∞, Q8). `refetchOnMount: 'always'` makes a query fetch every time a component that uses it mounts, even when its data is
fresh (`staleTime: Infinity`) — the catch-up of Q3.

**Files.** **`src/features/timeline/api/history-api.ts`**, **`api/queries.ts`**, **`api/history.ts`** (+
`history.test.ts`), `index.ts`.

**Key code.**

```ts
// src/features/timeline/api/history-api.ts
export interface Bounds {
  readonly beforeSeq?: Seq;
  readonly afterSeq?: Seq;
  readonly limit?: number;
}

/** GET …/messages (backend TRD 9.2). Every page carries the names of its senders (D3). */
export async function fetchHistory(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  bounds: Bounds,
  signal?: AbortSignal,
): Promise<MessagePage> {
  const page = checkPage(
    await unwrapModel<MessagePage>(
      api.GET('/v1/orgs/{orgId}/conversations/{id}/messages', {
        params: {
          path: { orgId, id: conversationId },
          query: {
            limit: bounds.limit ?? PAGE_SIZE,
            ...(bounds.beforeSeq === undefined ? {} : { beforeSeq: bounds.beforeSeq }),
            ...(bounds.afterSeq === undefined ? {} : { afterSeq: bounds.afterSeq }),
          },
        },
        signal,
      }),
    ),
  );
  if (!signal?.aborted) writePeople(client, orgId, page.people.map(personName));
  return page;
}
```

```ts
// src/features/timeline/api/queries.ts
/** TRD 7.4: ['org', orgId, 'conversation', id, 'timeline'] — the window (TRD 7.6). */
export function timelineQuery(api: LaloApiClient, orgId: string, conversationId: string) {
  return queryOptions({
    queryKey: queryKeys.timeline(orgId, conversationId),
    queryFn: async ({ signal, client, queryKey }) => {
      const page = await fetchHistory(api, client, orgId, conversationId, {}, signal);
      return refreshNewest(client.getQueryData<TimelineWindow>(queryKey), page); // E1, Q3
    },
    staleTime: Infinity,
    gcTime: Infinity, // Q8: the LRU (Step 7.2) is the only eviction, so a failed send is never dropped
    refetchOnMount: 'always', // Q3: one request per open brings a cached window up to date
  });
}
```

```ts
// src/features/timeline/api/history.ts
export type HistoryOp =
  | { readonly kind: 'older' }
  | { readonly kind: 'newer' }
  | { readonly kind: 'jump'; readonly seq: Seq }
  | { readonly kind: 'latest' };

/**
 * Q16: reads that write into the window run as one mutation per conversation with scope 'history:<id>': retries like
 * reads, global error handling (access loss, conversation exit), and one operation at a time, so a jump never mixes
 * with an older page that was still on its way. mutationFn reads the window when it runs (every retry too).
 */
export function useHistory(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const key = queryKeys.timeline(orgId, conversationId);
  return useMutation({
    mutationKey: mutationKeys.history(orgId, conversationId),
    scope: { id: `history:${conversationId}` },
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
    mutationFn: async (op: HistoryOp) => {
      const current = client.getQueryData<TimelineWindow>(key);
      const read = (bounds: Bounds) => fetchHistory(api, client, orgId, conversationId, bounds);
      switch (op.kind) {
        case 'older': {
          const first = current?.messages[0]?.seq;
          if (current === undefined || first === undefined || !current.hasOlder) return;
          const page = await read({ beforeSeq: first });
          client.setQueryData<TimelineWindow>(key, (w) => w && prependOlder(w, page, first));
          return;
        }
        case 'newer': {
          const last = current?.messages.at(-1)?.seq;
          if (current === undefined || last === undefined || !current.hasNewer) return;
          const page = await read({ afterSeq: last });
          client.setQueryData<TimelineWindow>(key, (w) => w && appendNewer(w, page, last));
          return;
        }
        case 'jump': {
          const [before, after] = await Promise.all([
            read({ beforeSeq: op.seq + 1, limit: JUMP_HALF }),
            read({ afterSeq: op.seq, limit: JUMP_HALF }),
          ]);
          client.setQueryData<TimelineWindow>(key, (w) => jumpWindow(w, before, after));
          return;
        }
        case 'latest': {
          const page = await read({});
          client.setQueryData<TimelineWindow>(key, (w) => openWindow(page, w));
          return;
        }
      }
    },
  });
}
```

**Tests** (`history.test.ts`, `withQuery(fetch)` with a fake server function over 300 messages).

- `CHT-08: older prepends the page before the first message` (request has `beforeSeq=<first>`).
- `CHT-09: jump asks for beforeSeq=seq+1 and afterSeq=seq with limit 25 and replaces the window`.
- `Q16: an older page that arrives after a jump is dropped` — hold the older response, run a jump, release.
- `Q3: the query merges the newest page into a cached window and keeps pending items`.
- `D3: every history page writes its people`.
- `FE-ADR-010: a page with an unsafe seq fails the operation and changes nothing`.

**How to check it yourself.** Local backend, Mehmet, open the DM with Ines: DevTools Network shows
`messages?limit=50`. Open another conversation and come back: one more `messages?limit=50` (Q3). In the Query Devtools,
the timeline entry shows "inactive" but stays after 5 minutes (Q8).

**Common mistakes.** Using `useInfiniteQuery` (FE-ADR-003 says no); computing the next `beforeSeq` from a value read
before a retry; `refetchOnMount: true` instead of `'always'` (with `staleTime: Infinity` the data is never stale, so
`true` never fetches).

**Review checklist.** Every write uses an updater `(w) => …`; every operation checks its anchor (`first`, `last`)
through the reducers.

#### Step 7.2 — At most 20 timelines (LRU)

**Why.** TRD 7.4 bounds memory: 20 timelines of at most 600 messages. With `gcTime: Infinity` (Q8) nothing else removes
them, so a small subscriber evicts the least recently used one — but never one that a screen uses or one that holds an
unsent message.

**Concepts.** E11.

**Files.** **`src/features/timeline/api/lru.ts`** (+ `lru.test.ts`), `index.ts`, `src/main.tsx`.

**Key code.**

```ts
// src/features/timeline/api/lru.ts
export const MAX_TIMELINES = 20; // TRD 7.4

/** E11: keep at most `max` timeline entries; evict the least recently used that no screen uses and that hold no pending send. */
export function installTimelineLru(client: QueryClient, max: number = MAX_TIMELINES): () => void {
  const cache = client.getQueryCache();
  const recent = new Map<string, Query>(); // insertion order = least recently used first

  const evict = () => {
    for (const query of recent.values()) {
      if (recent.size <= max) return;
      if (query.getObserversCount() > 0 || hasPendingSends(query.state.data)) continue;
      cache.remove(query); // fires 'removed', which deletes it from `recent`
    }
  };

  return cache.subscribe((event) => {
    const query = event.query;
    if (!isTimelineKey(query.queryKey)) return;
    if (event.type === 'removed') {
      recent.delete(query.queryHash);
    } else if (event.type === 'added' || event.type === 'observerAdded') {
      recent.delete(query.queryHash); // "touch": move to the end
      recent.set(query.queryHash, query);
      evict();
    }
  });
}
```

```ts
// src/main.tsx — after createQueryClient()
installTimelineLru(queryClient);
```

(`hasPendingSends()` from Step 3.1 takes `unknown`, because the query cache stores `unknown` per entry: no cast.)

**Tests** (`lru.test.ts`, a real `QueryClient`).

- `TRD 7.4: keeps at most 20 timelines and evicts the least recently used`.
- `TRD 7.4: opening a timeline again makes it the most recent` (add an observer).
- `Q8: never evicts a timeline in use or with a pending send` — 21 entries where the oldest has a pending item: the
  second oldest goes.
- `ignores keys that are not timelines`.

**How to check it yourself.** `npm test -- lru`. In the browser with Query Devtools: open more than 20 conversations
(the local seed has three; use the e2e fake with `npm run dev` and a routed config, or trust the unit test).

**Common mistakes.** Evicting on `updated` events (every write would reorder the LRU); removing the active timeline;
forgetting `removed` events (a removed key stays in the map and counts forever).

**Review checklist.** The subscriber is installed once, in `main.tsx`; the unsubscribe is returned (tests call it).

#### Step 7.3 — `CONVERSATION_NOT_FOUND` leaves the conversation (Q17)

**Why.** TRD 7.9: a conversation that is gone (closed group, a wrong link, later: removed from a group) must leave the
list and the cache, and if it is open, the app goes to the organization home with a notice. Any F4 request can be the
one that finds out (detail, history, send, edit, delete, read), so it belongs next to the F2 access-loss handler, which
already receives every failure with its key.

**Concepts.** F2 C6 (global cache callbacks), F2 C3 (removal versus invalidation), TRD 7.9.

**Files.** **`src/app/conversation-exit.ts`** (+ test), `src/main.tsx`.

**Key code.**

```ts
// src/app/conversation-exit.ts
export interface ConversationExitDeps {
  readonly queryClient: QueryClient;
  readonly currentPath: () => string;
  readonly navigate: (to: string) => Promise<void>;
  readonly notify: (notice: NoticeInput) => void;
}

const conversationInPath = (path: string) => /^\/o\/[^/]+\/c\/([^/?#]+)/.exec(path)?.[1]?.toLowerCase() ?? null;

/** TRD 7.9: remove a conversation that is gone; leave its page first (a mounted page would fetch again). */
export function createConversationExit(deps: ConversationExitDeps) {
  return async (error: unknown, key: readonly unknown[] | undefined): Promise<void> => {
    if (!isApiError(error) || !error.is(ErrorCodes.CONVERSATION_NOT_FOUND)) return;
    const target = conversationOfKey(key);
    if (target === null) return;
    const { orgId, conversationId } = target;
    const { queryClient } = deps;
    if (conversationInPath(deps.currentPath()) === conversationId) await deps.navigate(`/o/${orgId}`);
    await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
    queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline
    queryClient.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) =>
      s === undefined ? s : removeConversation(s, conversationId), // the reducer of Step 1.1
    );
    deps.notify({ kind: 'error', key: 'errors.CONVERSATION_NOT_FOUND' });
  };
}
```

```ts
// src/main.tsx — the global error callback calls both handlers
const conversationExit = createConversationExit({ queryClient, currentPath, navigate, notify });
onApiError = (error, key) => {
  void handleAccessLoss(error, key);
  void conversationExit(error, key);
};
```

**Tests** (`conversation-exit.test.ts`).

- `TRD 7.9: CONVERSATION_NOT_FOUND removes the list item, the detail and the timeline, and leaves the open page`.
- `TRD 7.9: … stays on the page when another conversation is open`.
- `TRD 7.9: other codes and keys without a conversation change nothing`.

**How to check it yourself.** Local backend: open `/o/<acme>/c/0193a2c4-0000-7000-8000-000000000000` (a valid but
unknown ID): the app goes to the organization home and shows "We could not find this conversation." DevTools Network
shows one `GET …/conversations/<id>` with 404 and no retry.

**Common mistakes.** Removing before navigating (the mounted page fetches the removed query again at once, F2 C3); a
second notice from a component that also shows the error.

**Review checklist.** Same order as the F2 handler (navigate, cancel, remove, notify). Write the PR report.

### PR 08 — Conversation page and the virtualized timeline (`mf4/pr08`)

#### Step 8.1 — `?seq=` and the pill as small pure rules

**Why.** Two UI decisions have edge cases worth a unit test: which `?seq=` values are valid (Q13), and when the pill
says "Jump to latest" or "New messages" (TRD 8.6). Keeping them out of the component makes the component simpler.

**Concepts.** E9 (`hasNewer`); TRD 8.6 (pill); FE-ADR-010 (a sequence number from the URL is user input: check it).

**Files.** **`src/features/timeline/model/seq-param.ts`**, **`model/pill.ts`** (+ tests), `index.ts`.

**Key code.**

```ts
// src/features/timeline/model/seq-param.ts
import { isSeq, type Seq } from '@/shared/lib/seq';

/** ?seq=<n> (TRD 8.1, Q13): a positive safe integer in plain digits; anything else is ignored. */
export function parseSeqParam(raw: string | null): Seq | null {
  if (raw === null || !/^[1-9]\d{0,15}$/.test(raw)) return null;
  const value = Number(raw);
  return isSeq(value) ? value : null;
}
```

```ts
// src/features/timeline/model/pill.ts
export type PillKind = 'jump' | 'new' | null;

/** TRD 8.6: "Jump to latest" while the window is away from the live end; "New messages" for rows I have not seen. */
export function pillKind(input: { readonly hasNewer: boolean; readonly atEnd: boolean; readonly unseen: boolean }): PillKind {
  if (input.hasNewer) return 'jump';
  return input.unseen && !input.atEnd ? 'new' : null;
}

/** A new last row is "unseen" when the reader is not at the end and it is not my own (own sends scroll, TRD 8.6). */
export function nextUnseen(
  previous: boolean,
  change: { readonly lastKeyChanged: boolean; readonly atEnd: boolean; readonly lastIsOwn: boolean },
): boolean {
  if (change.atEnd) return false;
  return previous || (change.lastKeyChanged && !change.lastIsOwn);
}
```

**Tests.** `seq-param.test.ts` → `Q13: accepts 1 and 1234; rejects 0, -1, 1.5, 1e3, 0012, an empty value and 2^53`.
`pill.test.ts` → `TRD 8.6: hasNewer shows Jump to latest`, `… a new row while scrolled up shows New messages`,
`… my own row never does`, `… reaching the end clears it`.

**How to check it yourself.** `npm test -- seq-param pill`.

**Common mistakes.** `Number('1e3')` is 1000 and `Number('')` is 0 — the regular expression rejects both before
`Number()`.

**Review checklist.** Both files are pure and tiny.

#### Step 8.2 — The `Timeline` component: loading by scroll position, jump target, highlight, pill

**Why.** TRD 8.6: load older messages when the reader is near the top and newer ones near the bottom (after a jump);
scroll to the jumped row and highlight it; show the pill; tell the page whether the newest row is on screen (mark as
read, PR 11). The F0 virtualizer setup stays; this step adds behavior around it.

**Concepts.** E4 (`scrollToIndex`, `scrollToEnd`, `onSettled`, `isAtEnd`), E3 (one `onRowAction`, primitive
`highlighted`), and one React pattern: **adjusting state while rendering**. When a value from props changes (the last
row key) and the component must react with a state change, React's documented way is to compare with the previous value
*during render* and call the setter there, not in an effect (an effect would render once with stale state first, and
the hooks lint flags `setState` in effects).

**Files.** `src/features/timeline/ui/Timeline.tsx`, **`ui/TimelinePill.tsx`**.

**Key code.**

```tsx
// src/features/timeline/ui/Timeline.tsx — new props and behavior (the F0 parts stay: virtualizer options,
// ResizeObserver pinning, own-message scroll). Optional props keep /dev/preview working.
export type ScrollTarget = { readonly kind: 'end' } | { readonly kind: 'row'; readonly key: string };
const END: ScrollTarget = { kind: 'end' };
const noop = () => undefined;
export const END_THRESHOLD_PX = 48; // Q24: "the newest row is on screen"
const LOAD_EDGE_ROWS = 10; // TRD 8.6

export interface TimelineProps {
  readonly orgId: string;
  readonly rows: readonly TimelineRow[];
  readonly label: string;
  readonly formatTime: (iso: string) => string;
  readonly conversationKey: string;
  readonly scrollTarget?: ScrollTarget;
  readonly highlightKey?: string | null;
  readonly hasOlder?: boolean;
  readonly hasNewer?: boolean;
  readonly onNearStart?: () => void;
  readonly onNearEnd?: () => void;
  readonly onEndChange?: (atEnd: boolean) => void;
  readonly onRowAction?: MouseEventHandler<HTMLButtonElement>;
  readonly onJumpToLatest?: () => void;
}

export function Timeline({
  orgId, rows, label, formatTime, conversationKey,
  scrollTarget = END, highlightKey = null, hasOlder = false, hasNewer = false,
  onNearStart = noop, onNearEnd = noop, onEndChange = noop, onRowAction = noop, onJumpToLatest = noop,
}: TimelineProps) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLElement>(null);
  const rowsRef = useRef(rows);
  const settled = useRef(false); // the first scroll (end or jump target) is done: edge loading may start
  // eslint-disable-next-line react-hooks/incompatible-library -- as in F0: no React Compiler
  const virtualizer = useVirtualizer({ /* F0 options unchanged: count, getScrollElement, estimateSize,
    getItemKey, overscan: 8, anchorTo: 'end', followOnAppend: true, useFlushSync: false */ });

  useLayoutEffect(() => {
    rowsRef.current = rows;
  });

  // Open, or a jump target arrived (CHT-09): scroll there once per target.
  const targetKey = scrollTarget.kind === 'row' ? scrollTarget.key : null;
  useLayoutEffect(() => {
    settled.current = false;
    const done = () => {
      settled.current = true;
    };
    const index = targetKey === null ? -1 : rowsRef.current.findIndex((row) => row.key === targetKey);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: 'center', onSettled: done });
    else virtualizer.scrollToEnd({ onSettled: done });
  }, [virtualizer, conversationKey, targetKey]);

  // The page needs to know whether the newest row is on screen (mark as read, Q24).
  const atEnd = virtualizer.isAtEnd(END_THRESHOLD_PX);
  useEffect(() => {
    onEndChange(atEnd);
  }, [atEnd, onEndChange]);

  // TRD 8.6: load near the edges, only after the first scroll settled (otherwise index 0 at mount loads a page).
  const items = virtualizer.getVirtualItems();
  const firstIndex = items[0]?.index ?? 0;
  const lastIndex = items.at(-1)?.index ?? 0;
  useEffect(() => {
    if (settled.current && hasOlder && firstIndex < LOAD_EDGE_ROWS) onNearStart();
  }, [firstIndex, hasOlder, onNearStart]);
  useEffect(() => {
    if (settled.current && hasNewer && lastIndex >= rows.length - LOAD_EDGE_ROWS) onNearEnd();
  }, [lastIndex, rows.length, hasNewer, onNearEnd]);

  // The pill (TRD 8.6): adjust state while rendering when the last row changes.
  const last = rows.at(-1);
  const lastKey = last?.key ?? null;
  const lastIsOwn = last?.kind === 'message' && last.isOwn;
  const [seenLastKey, setSeenLastKey] = useState(lastKey);
  const [unseen, setUnseen] = useState(false);
  if (lastKey !== seenLastKey) {
    setSeenLastKey(lastKey);
    setUnseen(nextUnseen(unseen, { lastKeyChanged: true, atEnd, lastIsOwn }));
  } else if (atEnd && unseen) {
    setUnseen(false);
  }
  const pill = pillKind({ hasNewer, atEnd, unseen });

  const offset = items[0]?.start ?? 0;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <section ref={scrollRef} aria-label={label} tabIndex={0} data-testid="timeline" className="min-h-0 flex-1 overflow-y-auto …">
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          <ol className="absolute inset-x-0 top-0" style={{ transform: `translateY(${String(offset)}px)` }}>
            {items.map((item) => {
              const row = rows[item.index];
              if (!row) return null;
              return (
                <li
                  key={item.key}
                  data-index={item.index}
                  data-key={row.key}
                  data-seq={row.kind === 'message' && row.seq !== null ? row.seq : undefined}
                  ref={virtualizer.measureElement}
                  aria-setsize={rows.length}
                  aria-posinset={item.index + 1}
                  aria-current={row.key === highlightKey ? 'true' : undefined}
                >
                  {row.kind === 'day' ? (
                    <Divider text={row.label} />
                  ) : row.kind === 'unread' ? (
                    <Divider text={t('timeline.newMessages')} accent />
                  ) : (
                    <MessageRow orgId={orgId} row={row} formatTime={formatTime} highlighted={row.key === highlightKey} onAction={onRowAction} />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </section>
      {pill !== null && (
        <TimelinePill kind={pill} onClick={pill === 'jump' ? onJumpToLatest : () => virtualizer.scrollToEnd()} />
      )}
    </div>
  );
}
```

```tsx
// src/features/timeline/ui/TimelinePill.tsx
export function TimelinePill({ kind, onClick }: { readonly kind: 'jump' | 'new'; readonly onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute end-4 bottom-3 rounded-full bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent shadow-md focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
    >
      <span aria-hidden="true">↓ </span>
      {kind === 'jump' ? t('timeline.jumpToLatest') : t('timeline.newMessages')}
    </button>
  );
}
```

`Divider` is the F0 day divider markup as a small local component (`accent` colors the "New messages" one). The
highlight uses `data-highlighted` in `MessageRow` (Step 4.2) and `aria-current="true"` on the `<li>`, so screen readers
announce "current" when the jumped row gets focus.

**Tests.** The browser tests of Step 8.4 cover this component (jsdom has no layout). Keep `preview-shell.spec.ts` green.

**How to check it yourself.** `npm run dev`, open the seeded DM as Mehmet, scroll up: DevTools Network shows
`messages?beforeSeq=…&limit=50` once per page. React DevTools "Highlight updates": scrolling flashes the `Timeline` and
new rows only, never the old `MessageRow`s.

**Common mistakes.** Calling `onNearStart` on mount (index 0 before the first scroll; the `settled` ref prevents it);
putting `rows` in the dependencies of the jump effect (it would scroll back to the target on every new message); a pill
inside the scrolling `section` (it scrolls away); `left-*`/`right-*` classes (`check:rtl` fails; use `start-*`/`end-*`).

**Review checklist.** No `setState` inside an effect body; the effects depend on primitives and stable callbacks; the
pill uses logical properties.

#### Step 8.3 — `ConversationTimeline` and the page

**Why.** Someone has to connect the window (cache), the rows (builder), the history operations, the URL (`?seq=`), the
frozen unread marker and the "newest row on screen" signal. The container in `features/timeline` does the timeline
part; the page in `app/` does the URL and the parts that belong to other features.

**Concepts.** E2 (`select` returns rows and a few primitives; the builder lives in `useState` so it survives renders),
E5 (history operations), Q12 (freeze the marker with "adjust state while rendering", Step 8.2), Q13 (`?seq=`).

**Files.** **`src/features/timeline/ui/ConversationTimeline.tsx`**, `index.ts`, `src/app/routes/ConversationPage.tsx`.

**Key code.**

```tsx
// src/features/timeline/ui/ConversationTimeline.tsx
export interface ConversationTimelineProps {
  readonly orgId: string;
  readonly conversationId: string;
  readonly meId: string;
  readonly timeZone: string;
  readonly label: string;
  readonly jumpSeq: Seq | null; // from ?seq= (Q13)
  readonly unreadAfterSeq: Seq | null; // frozen at open (Q12)
  readonly onLatest: () => void; // removes ?seq= (Q13)
  readonly onReadableChange: (seq: Seq | null) => void; // newest seq while it is on screen at the live end
  readonly onSendAction: (action: 'retry' | 'discard', key: string) => void; // PR 09
}

export function ConversationTimeline(p: ConversationTimelineProps) {
  const { t } = useTranslation();
  const api = useApiClient();
  const { orgId, conversationId, meId, unreadAfterSeq, jumpSeq, onLatest, onReadableChange, onSendAction } = p;
  const [buildRows] = useState(createRowBuilder); // one builder per mounted timeline (Step 4.1)
  const formatTime = useMemo(() => createTimeFormatter(p.timeZone), [p.timeZone]);
  const dayKey = useMemo(() => createDayKey(p.timeZone), [p.timeZone]);
  const dayLabel = useMemo(() => createDayFormatter(p.timeZone), [p.timeZone]);

  const select = useCallback(
    (w: TimelineWindow) => ({
      rows: buildRows(w, { meId, unreadAfterSeq, dayKey, dayLabel }),
      hasOlder: w.hasOlder,
      hasNewer: w.hasNewer,
      newestSeq: w.messages.at(-1)?.seq ?? null,
      highlightKey: jumpSeq === null ? null : (w.messages.find((m) => m.seq === jumpSeq)?.id ?? null),
    }),
    [buildRows, meId, unreadAfterSeq, dayKey, dayLabel, jumpSeq],
  );
  // With ?seq= the jump loads the window, so the newest-page query waits (Q13).
  const timeline = useQuery({ ...timelineQuery(api, orgId, conversationId), enabled: jumpSeq === null, select });
  const history = useHistory(orgId, conversationId);
  const { mutate: run, isPending: loading } = history;

  useEffect(() => {
    if (jumpSeq !== null) run({ kind: 'jump', seq: jumpSeq }); // CHT-09: every change of ?seq= jumps
  }, [jumpSeq, run]);

  const onNearStart = useCallback(() => {
    if (!loading) run({ kind: 'older' });
  }, [loading, run]);
  const onNearEnd = useCallback(() => {
    if (!loading) run({ kind: 'newer' });
  }, [loading, run]);
  const onJumpToLatest = useCallback(() => {
    run({ kind: 'latest' });
    onLatest();
  }, [run, onLatest]);

  const [atEnd, setAtEnd] = useState(true);
  const data = timeline.data;
  const readable = data !== undefined && atEnd && !data.hasNewer ? data.newestSeq : null;
  useEffect(() => {
    onReadableChange(readable);
  }, [readable, onReadableChange]);

  const onRowAction = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const { action, key } = event.currentTarget.dataset;
      if (key === undefined) return;
      if (action === 'retry' || action === 'discard') onSendAction(action, key);
      // PR 10: 'edit' and 'delete' open dialogs here.
    },
    [onSendAction],
  );

  const highlightKey = data?.highlightKey ?? null;
  const scrollTarget = useMemo<ScrollTarget>(
    () => (highlightKey === null ? { kind: 'end' } : { kind: 'row', key: highlightKey }),
    [highlightKey],
  );

  if (data === undefined) {
    const error = timeline.error ?? history.error;
    return error !== null ? (
      <InlineError error={error} onRetry={() => { void timeline.refetch(); }} />
    ) : (
      <p aria-busy="true" className="p-4 text-ink-muted">{t('timeline.loading')}</p>
    );
  }
  return (
    <>
      {history.isError && (
        <p role="alert" className="px-4 py-1 text-sm text-danger">
          {t('timeline.loadFailed')}{' '}
          <button type="button" className="underline" onClick={() => { history.reset(); }}>
            {t('common.retry')}
          </button>
        </p>
      )}
      <Timeline
        orgId={orgId}
        rows={data.rows}
        label={p.label}
        formatTime={formatTime}
        conversationKey={conversationId}
        scrollTarget={scrollTarget}
        highlightKey={highlightKey}
        hasOlder={data.hasOlder}
        hasNewer={data.hasNewer}
        onNearStart={onNearStart}
        onNearEnd={onNearEnd}
        onEndChange={setAtEnd}
        onRowAction={onRowAction}
        onJumpToLatest={onJumpToLatest}
      />
    </>
  );
}
```

(`history.reset()` clears the error; the next scroll near the edge runs the operation again.)

```tsx
// src/app/routes/ConversationPage.tsx — ConversationView (PR 08 version)
function ConversationView({ orgId, conversationId }: { readonly orgId: string; readonly conversationId: string }) {
  const { t } = useTranslation();
  const api = useApiClient();
  const me = useQuery(meQuery(api)).data; // loaded by SignedInGate
  const detail = useQuery(conversationQuery(api, orgId, conversationId));
  const heading = useRef<HTMLHeadingElement>(null);
  const [params, setParams] = useSearchParams();
  const jumpSeq = parseSeqParam(params.get('seq'));
  const onLatest = useCallback(() => {
    setParams({}, { replace: true }); // Q13: "Jump to latest" removes ?seq=
  }, [setParams]);

  // Q12: freeze my read position of the moment the conversation opened (adjust state while rendering).
  const [unreadAfterSeq, setUnreadAfterSeq] = useState<Seq | null | undefined>(undefined);
  if (unreadAfterSeq === undefined && detail.data !== undefined)
    setUnreadAfterSeq(detail.data.unreadCount > 0 ? detail.data.lastReadSeq : null);

  const peer = usePerson(orgId, detail.data?.otherUserId ?? '',
    detail.data?.otherUser ? personName(detail.data.otherUser) : undefined);
  const name = useLabelString(peer);
  const [, setReadable] = useState<Seq | null>(null); // PR 11 passes it to useMarkRead
  const onSendAction = useCallback(() => undefined, []); // PR 09

  if (me === undefined) return null;
  return (
    <>
      <ConversationHeader orgId={orgId} conversation={detail.data} headingRef={heading} />
      <ConversationTimeline
        orgId={orgId}
        conversationId={conversationId}
        meId={me.userId}
        timeZone={me.timeZone}
        label={t('timeline.label', { name })}
        jumpSeq={jumpSeq}
        unreadAfterSeq={unreadAfterSeq ?? null}
        onLatest={onLatest}
        onReadableChange={setReadable}
        onSendAction={onSendAction}
      />
    </>
  );
}
```

**Tests.** Covered end to end in Step 8.4 and by the Profiler test (PR 12).

**How to check it yourself.** Local backend, Mehmet: open the DM with Ines, then add `?seq=5` to the URL: the message
with seq 5 is centered and highlighted, Network shows `beforeSeq=6&limit=25` and `afterSeq=5&limit=25`, the pill says
"Jump to latest"; click it: the newest message, and the URL has no `?seq=`. In the Query Devtools, watch the timeline
entry: `hasNewer` is `true` after the jump and `false` after "Jump to latest".

**Common mistakes.** Creating the row builder in render (`createRowBuilder()` without `useState`): it forgets the
previous rows every render and every row re-renders; an inline `select` (runs on every render); reading `?seq=` with
`Number()` (Step 8.1); forgetting `enabled: jumpSeq === null` (open with `?seq=` would load the newest page first and
flash it).

**Review checklist.** The page holds URL and marker state only; the container holds no server data in `useState`
(AGENTS.md); callbacks to the `Timeline` are stable.

#### Step 8.4 — e2e: history, jump and 10,000 messages

**Why.** The deliverable CHT-06/08/09 and FQA-04 live in a real browser with real layout. These tests also guard the
virtualizer options against regressions.

**Concepts.** E4, E15 (holding a response, geometry with `getBoundingClientRect`).

**Files.** **`e2e/timeline/history.spec.ts`**, a helper `e2e/support/timeline.ts` (`rowTops`, `overlaps`,
`topVisibleRow`).

**Key code.**

```ts
// e2e/support/timeline.ts
import type { Locator } from '@playwright/test';

/** Rendered rows by index with their box (TRD 9.5: measure, never screenshot). */
export function rowBoxes(timeline: Locator) {
  return timeline.locator('li[data-index]').evaluateAll((items) =>
    items
      .map((li) => ({ index: Number(li.getAttribute('data-index')), key: li.getAttribute('data-key') ?? '', top: li.getBoundingClientRect().top, bottom: li.getBoundingClientRect().bottom }))
      .sort((a, b) => a.index - b.index),
  );
}
export async function overlaps(timeline: Locator): Promise<number[]> {
  const boxes = await rowBoxes(timeline);
  return boxes.slice(1).filter((box, i) => box.top < (boxes[i]?.bottom ?? 0) - 1).map((box) => box.index);
}
/** The first row whose top is inside the scroll area, and that top relative to the area. */
export function topVisibleRow(timeline: Locator) {
  return timeline.evaluate((area) => {
    const areaTop = area.getBoundingClientRect().top;
    const rows = [...area.querySelectorAll<HTMLElement>('li[data-index]')].map((li) => ({ key: li.dataset.key ?? '', top: li.getBoundingClientRect().top - areaTop }));
    return rows.filter((r) => r.top >= -1).sort((a, b) => a.top - b.top)[0] ?? null;
  });
}
```

```ts
// e2e/timeline/history.spec.ts — the two FQA-04 tests
test('FQA-04: 10,000 messages keep fewer than 80 rows and never overlap after scrolling up 50 screens', async ({ page, context, t }) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 10_000);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const timeline = page.getByTestId('timeline');
  const setSize = () => timeline.locator('li[data-index]').first().getAttribute('aria-setsize').then(Number);
  for (let screen = 0; screen < 50; screen++) {
    const size = await setSize();
    const top = await timeline.evaluate((el) => {
      el.scrollTop = Math.max(0, el.scrollTop - el.clientHeight);
      return el.scrollTop;
    });
    if (top < 200) await expect.poll(setSize).toBeGreaterThan(size); // near the top: an older page must arrive
    expect(await timeline.locator('li[data-index]').count()).toBeLessThan(80);
  }
  await expect.poll(() => overlaps(timeline)).toEqual([]);
  expect(api.conversations.historyQueries.some((q) => q.has('beforeSeq'))).toBe(true);
});

test('FQA-04: older messages on top keep the reading position within 2 px', async ({ page, context, t }) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 10_000);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const timeline = page.getByTestId('timeline');
  const hold = new Hold();
  api.conversations.holdNextHistory = hold; // the next older page waits
  await timeline.evaluate((el) => { el.scrollTop = 0; });
  await expect.poll(() => api.conversations.historyQueries.length).toBeGreaterThan(1);
  const anchor = await topVisibleRow(timeline);
  expect(anchor).not.toBeNull();
  const size = Number(await timeline.locator('li[data-index]').first().getAttribute('aria-setsize'));
  hold.release();
  await expect.poll(async () => Number(await timeline.locator('li[data-index]').first().getAttribute('aria-setsize'))).toBeGreaterThan(size);
  await expect
    .poll(async () => {
      const top = await timeline.evaluate((area, key) => {
        const li = area.querySelector<HTMLElement>(`li[data-key="${key}"]`);
        return li === null ? Number.NaN : li.getBoundingClientRect().top - area.getBoundingClientRect().top;
      }, anchor?.key ?? '');
      return Math.abs(top - (anchor?.top ?? 0));
    })
    .toBeLessThanOrEqual(2);
});
```

**Tests.** The two FQA-04 tests above, and:

- `CHT-08: scrolling up loads older pages in seq order` — 500 messages; scroll to the top three times; every
  `beforeSeq` is smaller than the one before; the `data-seq` values of the rendered rows increase from top to bottom.
- `CHT-09: ?seq=1234 of 5,000 shows that message highlighted` — `openConversation(…, '?seq=1234')`; the row
  `li[data-seq="1234"]` is `toBeInViewport()` and has `aria-current="true"`; requests `beforeSeq=1235&limit=25` and
  `afterSeq=1234&limit=25`; axe.
- `CHT-09: Jump to latest shows the newest message and removes ?seq=` — click the pill; `li[data-seq="5000"]` in the
  viewport; `expect(page).not.toHaveURL(/seq=/)`.
- `CHT-09: a bad ?seq= is ignored` — `?seq=abc` opens at the newest message.
- `Q3: opening a conversation again shows a message that arrived meanwhile` — `api.conversations.receive(DM_SARA, …)`,
  open another DM and come back.
- `TRD 7.11: day dividers use the profile time zone` — profile `Asia/Tehran`; a message at 21:00Z sits under the next
  day's divider.
- `TRD 8.4: each line of a mixed message has its own direction` — the seeded Persian and English line message;
  `:dir(rtl)` and `:dir(ltr)` per paragraph.

**How to check it yourself.** `npx playwright test e2e/timeline/history.spec.ts --ui`: step through the FQA-04 test and
watch the scroll bar and the Network panel of the trace. `--headed --slow-mo=200` shows the scrolling.

**Common mistakes.** Measuring once without `expect.poll` (rows are measured asynchronously); comparing absolute page
positions instead of positions relative to the scroll area; `waitForTimeout` (forbidden: wait for a condition).

**Review checklist.** No screenshot assertions; each test uses its own `FakeApi`. Write the PR report.

### PR 09 — The send pipeline (`mf4/pr09`)

#### Step 9.1 — `useSendMessage`

**Why.** CHT-07 is the heart of F4: a message must reach the server exactly once, in the order written, even when the
network drops, the tab goes offline, or the person leaves the conversation before the answer. TRD 7.7 lists the rules;
this hook implements all of them in one place.

**Concepts.** E5 (ID in the variables, scope, retries, offline pause, callbacks in the options), E1, Q4 (gap fill after
a confirmed send), Q7 (429), Q9, Q10.

**Files.** **`src/features/composer/api/send.ts`** (+ `send.test.ts`), **`src/features/timeline/api/sent.ts`**
(`applySentMessage`), `src/features/timeline/index.ts`, `src/features/composer/index.ts`.

**Key code.**

```ts
// src/features/timeline/api/sent.ts
/**
 * A confirmed send (TRD 7.6, Q4): insert by seq. With other people's messages in between (no push in F4) fill the
 * gap first; if the fill fails or is too long, keep the reader's place and offer "Jump to latest" (Q5).
 */
export async function applySentMessage(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  message: Message,
): Promise<void> {
  const key = queryKeys.timeline(orgId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return; // evicted or removed: the next open loads it
  const { window, gap } = confirmSend(current, message);
  client.setQueryData(key, window); // read and write in one synchronous step (E1)
  if (gap === null) return;
  let fill: GapFill;
  try {
    fill = await fillGap(
      (afterSeq, beforeSeq) => fetchHistory(api, client, orgId, conversationId, { afterSeq, beforeSeq }),
      gap.afterSeq,
      gap.beforeSeq,
    );
  } catch {
    fill = { kind: 'tooLarge', afterSeq: gap.afterSeq }; // the send worked; only the fill failed
  }
  client.setQueryData<TimelineWindow>(key, (w) => w && applyGapFill(w, fill, message));
}
```

```ts
// src/features/composer/api/send.ts
export interface SendVariables {
  readonly clientMessageId: ClientMessageId;
  readonly text: string;
}

export function useSendMessage(orgId: string, conversationId: string, meId: string, peerId: string | null) {
  const api = useApiClient();
  const client = useQueryClient();
  // useMemo: a new key array on every render would give every callback below a new identity, and through
  // onSendAction every MessageRow would re-render (E3).
  const timelineKey = useMemo(() => queryKeys.timeline(orgId, conversationId), [orgId, conversationId]);
  const writeWindow = useCallback(
    (update: (w: TimelineWindow) => TimelineWindow) => {
      client.setQueryData<TimelineWindow>(timelineKey, (w) => (w === undefined ? w : update(w)));
    },
    [client, timelineKey],
  );

  const { mutate } = useMutation({
    mutationKey: mutationKeys.send(orgId, conversationId),
    scope: { id: `send:${conversationId}` }, // E5: one queue per conversation keeps the order (TRD 7.7 rule 2)
    networkMode: 'online', // TRD 7.7 rule 3: wait while the browser is offline
    retry: shouldRetrySend, // up to 5 attempts, 429 included (Q7)
    retryDelay: sendRetryDelay, // 1, 2, 4, 8 s + jitter, at least Retry-After
    // Runs at once, even when the mutation waits behind another send in the scope: the row appears immediately.
    onMutate: ({ clientMessageId, text }: SendVariables) => {
      writeWindow((w) => addPending(w, { clientMessageId, text, createdAt: new Date().toISOString() }));
    },
    // Called again for every retry WITH THE SAME VARIABLES: the same clientMessageId (CHT-07).
    mutationFn: async ({ clientMessageId, text }: SendVariables) => {
      try {
        return checkMessage(
          await unwrapModel<Message>(
            api.POST('/v1/orgs/{orgId}/conversations/{id}/messages', {
              params: { path: { orgId, id: conversationId } },
              body: { clientMessageId, text },
            }),
          ),
        );
      } catch (error) {
        if (isTransientSendError(error)) writeWindow((w) => markPending(w, clientMessageId, 'retrying', null));
        throw error;
      }
    },
    // These callbacks live with the mutation, so they run even after the person left the conversation (E5).
    onSuccess: async (message) => {
      writeMessageCreated(client, orgId, conversationId, message, meId); // list: to the top, my read position
      await applySentMessage(api, client, orgId, conversationId, message); // the next send waits for this
    },
    onError: (error, { clientMessageId }) => {
      writeWindow((w) => markPending(w, clientMessageId, 'failed', isApiError(error) ? error.code : null));
      // CHT-12, Q10: the peer left — names become "Removed member" and the composer is disabled.
      if (isApiError(error) && error.is(ErrorCodes.PARTICIPANT_NOT_ACTIVE) && peerId !== null)
        markRemoved(client, orgId, peerId);
    },
  });

  /** TRD 7.7 rule 1: the clientMessageId is created HERE, once, before the first attempt. */
  const send = useCallback(
    (text: string) => {
      mutate({ clientMessageId: newClientMessageId(), text });
    },
    [mutate],
  );
  /** A failed row's "Retry" (Q9): the SAME clientMessageId and text, from the pending item. */
  const retry = useCallback(
    (key: string) => {
      const item = client.getQueryData<TimelineWindow>(timelineKey)?.pending.find((p) => p.clientMessageId === key);
      if (item !== undefined) mutate({ clientMessageId: item.clientMessageId, text: item.text });
    },
    [client, timelineKey, mutate],
  );
  /** A failed row's "Delete": forget the local copy only (TRD 7.7 rule 4). */
  const discard = useCallback(
    (key: string) => {
      writeWindow((w) => {
        const item = w.pending.find((p) => p.clientMessageId === key);
        return item === undefined ? w : removePending(w, item.clientMessageId);
      });
    },
    [writeWindow],
  );
  return { send, retry, discard };
}
```

**Tests** (`send.test.ts`, `withQuery(fetch)`, a seeded window, `vi.useFakeTimers({ shouldAdvanceTime: true })`).

- `CHT-07: a failed first attempt is retried with the same clientMessageId, and the window has one message` — fetch
  rejects once (network), then 201; assert both bodies and `window.messages`/`window.pending`.
- `CHT-07: a 200 for a repeated clientMessageId shows one message` — the stored message comes back with 200.
- `CHT-07: after 5 attempts the item is failed with the error code; retry() sends the same ID again`.
- `CHT-07: two sends start in order: the second request starts after the first answer` (scope).
- `TRD 7.7: offline pauses the send` — `onlineManager.setOnline(false)`: no request, the item says `sending`;
  `setOnline(true)`: one request.
- `CHT-12: PARTICIPANT_NOT_ACTIVE fails at once (no retry) and marks the peer removed`.
- `Q4: a confirmed send after a gap fills the gap first, then the window holds all messages in seq order`.
- `TRD 7.5: the conversation moves to the top of the list and my read position becomes the new seq`.
- `E5: the cache is updated even after the hook unmounts` — unmount before the response, then resolve.

**How to check it yourself.** Local backend, Mehmet → DM with Ines. DevTools → Network → throttling "Offline", send
"test 1": the row says "Sending…" and nothing goes out; back to "No throttling": exactly one `POST …/messages`. Open the
request payload twice in a retry case (block the request URL once with DevTools "Block request URL" and unblock it):
both payloads have the same `clientMessageId`. In the Query Devtools → Mutations tab, the send mutations show their
`scope` and `failureCount`.

**Common mistakes.** `newClientMessageId()` inside `mutationFn` (every retry is a new message); cache writes in
`mutate(vars, { onSuccess })` (lost when the page unmounts); `retry: 5` as a number (it would retry 400 and 409 too);
forgetting `networkMode` (the default is `'online'` already, but writing it documents rule 3).

**Review checklist.** One place creates the ID; one place writes the window per outcome; no `setQueryData` on the list
outside `writeMessageCreated`.

#### Step 9.2 — Pending and failed rows, the composer and its note

**Why.** The person must see that a message is on its way, was not sent (and why), and must be able to retry or delete
it. The composer is disabled with the CHT-12 text when the peer left (Q10), and a note says when the browser is offline.

**Concepts.** E3 (the row's buttons use the one `onAction`), E5 (`onlineManager` read with `useSyncExternalStore`), Q6
(sending while `hasNewer` first jumps to the latest messages), Q9 (Retry only when it can help), Q12 (my reply clears the
marker).

**Files.** `src/features/timeline/ui/MessageRow.tsx`, `src/features/timeline/model/pending.ts`
(`PERMANENT_SEND_ERRORS`), `src/shared/i18n/error-text.ts` (`errorKeyOfCode`), **`src/features/composer/ui/ComposerNote.tsx`**,
`src/app/routes/ConversationPage.tsx`.

**Key code.**

```ts
// src/features/timeline/model/pending.ts — addition (Q9)
/** A send that failed with one of these codes fails again with the same body: no Retry button. */
export const PERMANENT_SEND_ERRORS: ReadonlySet<string> = new Set([
  'PARTICIPANT_NOT_ACTIVE', 'VALIDATION_FAILED', 'PAYLOAD_TOO_LARGE', 'UNSUPPORTED_MEDIA_TYPE', 'FORBIDDEN',
]);
export const canRetrySend = (code: string | null) => code === null || !PERMANENT_SEND_ERRORS.has(code);
```

```ts
// src/shared/i18n/error-text.ts — addition: the text of a stored code (pending items keep the code, not the error)
export function errorKeyOfCode(code: string | null): ErrorTextKey {
  const key = `errors.${code ?? 'NETWORK_ERROR'}`;
  return isErrorCodeKey(key) ? key : 'errorFallback.client';
}
```

```tsx
// src/features/timeline/ui/MessageRow.tsx — below the text
{row.status === 'sending' && <p className="text-xs text-ink-muted">{t('timeline.sending')}</p>}
{row.status === 'retrying' && <p className="text-xs text-ink-muted">{t('timeline.retrying')}</p>}
{row.status === 'failed' && (
  <p className="flex flex-wrap items-center gap-2 text-xs text-danger">
    <span>
      {t('timeline.notSent')} {t(errorKeyOfCode(row.errorCode))}
    </span>
    {canRetrySend(row.errorCode) && (
      <button type="button" data-action="retry" data-key={row.key} onClick={onAction} className="font-semibold underline">
        {t('timeline.retry')}
      </button>
    )}
    <button type="button" data-action="discard" data-key={row.key} onClick={onAction} aria-label={t('timeline.discardLabel')} className="underline">
      {t('timeline.discard')}
    </button>
  </p>
)}
```

```tsx
// src/features/composer/ui/ComposerNote.tsx
const subscribe = (onChange: () => void) => onlineManager.subscribe(onChange);
const isOnline = () => onlineManager.isOnline();

/** One line above the composer: the CHT-12 text, or "offline" (TRD 7.7 rule 3). */
export function ComposerNote({ peerLeft }: { readonly peerLeft: boolean }) {
  const { t } = useTranslation();
  const online = useSyncExternalStore(subscribe, isOnline);
  if (peerLeft) return <p className="px-1 pb-2 text-sm text-ink-muted">{t('errors.PARTICIPANT_NOT_ACTIVE')}</p>;
  if (!online) return <p role="status" className="px-1 pb-2 text-sm text-ink-muted">{t('composer.offline')}</p>;
  return null;
}
```

```tsx
// src/app/routes/ConversationPage.tsx — ConversationView additions
const queryClient = useQueryClient();
const isDirect = detail.data?.kind === 'DIRECT';
const peerLeft = isDirect && peer !== undefined && peer.status !== 'ACTIVE'; // Q10
const { send, retry, discard } = useSendMessage(orgId, conversationId, me.userId, detail.data?.otherUserId ?? null);
const { mutate: runHistory } = useHistory(orgId, conversationId);
const onSend = useCallback(
  (text: string) => {
    // Q6: a send while the window is away from the live end first returns to the newest messages.
    if (queryClient.getQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId))?.hasNewer) {
      runHistory({ kind: 'latest' });
      onLatest();
    }
    setUnreadAfterSeq(null); // Q12: my reply ends the "New messages" marker
    send(text);
  },
  [queryClient, orgId, conversationId, runHistory, onLatest, send],
);
const onSendAction = useCallback(
  (action: 'retry' | 'discard', key: string) => {
    if (action === 'retry') retry(key);
    else discard(key);
  },
  [retry, discard],
);
// …after <ConversationTimeline … onSendAction={onSendAction} />:
<div className="border-t border-line bg-surface p-3">
  <ComposerNote peerLeft={peerLeft} />
  <Composer label={t('composer.label', { name })} onSend={onSend} disabled={peerLeft} />
</div>
```

(The hooks must run before the `if (me === undefined) return null;` line; pass `me?.userId ?? ''` and let
`SignedInGate` guarantee it is there.)

**Tests.** `MessageRow.test.tsx` → `CHT-07: a failed row shows "Not sent.", the code's text, Retry and Delete`;
`Q9: no Retry after PARTICIPANT_NOT_ACTIVE`; `the buttons carry data-action and data-key and call the one handler`.
`ComposerNote.test.tsx` → `CHT-12: the peer left`; `TRD 7.7: offline` (`onlineManager.setOnline(false)` in `act`).

**How to check it yourself.** Local backend, Mehmet → DM with Ines, DevTools "Offline", send: "Sending…" and the
offline note; online again: the row becomes a normal message. For a failed row, block the URL
`*conversations/*/messages` in DevTools (Network → right-click → Block request URL), send, wait about 20 s: "Not sent."
with Retry; unblock and click Retry: one row.

**Common mistakes.** A Retry button on every failure (a 413 fails forever); `role="alert"` on every failed row (screen
readers would read all of them when they scroll in); disabling the composer only after a 409 (Q10).

**Review checklist.** The pending and failed UI reads only the row; the composer gets `disabled` and a label with the
peer's TRD 8.11 name.

#### Step 9.3 — Warn before unloading with unsent messages

**Why.** TRD 7.7 rule 8: pending sends are memory only in Phase 1, so a reload loses them. The browser's own dialog
gives the person a chance to wait. Failed rows are lost too, so they count (Q11).

**Concepts.** E12; `useSyncExternalStore` over a `QueryCache` subscription (E11, F2 C13).

**Files.** **`src/app/shell/use-pending-sends-guard.ts`**, `src/app/routes/OrgLayout.tsx`.

**Key code.**

```ts
// src/app/shell/use-pending-sends-guard.ts
/** TRD 7.7 rule 8 (Q11): while any timeline holds unsent or failed messages, ask before the page unloads. */
export function usePendingSendsGuard(): void {
  const client = useQueryClient();
  const subscribe = useCallback(
    (onChange: () => void) =>
      client.getQueryCache().subscribe((event) => {
        if (isTimelineKey(event.query.queryKey)) onChange();
      }),
    [client],
  );
  const getSnapshot = useCallback(
    () =>
      client
        .getQueryCache()
        .findAll({ predicate: (query) => isTimelineKey(query.queryKey) })
        .some((query) => hasPendingSends(query.state.data)),
    [client],
  );
  const pending = useSyncExternalStore(subscribe, getSnapshot);
  useEffect(() => {
    if (!pending) return; // E12: no listener when nothing is pending (keeps the back-forward cache)
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault(); // the browser shows its own text
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [pending]);
}
```

`OrgArea` in `OrgLayout.tsx` calls `usePendingSendsGuard()`.

**Tests.** `use-pending-sends-guard.test.tsx` → `TRD 7.7: a pending item adds the listener; removing it removes the
listener` (spy on `window.addEventListener`/`removeEventListener`). The browser behavior is in Step 9.4.

**How to check it yourself.** DevTools "Offline", send a message, press reload: the browser asks "Leave site?". Cancel,
go online, wait for the send, reload: no question.

**Common mistakes.** A permanent `beforeunload` listener; trying to set a custom text (browsers ignore it); expecting
the dialog on an in-app link (no unload happens, and the send continues).

**Review checklist.** The snapshot is a boolean (cheap to compare); the listener is removed in the cleanup.

#### Step 9.4 — e2e: sending

**Why.** The deliverable CHT-07 and FQA-08, plus CHT-12, the offline pause, order, `CONVERSATION_NOT_FOUND` and the
unload warning, in the production build.

**Concepts.** E15, E10 (`page.clock` for the 15 seconds of retries), E12.

**Files.** **`e2e/timeline/send.spec.ts`**.

**Key code.**

```ts
// e2e/timeline/send.spec.ts — the deliverable test
test('CHT-07: the first attempt is lost, the retry sends the same clientMessageId and shows one row', async ({ page, context, t, expectNoA11yViolations }) => {
  const api = new FakeApi();
  api.conversations.loseSendResponses = 1; // stored by the server, response lost: the worst case
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await page.getByRole('textbox', { name: t('composer.label', { name: 'Sara' }) }).click();
  await page.keyboard.type('Release at noon ✅');
  await page.keyboard.press('Enter');
  const sent = page.getByTestId('timeline').locator('.message-body p', { hasText: 'Release at noon ✅' });
  await expect.poll(() => api.conversations.sends.length).toBe(2);
  const [first, second] = api.conversations.sends;
  expect(second?.clientMessageId).toBe(first?.clientMessageId);
  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0);
  await expect(page.getByText(t('timeline.retrying'))).toHaveCount(0);
  await expect(sent).toHaveCount(1);
  await expectNoA11yViolations(page);
});

test('CHT-07: a manual Retry after five failed attempts sends the same clientMessageId', async ({ page, context, t }) => {
  await page.clock.install(); // before goto (E10)
  const api = new FakeApi();
  api.conversations.abortSends = 5;
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await page.getByRole('textbox', { name: t('composer.label', { name: 'Sara' }) }).click();
  await page.keyboard.type('Report is ready');
  await page.keyboard.press('Enter');
  await page.clock.runFor(20_000); // 1 + 2 + 4 + 8 s plus jitter
  await expect.poll(() => api.conversations.sends.length).toBe(5);
  await expect(page.getByText(t('timeline.notSent'))).toBeVisible();
  await page.getByRole('button', { name: t('timeline.retry') }).click();
  await expect.poll(() => api.conversations.sends.length).toBe(6);
  expect(new Set(api.conversations.sends.map((s) => s.clientMessageId)).size).toBe(1);
  await expect(page.getByText(t('timeline.notSent'))).toHaveCount(0);
  await expect(page.getByTestId('timeline').locator('.message-body p', { hasText: 'Report is ready' })).toHaveCount(1);
});
```

**Tests.** The two CHT-07 tests above, and:

- `CHT-07: three quick sends reach the server in the order written` — `holdNextSend` on the first; `sends.length` stays
  1 until `release()`; then texts `['one', 'two', 'three']`; the rows in that order.
- `TRD 7.7: nothing is sent while offline; one request when online again` — `context.setOffline(true)`, send, the
  offline note and "Sending…", `sends` empty; `setOffline(false)`: exactly one request, a normal row.
- `FQA-08: a message from the send response and from a history refetch shows once` — `holdNextSend` (the server already
  stored it); open احمد and come back to Sara (Q3 refetch: the stored message with my `clientMessageId` replaces the
  pending row); `release()`; one row, no "Sending…".
- `CHT-12: a DM with a person who left says "Removed member" and disables the composer` — open `DM_INES`: `h1`
  "Removed member", the composer is not editable, the CHT-12 note; axe.
- `CHT-12: PARTICIPANT_NOT_ACTIVE on a send fails the row without Retry and disables the composer` — Sara becomes LEFT
  in the fake after the page loaded.
- `TRD 7.9: CONVERSATION_NOT_FOUND leaves the page with a notice` — open an unknown ID: URL `/o/<acme>`, the notice.
- `TRD 7.7: closing the page with an unsent message asks first` — hold a send; `page.waitForEvent('dialog')` and
  `page.close({ runBeforeUnload: true })`; the dialog's `type()` is `beforeunload`; `dismiss()`.

**How to check it yourself.** `npx playwright test e2e/timeline/send.spec.ts --ui`. In the trace of the CHT-07 test,
open both `POST …/messages` requests and compare the bodies.

**Common mistakes.** Using a text that the seeded data already contains (`hasText` then counts two rows); forgetting
`page.clock.install()` before `goto` (then `runFor` has nothing to control); asserting the row count before the retry
happened (poll on `sends.length` first).

**Review checklist.** Every deliverable sentence of CHT-07 and FQA-08 has an assertion. Write the PR report.

### PR 10 — Edit and delete (`mf4/pr10`)

#### Step 10.1 — Optimistic edit and delete with rollback

**Why.** CHT-14 and CHT-15: your own message changes at once (optimistic, E7), the server's answer replaces the guess,
and a refusal puts the old text back and says why. `MESSAGE_DELETED` on an edit means another device deleted it: show
the tombstone (TRD 7.7).

**Concepts.** E7, E1, E5 (scope `change:<id>`), TRD 7.3 (edit and delete retry like a PATCH).

**Files.** `src/features/timeline/model/timeline-window.ts` (local changes), **`src/features/timeline/api/message-changes.ts`**
(+ `message-changes.test.ts`), `index.ts`.

**Key code.**

```ts
// src/features/timeline/model/timeline-window.ts (part 4) — local changes for E7
export function findMessage(w: TimelineWindow | undefined, id: string): Message | undefined {
  return w?.messages.find((m) => m.id === id);
}
function replaceMessage(w: TimelineWindow, id: string, change: (m: Message) => Message): TimelineWindow {
  const index = w.messages.findIndex((m) => m.id === id);
  const old = w.messages[index];
  if (old === undefined) return w;
  const next = change(old);
  if (next === old) return w;
  const messages = w.messages.slice();
  messages[index] = next;
  return { ...w, messages };
}
/** E7: the guess keeps the version, so the server answer (version + 1) passes the gate and replaces it. */
export const applyLocalEdit = (w: TimelineWindow, id: string, text: string, editedAt: string) =>
  replaceMessage(w, id, (m) => (m.deletedAt !== null ? m : { ...m, text, editedAt }));
export const applyLocalDelete = (w: TimelineWindow, id: string, deletedAt: string) =>
  replaceMessage(w, id, (m) => ({ ...m, text: null, deletedAt }));
/** E7: roll back only when nothing newer arrived (the version is still the snapshot's). */
export const restoreMessage = (w: TimelineWindow, snapshot: Message) =>
  replaceMessage(w, snapshot.id, (m) => (m.version === snapshot.version ? snapshot : m));
```

```ts
// src/features/timeline/api/message-changes.ts
type Change =
  | { readonly kind: 'edit'; readonly messageId: string; readonly text: string }
  | { readonly kind: 'delete'; readonly messageId: string };

/** CHT-14, CHT-15: one hook, one queue per conversation (E7), optimistic with a version-aware rollback. */
export function useMessageChange(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const key = queryKeys.timeline(orgId, conversationId);
  return useMutation({
    mutationKey: mutationKeys.editMessage(orgId, conversationId),
    scope: { id: `change:${conversationId}` },
    retry: shouldRetryIdempotentWrite, // TRD 7.3: network, 408, 5xx; 3 retries
    retryDelay: writeRetryDelay,
    onMutate: (change: Change) => {
      const before = findMessage(client.getQueryData<TimelineWindow>(key), change.messageId);
      const at = new Date().toISOString();
      client.setQueryData<TimelineWindow>(key, (w) =>
        w === undefined ? w : change.kind === 'edit' ? applyLocalEdit(w, change.messageId, change.text, at) : applyLocalDelete(w, change.messageId, at),
      );
      return { before };
    },
    mutationFn: async (change: Change) => {
      const path = { orgId, id: conversationId, messageId: change.messageId };
      const message =
        change.kind === 'edit'
          ? await unwrapModel<Message>(api.PATCH('/v1/orgs/{orgId}/conversations/{id}/messages/{messageId}', { params: { path }, body: { text: change.text } }))
          : await unwrapModel<Message>(api.DELETE('/v1/orgs/{orgId}/conversations/{id}/messages/{messageId}', { params: { path } }));
      return checkMessage(message);
    },
    onSuccess: (message) => {
      const change = changeOf(message);
      client.setQueryData<TimelineWindow>(key, (w) => w && applyMessagePatch(w, change));
      writeMessageChanged(client, orgId, conversationId, change); // the sidebar preview, if it shows this message
    },
    onError: (error, _change, context) => {
      const before = context?.before;
      if (before !== undefined) client.setQueryData<TimelineWindow>(key, (w) => w && restoreMessage(w, before));
      if (isApiError(error) && (error.is(ErrorCodes.CONVERSATION_NOT_FOUND) || error.is(ErrorCodes.NOT_A_MEMBER))) return; // global
      notifications.notify({ kind: 'error', key: errorKey(error) });
      // TRD 7.7: deleted elsewhere — load that one message again to show the tombstone.
      if (isApiError(error) && error.is(ErrorCodes.MESSAGE_DELETED) && before !== undefined)
        void reloadMessage(api, client, orgId, conversationId, before.seq);
    },
  });
}

async function reloadMessage(api: LaloApiClient, client: QueryClient, orgId: string, conversationId: string, seq: Seq) {
  const page = await fetchHistory(api, client, orgId, conversationId, { afterSeq: seq - 1, beforeSeq: seq + 1 });
  const message = page.items[0];
  if (message !== undefined)
    client.setQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId), (w) => w && applyMessagePatch(w, changeOf(message)));
}
```

(One `mutationKey` for both kinds is enough: the access-loss and conversation-exit handlers only read the IDs. If you
prefer two keys, keep the same `scope`.)

**Tests** (`message-changes.test.ts`).

- `CHT-14: the new text shows before the answer; the answer sets version 2 and editedAt`.
- `CHT-14: a 403 rolls back to the old text and shows the FORBIDDEN notice`.
- `E7: a rollback does not overwrite a newer version that arrived meanwhile`.
- `CHT-14: MESSAGE_DELETED rolls back, then reloads the message as a tombstone` (request `afterSeq=seq-1&beforeSeq=seq+1`).
- `CHT-15: delete shows the tombstone at once and keeps the row; the answer has version + 1`.
- `CHT-15: the sidebar preview becomes "deleted" when the last message is deleted`.
- `TRD 7.3: a 503 is retried up to 3 times; a 429 is not`.

**How to check it yourself.** Local backend, Mehmet: edit your last message with DevTools throttling "Slow 3G": the new
text shows at once, "(edited)" follows. Block the request URL and edit again: after the retries the old text comes back
and a notice explains.

**Common mistakes.** Raising `version` in the guess (the server's answer would then not pass the gate, and its `editedAt`
would be lost); rolling back unconditionally; showing two notices for access loss.

**Review checklist.** Snapshot taken in `onMutate` from the cache; rollback compares versions; the list changes only on
success.

#### Step 10.2 — Row actions, the edit dialog and the delete confirmation

**Why.** The person needs a way to reach Edit and Delete for their own messages, by mouse and by keyboard, without 60
extra tab stops (Q15). Editing needs a multi-line field with the same rules as sending (Q14); deleting asks first
(Q15).

**Concepts.** E13 (disclosure inside a virtualized row), F3 D4 (`Dialog`, `ConfirmDialog`), E3 (one handler).

**Files.** **`src/features/timeline/ui/MessageActions.tsx`**, **`ui/EditMessageDialog.tsx`**, `ui/MessageRow.tsx`,
`ui/ConversationTimeline.tsx`.

**Key code.**

```tsx
// src/features/timeline/ui/MessageActions.tsx — E13: a disclosure inside the row
export function MessageActions({ messageKey, onAction }: { readonly messageKey: string; readonly onAction: MouseEventHandler<HTMLButtonElement> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  return (
    <div
      className="flex items-center gap-1"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) close();
      }}
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('timeline.moreActions')}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="rounded px-1 text-ink-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {open && (
        <div id={panelId} className="flex gap-2 text-sm">
          <button type="button" data-action="edit" data-key={messageKey} onClick={(e) => { setOpen(false); onAction(e); }} className="text-accent underline">
            {t('timeline.edit')}
          </button>
          <button type="button" data-action="delete" data-key={messageKey} onClick={(e) => { setOpen(false); onAction(e); }} className="text-danger underline">
            {t('timeline.delete')}
          </button>
        </div>
      )}
    </div>
  );
}
```

In `MessageRow`, for `row.isOwn && row.status === 'sent' && !row.deleted && !row.system`, render
`<MessageActions messageKey={row.key} onAction={onAction} />` next to the time.

```tsx
// src/features/timeline/ui/EditMessageDialog.tsx — Q14
export function EditMessageDialog({ initialText, onSave, onClose, fallbackFocus }: {
  readonly initialText: string;
  readonly onSave: (text: string) => void;
  readonly onClose: () => void;
  readonly fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(initialText);
  const prepared = prepareMessageText(text); // the same rules as a send (backend TRD 12.7)
  const changed = prepared.text !== initialText.replace(/\r\n?/g, '\n');
  return (
    <Dialog open onClose={onClose} title={t('timeline.editTitle')} fallbackFocus={fallbackFocus}>
      <form method="dialog" onSubmit={(event) => { event.preventDefault(); if (prepared.canSend && changed) { onSave(prepared.text); onClose(); } }}>
        <TextAreaField label={t('timeline.editField')} value={text} dir="auto" rows={4} onChange={(event) => { setText(event.target.value); }} />
        <div className="mt-3 flex justify-end gap-3">
          <button type="button" onClick={onClose}>{t('common.cancel')}</button>
          <button type="submit" disabled={!prepared.canSend || !changed} className="rounded bg-accent px-3 py-2 text-on-accent disabled:opacity-60">
            {t('timeline.save')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
```

(`prepareMessageText` is exported by `features/composer`; the timeline may not import the composer (Q20), so move
`message-text.ts` to `shared/lib/message-text.ts` in this step and re-export it from the composer for its existing
users.)

```tsx
// src/features/timeline/ui/ConversationTimeline.tsx — onRowAction gains two branches and two dialogs
const queryClient = useQueryClient();
const sectionRef = useRef<HTMLElement>(null); // passed to <Timeline sectionRef={sectionRef}>, the dialogs' focus fallback
const change = useMessageChange(orgId, conversationId);
const [dialog, setDialog] = useState<{ readonly kind: 'edit' | 'delete'; readonly key: string } | null>(null);
// in onRowAction:
if (action === 'edit' || action === 'delete') setDialog({ kind: action, key });
// below the Timeline:
{dialog?.kind === 'edit' && (
  <EditMessageDialog
    initialText={findMessage(queryClient.getQueryData(queryKeys.timeline(orgId, conversationId)), dialog.key)?.text ?? ''}
    onSave={(text) => { change.mutate({ kind: 'edit', messageId: dialog.key, text }); }}
    onClose={() => { setDialog(null); }}
    fallbackFocus={sectionRef}
  />
)}
{dialog?.kind === 'delete' && (
  <ConfirmDialog
    open
    title={t('timeline.deleteTitle')}
    confirmLabel={t('timeline.delete')}
    pendingLabel={t('timeline.delete')}
    pending={false} // optimistic: the dialog closes at once (E7)
    fallbackFocus={sectionRef}
    onConfirm={() => {
      change.mutate({ kind: 'delete', messageId: dialog.key });
      setDialog(null);
    }}
    onClose={() => {
      setDialog(null);
    }}
  >
    {t('timeline.deleteBody')}
  </ConfirmDialog>
)}
```

(`ConfirmDialog` is the F3 primitive: Cancel gets the first focus. Focus returns to the "More actions" button when it
still exists, else to `fallbackFocus` — a ref to the timeline section that `Timeline` exposes through a `sectionRef`
prop, F3 Q9. `EditMessageDialog` gets the same `fallbackFocus`.)

**Tests.** `MessageActions.test.tsx` → `CHT-14: only my sent, not deleted messages have More actions` (via
`MessageRow`), `E13: the toggle sets aria-expanded and Esc closes and returns focus`. `EditMessageDialog.test.tsx` →
`CHT-14: Save is disabled for unchanged or blank text and above 10,000 code points`, `TRD 8.4: the field has
dir="auto"`.

**How to check it yourself.** Keyboard only: Tab into the timeline, Tab to "More actions for your message", Enter,
Tab to Edit, Enter: the dialog opens with the text; Esc closes it and focus returns. axe in the e2e step.

**Common mistakes.** Editing inside the virtualized row (it unmounts when scrolled away, Q14); a "More actions" button on
pending rows (they have no message ID yet); deleting without confirmation.

**Review checklist.** No new `dangerouslySetInnerHTML`; the dialog uses the F3 primitive; strings in `en.json`.

#### Step 10.3 — e2e: edit and delete

**Why.** The deliverable CHT-14 and CHT-15 in the browser, including the optimistic step and the rollback.

**Concepts.** E7, E15 (holding the PATCH to see the optimistic state).

**Files.** **`e2e/timeline/edit-delete.spec.ts`**, `e2e/support/fake-conversations.ts` (`holdNextChange`, the same
`Hold` pattern as sends).

**Key code.** The central test:

```ts
test('CHT-14: an edit shows at once and "(edited)" after the answer', async ({ page, context, t, expectNoA11yViolations }) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const hold = new Hold();
  api.conversations.holdNextChange = hold;
  const last = page.getByTestId('timeline').locator('li[data-key]').last();
  await last.hover();
  await last.getByRole('button', { name: t('timeline.moreActions') }).click();
  await last.getByRole('button', { name: t('timeline.edit') }).click();
  const dialog = page.getByRole('dialog', { name: t('timeline.editTitle') });
  await expectNoA11yViolations(page);
  await dialog.getByRole('textbox').fill('سلام، ویرایش شد');
  await dialog.getByRole('button', { name: t('timeline.save') }).click();
  const paragraph = page.getByTestId('timeline').locator('.message-body p', { hasText: 'سلام، ویرایش شد' });
  await expect(paragraph).toBeVisible(); // before the answer
  expect(await paragraph.evaluate((el) => el.matches(':dir(rtl)'))).toBe(true);
  hold.release();
  await expect(last).toContainText(t('timeline.edited'));
  await expect(page.getByRole('navigation').getByText('سلام، ویرایش شد')).toBeVisible(); // the sidebar preview
});
```

**Tests.** The test above, and: `CHT-14: a refused edit (429) rolls back and shows the notice`; `CHT-14: MESSAGE_DELETED shows "This
message was deleted."` (the fake deletes the message before the PATCH); `CHT-15: delete asks first, then the row shows
"This message was deleted." and stays; the sidebar preview changes`; `CHT-15: a refused delete (403) rolls back`;
`CHT-14: messages of other people have no More actions`; `E13: the actions work with the keyboard only`.

**How to check it yourself.** `npx playwright test e2e/timeline/edit-delete.spec.ts --ui`.

**Common mistakes.** Hovering is not needed for keyboard users: the button is visible on focus (`focus-visible:opacity-100`),
and a test must not depend on hover only.

**Review checklist.** axe on the dialog and on the confirmation; RTL text checked with `:dir(rtl)`. Write the PR report.

### PR 11 — Mark as read and keyboard navigation (`mf4/pr11`)

#### Step 11.1 — "Can the person see the page?" as a store

**Why.** TRD 7.7 marks a conversation read only when the page is visible and focused (E6). Several components may ask,
and the answer changes through three browser events. One small store with `useSyncExternalStore` answers it, and a test
can drive it without a browser.

**Concepts.** E6; F2 C13 (`useSyncExternalStore` for an external store, like `notifications`).

**Files.** **`src/shared/lib/page-attention.ts`** (+ test), **`src/shared/ui/use-page-attention.ts`**, `shared/ui/index.ts`.

**Key code.**

```ts
// src/shared/lib/page-attention.ts
/** The browser facts the store needs (a port: tests pass a fake). */
export interface AttentionSource {
  readonly visibilityState: () => DocumentVisibilityState;
  readonly hasFocus: () => boolean;
  /** Call `onChange` on visibilitychange, focus and blur; return the unsubscribe. */
  readonly listen: (onChange: () => void) => () => void;
}

export function browserAttentionSource(): AttentionSource {
  return {
    visibilityState: () => document.visibilityState,
    hasFocus: () => document.hasFocus(),
    listen: (onChange) => {
      document.addEventListener('visibilitychange', onChange);
      window.addEventListener('focus', onChange);
      window.addEventListener('blur', onChange);
      return () => {
        document.removeEventListener('visibilitychange', onChange);
        window.removeEventListener('focus', onChange);
        window.removeEventListener('blur', onChange);
      };
    },
  };
}

export interface AttentionStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => boolean;
}

/** E6: true while the page is visible AND focused. Listens only while someone subscribes. */
export function createAttentionStore(source: AttentionSource): AttentionStore {
  const read = () => source.visibilityState() === 'visible' && source.hasFocus();
  let snapshot = read();
  let stop: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const update = () => {
    const next = read();
    if (next === snapshot) return;
    snapshot = next;
    for (const listener of listeners) listener();
  };
  return {
    subscribe(listener) {
      if (listeners.size === 0) {
        snapshot = read();
        stop = source.listen(update);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop?.();
          stop = null;
        }
      };
    },
    getSnapshot: () => snapshot,
  };
}
```

```ts
// src/shared/ui/use-page-attention.ts
let store: AttentionStore | null = null;
const shared = (): AttentionStore => (store ??= createAttentionStore(browserAttentionSource()));

/** TRD 7.7: the page is visible and has the focus (E6). */
export function usePageAttention(): boolean {
  const s = shared();
  return useSyncExternalStore(s.subscribe, s.getSnapshot);
}
```

**Tests** (`page-attention.test.ts`, a fake source whose `listen` keeps the callback).

- `CHT-11: visible and focused is true; hidden or blurred is false`.
- `E6: listeners are told only when the answer changes`.
- `E6: the browser events are removed when the last listener leaves`.

**How to check it yourself.** `npm test -- page-attention`. In the browser console: `document.visibilityState`,
`document.hasFocus()` — click into DevTools and run the second again: `false` (DevTools took the focus).

**Common mistakes.** Reading `document.hasFocus()` once at start; forgetting `blur` (switching to another app does not
hide the tab); a new store per component (each one adds three listeners).

**Review checklist.** `shared/lib` touches `document`/`window` only in `browserAttentionSource()`.

#### Step 11.2 — The read gate and `useMarkRead`

**Why.** CHT-11 and TRD 7.7: send `PUT /read { lastReadSeq }` with the newest message on screen, only when the person
can see it (E6), only when it is higher than what the cache knows, debounced 1 s (E10), and merge the answer by maximum.
The privacy rule (no other person's read position) holds because the app only ever sends and stores its own.

**Concepts.** E6, E10, E1 (the answer goes through `writeConversation`, maximum merge), Q24 (exact conditions).

**Files.** **`src/features/conversations/model/read-gate.ts`** (+ test), `api/mutations.ts` (`useMarkReadMutation`),
**`api/use-mark-read.ts`** (+ `use-mark-read.test.tsx`), `index.ts`.

**Key code.**

```ts
// src/features/conversations/model/read-gate.ts
import type { Seq } from '@/shared/lib/seq';

export const READ_DEBOUNCE_MS = 1_000; // TRD 7.7

/**
 * TRD 7.7 / Q24: the position to send, or null.
 * - attentive: the page is visible and focused (E6);
 * - readableSeq: the newest confirmed message while it is on screen and the window touches the live end
 *   (ConversationTimeline), else null;
 * - knownReadSeq: the highest read position in the cache (list and detail).
 */
export function seqToMark(input: {
  readonly attentive: boolean;
  readonly readableSeq: Seq | null;
  readonly knownReadSeq: Seq;
}): Seq | null {
  if (!input.attentive || input.readableSeq === null) return null;
  return input.readableSeq > input.knownReadSeq ? input.readableSeq : null;
}
```

```ts
// src/features/conversations/api/mutations.ts — addition
export function useMarkReadMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.markRead(orgId, conversationId),
    scope: { id: `read:${conversationId}` },
    retry: shouldRetryIdempotentWrite, // TRD 7.3
    retryDelay: writeRetryDelay,
    mutationFn: async (lastReadSeq: Seq) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.PUT('/v1/orgs/{orgId}/conversations/{id}/read', {
            params: { path: { orgId, id: conversationId } },
            body: { lastReadSeq },
          }),
        ),
      ),
    onSuccess: (conversation) => {
      writeConversation(client, orgId, conversation); // maximum merge: the badge goes down, never up
    },
  });
}
```

```ts
// src/features/conversations/api/use-mark-read.ts
const selectLastReadSeq = (c: Conversation) => c.lastReadSeq;

/** CHT-11 / TRD 7.7: mark read when the person can see the newest message; one request per burst (E10). */
export function useMarkRead(orgId: string, conversationId: string, readableSeq: Seq | null): void {
  const api = useApiClient();
  const attentive = usePageAttention();
  const selectRead = useCallback(
    (s: ConversationListState) => s.items.find((c) => c.id === conversationId)?.lastReadSeq ?? 0,
    [conversationId],
  );
  const fromList = useQuery({ ...conversationsQuery(api, orgId), select: selectRead }).data ?? 0;
  const fromDetail = useQuery({ ...conversationQuery(api, orgId, conversationId), select: selectLastReadSeq }).data ?? 0;
  const target = seqToMark({ attentive, readableSeq, knownReadSeq: maxSeq(fromList, fromDetail) });
  const { mutate } = useMarkReadMutation(orgId, conversationId);
  useEffect(() => {
    if (target === null) return;
    const timer = setTimeout(() => {
      mutate(target);
    }, READ_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer); // any change within the second starts it again (E10)
    };
  }, [target, mutate]);
}
```

**Tests.**

- `read-gate.test.ts` → `CHT-11: nothing while hidden or blurred`, `… nothing away from the live end (null)`,
  `… nothing when the cache already has that position`, `… the newest seq otherwise`.
- `use-mark-read.test.tsx` (fake timers, fake attention via `vi.mock('@/shared/ui/use-page-attention')`):
  `CHT-11: one PUT one second after the conditions hold`, `CHT-11: changes within the second send one PUT with the last
  value`, `CHT-11: losing attention within the second cancels it`, `CHT-11: the answer lowers the badge by maximum merge;
  an older answer does not raise it`, `CHT-11: no PUT when the cache already has the position`.

**How to check it yourself.** Local backend: Ines opens the DM with Mehmet after Mehmet sent something: after one
second, DevTools Network shows one `PUT …/read` with `{"lastReadSeq": <newest>}` and the badge disappears. Scroll up
before the second ends: no request. Switch to another tab first, then open the conversation in the background: no
request until you come back.

**Common mistakes.** `setInterval` or a timer that is not cleared; sending `lastReadSeq` of a pending row (it has no
`seq`); marking read from `useEffect` on mount without the attention check; trusting `unreadCount` instead of
`lastReadSeq` for the comparison.

**Review checklist.** One `PUT` per burst; the effect's cleanup clears the timer; the answer goes through
`writeConversation`.

#### Step 11.3 — Wire it into the page; `Alt+↑` / `Alt+↓`

**Why.** The page connects the timeline's "readable" signal with `useMarkRead`. TRD 8.8 assigns `Alt+↑/↓` (previous and
next conversation) to F4 (Q21).

**Concepts.** F2 C12 (focus after navigation is already handled by `useRouteFocus`).

**Files.** `src/app/routes/ConversationPage.tsx`, **`src/features/conversations/model/neighbour.ts`** (+ test),
**`src/app/shell/use-conversation-keys.ts`**, `src/app/routes/OrgLayout.tsx`.

**Key code.**

```tsx
// src/app/routes/ConversationPage.tsx — ConversationView
const [readable, setReadable] = useState<Seq | null>(null);
useMarkRead(orgId, conversationId, readable);
// … <ConversationTimeline … onReadableChange={setReadable} />
```

```ts
// src/features/conversations/model/neighbour.ts
/** TRD 8.8: the conversation above (-1) or below (+1) in the sidebar order; the first one when none is open. */
export function neighbour(ids: readonly string[], current: string | null, step: -1 | 1): string | null {
  if (ids.length === 0) return null;
  const index = current === null ? -1 : ids.indexOf(current);
  if (index === -1) return ids[0] ?? null;
  const next = ids[Math.min(ids.length - 1, Math.max(0, index + step))];
  return next === undefined || next === current ? null : next;
}
```

```ts
// src/app/shell/use-conversation-keys.ts
export function useConversationKeys(orgId: string): void {
  const client = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.isComposing || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
      const state = client.getQueryData<ConversationListState>(queryKeys.conversations(orgId));
      const ids = (state?.items ?? []).filter((c) => c.kind === 'DIRECT').map((c) => c.id); // the sidebar order (Q1)
      const current = /^\/o\/[^/]+\/c\/([^/?#]+)/.exec(window.location.pathname)?.[1]?.toLowerCase() ?? null;
      const next = neighbour(ids, current, event.key === 'ArrowUp' ? -1 : 1);
      if (next === null) return;
      event.preventDefault();
      void navigate(`/o/${orgId}/c/${next}`);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [client, navigate, orgId]);
}
```

`OrgArea` calls `useConversationKeys(orgId)`. The composer hint does not change: the shortcut works on every page of the
organization, TRD 8.8 lists it, and F10's manual audit checks it with screen readers.

**Tests.** `neighbour.test.ts` → `TRD 8.8: down from none opens the first`, `… stops at the ends`, `… up and down move by
one`.

**How to check it yourself.** Local backend, Mehmet: press `Alt+↓` (`Option+↓` on a Mac) on the organization home: the
first DM opens; again: the next one; `Alt+↑` goes back.

**Common mistakes.** Handling the keys inside the composer only; reacting while an IME composition is open
(`isComposing`); stealing `Alt+↑` from a form field that uses it (none in F4; check again in F7).

**Review checklist.** The keydown listener is removed on unmount; the order is the sidebar's.

#### Step 11.4 — e2e: unread counts and marking read

**Why.** The deliverable CHT-10/CHT-11: counts, the visibility and focus rule, the end-of-timeline rule, one `PUT` per
burst, and the frozen marker.

**Concepts.** E6 (hiding the page in a test), E10, E15.

**Files.** **`e2e/conversations/read.spec.ts`**, `e2e/support/page-state.ts` (`setVisibility`, `startHidden`).

**Key code.**

```ts
// e2e/support/page-state.ts — E6: the app sees exactly what the browser would report
export async function setVisibility(page: Page, state: 'visible' | 'hidden'): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}
/** The page loads hidden (before any app code runs). */
export async function startHidden(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  });
}
```

```ts
// e2e/conversations/read.spec.ts — the hidden-tab test
test('CHT-11: a hidden tab marks nothing until it is visible again', async ({ page, context, t }) => {
  await page.clock.install();
  await startHidden(page);
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED);
  await page.clock.runFor(5_000);
  expect(api.conversations.reads).toEqual([]);
  await setVisibility(page, 'visible');
  await expect.poll(() => api.conversations.reads).toEqual([120]);
  await page.clock.runFor(5_000);
  expect(api.conversations.reads).toEqual([120]); // once
  await expect(page.getByRole('navigation').getByText(/unread message/)).toHaveCount(0);
});
```

**Tests.** The hidden-tab test above, and:

- `CHT-10: the sidebar shows the unread count from the server` — احمد "3 unread messages".
- `CHT-11: a visible, focused reader at the newest message marks the conversation read once` — reads `[120]`, then no
  more after `runFor(5_000)`; the badge is gone.
- `CHT-11: a reader away from the newest messages marks nothing` — open with `?seq=10`; `runFor(5_000)`: no `PUT`;
  "Jump to latest": one `PUT`.
- `CHT-11: a burst sends one PUT` — start hidden; within one tick set visible, hidden, visible and dispatch `blur` and
  `focus`; `runFor(1_500)`: exactly one `PUT`.
- `Q12: the "New messages" divider stays after the conversation was marked read` — the divider is before seq 118 and
  still there after the `PUT`; it disappears after I send a message.
- `TRD 8.8: Alt+↓ and Alt+↑ move between direct messages` (Q21).

**How to check it yourself.** `npx playwright test e2e/conversations/read.spec.ts --ui`; in the trace, the Network tab
shows when the `PUT` was sent relative to the visibility change.

**Common mistakes.** Hiding the page after the app already sent the `PUT` (use `startHidden`); forgetting that
Playwright emulates focus (each page reports `hasFocus() === true` unless the test dispatches `blur` and overrides
`hasFocus`).

**Review checklist.** Every CHT-11 condition has a positive and a negative test. Write the PR report.

### PR 12 — Render isolation (`mf4/pr12`)

#### Step 12.1 — `RenderProbe` and a layout for jsdom

**Why.** The deliverable asks for a `React.Profiler` test (E8). A Profiler counts correctly only inside the memo
boundary, and the virtualizer renders rows in jsdom only with sizes. Both need a small, explicit seam.

**Concepts.** E8, E4 (jsdom has no layout), Q18.

**Files.** **`src/shared/ui/RenderProbe.tsx`**, `shared/ui/index.ts`, `features/timeline/ui/MessageRow.tsx`,
`features/conversations/ui/ConversationListItem.tsx`, **`src/test/fake-layout.ts`**.

**Key code.**

```tsx
// src/shared/ui/RenderProbe.tsx
import { Profiler, type ProfilerOnRenderCallback, type ReactNode } from 'react';

const rendered: string[] = [];
const record: ProfilerOnRenderCallback = (id) => {
  rendered.push(id);
};

/**
 * Test-only render counter (E8, Q18). Vitest runs with MODE 'test'; builds never do, so Vite removes the Profiler and
 * this is just `children`. Put it INSIDE a memo component: a skipped row never reaches its Profiler.
 */
export function RenderProbe({ id, children }: { readonly id: string; readonly children: ReactNode }) {
  if (import.meta.env.MODE !== 'test') return children;
  return (
    <Profiler id={id} onRender={record}>
      {children}
    </Profiler>
  );
}

/** For tests: the ids that rendered since the last call (and clears them). */
export const renderProbe = {
  take: (): string[] => rendered.splice(0),
};
```

`MessageRow` wraps its returned markup in `<RenderProbe id={`message:${row.key}`}>`; `ConversationListItem` wraps its
`<li>` content in `<RenderProbe id={`conversation:${conversation.id}`}>`.

```ts
// src/test/fake-layout.ts
import { vi } from 'vitest';

/** jsdom has no layout (E4): give the timeline area and each row a height, so the virtualizer renders rows. */
export function installFakeLayout({ viewport = 600, row = 40 } = {}): void {
  // clientHeight and clientWidth live on Element.prototype in jsdom, offsetHeight on HTMLElement.prototype.
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return this instanceof HTMLElement && this.dataset.testid === 'timeline' ? viewport : 0;
  });
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.hasAttribute('data-index') ? row : 0;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = (): void => undefined;
      unobserve = (): void => undefined;
      disconnect = (): void => undefined;
    },
  );
}
```

(`virtual-core` reads the scroll area's `clientHeight` and each row's `offsetHeight`; `vitest.config.ts` already restores
mocks and unstubs globals after each test.)

**Tests.** `RenderProbe.test.tsx` → `E8: in test mode the probe records its id`; `E8: outside test mode it renders only
its children and records nothing` (`vi.stubEnv('MODE', 'production')` changes `import.meta.env.MODE` for one test).

**How to check it yourself.** `npm test -- RenderProbe`. `npm run check:bundle` shows no size change worth noting (the
probe is a one-line component in builds).

**Common mistakes.** `import.meta.env.DEV` instead of `MODE === 'test'` (the dev server would profile every row); a
probe outside the memo row (counts renders that did not happen, E8).

**Review checklist.** The probe adds no props to rows; the bundle check passes.

#### Step 12.2 — The `React.Profiler` test

**Why.** The deliverable: "a new message in conversation A re-renders no row of conversation B and only the new row plus
the list item". It proves E1 (reducers keep objects), E2 (row builder and `select`) and E3 (memo rows) together, and it
will fail the day someone passes an inline object to a row.

**Concepts.** E8, E1, E2, E3.

**Files.** **`src/features/timeline/ui/render-isolation.test.tsx`**.

**Key code.**

```tsx
// src/features/timeline/ui/render-isolation.test.tsx (the essentials; builders for conversations and messages at the top)
function renderSidebarAndTimeline(client: QueryClient, wrapper: ComponentType<{ children: ReactNode }>, open: string) {
  return render(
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
        onLatest={noop}
        onReadableChange={noop}
        onSendAction={noop}
      />
    </MemoryRouter>,
    { wrapper },
  );
}

function deliver(client: QueryClient, conversationId: string, message: Message) {
  act(() => {
    client.setQueryData<ConversationListState>(queryKeys.conversations(ORG), (s) =>
      s === undefined ? s : applyMessageCreated(s, conversationId, message, ME),
    );
    client.setQueryData<TimelineWindow>(queryKeys.timeline(ORG, conversationId), (w) =>
      w === undefined ? w : applyMessageCreatedToWindow(w, message).window,
    );
  });
}

it('TRD 8.7: a new message in A re-renders A’s list item and no row of B', async () => {
  installFakeLayout();
  const { queryClient, wrapper } = withQuery(serveNewestPages); // answers the refetch-on-open with the seeded pages
  seed(queryClient); // list with A and B, both timelines with 20 messages, the people entry
  renderSidebarAndTimeline(queryClient, wrapper, B);
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  renderProbe.take(); // forget the first renders
  deliver(queryClient, A, messageOf(A, 21, PEER_A));
  expect(renderProbe.take()).toEqual([`conversation:${A}`]);
});

it('TRD 8.7: in the open conversation only the new row and its list item render', async () => {
  installFakeLayout();
  const { queryClient, wrapper } = withQuery(serveNewestPages);
  seed(queryClient);
  renderSidebarAndTimeline(queryClient, wrapper, A);
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  renderProbe.take();
  const message = messageOf(A, 21, PEER_A);
  deliver(queryClient, A, message);
  expect(renderProbe.take().sort()).toEqual([`conversation:${A}`, `message:${message.id}`].sort());
});
```

(`applyMessageCreatedToWindow` is the timeline's `applyMessageCreated`, imported under another name because the
conversations model exports a function with the same name. Seed the messages within 5 minutes of each other and on one
day, so the new row does not change grouping or add a divider.)

**Tests.** These two. Add a third as a guard of the guard: `E8: the probe sees a forced re-render` — render one
`MessageRow` with a new `row` object and expect its id.

**How to check it yourself.** `npm test -- render-isolation`. Then break it on purpose: in `ConversationList`, pass
`conversation={{ ...c }}` — the first test fails with every item id. Undo.

**Common mistakes.** Taking the counts before the open's refetch finished (the refetch renders too); a new day divider or
a changed group header in the seed (a real, expected re-render that makes the test look wrong).

**Review checklist.** The test uses the real reducers and the real components; no mocks of `memo`. Write the PR report.

### PR 13 — Integration test and milestone close (`mf4/pr13`)

#### Step 13.1 — Integration: PRD flow F3 with two people

**Why.** The mocked tests prove the app follows the contract as we read it; this one proves it works with the real
backend: real IDs, real sequence numbers, real read privacy (guide F4: "Mehmet sends to Ines in one context; Ines sees it
in a second context after a reload; read state stays private").

**Concepts.** F3 D12 (two browser contexts are two separate browsers with their own storage and sign-in), E15.

**Files.** **`e2e-integration/messages.spec.ts`**.

**Key code.**

```ts
// e2e-integration/messages.spec.ts
const CONVERSATION_KEYS = ['createdAt', 'creatorId', 'id', 'kind', 'lastMessage', 'lastMessageAt', 'lastReadSeq', 'lastSeq', 'memberCount', 'name', 'otherUser', 'otherUserId', 'unreadCount'];

test('PRD F3 (integration): Mehmet sends to Ines; Ines sees it after a reload; read state stays private', async ({ browser, request, t, guardPage, expectNoA11yViolations }) => {
  const orgId = await orgIdBySlug(request, 'mehmet@acme.test', 'acme-design');
  const inesId = (await profileOf(request, 'ines@acme.test')).userId;
  const mehmet = await (await browser.newContext()).newPage();
  const ines = await (await browser.newContext()).newPage();
  await guardPage(mehmet);
  await guardPage(ines);
  await signInOnKeycloak(mehmet, t, 'mehmet@acme.test');
  await signInOnKeycloak(ines, t, 'ines@acme.test');

  // 1–2. Mehmet opens the DM from the member list (the seeded DM: 200).
  await mehmet.goto(`/o/${orgId}/members`);
  await mehmet.getByRole('button', { name: t('members.messageTo', { name: '@ines' }) }).click();
  await expect(mehmet).toHaveURL(/\/c\/[0-9a-f-]{36}$/);

  // 3–4. He sends a unique message: one row, confirmed.
  const text = `Welcome to the team! ${randomUUID().slice(0, 8)}`;
  await mehmet.getByRole('textbox', { name: t('composer.label', { name: '@ines' }) }).click();
  await mehmet.keyboard.type(text);
  await mehmet.keyboard.press('Enter');
  await expect(mehmet.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1);
  await expect(mehmet.getByText(t('timeline.sending'))).toHaveCount(0);

  // 5–6 without push (F5): Ines reloads, sees the unread badge, opens the DM, the app marks it read.
  await ines.reload();
  const item = ines.getByRole('navigation').getByRole('link', { name: /@mehmet/ });
  await expect(item).toContainText(/unread message/);
  const read = ines.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/read'));
  await item.click();
  await expect(ines.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1);
  await read;
  await expect(item).not.toContainText(/unread message/);
  await expectNoA11yViolations(ines);

  // CHT-11: Mehmet's answers carry only his own read position, and his screen shows nothing about Ines reading.
  const listResponse = mehmet.waitForResponse(
    (r) => r.request().method() === 'GET' && new URL(r.url()).pathname === `/v1/orgs/${orgId}/conversations`,
  );
  await mehmet.reload();
  const body: unknown = await (await listResponse).json();
  const dm = readItems(body).find((c) => Reflect.get(c, 'otherUserId') === inesId);
  expect(Object.keys(dm ?? {}).sort()).toEqual([...CONVERSATION_KEYS].sort());
  expect(Reflect.get(dm ?? {}, 'lastReadSeq')).toBe(Reflect.get(dm ?? {}, 'lastSeq')); // his own: he sent the last one
  await expect(mehmet.getByText(/\bseen\b|read by/i)).toHaveCount(0);
});
```

(`randomUUID` comes from `node:crypto`; `readItems` is a small guard for the page shape, like `readPage` in
`support/backend.ts`. The test adds one message per run to the seeded DM; the seed's check for its own last message
still finds it, Q23.)

**Tests.** This one. Run against a clean stack as the guide asks.

**How to check it yourself.** In `../lalo-backend`: `make reset && make up && make run && make seed`; here:
`npm run test:integration -- messages.spec`. `--headed` shows two windows.

**Common mistakes.** One context for both people (they would share the token storage, F1); asserting an exact unread
count (earlier runs may have left messages; assert presence and disappearance); printing the message text in a failure
message (AGENTS.md: never log message text — the assertion output shows it only locally).

**Review checklist.** No sleeps; both pages guarded for CSP and page errors; the privacy assertion checks the response
shape, not only the screen.

#### Step 13.2 — Close the milestone

**Why.** The guide's rules for every milestone: every deliverable point has a passing test, `npm run verify` and
`npm run test:integration` pass, the TRD and the changelog reflect the answers, and "At a glance" says Done.

**Concepts.** None new.

**Files.** `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (F4 **Done**), `README.md` (the chat screens in
the feature list, if it has one), this plan (status line, section 9).

**Key code.** None.

**Tests.** Every row of [section 7](#7-deliverable--test).

**How to check it yourself.** Walk section 7 top to bottom and run each command. Then the manual smoke: Mehmet and Ines
in two browsers, send, reload, read, edit, delete; Persian and English text; keyboard only.

**Common mistakes.** Closing with a skipped test (`test.skip` or `.fixme` left behind); forgetting the guide row.

**Review checklist.** `git grep -n "test.skip\|\.only(\|fixme" e2e e2e-integration src` returns nothing new.

---

## 7. Deliverable → test

| Deliverable point | Test file → test name | Command |
| --- | --- | --- |
| CHT-07: first attempt aborted, retry succeeds, same `clientMessageId`, one row | `e2e/timeline/send.spec.ts` → `CHT-07: the first attempt is lost, the retry sends the same clientMessageId and shows one row`; `features/composer/api/send.test.ts` → `CHT-07: a failed first attempt is retried with the same clientMessageId…` | `npm run test:e2e`, `npm test` |
| CHT-07: manual Retry after five failures uses the same ID | `send.spec.ts` → `CHT-07: a manual Retry after five failed attempts sends the same clientMessageId`; `send.test.ts` → `CHT-07: after 5 attempts the item is failed…` | both |
| CHT-07 / TRD 7.7: order, offline pause | `send.spec.ts` → `CHT-07: three quick sends reach the server in the order written`, `TRD 7.7: nothing is sent while offline…`; `send.test.ts` | both |
| CHT-06 / CHT-08: history pages in `seq` order | `e2e/timeline/history.spec.ts` → `CHT-08: scrolling up loads older pages in seq order`; `timeline-window.test.ts` → `CHT-08: …`; `history.test.ts` | both |
| CHT-09: jump to `seq` 1,234 of 5,000, highlighted; Jump to latest | `history.spec.ts` → `CHT-09: ?seq=1234 of 5,000 shows that message highlighted`, `CHT-09: Jump to latest…`, `CHT-09: a bad ?seq= is ignored`; `seq-param.test.ts` | both |
| CHT-09: gap fill function | `gap-fill.test.ts` → `CHT-09: …`, `Q5: …`; `pending.test.ts` → `Q4: …` | `npm test` |
| CHT-10: unread counts, names, previews, Removed member | `e2e/conversations/list.spec.ts` → `CHT-10: the sidebar lists direct messages…`, `CHT-10: Show more…`; `read.spec.ts` → `CHT-10: the sidebar shows the unread count…`; `conversation-list.test.ts`, `ConversationListItem.test.tsx` | both |
| CHT-11: only visible, focused, at the end; one `PUT` per burst | `e2e/conversations/read.spec.ts` → `CHT-11: …` (five tests); `read-gate.test.ts`, `use-mark-read.test.tsx`, `page-attention.test.ts` | both |
| CHT-11: read state stays private | `e2e-integration/messages.spec.ts` → `PRD F3 (integration): …` | `npm run test:integration` |
| CHT-12: inactive peer | `send.spec.ts` → `CHT-12: a DM with a person who left…`, `CHT-12: PARTICIPANT_NOT_ACTIVE on a send…`; `send.test.ts`, `ComposerNote.test.tsx` | both |
| CHT-14: edit (optimistic, rollback, `MESSAGE_DELETED`) | `e2e/timeline/edit-delete.spec.ts` → `CHT-14: …`; `message-changes.test.ts`, `timeline-window.test.ts` → `CHT-14: …` | both |
| CHT-15: delete, the tombstone row stays | `edit-delete.spec.ts` → `CHT-15: …`; `message-changes.test.ts`, `timeline-window.test.ts` → `CHT-15: …`; `conversation-list.test.ts` → `CHT-15: …` | both |
| CHT-01: start a DM from the member list (200, 201, 422) | `list.spec.ts` → `CHT-01: …` (three tests); `conversations/api/mutations.test.ts` → `CHT-01: …`; `member-actions.test.ts` | both |
| FQA-04: 10,000 messages, < 80 rows, no overlap after 50 screens, prepend within 2 px | `history.spec.ts` → `FQA-04: 10,000 messages keep fewer than 80 rows…`, `FQA-04: older messages on top keep the reading position within 2 px` | `npm run test:e2e` |
| FQA-08: two sources never duplicate | `send.spec.ts` → `FQA-08: a message from the send response and from a history refetch shows once`; `timeline-window.test.ts` → `FQA-08: …` | both |
| TRD 7.4: at most 20 timelines (LRU), 600 per window | `lru.test.ts`; `timeline-window.test.ts` → `TRD 7.4: …` | `npm test` |
| TRD 7.6 / 7.5 reducers | `timeline-window.test.ts`, `pending.test.ts`, `conversation-list.test.ts`, `timeline-rows.test.ts` | `npm test` |
| TRD 7.9: `CONVERSATION_NOT_FOUND` | `send.spec.ts` → `TRD 7.9: …`; `app/conversation-exit.test.ts` | both |
| TRD 7.7: `beforeunload` | `send.spec.ts` → `TRD 7.7: closing the page with an unsent message asks first`; `use-pending-sends-guard.test.tsx` | both |
| TRD 8.7: React.Profiler — A's message re-renders no row of B; only the new row and the list item | `features/timeline/ui/render-isolation.test.tsx` → `TRD 8.7: …` (two tests) | `npm test` |
| TRD 7.11, 8.4, 8.11: day dividers, content direction, names | `timeline-rows.test.ts`, `history.spec.ts` → `TRD 7.11: …`, `TRD 8.4: …`; `list.spec.ts` → Persian names; `edit-delete.spec.ts` → RTL edit | both |
| TRD 8.8: `Alt+↑/↓` (Q21) | `read.spec.ts` → `TRD 8.8: …`; `neighbour.test.ts` | both |
| Integration: PRD flow F3 | `e2e-integration/messages.spec.ts` | `npm run test:integration` |

---
## 8. Open questions

The owner answered Q1–Q25 on 21 December 2026: the recommended option **A** for every question, and **OK** for all
seven defaults of Q22. The code in section 6 implements these answers. The `Effect` lines describe the options that
were not chosen and are kept as history; each `Applied` line says where the answer is recorded and which steps it
shaped. Labels: **TRD unclear** (the TRD was silent or could be read two ways), **Contract** (the API contract),
**Suggestion** (a design the TRD did not have), **Scope** (what belongs to F4), **Process**.

### Q1 — Groups in the F4 conversation list (Scope, TRD unclear)

The backend already has groups (milestones 14–15), and the seed puts Mehmet and Ines into "Release team". `GET
/conversations` without `kind` returns both kinds. F4 is "direct messages"; group screens (names, members, system
message texts — FQ-10) come in F6.

- **A (recommended):** request **all kinds** into the one list entry (TRD 7.4/7.5 stay as they are), but the sidebar
  shows only `DIRECT` items until F6. A group opened by URL works for reading and sending; its system messages show a
  neutral line "The group changed."
- **B:** show groups in the sidebar too (name with `dir="auto"`, member count), with the same neutral system line.
- **C:** request `?kind=DIRECT` only. F6 then needs a second list entry or a reload with another filter.

Effect: A — as written (`selectDirect`, Steps 6.2, 11.3). B — `ConversationList` gets a "Groups" section and
`ConversationListItem` a group variant (+ 60 lines, more e2e). C — `fetchConversations` sends `kind`, the list cursor is
per kind, F6 reworks the list.

**Answer:** A (21 December 2026).

Applied: frontend TRD 0.5.0 §7.4, §7.5; guide F4 and F6. Steps 6.1 (no `kind` filter), 6.2 (`selectDirect`), 4.2 (the neutral system line), 11.3 (sidebar order).

### Q2 — Does `/o/:orgId` open the last conversation? (TRD unclear)

TRD 8.1 says the organization home shows an "empty state or last conversation".

- **A (recommended):** keep the empty state ("No conversation is open.") on desktop; the phone shows the list there
  anyway. Opening a conversation automatically would mark it read (CHT-11) without the person choosing to look at it.
- **B:** on screens ≥ 768 px, open the newest conversation of the list (replace navigation).
- **C:** open the conversation that was open last (needs a new storage key, TRD 10.7).

Effect: A — none. B — `OrgHomePage` navigates once the list loads (+ a test that reading still needs visibility and
focus). C — B plus a storage key `lalo.ui.lastConversation.v1` and its TRD 10.7 row.

**Answer:** A (21 December 2026).

Applied: TRD §8.1, §7.7. No code change: `OrgHomePage` keeps the empty state.

### Q3 — A cached timeline catches up when it opens again (TRD unclear)

F4 has no push. With `staleTime: Infinity` (TRD 7.4), a conversation you opened before shows its cached window forever:
Ines's new message appears only after a full reload, even when you click her conversation.

- **A (recommended):** the timeline query uses `refetchOnMount: 'always'`: every open sends one
  `GET …/messages?limit=50` and merges it into the cached window (`refreshNewest`, Step 2.1); a gap larger than one page
  starts over from the newest page. The sidebar list still updates only through my own actions and reloads.
- **B:** no catch-up; a reload brings new messages (the guide's wording "refresh brings new messages").
- **C:** A, plus F5's fallback polling early: every 30 s, page 1 of the list and the newest page of the open timeline.

Effect: A — as written. B — remove `refetchOnMount` and the `refreshNewest` merge path (the `queryFn` only opens);
the FQA-08 e2e test needs another second source. C — a polling hook in `app/` (+ 80 lines, tests with `page.clock`);
F5 reuses it.

**Answer:** A (21 December 2026).

Applied: TRD §7.4, §7.6. Steps 2.1 (`refreshNewest`), 7.1 (`refetchOnMount: 'always'`).

### Q4 — My confirmed send comes after a gap (TRD unclear)

TRD 7.6: "Send confirmed: insert the returned message by `seq`." Without push, Ines may have written two messages since my
window was loaded; my message then has `seq = last + 3`. Inserting it would hide her two messages between my old ones and
my new one (FQA-08: never lost).

- **A (recommended):** treat a confirmed send like `message.created`: when `seq > last + 1`, run the gap fill first
  (`GET ?afterSeq=last&beforeSeq=seq`, at most 5 pages), then insert both; the pending row stays until then.
- **B:** insert my message, and mark the window `hasNewer`-like so the "Jump to latest" pill appears.

Effect: A — as written (Steps 3.1, 9.1). B — `confirmSend` never returns a gap; `applySentMessage` has no fill; the
person must click to see Ines's messages.

**Answer:** A (21 December 2026).

Applied: TRD §7.6. Steps 2.2 (`applyMessageCreated` returns the gap), 3.1 (`confirmSend`), 9.1 (`applySentMessage`).

### Q5 — A gap longer than 5 pages (TRD unclear)

TRD 7.6: "More than 5 pages → reset to the newest page and show 'Jump to latest'." The two halves contradict each other:
after a reset to the newest page there is nothing to jump to.

- **A (recommended):** keep the reader's window where it is, set `hasNewer = true` (the live end is now ahead) and show
  the "Jump to latest" pill. A failed fill does the same.
- **B:** replace the window with the newest page (the reader's place is lost) and show no pill.

Effect: A — as written (`applyGapFill`, Step 3.2). B — `applyGapFill` with `tooLarge` calls `openWindow`; the scroll
position jumps.

**Answer:** A (21 December 2026).

Applied: TRD §7.6. Step 3.2 (`applyGapFill`).

### Q6 — Sending while the window is away from the live end (TRD unclear)

After a jump (`?seq=`) or a long scroll up (trim), `hasNewer` is true. TRD 7.6 does not insert new messages then, TRD 8.6
says "own sends: always scroll to the new own row", and pending rows are "always last" — after old messages.

- **A (recommended):** a send first loads the newest page ("Jump to latest", removes `?seq=`), then the pending row
  appears at the end and the view follows it.
- **B:** keep the window; hide pending rows while `hasNewer`; show a notice "Message sent. Jump to latest to see it."

Effect: A — as written (Step 9.2). B — a notice instead of the history call; the e2e test changes.

**Answer:** A (21 December 2026).

Applied: TRD §7.6. Steps 4.1 (pending rows hidden while `hasNewer`), 9.2 (`onSend` loads the newest page first).

### Q7 — `429 RATE_LIMITED` on a send (TRD unclear)

TRD 7.3's send row retries "network error, timeout, 5xx, 503" and its 429 row says "show the error for user actions";
TRD 7.7 rule 4 says the send waits "at least `Retry-After`", which only a 429 (or 503) carries. The backend charges every
attempt (backend TRD 9.6: 10/s, 300/min).

- **A (recommended):** a send retries 429 automatically within its 5 attempts, waiting at least `Retry-After`. The
  person meant to send; `clientMessageId` makes repeats safe; the row says "Sending again…".
- **B:** a 429 fails the row at once with "Too many requests. Wait and try again." and offers Retry.

Effect: A — as written (`isTransientSendError` includes 429). B — remove 429 from it; one e2e test for the failed row.

**Answer:** A (21 December 2026).

Applied: TRD §7.3, §7.7. Step 0.3 (`isTransientSendError` includes 429).

### Q8 — Failed sends after leaving the conversation: `gcTime` of timelines (Suggestion)

TRD 7.4 gives every entry `gcTime` 5 minutes. A timeline that no screen shows is removed after 5 minutes — and with it a
failed row ("Not sent.") or the pending item of a send that is still retrying.

- **A (recommended):** timelines use `gcTime: Infinity`; the LRU (at most 20, TRD 7.4) is the only eviction, and it skips
  timelines that a screen uses or that hold pending items. Memory stays bounded (20 × 600 messages).
- **B:** keep 5 minutes; a failed row disappears 5 minutes after you leave; a send that succeeds later updates nothing
  (the next open loads it).

Effect: A — as written (Steps 7.1, 7.2). B — remove `gcTime` from `timelineQuery`; the LRU skips nothing for pending
items; the beforeunload guard still works.

**Answer:** A (21 December 2026).

Applied: TRD §7.1, §7.4. Steps 7.1 (`gcTime: Infinity`), 7.2 (the LRU skips timelines in use or with pending items).

### Q9 — Which failed sends offer "Retry" (TRD unclear)

TRD 7.7 rule 4: "Not sent. Retry · Delete." But some failures repeat forever with the same body: `413`, `400`,
`409 PARTICIPANT_NOT_ACTIVE`.

- **A (recommended):** show Retry for network errors, 408, 429, 5xx and unknown codes; hide it for
  `PARTICIPANT_NOT_ACTIVE`, `VALIDATION_FAILED`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `FORBIDDEN`. Delete is
  always there. The row shows the code's text after "Not sent.".
- **B:** always show Retry.

Effect: A — as written (`canRetrySend`, Step 9.2). B — remove the check.

**Answer:** A (21 December 2026).

Applied: TRD §7.7. Step 9.2 (`canRetrySend`, `PERMANENT_SEND_ERRORS`).

### Q10 — The peer left: disable the composer before the first `409`? (Suggestion)

TRD 7.7 rule 5 disables the composer after a `409 PARTICIPANT_NOT_ACTIVE`. The DM detail already says
`otherUser.status: REMOVED` when the conversation opens.

- **A (recommended):** disable the composer as soon as the peer's status (people entry, or `otherUser`) is not `ACTIVE`,
  with the CHT-12 text; a `409` also marks the peer removed. If the person comes back (a later response says `ACTIVE`),
  the composer works again.
- **B:** only after a `409`, as TRD 7.7 says.

Effect: A — as written (Step 9.2). B — `peerLeft` comes from a local flag set in `onError`.

**Answer:** A (21 December 2026).

Applied: TRD §7.7. Steps 9.1 (`markRemoved` on 409), 9.2 (`peerLeft` disables the composer).

### Q11 — `beforeunload` also for failed rows (TRD unclear)

TRD 7.7 rule 8 warns "when pending sends exist". A failed row is also lost on reload.

- **A (recommended):** warn while any timeline holds a pending item in any state (sending, retrying, failed).
- **B:** warn only while a send is in flight.

Effect: A — as written (Step 9.3). B — the guard filters `state !== 'failed'`.

**Answer:** A (21 December 2026).

Applied: TRD §7.1, §7.7. Step 9.3 (`hasPendingSends` counts every state).

### Q12 — The "New messages" marker (TRD unclear)

TRD 7.6 lists an "unread marker" without rules. Read state changes one second after you open the conversation (CHT-11),
so a marker computed from the live read position would vanish almost at once.

- **A (recommended):** freeze the position when the conversation opens: the divider sits before the first message after
  that position and stays until you leave the conversation or send a message.
- **B:** live: the divider follows the current read position.
- **C:** no marker in F4.

Effect: A — as written (Steps 4.1, 8.3, 9.2). B — the page passes the live `lastReadSeq`. C — remove the `unread` row.

**Answer:** A (21 December 2026).

Applied: TRD §7.6. Steps 4.1 (the `unread` row), 8.3 (frozen at open), 9.2 (my reply clears it).

### Q13 — The lifecycle of `?seq=` (TRD unclear)

TRD 7.1 lists `?seq=` as URL state, 8.1 says it "opens near a message", 7.6 replaces the window. When is it removed,
and what about bad values?

- **A (recommended):** keep `?seq=` in the URL (a link or a reload jumps again); every change of the value jumps; "Jump
  to latest" and a send away from the live end (Q6) remove it with a replace navigation. A value that is not a positive
  safe integer is ignored; a value above `lastSeq` shows the newest messages without a highlight.
- **B:** remove `?seq=` right after the jump (replace), so a reload opens at the newest messages.

Effect: A — as written (Steps 8.1, 8.3). B — the page removes the parameter in the jump's `onSuccess`; the highlight
then needs its own state.

**Answer:** A (21 December 2026).

Applied: TRD §8.1. Steps 8.1 (`parseSeqParam`), 8.3 (the jump effect, `onLatest`).

### Q14 — Editing in a dialog for F4 (Suggestion)

TRD 8.5 plans the Lexical rich editor for F7 ("Edit = load the Markdown back"). Editing inside a virtualized row is
fragile: the row unmounts when it scrolls out of view.

- **A (recommended):** F4 edits in a `Dialog` with a multi-line text field (`dir="auto"`, the send rules of
  `prepareMessageText`). F7 may move editing into the row with Lexical.
- **B:** edit in the row with a second Lexical composer now.

Effect: A — as written (Step 10.2; `message-text.ts` moves to `shared/lib`). B — a new edit-mode composer, focus and
scroll handling inside the virtualizer (+ 150 lines, harder tests).

**Answer:** A (21 December 2026).

Applied: TRD §7.7, §8.5; guide F7. Step 10.2 (`EditMessageDialog`; `message-text.ts` moves to `shared/lib`).

### Q15 — Row actions: one "More actions" button that expands inside the row (Suggestion)

Two buttons on every own message would add many tab stops; an ARIA menu needs arrow-key handling; the HTML Popover API
needs CSS anchor positioning to sit next to its button, which not every browser of FQA-11 supports yet.

- **A (recommended):** one "More actions for your message" button per own, sent, not deleted message (visible on hover
  and on focus) that expands "Edit" and "Delete" inside the row (disclosure, E13). Delete asks for confirmation
  (`ConfirmDialog`).
- **B:** "Edit" and "Delete" always visible on own messages.
- **C:** a floating menu with the Popover API (centered on browsers without anchor positioning).

Effect: A — as written. B — no `MessageActions`; two buttons in `MessageRow`. C — a new `shared/ui/Popover` primitive and
CSS anchor rules.

**Answer:** A (21 December 2026).

Applied: TRD §7.7, §8.6, §8.8. Step 10.2 (`MessageActions`, `ConfirmDialog`).

### Q16 — Reads that write into the window run as mutations (Suggestion)

Load older, load newer, jump, "Jump to latest" and "Show more" are GET requests whose result goes into an existing entry
through a reducer.

- **A (recommended):** run them as `useMutation` with keys under `['org', orgId, …]` and scope `history:<id>` (or
  `conversations:<orgId>`): retries like reads, the global access-loss and conversation-exit handlers see their errors,
  and one operation runs at a time per conversation, so a jump never mixes with a late older page.
- **B:** plain async functions with a hand-written retry and an in-flight flag; errors call the handlers by hand.
- **C:** as A, but the jump becomes a query keyed by the target (`['org', orgId, 'conversation', id, 'jump', seq]`,
  `gcTime: 0`) whose `queryFn` writes the window, so no effect starts it.

Note on AGENTS.md ("never fetch in `useEffect`"): with A, two kinds of effects **start** a cache operation — the jump when
`?seq=` changes (Step 8.3) and the edge loads when the rendered range nears an edge (Step 8.2). No server data goes into
component state; the rule's purpose holds. The edge loads cannot avoid an effect (they react to layout); the jump could
(option C). The owner accepted this use of effects with answer A, and `AGENTS.md` now says so.

Effect: A — as written (Steps 6.1, 7.1, 8.2, 8.3). B — a `retryAsync` helper in `shared/lib`, explicit calls to the
handlers, and more race tests. C — `jumpQuery()` in `api/queries.ts`; `ConversationTimeline` uses `useQuery` for the
jump instead of the effect; the history mutation keeps older, newer and latest.

**Answer:** A (21 December 2026).

Applied: TRD §7.3, §7.4; `AGENTS.md` (data rules: an effect may start a cache mutation). Steps 6.1, 7.1, 8.2, 8.3.

### Q17 — `CONVERSATION_NOT_FOUND` as a global "conversation exit" (Suggestion)

TRD 7.9: remove the conversation from the list and cache; if it is open, go to the organization home with a notice. Any F4
request can get the code.

- **A (recommended):** one handler next to the F2 access-loss handler, called by the same `QueryCache`/`MutationCache`
  `onError` with the request key (the conversation ID is at index 3 of every conversation key). F6 reuses it for
  `conversation.left`.
- **B:** handle it in each query and mutation.

Effect: A — as written (Step 7.3). B — six call sites; the e2e test stays.

**Answer:** A (21 December 2026).

Applied: TRD §7.9; guide F6. Step 7.3 (`app/conversation-exit.ts`).

### Q18 — Counting renders: a test-only `RenderProbe` inside memo rows (Suggestion)

A `React.Profiler` counts a row's renders only when it sits inside the memo boundary (E8), which means inside
`MessageRow` and `ConversationListItem`.

- **A (recommended):** `<RenderProbe id>` in `shared/ui`: a Profiler only when `import.meta.env.MODE === 'test'`; Vite
  removes it from builds.
- **B:** no production change; the test replaces the row modules with `vi.mock` wrappers that count (it then tests the
  wrapper's memo, not ours).

Effect: A — as written (PR 12). B — PR 12 changes; the test is weaker.

**Answer:** A (21 December 2026).

Applied: TRD §8.7, §9.5; `AGENTS.md` (tests). Steps 12.1, 12.2.

### Q19 — FQA-04 and the 600-message window (TRD unclear)

FQA-04 says "10,000 loaded messages … ≤ 80 rows", the guide says "10,000 mocked messages", TRD 8.6 says "e2e checks < 80
with 2,000 messages", and TRD 7.4 caps a window at 600.

- **A (recommended):** the fake server holds 10,000 messages; the window holds at most 600 at a time; the e2e test
  scrolls up 50 screens through several page loads. TRD 8.6 and FQA-04 say exactly this. The preview test with 2,000 rows
  stays.
- **B:** raise the window cap so all 10,000 can be loaded (FQA-05 memory risk).

Effect: A — TRD text only. B — `MAX_WINDOW_MESSAGES` and TRD 7.4 change; FQA-05 needs a measurement in F10.

**Answer:** A (21 December 2026).

Applied: TRD §3 (FQA-04), §8.6. Step 8.4.

### Q20 — Feature import direction (Suggestion, TRD 6.2)

The send pipeline (composer) writes the timeline and the list; edit and delete (timeline) write the list preview; the
list and the timeline name people (members).

- **A (recommended):** one direction, recorded in TRD 6.2: `composer → timeline → conversations → members →
  organizations`. The member list gets the "Message" action as a callback from the page; `prepareMessageText` moves to
  `shared/lib`.
- **B:** put all cross-entry cache writers in `app/` and let features never import each other.

Effect: A — as written. B — `writeMessageCreated`, `applySentMessage` and the edit writers move to `app/`, and hooks
receive them as parameters.

**Answer:** A (21 December 2026).

Applied: TRD §6.1, §6.2; `AGENTS.md` (module boundaries). Steps 6.3 (`onMessage` callback), 10.2 (`prepareMessageText` in `shared/lib`).

### Q21 — `Alt+↑` / `Alt+↓` in F4 (Scope)

TRD 8.8 lists "`Alt+↑/↓` next/previous conversation (F4)".

- **A (recommended):** include it (Step 11.3, about 40 lines and one e2e test).
- **B:** move it to F7 (message polish).

Effect: B — Step 11.3 keeps only the read wiring; TRD 8.8 changes the milestone.

**Answer:** A (21 December 2026).

Applied: TRD §8.8. Step 11.3.

### Q22 — Small UI defaults (Suggestion; answer "OK" or change a line)

1. Sender grouping: same sender, same day, less than **5 minutes** apart.
2. Sidebar preview: plain text (Markdown marks stay visible), one line, "**You:**" before my own message, "(edited)"
   after an edited one, "This message was deleted." for a deleted one, "No messages yet" for an empty DM.
3. Unread badge: the number, "**99+**" above 99, the name in bold while unread.
4. Conversation list paging: a "**Show more**" button (as the F3 lists), no infinite scroll.
5. Pending texts: "Sending…", "Sending again…", "Not sent." + the error text; the offline note above the composer.
6. Highlight of a jumped row: accent background and `aria-current="true"` until the next jump or leaving.
7. Timeline label: "Messages with {{name}}"; composer label "Message to {{name}}" (exists).

Effect: each line is one constant or one string.

**Answer:** OK — all seven defaults (21 December 2026).

Applied: TRD §7.5, §7.6. Steps 0.4 (strings), 4.1 (`GROUP_GAP_MS`), 6.2 (preview, badge, Show more), 8.2 (highlight), 9.2 (pending texts).

### Q23 — The integration test writes into the seeded DM (Process)

The two-person test sends one message per run into the seeded Mehmet–Ines DM. DM pairs are unique, so a fresh DM needs
fresh users. The seed's completeness check looks for its own last `clientMessageId` and still finds it.

- **A (recommended):** accept it (F3 Q19 accepted test data for invitations); `make reset` cleans everything.
- **B:** register two fresh users per run through Keycloak and Mailpit (as F3's invitation test), invite them, and use
  their DM (slower, about +20 s).

Effect: B — Step 13.1 reuses the F3 registration helpers.

**Answer:** A (21 December 2026).

Applied: Step 13.1; Step 13.2 adds a README note that each run adds one message to the seeded Mehmet–Ines DM.

### Q24 — The exact mark-as-read conditions (TRD unclear)

TRD 7.7: "visible, window focused, the window touches the live end and the newest row is on screen".

- **A (recommended):** visible = `document.visibilityState === 'visible'`; focused = `document.hasFocus()`; live end =
  `!hasNewer`; on screen = the virtualizer is within **48 px** of the end (`isAtEnd(48)`); the value sent is the `seq` of
  the newest **confirmed** message (pending rows have none); only when it is higher than the highest cached
  `lastReadSeq` (list and detail); debounced 1 s.
- **B:** "on screen" = the newest row's top is inside the viewport (a long last message counts as soon as its first line
  shows).

Effect: B — `Timeline` computes the newest row's position instead of `isAtEnd`.

**Answer:** A (21 December 2026).

Applied: TRD §7.7, §8.6. Steps 8.2 (`END_THRESHOLD_PX = 48`), 11.2 (`seqToMark`, `useMarkRead`).

### Q25 — Required properties in the contract (Contract, FQ-03 / BC-04)

TRD 11 marks BC-04 as "F4 (nice)". F4 adds strict nested models for six chat schemas by hand (Step 0.2).

- **A (recommended):** keep the hand-written strict models (one documented assumption in `unwrapModel`) and leave BC-04
  for the backend's milestone 21, as planned.
- **B:** ask the backend now for a springdoc customizer that marks always-present properties `required`; F4 then deletes
  the chat part of `models.ts` after a contract sync.

Effect: B — a backend change request in this section; a contract-sync PR before PR 01.

**Answer:** A (21 December 2026).

Applied: TRD §11, §12.2; guide open questions (FQ-03 moves to W1). Step 0.2 (hand-written strict models).

---

## 9. Reports

The agent implements F4 in one **unattended** run with the prompt
[`prompts/milestone_f4.md`](prompts/milestone_f4.md): six work packages ([section 5.1](#51-work-packages-for-one-agent))
on the branch `mf4/agent`, one commit each. Nobody answers questions during the run. Where the plan, the TRD, the
contract, the code or a tool do not fit together, the agent decides, records the decision in 9.2 with its effects on
later steps, tests and documents, and carries those effects through. The owner reads 9.1 first, then the decisions
marked **review: high**.

A person who implements PR by PR adds one report per PR to 9.3 in the F3 form instead, and leaves 9.1 and 9.2 empty.

### 9.1 Milestone summary

The agent writes this last, in the WP6 commit, in place of the marker below.

```markdown
**Status.** Done | Implemented with open items | Partly implemented — one sentence.

**Read first.** Each decision with review: high, one line each: [D-<nn>](#d-<nn>) and what it changed.

**Open items.** What is not finished or not verified (fixme tests, steps not done, integration not run), each with the
command or the decision that closes it.

**Deliverable → test.** Each row of section 7: pass, fail, fixme or not run (and why).

**Documents.** TRD version and changelog entries, guide "At a glance", README, AGENTS.md.

**Integration.** The stack state the agent found, what it started or stopped, the command, the result.

**Commits.** Short hash and message of the WP1–WP5 commits (WP6 is the commit that holds this summary).

**Final verification.** The summary table of the last `npm run verify`.

**Follow-ups.** Items for F5, F6, F7.
```

**Status.** Done on `mf4/agent` on 2026-12-21. The branch is local and unmerged.

**Read first.** Five decisions need owner review. Section 9.2 gives the alternatives and affected files.

- **D-08** prevents delayed history responses from restoring removed data. Retry repeats the failed read and an edge failure waits for user action.
- **D-07** waits for a timeline before showing the composer and finishes the move to latest before posting from older history.
- **D-04** updates both the preview and the row after a message was deleted elsewhere.
- **D-10** opens the correct organization explicitly and checks the unread badge and private read position in two independent sessions.
- **D-02** groups some test cases. The table below maps all 23 deliverables to the tests that ran. Some names and test locations differ from section 7.

**Open items.** None for F4. The fresh reviewer’s findings were addressed in WP6, including announcement, scroll, retry, timing and direction checks. No test was skipped.

**Deliverable → test.** File names below refer to section 7 and the tests next to their source files.

| Deliverable | Result | Evidence |
| --- | --- | --- |
| CHT-07 lost first response | Pass | send.spec.ts and send.test.ts check one row and a stable ID. |
| CHT-07 manual Retry | Pass | send.spec.ts and send.test.ts repeat the ID after five failures. |
| CHT-07 and TRD 7.7 order and offline | Pass | send.spec.ts holds the first write and toggles connectivity. |
| CHT-06 and CHT-08 history order | Pass | history.spec.ts, history.test.ts and timeline-window.test.ts cover forward and backward reads. |
| CHT-09 jump and return | Pass | history.spec.ts opens 1,234 of 5,000, returns to latest and includes an invalid parameter in the scrolling test. seq-param.test.ts checks invalid inputs. |
| CHT-09 gap fill | Pass | gap-fill.test.ts and pending.test.ts cover both the cap and pending confirmation. |
| CHT-10 sidebar | Pass | list.spec.ts and ConversationListItem.test.tsx check names, paging, direction, previews and counts. |
| CHT-11 attention and debounce | Pass | read.spec.ts, page-attention.test.ts, read-gate.test.ts and use-mark-read.test.tsx cover hidden, blurred, older and live states. |
| CHT-11 privacy | Pass | messages.spec.ts checks the real response keys and the sender’s own read position. |
| CHT-12 inactive peer | Pass | send.spec.ts and ComposerNote.test.tsx cover removal before and during a send. |
| CHT-14 edit | Pass | edit-delete.spec.ts and timeline-window.test.ts check the immediate edit, refusal and deletion elsewhere. |
| CHT-15 delete | Pass | edit-delete.spec.ts, message-changes.test.ts and timeline-window.test.ts check the retained row, preview and rollback. |
| CHT-01 start a DM | Pass | list.spec.ts checks 200, 201 and 422. mutations.test.ts and member-actions.test.ts check cache writes and eligibility. |
| FQA-04 measured rows | Pass | history.spec.ts checks 10,000 messages, fewer than 80 rows, 50 screens and the two-pixel limit. |
| FQA-08 deduplication | Pass | send.spec.ts combines a history read with a held send response. |
| TRD 7.4 limits | Pass | lru.test.ts checks 20 timelines and protects unsent items. timeline-window.test.ts checks 600 messages. |
| TRD 7.5 and 7.6 reducers | Pass | conversation-list, timeline-window, timeline-rows and pending unit tests. |
| TRD 7.9 access loss | Pass | send.spec.ts, conversation-exit.test.ts and history.test.ts cover exit and late responses. |
| TRD 7.7 unload warning | Pass | send.spec.ts and use-pending-sends-guard.test.tsx cover sending and failed items. |
| TRD 8.7 renders | Pass | render-isolation.test.tsx checks both conversations and includes a positive control. |
| TRD 7.11, 8.4 and 8.11 dates, direction and names | Pass | history.spec.ts checks a local midnight, English and Persian. list.spec.ts and edit-delete.spec.ts check names and edits. |
| TRD 8.8 keyboard | Pass | read.spec.ts and neighbour.test.ts cover movement and boundaries. |
| PRD flow F3 | Pass | messages.spec.ts passes against the seeded backend in separate browser contexts. |

**Documents.** TRD 0.5.0, its changelog and AGENTS.md include the approved answers from WP1. No design change was needed. The guide marks F4 done and README describes DMs and the integration side effect.

**Integration.** Keycloak, Mailpit, PostgreSQL, Valkey and OpenSearch were running. The backend was stopped. I ran `make run` in the backend, checked for HTTP 401 on /v1/me and ran `make seed`. The seed was complete. I ran `npm run test:integration` twice, before and after the review fixes. All 15 tests passed both times. Each run added one message to the seeded Mehmet–Ines DM. Playwright managed the web preview. I stopped both backend instances I started by PID after their runs and left the containers running. No reset or volume removal.

**Commits.** WP6 is the commit containing this summary.

| Commit | Subject |
| --- | --- |
| 12e04bf | F4 WP1: Data foundations |
| 299c2c3 | F4 WP2: Sidebar and direct conversations |
| ef1f5ee | F4 WP3: Virtualized conversation history |
| 65d80aa | F4 WP4: Sending, editing and deleting |
| e499da0 | F4 WP5: Read state, keyboard and render isolation |

**Final verification.** `npm run verify` passed with 416 unit and component tests and 117 browser tests.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.9'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.8'   │
│ 2       │ 'lint'        │ 'passed' │ '9.1'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '9.3'   │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '26.5'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Follow-ups.** F5 adds live events and reconnect handling. F6 shows groups in the sidebar. F7 expands editing and formatting in the composer.


### 9.2 Decision log

One entry per decision, added while the work happens (not at the end), above the marker at the end of this section.
Small fixes that keep the planned behavior and the planned names (a compile error in the plan's code, a missing
import, a lint fix, a completed class list) are not decisions; the WP report lists them in one line each.

Kinds:

| Kind | When |
| --- | --- |
| `interface` | A name, type, export, file path, query key, mutation scope, route or `en.json` key that other steps use differs from the plan. |
| `behavior` | Something the user sees or the network receives differs from the plan's key code. |
| `test` | A test that the plan names gets another expectation, another file or another name, or an existing test changes. |
| `design change` | The code no longer matches TRD 0.5.0, so the TRD and its changelog change in the same commit. |
| `answer deviation` | A recorded answer of section 8 cannot work as written; the closest behavior was built. |
| `deferred` | A part is left unfinished (a `fixme` test, a missing step or an unchecked deliverable). |
| `environment` | A tool, the baseline, the local stack or the machine forced a choice. |

**review: high** for `design change`, `answer deviation`, `deferred`, anything that touches the security rules (HTML
sink, logs, storage, tokens), and any `behavior` or `test` entry that changes what a section 7 test checks. Otherwise
**review: normal**.

```markdown
#### D-<nn> · WP<n> · Step <x.y> · <kind> · review: high | normal

- **Context.** What did not fit, and where (plan line, TRD section, contract operation, file, tool output).
- **Options.** At least two; one of them is the plan's text when the plan had one.
- **Choice and reason.** The option taken, and the rule of the decision order (prompt section 3) that decided it.
- **Downstream.** Every later step, test, document and earlier commit the choice touches, found by searching the
  plan and the code for the changed names; for each one, what changes.
- **Accounted for.** Where each downstream item was handled (file, test, TRD row, WP), or "open" with the reason and
  an item in 9.1.
- **Undo.** How the owner reverts it: which commit, file or TRD row.
```

#### D-01 · WP1 · Step 0.4 · interface · review: normal

- **Context.** New English strings took the entry to 170.2 KiB.
- **Options.** Keep the eager home page or split it.
- **Choice and reason.** Load the home, root redirect and not found routes lazily to keep the 170 KiB limit.
- **Downstream.** Route splitting alone saved too little. Vite also separates organization forms without pulling their dependencies into the forms chunk. The home route keeps its ID and URL. WP2 adds a sibling.
- **Accounted for.** Done in router.tsx and vite.config.ts.
- **Undo.** Restore the static OrgHomePage, RootRedirect and NotFoundPage import in WP1.

#### D-02 · WP1 · Step 0.2–4.2 · test · review: high

- **Context.** The plan lists individual checks across the models and later screens.
- **Options.** Keep every separate test or group related scenarios.
- **Choice and reason.** Group related cases and use browser tests for cross-feature checks. Preserve the section 7 outcomes as the review list.
- **Downstream.** Steps 5–13 need to cover the flows in section 7.
- **Accounted for.** Model tests in WP1. See section 9.1 for final coverage and gaps.
- **Undo.** Expand the test files listed in section 7.

#### D-03 · WP2 · Step 6.2 · test · review: normal

- **Context.** OrgLayout now reads the list in addition to the organization.
- **Options.** Count two requests or seed the unrelated fresh list.
- **Choice and reason.** Seed the list and keep the original single fetch assertion for USR-04.
- **Downstream.** The list spec exercises real list loading through the fake.
- **Accounted for.** Done in OrgLayout.test.tsx and list.spec.ts.
- **Undo.** Remove the list fixture if the sidebar stops querying.

#### D-04 · WP4 · Step 10.1 · behavior · review: high

- **Context.** A deleted-message refresh could reject outside Query and leave the old sidebar preview.
- **Options.** Refresh only the row or apply the answer to both caches.
- **Choice and reason.** Use the same patch writer for the preview and handle recovery errors with a notice.
- **Downstream.** The deleted-elsewhere spec checks both surfaces. No new request.
- **Accounted for.** Done in message-changes.ts and edit-delete.spec.ts.
- **Undo.** Restore the row-only reload in WP4.

#### D-05 · WP5 · Step 12.1 · interface · review: normal

- **Context.** Fast Refresh rejects a counter exported from a component file.
- **Options.** Separate the counter or attach it to the component.
- **Choice and reason.** Keep the two public names in shared/ui and separate the counter.
- **Downstream.** The profiler test still imports renderProbe through shared/ui.
- **Accounted for.** Done in RenderProbe.tsx, render-counter.ts and index.ts.
- **Undo.** Combine the modules if Fast Refresh supports this.

#### D-06 · WP5 · Step 12.2 · behavior · review: normal

- **Context.** Both profiler tests observed an extra render for B as A moved to the top. TanStack compares by array index.
- **Options.** Add a deep comparator to rows or use reducer references.
- **Choice and reason.** Keep the references produced by the list reducer by disabling automatic structural sharing on that query.
- **Downstream.** WP2 list selectors and WP5 read selectors now use reducer identity.
- **Accounted for.** Done in queries.ts and checked by both profiler cases.
- **Undo.** Restore the default in conversationsQuery.

#### D-07 · WP6 · Step 9.1–9.2 · behavior · review: high

- **Context.** The reviewer found two races. A draft could clear before a window existed. An older GET could overwrite a confirmed send.
- **Options.** Disable sending throughout history or wait for the newest page inside the queue.
- **Choice and reason.** Mount the composer when a window exists and await latest inside the scoped send before POST. The pending item is recorded first.
- **Downstream.** WP3 timeline query exposes readiness. WP4 sends keep the same ID while waiting.
- **Accounted for.** Done in ConversationPage, send.ts, timeline/index.ts and send.spec.ts.
- **Undo.** Restore the concurrent operations in WP4.

#### D-08 · WP6 · Step 7.1, 8.3 · behavior · review: high

- **Context.** A failed edge operation could loop. Retry could lose the jump target. Late history could restore removed data.
- **Options.** Reset error state only or retain and replay the operation.
- **Choice and reason.** Pause edge reads on failure. Retry the original operation. Check cache identity before publishing results.
- **Downstream.** WP3 history writes, people, jump and edge tests.
- **Accounted for.** Done in history.ts, history-api.ts, ConversationTimeline and history tests.
- **Undo.** Restore the WP3 history callbacks and cache writes.

#### D-09 · WP6 · Step 6.2, 8.2 · behavior · review: normal

- **Context.** Review found missing announcements and unwanted scrolling when a prepend trims the newest end. Long sidebars could push navigation off screen.
- **Options.** Scroll on any own last row or only at the live end.
- **Choice and reason.** Restrict automatic scrolling to the live end. Announce new arrivals politely and let the list scroll inside the sidebar.
- **Downstream.** WP2 list, WP3 timeline and content tests.
- **Accounted for.** Done in ConversationList, Timeline and browser tests.
- **Undo.** Restore the corresponding WP2 and WP3 components.

#### D-10 · WP6 · Step 13.1 · test · review: high

- **Context.** The integration helper can open a picker. The prompt requires translated UI checks.
- **Options.** Rely on the landing page or open Acme before reload.
- **Choice and reason.** Open Acme explicitly and check the unread badge element before and after the read. Keep the response privacy assertions.
- **Downstream.** Only the two-context integration case changes.
- **Accounted for.** Done in messages.spec.ts. All 15 integration tests passed on the first run.
- **Undo.** Restore the landing-page assumption in WP6.

<!-- Next decision goes above this line. -->

### 9.3 Work package reports

The agent appends one report per work package, in order, at the end of the file.

```markdown
#### WP<n> — <title> · done | done with open items | partly done · <date> · commit "F4 WP<n>: <title>"

**What changed.** The behavior and the main files, in a few bullets. Plan steps covered.

**How it was done.** The order of work and the approach where it was not obvious. Small fixes to the plan's code in one
line each. Decisions by ID only (D-<nn>).

**Downstream check.** Decisions from earlier work packages that this one applied, and code from earlier commits that
this one changed (with the decision that caused it).

**Verification.** Targeted commands and results; new test files and the number of tests; the summary table of the
last `npm run verify`.

**Open points.** Known limits and follow-ups, each with its step. Anything the owner must do is also in 9.1.
```

**Milestone done when:** every row of section 7 passes (no `fixme`); `npm run verify` passes on the last commit;
`npm run test:integration` passes against a seeded local stack (the agent never runs `make reset`; the owner may
repeat the run on a clean stack before the merge); the TRD and the changelog reflect the answers and every
`design change` decision; the guide's "At a glance" row for F4 says **Done**.

<!-- Work package reports start below this line. -->


#### WP1 — Data foundations · done · 2026-12-21 · commit "F4 WP1: Data foundations"

**What changed and how.** Steps 0.1–4.2, 8.1 and later pure helpers. Added sequence checks, retry rules, list and timeline reducers, gap handling and stable rows. Updated preview names and moved text validation to shared code. Targeted model run passed 21 tests.

**Downstream check.** D-01, D-02. Imports, formatting and strict types adjusted to the installed tools.

**Verification.** 97 passed (97), 388 passed (388)

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.6'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.6'   │
│ 2       │ 'lint'        │ 'passed' │ '8.0'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '8.4'   │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '17.7'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** D-02 coverage review completed in WP6. See section 9.1.


#### WP2 — Sidebar and direct conversations · done · 2026-12-21 · commit "F4 WP2: Sidebar and direct conversations"

**What changed and how.** Steps 5.1, 6.1–6.4. Built the HTTP fake, sidebar queries and conversation route. The member row calls the page to open a DM. Five list browser cases passed, including a Persian preview, paging, 200, 201 and 422. Set the last fake preview to the Persian sample required by the plan.

**Downstream check.** D-02, D-03. Imports, formatting and strict types adjusted to the installed tools.

**Verification.** 97 passed (97), 389 passed (389)

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.7'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.7'   │
│ 2       │ 'lint'        │ 'passed' │ '8.0'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '8.1'   │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '17.6'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** D-02 coverage review completed in WP6. See section 9.1.


#### WP3 — Virtualized conversation history · done · 2026-12-21 · commit "F4 WP3: Virtualized conversation history"

**What changed and how.** Steps 7.1–7.3, 8.2–8.4. Added paged history, jumps, a 20-window cache and cleanup after access loss. The scroll area measures each rendered row. The cache uses a typed lookup by hash. All 14 targeted browser checks passed. Removed a redundant fallback in the WP2 Persian fixture.

**Downstream check.** D-02. Imports, formatting and strict types adjusted to the installed tools.

**Verification.** 99 passed (99), 391 passed (391)

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.6'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.5'   │
│ 2       │ 'lint'        │ 'passed' │ '8.0'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '8.5'   │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '18.3'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** D-02 coverage review completed in WP6. See section 9.1.


#### WP4 — Sending, editing and deleting · done · 2026-12-21 · commit "F4 WP4: Sending, editing and deleting"

**What changed and how.** Steps 9.1–9.4, 10.1–10.3. Added the send queue, pending rows, retry and discard, unload warning, and optimistic changes with rollback. Escape runs on the action buttons. The first 13 targeted cases passed and verification includes the deleted-elsewhere case.

**Downstream check.** D-02, D-04. Imports, formatting and strict types adjusted to the installed tools.

**Verification.** 99 passed (99), 391 passed (391)

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.8'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.6'   │
│ 2       │ 'lint'        │ 'passed' │ '8.5'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '8.0'   │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '21.8'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** D-02 coverage review completed in WP6. See section 9.1.


#### WP5 — Read state, keyboard and render isolation · done · 2026-12-21 · commit "F4 WP5: Read state, keyboard and render isolation"

**What changed and how.** Steps 11.1–11.4, 12.1–12.2. Added the one-second read timer, attention checks, keyboard movement, and two profiler tests. The profiler caught an extra sidebar render caused by comparing rows by index. The WP2 list now keeps reducer references. Both profiler cases and all seven read browser cases passed.

**Downstream check.** D-02, D-05, D-06. Imports, formatting and strict types adjusted to the installed tools.

**Verification.** 100 passed (100), 393 passed (393)

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.7'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.6'   │
│ 2       │ 'lint'        │ 'passed' │ '8.8'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.4'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '8.7'   │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '26.9'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** D-02 coverage review completed in WP6. See section 9.1.


#### WP6 — Integration and milestone close · done · 2026-12-21 · commit "F4 WP6: Integration and milestone close"

**What changed and how.** Steps 13.1–13.2 and section 7. Ran the two-context privacy test, checked section 7, and resolved the fresh review findings in the earlier UI, history and send code. Added regression tests and grouped imports. The targeted Playwright chat run passed 37 cases. The targeted feature unit run passed 42 cases. The full integration suite passed twice. See 9.1 for the complete test map.

**Downstream check.** D-02, D-04, D-07, D-08, D-09, D-10. Imports, formatting and strict types adjusted to the installed tools.

**Verification.** 109 passed (109), 416 passed (416)

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '1.9'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.8'   │
│ 2       │ 'lint'        │ 'passed' │ '9.1'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '9.3'   │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '26.5'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.
