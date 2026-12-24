# Frontend TRD changelog

Add one entry for every change to [`TRD.md`](TRD.md), newest first. Give the version, the date, the
sections that changed, the reason, and any effect on code that already exists.

## 0.9.1 — 2026-12-25 — decisions of the F8 agent run (owner review pending)

- D-17, section 7.8.5: every `session.ready` also checks message searches again, so hits of a conversation that was
  lost while the socket was down do not stay on the screen or in the cache (SRC-07).
- D-18, section 7.9: the conversation exit remembers which conversations are gone, so a name lookup does not ask for one
  again and one loss gives one notice.
- D-22, sections 7.3, 7.4 and 7.8.5: a reconnect also aborts a first answer on its way; hits hide when asking again
  fails; what the search gate does not cover.
- D-23, section 10.7: the "sign in again" screen passes only the path, because the query can hold search text.

**Effect on existing code.** `reconcile.ts` calls `recheckMessageSearches()`. A connection on the search page sends one
search for each loaded page. `leaveConversation()` calls `markGone()`.

## 0.9.0 — 2026-12-25 — F8 search

The [F8 questions](plans/f8_prs.md#8-open-questions) Q1–Q15 had no answers when the agent run started; option A was
applied to each (owner review pending). Sections 1.3, 6.1, 6.2, 7.3, 7.4, 7.8.6, 7.9, 7.11, 8.1, 8.2, 8.4, 8.8, 10.6,
11 (BC-05, BC-16) and 12.2 (FQ-09) record member search, the message search page, the shared search gate, snippets
without HTML and the cleanup of hits after lost access.

**Effect on existing code.** The sidebar gets "Find people" and "Search messages". The group picker searches the server
while text is typed. The conversation exit also removes search hits. Message search results stay fresh for 30 seconds
(7.4 said 0). No new dependency, storage key or budget.

## 0.8.1 — 2026-12-22 — F7 review

Sections 8.5 and 8.8 clarify composition, paste in code, blank messages, blank lines, narrow screens and touch editing.

**Effect on existing code.** Send and Save wait for composition to end. Pasted addresses replace selected code
literally. The editor checks visible content for blanks and counts Markdown for length. The timeline restores blank
lines. The action button and counter can wrap below the toolbar, and the touch edit hint explains Save.

## 0.8.0 — 2026-12-22 — F7 rich composer

Sections 5–8, 10.6–10.7, 12.2 and FE-ADR-005/006 record the F7 defaults (Q1–Q17 assumed).
One Markdown grammar keeps the text consistent when sending, reading and editing.

**Effect on existing code.** Replace the plain composer and edit dialog, preserve line spacing, show real link
addresses, connect in-memory drafts to sign-in and wait for pages to release queries on exit. Existing API and budgets stay.

## 0.7.1 — 22 December 2026

Section 7.8.6 clarifies how group departures interact with REST responses and later admissions.
The pre-merge review found that a refresh or a write could restore a removed group.
All sidebar pages and summary writes now check departure order. Concurrent exits share cleanup,
a later join waits for it, and summary refreshes replace older reads.

## 0.7.0 — 22 December 2026

[F6 answers](plans/f6_prs.md#8-open-questions) Q1–Q23 A and Q24–Q25 OK settle group behavior and copy.
Sections 1.3, 6, 7.3–7.5, 7.8.6, 7.9, 8.1–8.2, 8.4, 8.6, 8.8, 8.10–8.11, 9.5, 11 and 12.2 cover group ownership,
writes, events, details, history confirmation, names, integration data and BC-15. BC-13 and BC-14 remain open.

**Effect on existing code.** Show groups above direct messages, render system sentences, handle group exits,
respect Esc inside dialogs and allow numbers in notices.

## 0.6.1 — 21 December 2026

[F5 WP7](plans/f5_prs.md#92-decision-log) clarifies sections 7.8.5 and 7.8.6 after pre-merge review.
Wait for first pages, repair out-of-order previews and recognize a missed group admission from REST.
Keep inactive lists stale across partial writes and finish independent repairs before reporting a failed refresh.
No backend contract or storage changes.

## 0.6.0 — 21 December 2026

[F5 answers](plans/f5_prs.md#8-open-questions) Q1–Q21 A, Q22–Q23 OK. Sections 1.3, 3, 6, 7.1, 7.8–9, 8.2, 8.6–7, 9.5, 10.9 and 11 cover the lazy client, recovery, general group handling, schema differences, status and tests.
Existing list and timeline writers now accept push events. REST still decides access and repairs missing data.

## 0.5.0 — 21 December 2026

**Direct messages over REST: the F4 answers** ([F4 plan](plans/f4_prs.md#8-open-questions), Q1–Q25, the recommended
option for each, recorded during planning)

- List and timeline cache (Q1, Q3, Q8, Q16): the conversation list holds both kinds and the sidebar shows direct
  messages until F6; the list state gains `pages`, and its `queryFn` reconciles page 1 into the cached state. Timelines
  use `gcTime: Infinity` with the 20-entry LRU as the only eviction, which skips timelines in use or with unsent
  messages, and `refetchOnMount: 'always'` so a cached timeline catches up when it opens. Load older, load newer, jump
  and "Show more" run as mutations with scopes. New F4 mutation keys and the "read after the last await" rule
  ([§7.1](TRD.md#71-who-owns-which-state), [§7.3](TRD.md#73-api-client),
  [§7.4](TRD.md#74-query-keys-and-cache-rules), [§7.5](TRD.md#75-conversation-list-model)).
- Window rules (Q4–Q6, Q12, FQA-08): a confirmed send follows the `message.created` rules, so a gap before it is filled
  first; a gap of more than five pages, or a failed fill, keeps the reader's window and shows "Jump to latest"; a send
  away from the live end loads the newest page first; any confirmed REST message removes the pending item with the
  same `clientMessageId`; pending rows hide while `hasNewer`; the "New messages" marker is frozen when the conversation
  opens ([§7.6](TRD.md#76-timeline-window-model)).
- Sending, editing, reading (Q7, Q9–Q11, Q14, Q15, Q24): sends retry `429` too; Retry shows only when a repeat can
  help; the composer is disabled as soon as the DM peer is not active; `beforeunload` also covers failed rows; editing
  uses a dialog, and row actions are a disclosure inside the row; exact mark-as-read conditions (48 px from the end,
  the newest confirmed `seq`) ([§7.3](TRD.md#73-api-client), [§7.7](TRD.md#77-sending-a-message-cht-03-cht-07-cht-13),
  [§8.5](TRD.md#85-rich-text-lexical-in-markdown-on-the-wire-dompurify-out-fe-adr-005-fe-adr-006)).
- Screens and errors (Q2, Q13, Q17, Q21): `/o/:orgId` never opens a conversation by itself; the `?seq=` lifecycle;
  `CONVERSATION_NOT_FOUND` goes through a global conversation exit next to access loss; `Alt+↑/↓`
  ([§7.9](TRD.md#79-access-loss-and-error-codes), [§8.1](TRD.md#81-screens-and-routes),
  [§8.8](TRD.md#88-accessibility-wcag-22-aa)).
- Structure and tests (Q18–Q20, Q22, Q25): chat features import one way and `prepareMessageText` moves to
  `shared/lib` ([§6.1, §6.2](TRD.md#61-folders)); the `React.Profiler` test moves from F5 to F4 with a test-only
  `RenderProbe`; FQA-04 is measured on a 10,000-message conversation with at most 600 messages in memory; the small UI
  defaults; strict models stay hand-written until BC-04 ([§3](TRD.md#3-quality-attribute-targets),
  [§8.6](TRD.md#86-timeline-virtualization-fe-adr-003),
  [§8.7](TRD.md#87-re-render-discipline-on-low-end-devices), [§9.5](TRD.md#95-test-strategy-verify-behavior-not-pixels),
  [§11](TRD.md#11-backend-and-platform-changes-needed-bc), [§12.2](TRD.md#122-open-questions)).

Effect on existing code: none yet. F0–F3 have no chat code except the timeline and composer components and the
`/dev/preview` page, which F4 extends; `prepareMessageText` keeps its composer export.

## 0.4.2 — 20 December 2026

Sections 1.3 and 11 record completion of BC-09 through BC-12 and the CO2 contract sync.
Section 7.9 clarifies that a 404 from `GET /v1/me` is unexpected. The updated OpenAPI copy and
regenerated TypeScript types leave the running app unchanged.

## 0.4.1 — 20 December 2026

Section 1.3 records the CO1 contract used by F3 and the status of CO2 at milestone close.
This documentation update has no effect on the running app.

## 0.4.0 — 20 December 2026

**Members and invitations: the F3 answers** ([F3 plan](plans/f3_prs.md#8-open-questions), Q1–Q19, recorded during
planning)

- Invitation token (Q3–Q5): `lalo.invite.pending` moves from session storage to **local storage**, still at most
  30 minutes. The start removes an older value, and sign-out and every final result clear it. A verification link that
  opens in a new tab now finds the token. A signed-in person sees a Join button with an optional username; the app
  never accepts by itself. The outcome table says which results clear the token
  ([§4.3](TRD.md#43-boot-sequence), [§7.1](TRD.md#71-who-owns-which-state),
  [§10.5](TRD.md#105-invitation-fragment-handling-org-05-org-06), [§10.7](TRD.md#107-browser-storage-inventory),
  FR-01).
- Names (Q6–Q8): a nickname shows only with at least **two visible characters**; the "Your names" dialog refuses a
  shorter one (`VISIBLE`, a client-only rule). The Owner and Admin member list shows the names of people who left or
  were removed. The people entry and the page helper live in `shared/api`; feature imports go one way
  ([§6.1, §6.2](TRD.md#61-folders), [§8.11](TRD.md#811-peoples-names-inside-an-organization-org-17org-19-from-f3)).
- Writes and cache (Q2, Q15, Q16): F3 retry rows ([§7.3](TRD.md#73-api-client)); the people entry is never fetched,
  the last response wins, no optimistic updates, F3 mutation keys ([§7.4](TRD.md#74-query-keys-and-cache-rules));
  leaving reuses the organization exit with "You left {org}.", and `403 FORBIDDEN` reloads my role
  ([§7.9](TRD.md#79-access-loss-and-error-codes)).
- Screens (Q9–Q12, Q17): routes for members, invitations and the Leave section; an Owner never changes their own role
  in the UI; lists start on Active and Pending, use Show more and are not virtualized; dialogs wrap `Tab` and return
  focus to a fallback ([§8.1](TRD.md#81-screens-and-routes), [§8.7](TRD.md#87-re-render-discipline-on-low-end-devices),
  [§8.8](TRD.md#88-accessibility-wcag-22-aa)).
- Scope (Q18): the optional username on "Create organization" (ORG-01, ORG-17, PRD flow F1 step 7) moves to F9
  ([§1.1](TRD.md#11-in-scope)).
- Tests (Q19): integration setup checks Mailpit; integration tests may write data and clean up
  ([§9.4](TRD.md#94-verification-commands)).
- Backend (Q1, Q6; F2 Q7, Q18): new BC-11 and BC-12; BC-09 and BC-10 are planned in backend change order 2
  ([§11](TRD.md#11-backend-and-platform-changes-needed-bc)); [§1.3](TRD.md#13-backend-status-that-this-plan-depends-on)
  marks CO1 done and adds CO2. New FQ-13 (pending invitations by verified address, backend PRD Q14)
  ([§12.2](TRD.md#122-open-questions)). Related documents: backend PRD 0.4.1 and TRD 0.3.28.
- **Effect on existing code:** F0 stores the token in session storage and `AuthSession.signOut()` removes it there; F3
  Step 1.4 changes both. Nothing else exists yet. No new FE-ADR.

## 0.3.1 — 19 December 2026

F2 decisions Q2–Q18 cover model imports (6.2), state, retries, keys and access loss (7.1, 7.3, 7.4, 7.9),
routes, panes, focus, errors and notices (8.1, 8.2, 8.8–8.10), cache inspection (9.5, 10.2), the remembered
organization (10.7) and BC-10 (11). Version 0.3.0 covers the language decisions in Q1, Q11 and Q16.
In F2, signed-in visitors to `/` move to their organization or the picker. F1 browser tests wait for
that destination. Error boundaries share `reportError` in `shared/lib`.

## 0.3.0 — 19 December 2026

**English-only UI; content keeps both directions; membership names** (backend PRD 0.4 Q12 and Q13, F2 plan Q1,
Q11 and Q16)

- The UI is English and left to right. [§1.2](TRD.md#12-out-of-scope-phase-1), [§4.3](TRD.md#43-boot-sequence),
  [§7.1](TRD.md#71-who-owns-which-state), [§7.2.4](TRD.md#724-flows), [§8.2–8.4](TRD.md#82-layout),
  [§8.10](TRD.md#810-internationalization-fe-adr-014) and FE-ADR-014 drop the Persian catalog, the language picker,
  `lalo.ui.locale`, `ui_locales` and the runtime `<html dir>` switch. i18next stays with one English catalog.
  [§7.11](TRD.md#711-dates-and-time-zones) formats dates with `en` and the profile time zone.
- User content keeps full right-to-left and left-to-right support: `dir="auto"`, per-line direction, `<bdi>`
  ([§8.4](TRD.md#84-direction-model)). Logical CSS and `check:rtl` stay (FE-ADR-007); `rtl:`/`ltr:` variants are
  not used.
- Tests: one Playwright project, `chromium`, with right-to-left content checks
  ([§9.4–9.6](TRD.md#94-verification-commands), FE-ADR-013, FR-07).
- New [§8.11](TRD.md#811-peoples-names-inside-an-organization-org-17org-19-from-f3) and the
  `['org', orgId, 'people']` key ([§7.4](TRD.md#74-query-keys-and-cache-rules)): from F3, after backend change
  order 1, the app names members by nickname, else `@username`, never by profile names.
  [§1.1](TRD.md#11-in-scope) and [§1.3](TRD.md#13-backend-status-that-this-plan-depends-on) follow.
- BC-08 is withdrawn, FQ-04 is answered, FQ-05 and FQ-10 are reworded ([§11](TRD.md#11-backend-and-platform-changes-needed-bc),
  [§12](TRD.md#12-risks-and-open-questions)).
- **Effect on existing code:** F0 and F1 built the Persian catalog, the language picker, the RTL e2e project and
  `ui_locales`. F2 PR 00 removes them and keeps the content direction code. No backend contract change is
  needed for F2.

## 0.2.1 — 19 December 2026

Section 9.4 records how F1 integration runs on the registered port and checks the live web
origin (Q9 and Q10). The separate test command leaves the existing verification gate unchanged.

## 0.2.0 — 19 December 2026

F1 Q1–Q15 (option A) update boot, session ownership, refresh, sign-out, account errors,
routes, config and storage (§4.3, §7.1–2, §7.9, §8.1, §10.2, §10.7). Sections 11 and 12.2
track backend work and the security review. FE-ADR-002 remains proposed.
F0 has no authentication code, so these decisions leave existing behavior unchanged.

## 0.1.1 — 18 December 2026

- [Section 1.3](TRD.md#13-backend-status-that-this-plan-depends-on): backend milestone 13 (real-time
  delivery) is done locally since 16 December 2026 (backend `m13_prs.md`, PRs 0–10). The table date is now
  18 December 2026.
- Reason: the table still said "In progress (PR 0 done)". The development guide's F5 entry has the same fix.
- No effect on existing code. F5 still starts with WebSocket mocks, then integrates with the local backend.

## 0.1.0 — 16 December 2026

- First version of the frontend TRD for the Lalo web app (Phase 1).
- Based on backend PRD 0.3 and backend TRD 0.3.17, and on the API contracts copied into `contracts/`
  on 16 December 2026 (`openapi.json`, `realtime/asyncapi.yaml`, six event schemas).
- Decisions FE-ADR-001 to FE-ADR-015. FE-ADR-002 (public client, shared token storage) and FE-ADR-009
  (same-origin `/v1`) are proposed and wait for FQ-06 and FQ-01.
- Backend and platform changes BC-01 to BC-07 (section 11).
- Milestone F0 (project foundation) is delivered by the initial project structure.
