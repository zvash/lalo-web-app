# Milestone F6 — Groups: PR plan

Status: **Done** on the branch `mf6/agent` (2026-12-22), not merged.

Sources read: `AGENTS.md`, `CLAUDE.md`; `docs/TRD.md` sections 1.3, 6, 7.1, 7.3–7.9 (7.8 all), 7.10, 8.1, 8.2, 8.4,
8.7, 8.8, 8.10, 8.11, 9.5–9.8, 10.8, 11, 12, 13 (FE-ADR-003, -004, -014); `docs/TRD-changelog.md` (0.6.1);
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (how to use, rules, plan file structure, prompt templates,
F4, F5, F6, learning path, open questions); `docs/plans/f5_prs.md` (header, 2.1–2.6, 4.4–4.9, 5.1, Q1, Q15, Q22, 9.1–9.3,
decisions D-15 and D-25); `docs/plans/prompts/milestone_f5.md`; `contracts/openapi.json` (the six group operations and
`CreateGroupRequest`, `RenameGroupRequest`, `AddMembersRequest`, `AddMembersResponse`, `GroupMemberResponse`,
`CursorPageGroupMemberResponse`, `ConversationResponse`, `MessagePreviewResponse`, `SystemEventResponse`,
`PersonResponse`, `Problem`, `ValidationProblem`, `FieldViolation`); `contracts/realtime/asyncapi.yaml` and the schemas
`conversation.created`, `conversation.joined`, `conversation.left`, `conversation.updated`, `message.created` (SYSTEM).
Backend: `../lalo-backend/docs/TRD-v3.md` §§7.2 (system types), 8.3 (system messages share the sequence), 8.4,
8.5–8.8, 9.1 (Idempotency-Key, replay), 9.2 (group endpoints, response fields, history `people`), 9.3, 9.4, 9.5, 9.6,
10.2, 10.3, 12.7, 14.8, ADR-019; `PRD-v3.md` GRP-01…GRP-24, section 8.1, flows F4, F5 and F7, risk R7, Q8–Q10;
`m15_prs.md` (facts F1–F21, Q6); `api/openapi.json` and `api/realtime/` (identical to our `contracts/` copy).
Code: `src/shared/api/**`, `src/shared/i18n/**`, `src/shared/lib/{idempotent-attempt,ids,notifications,text}.ts`,
`src/shared/ui/{Dialog,ConfirmDialog,PaneHeader,form-fields,Avatar,InlineError}.tsx`,
`src/features/{members,conversations,timeline,composer,realtime}/**`, `src/features/invitations/ui/InviteDialog.tsx`
(the F3 Idempotency-Key pattern), `src/app/{conversation-exit,access-loss,org-exit,query-client}.ts`,
`src/app/routes/{ConversationPage,OrgLayout,OrgSettingsPage,ShellPreviewPage}.tsx`, `src/app/providers/AppProviders.tsx`,
`src/app/shell/**`, `src/main.tsx`, `src/mocks/sample-data.ts`, `src/test/**`, `e2e/support/**`,
`e2e/{conversations,members,realtime}/*.spec.ts`, `e2e-integration/**`, `eslint.config.js`, `scripts/*.mjs`,
`package.json`, `tsconfig*.json`, `vitest.config.ts`, `src/styles/app.css`.

**The contract exists.** You asked me to build against mocks if the group endpoints were not in `contracts/openapi.json`
yet. They are: all six group operations, their schemas and the four group events are in `contracts/` (F3 synced them),
and the copy is byte-identical to backend `main` today (`5a77148`, after milestones 14 and 15 and change orders 1 and 2).
So F6 builds against the contract, and the e2e fakes follow the contract **and** the backend TRD text. Where the
contract is thin, section 2.6 says so and section 8 asks (Q5, Q7, Q8).

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner) (H1–H16; the primers of
F2 (C), F3 (D), F4 (E) and F5 (G) still apply). Then read [Design](#4-design), the list of
[differences between the documents](#26-where-the-documents-disagree-are-silent-or-the-contract-is-thin) and the
[open questions](#8-open-questions): twenty-five points where the TRD, the guide or the contract are unclear, or where I
suggest a design. **The code in [section 6](#6-steps) implements the recommended option of every question.** When you
choose another option, the question's **Effect** line says what changes.

**How the code in this plan was checked.** In a scratch copy outside your repository (a `git clone` of `main` at
`559b2e1` on the Linux machine behind this chat; your working tree is unchanged), with `npm ci` from your lock file and
no new package, I added every file of section 6 and ran the steps of `npm run verify:fast` one by one: Prettier,
`tsc -b`, ESLint (`--max-warnings=0`), the logical-CSS check, the API types check, the license check and all Vitest tests
passed (646 tests; `main` has 571). `vite build` and the bundle check passed: the entry chunk grows from 155.8 to
156.7 KiB gzip (limit 170; the new English strings), the new `groups` chunk is 6.5 KiB, and all JavaScript grows from
357.8 to 367.6 KiB (limit 450). The Playwright specs (PRs 02, 10 and 11) type-check (`tsc -b`) and pass ESLint and
Prettier, but **they were not run**: the scratch machine could not download Chromium (its network allowlist blocks
`cdn.playwright.dev`). Expect small selector and timing fixes when they first run. Code blocks in section 6 are copied
from those checked files by a script; changed files are shown as diffs against `main`. I then applied the PRs in
order to a second clean copy and checked every work package boundary of section 5.1: after WP1, WP2, WP3 and WP4,
`tsc -b`, ESLint and Vitest pass (596, 623, 633 and 646 tests), and the two hand-made `main.tsx` diffs (Steps 7.1 and
9.1) apply one after the other to give the checked file.

**Size.** F6 adds about 4,900 lines (about 2,300 of them tests and test data) and changes about 110. The plan has 12 PRs
for a person who implements step by step. PRs 01–03 are mostly pure TypeScript and small components, so you can learn
the new ideas (names in sentences, bidirectional text, the group rules) before the dialogs. An agent that implements the
whole milestone works in six work packages instead ([section 5.1](#51-work-packages-for-one-agent)).

---

## 1. Deliverable

From the F6 section of the development guide. Every point has a test that proves it. Test names start with the PRD, FQA
or TRD ID (TRD 6.4). [Section 7](#7-deliverable--test) maps each point to its file and command.

**Unit and component** (Vitest)

- **GRP-02** name rules: 1–80 code points after the server's normalization, one line, not blank; emoji count as one.
  → `features/groups/model/group-rules.test.ts`
- **GRP-12** every system type of backend TRD 9.3 becomes an English sentence, "You" for me, a generic row for an
  unknown type; every name sits in its own `<bdi>`; two Persian names in one sentence stay two isolates.
  → `features/timeline/model/system-message.test.ts`, `features/timeline/ui/SystemMessageRow.test.tsx`
- **The people picker** follows the ARIA combobox pattern: ↓/↑, Enter, Esc (list first, then the dialog), Backspace,
  `aria-activedescendant`, people already in the group disabled, the limit. → `features/groups/ui/PeoplePicker.test.tsx`,
  `shared/ui/Dialog.test.tsx`
- **GRP-01** one `Idempotency-Key` per action (a manual retry keeps it, a changed choice gets a new one); **GRP-03**
  `GROUP_FULL`; **GRP-04** `NOT_ACTIVE_MEMBERS` marks the person at the reported index.
  → `features/groups/ui/CreateGroupDialog.test.tsx`
- **GRP-06** the history warning names the chosen people and **nothing is sent before its confirmation**; **GRP-05**
  `alreadyMembers`; **GRP-11** `REMOVED_BY_CREATOR`. → `features/groups/ui/AddPeopleDialog.test.tsx`
- **GRP-15** members with the creator badge; **GRP-07** Remove only for the creator; **GRP-10** the hand-over note.
  → `features/groups/ui/GroupDetails.test.tsx`
- **GRP-08** the group exit with a notice per reason, once. → `app/conversation-exit.test.ts`
- **Group events** in the dispatcher (`conversation.updated`, SYSTEM `message.created`), the catch-up after my own
  change and the names of pushed messages. → `features/realtime/api/dispatch.test.ts`,
  `features/timeline/api/live.test.ts`

**End-to-end, mocked** (production build, project `chromium`)

- `GRP-01`…`GRP-05`, `GRP-07`, `GRP-09`, `GRP-11`, `GRP-15`, `GRP-19`, including the history warning **before every
  add** (GRP-06), `REMOVED_BY_CREATOR`, the Idempotency-Key after a lost answer and the keyboard picker.
  → `e2e/groups/groups.spec.ts`
- `GRP-08`/`GRP-13`: `conversation.left` removes the group from the list and closes the open view with a notice;
  `conversation.joined` adds it. → `e2e/groups/group-events.spec.ts`
- `GRP-12`: every system type renders in English with names isolated; a Persian nickname in an English sentence keeps
  the sentence order (`innerText`, and the boxes of two Persian names). → `e2e/groups/group-events.spec.ts`
- The sidebar shows groups above direct messages; Alt+↑/↓ follow that order. → `e2e/conversations/{list,read}.spec.ts`

**End-to-end, integration** (`npm run test:integration`, real Keycloak and backend 14/15)

- `GRP-01 (integration)`: PRD flows F4 and F5 with Sara, Mehmet and Ines in three browser contexts.
  → `e2e-integration/groups.spec.ts`

---

## 2. Baseline

### 2.1 What exists in the web app (F0–F5)

| Area | What exists | F6 uses it for |
| --- | --- | --- |
| Contract and types | The six group operations, their request and response schemas and the four group events are in `contracts/` and in the generated types (F3 sync). `queryKeys.groupMembers(orgId, id)` exists (TRD 7.4). `en.json` already has `errors.NOT_A_GROUP`, `NOT_GROUP_CREATOR`, `NOT_A_GROUP_MEMBER`, `REMOVED_BY_CREATOR`, `GROUP_FULL` and `shell.groups` | every request and error text |
| Strict models | `Conversation` (with `name`, `creatorId`, `memberCount`), `Message.system`, `SystemEvent`, `Person`; **no** `GroupMember`, **no** add result | Step 0.2 adds both |
| Error codes | `ErrorCodes` has no group codes | Step 0.2 |
| Idempotency | `nextAttempt()` (one key per click, same key for the same body), `shouldRetryIdempotentPost`, the F3 invite dialog shows the pattern | create and add |
| Names | `memberLabel()`, `<MemberName>`, `usePerson()`, `useLabelString()`, `hasVisibleNickname()`, the people entry `['org', orgId, 'people']` (TRD 8.11); `membersQuery()` (active member pages) | every name; the picker's source |
| Conversations | The list entry holds both kinds; the sidebar shows only `DIRECT` (F4 Q1); `ConversationHeader` already shows a group's name with `dir="auto"`; a SYSTEM preview says "The group changed."; `refreshConversation()` | the Groups section; previews; the summary after my changes |
| Timeline | SYSTEM rows say "The group changed." (F4); `TimelineMessageRow.system` is a boolean; the polite live region says "New message from …" (F5 Q9); `fillThenInsert()`, `readLiveHistory()`, `afterFirstLoad()`, `onScreen()`; history pages write their `people` | system sentences; the catch-up; name repair |
| Composer | Shown only for direct messages (`ConversationPage`: `ready && isDirect`) | groups can send from F6 (Q23) |
| Real time (F5 Q1 A) | All group frames are parsed. `conversation.created`/`joined` load the conversation; `updated` reloads it when listed; `left` runs the conversation exit with "You are no longer in this conversation." and drops later frames; D-15/D-25 order joins and departures by `seq` | F6 adds the reason, the member list and the names |
| App exits | `app/conversation-exit.ts` (F4 Q17), the organization exit context `OrgExitContext` (F3 Q16) | the group exit (Step 7.1) |
| Notices | `notify({ kind, key, values })`; values are **strings only** | a `count` needs a number (Step 0.2) |
| Dialogs | `Dialog` (native `<dialog>`, Tab wrap, focus return), `ConfirmDialog` (Cancel first); jsdom gets a `showModal` stand-in in `src/test/setup.ts` | every group dialog |
| e2e | `FakeApi`, `FakeConversations` (the group `GROUP_RELEASE` is hidden; its member count is hard-coded to 3; history `people` lists only senders), `FakeMembers`, `FakeRealtime`, frame builders without group frames, `openAcmeAs()`, `signInLive()`, `openFromSidebar()` | `FakeGroups` (PR 10) |
| Integration | `signInOnKeycloak()` with the ticket budget (F5 D-13), `tokenFor()`, `orgIdBySlug()` | the three-context test |

### 2.2 What the backend offers today (milestones 14 and 15, contract on `main`)

All routes are under `/v1/orgs/{orgId}/conversations` and need `CHAT_USE` (every role). The organization check comes
first (`403 NOT_A_MEMBER`, `404 ORGANIZATION_NOT_FOUND`); then participation (`404 CONVERSATION_NOT_FOUND`); then the
kind (`409 NOT_A_GROUP`); then group rights.

| Operation | Request | Success | Errors for this operation (besides the common ones) |
| --- | --- | --- | --- |
| `POST /groups` | `Idempotency-Key` (UUID), `{ name, memberIds }` | **201** `ConversationResponse`, `Location` | 400 `VALIDATION_FAILED` (`name`; `memberIds`, `memberIds[i]` with `NOT_NULL`, `INVALID_FORMAT`, `DUPLICATE`, `SELF`, `SIZE`); 409 `GROUP_FULL`, `IDEMPOTENCY_KEY_IN_USE` (`Retry-After: 1`); 422 `NOT_ACTIVE_MEMBERS` (one `memberIds[i]` error per person), `IDEMPOTENCY_KEY_REUSED`; 429 `RATE_LIMITED` (`group-create`, 20 per hour) |
| `GET /{id}/members` | `limit` 1–100 (default 50), `cursor` | **200** `CursorPage<GroupMemberResponse>`: `userId`, `username` (null for a pending exit), `nickname`, `status` `ACTIVE`/`REMOVED`, `role` `CREATOR`/`MEMBER`, `joinedAt`; ordered by `userId` | 409 `NOT_A_GROUP` |
| `POST /{id}/members` | `Idempotency-Key`, `{ userIds }` (1–50) | **200** `{ added, alreadyMembers, memberCount, seq }`; `seq` null when nobody was added | 403 `REMOVED_BY_CREATOR` (one `userIds[i]` error per person); 409 `NOT_A_GROUP`, `GROUP_FULL`, `IDEMPOTENCY_KEY_IN_USE`; 422 `NOT_ACTIVE_MEMBERS` (indexed), `IDEMPOTENCY_KEY_REUSED`; 429 (`group-add`, 200 requested people per hour) |
| `DELETE /{id}/members/{userId}` | — | **204** | 403 `NOT_GROUP_CREATOR`; 404 `NOT_A_GROUP_MEMBER` (also a repeat); 409 `CANNOT_REMOVE_SELF`, `NOT_A_GROUP` |
| `POST /{id}/leave` | — | **204** | a repeat gives 404 `CONVERSATION_NOT_FOUND`; 409 `NOT_A_GROUP`. Not idempotent (backend `@NotIdempotent`) |
| `PATCH /{id}` | `{ name }` | **200** summary, also when the name did not change | 403 `NOT_GROUP_CREATOR`; 409 `NOT_A_GROUP`. No rate limit of its own |

**Group summary.** The same `ConversationResponse` as for DMs: `name`, `creatorId` (the active creator), `memberCount`
(the stored count: it includes people whose organization exit is not cleaned up yet), `otherUser` and `otherUserId`
null, my `lastReadSeq` and `unreadCount`, and the preview `lastMessage` (a SYSTEM preview has `system` and null `text`).

**System messages** (backend TRD 7.2, 9.3). Part of the message sequence, immutable at version 1, counted as unread,
never found by search. History and previews carry `system: { type, actorId, userIds, name }`. Each history page's
`people` names every sender, `system.actorId` and `system.userIds` entry (REMOVED with null names for a former member).

| Type | Actor | `userIds` | `name` |
| --- | --- | --- | --- |
| `groupCreated` | creator | the other first members | — |
| `membersAdded` | the person who added | only the new members | — |
| `memberRemoved` | creator | the removed person | — |
| `memberLeft` | the person who left | the same person | — |
| `memberLeftOrganization` | null | the person who left the organization | — |
| `creatorChanged` | null | the new creator | — |
| `groupRenamed` | creator | `[]` | the new name |

Clients must accept new types (REST says so; the realtime schema still has an enum, BC-13).

**Events** (backend TRD 10.2–10.3, AsyncAPI; F5 parses all of them):

| Change | Frames, in order |
| --- | --- |
| Create | `conversation.created` (`kind: GROUP`, `name`) then the `groupCreated` SYSTEM `message.created`, to every member |
| Add | `conversation.joined` (name, creator, count, `seq`) to the added people; the `membersAdded` message to everyone; `conversation.updated` to everyone except the added people |
| Remove, leave, organization exit | `conversation.left` (`reason`: `left`, `removed`, `leftOrganization`; `seq`) to the person who is out; each SYSTEM message in `seq` order (the departure, then `creatorChanged` if needed) and `conversation.updated` to the rest. At closure only `conversation.left` |
| Rename | the `groupRenamed` message, then `conversation.updated` |

`conversation.updated` carries the full public state (`name`, `creatorId`, `memberCount`, `seq` of the last SYSTEM
message of the change): "apply it only when `seq` is newer". A frame of a change that committed before a removal can
still arrive after `conversation.left`: ignore it.

**Seed** (backend TRD 14.8): "Release team" in Acme Design with Sara (creator), Mehmet and Ines and 80 messages; Ahmed's
nickname is "احمد" (right to left), Sara's is "Sara", Mehmet and Ines have none (`@mehmet`, `@ines`).

### 2.3 Server rules the client mirrors

- **Names** (GRP-02, backend TRD 12.7): remove `Cc` controls, NFC, trim the surrounding spaces, then 1–80 **code
  points**; U+2028 and U+2029 are refused. Right-to-left text, emoji joiners and bidirectional marks stay.
- **People lists**: `memberIds` at least 1, distinct, never me (`SELF`); a valid list over the limit minus one gives
  `GROUP_FULL`. `userIds` 1–50, distinct; on add I count as already present.
- **Rights** (PRD 8.1): every member adds and leaves; only the **current** creator removes, renames, and adds back a
  person whom a creator removed. Organization roles give no group rights (GRP-16).
- **Hand-over** (GRP-10): the active member with the smallest `(joined_seq, user_id)` becomes creator; with nobody left
  the group closes for good.
- **Read positions**: a new member's older messages count as read (`last_read_seq = s − 1`, GRP-06). The person who
  created, added, removed or renamed has read that SYSTEM message; leave keeps the leaver's position; `creatorChanged`
  is unread for everyone. None of these implicit moves sends `conversation.read`.
- **Idempotency** (backend TRD 9.1): one key per action; the same key with the same body replays the stored answer
  after an access check (`404 CONVERSATION_NOT_FOUND` when I am out of the group); another body → `422
  IDEMPOTENCY_KEY_REUSED`; a request still running → `409 IDEMPOTENCY_KEY_IN_USE` with `Retry-After: 1`. Errors other
  than a deterministic 400 are not stored, so a retry is evaluated again.
- **Names in frames**: frames carry IDs only; "Get names over REST" (AsyncAPI).

### 2.4 Seeded data for local checks

`make up`, `make run`, `make seed` in `../lalo-backend`; `npm run dev` here; password `Local-dev-pass-1`. Sign in as
Sara in one Chrome profile, Mehmet in a second profile and Ines in an incognito window: three separate storages. The
seeded "Release team" is in all three sidebars after PR 02. Create **new** groups for experiments that remove or leave
(the seed checks the roster of "Release team" and skips its sends if it changed). Sara may create 20 groups an hour.

### 2.5 What is missing

- Group types, error codes, mutation keys, the people of a group member row, number values in notices; the English
  strings (FQ-10).
- Names inside sentences ("You", "someone", "a removed member") and lists of names with one isolate each.
- The system message model, the system row, the live-region sentence; the sidebar's Groups section, group items and
  name-free system previews; Alt+↑/↓ over groups; my own SYSTEM changes counted as read.
- The group rules, the people filter, the group member query, the five group mutations, the catch-up after my change,
  the name repair for pushed messages.
- The accessible people picker; the create, add (with the warning), remove, leave and rename dialogs; the group details;
  the header button; the composer in groups; the group exit with a notice per reason.
- Group events: the reason of `conversation.left`, the member list after changes, names for pushed SYSTEM messages.
- e2e: a group model in the fakes, group frames, the group specs; the three-context integration test.

### 2.6 Where the documents disagree, are silent, or the contract is thin

"Q" points to section 8. "Doc fix" means only our documents need an edit (Q25).

| # | Topic | Frontend TRD / guide | Backend / contract | Plan |
| --- | --- | --- | --- | --- |
| 1 | Where `groups` sits | TRD 6.1: `groups/` owns "create, members, add/remove/leave/rename, system messages"; TRD 6.2's chain has no `groups` | — | system rows in `timeline`; `groups → timeline → …` (Q1) |
| 2 | System message copy | FQ-10 open (product, design) | PRD examples: "Sara created the group", "Mehmet added Ahmed", "Sara removed Ines", "Sara left the group", "Mehmet is now the group creator" | English templates in 4.7 for approval (Q2) |
| 3 | Names in pushed messages | TRD 8.11: names come from the people entry; an unknown person shows "Removed member" | AsyncAPI: "Get names over REST"; frames carry IDs | "someone" until one history read names them (Q3) |
| 4 | Picker source before F8 | guide F4: "member list as the people picker until search in F8" | `GET /members?status=ACTIVE`, 50 per page | filter the loaded pages; "Load more people" (Q4) |
| 5 | The group limit | guide: "people picker (1–99 others)" | limit configurable (`lalo.chat.groups.max-members`); `GROUP_FULL` names it only in `detail`, which apps never parse | constant 100 (Q5) |
| 6 | Warning in the create dialog | guide lists "the history warning of GRP-06" under the create dialog | PRD GRP-06: "Before an app **adds** people to a group"; a new group has no history | a short note in create, the warning before every add (Q6) |
| 7 | Indexed errors in the contract | — | TRD 9.4 adds `errors` with `memberIds[i]`/`userIds[i]`; the OpenAPI 422 and 403 responses name `Problem` (no `errors`), the 403 has no body schema at all | read `errors` anyway (the parser already does); backend request BC-15 (Q7) |
| 8 | Showing indexed errors | silent | — | mark the chips (Q8) |
| 9 | `alreadyMembers` | guide: "alreadyMembers shown" | 200 with both lists in request order | a result step when someone was already in (Q9) |
| 10 | Retry rules | TRD 7.3 has no group rows; "never retry leave" is about the organization | DELETE repeat → 404 `NOT_A_GROUP_MEMBER`; leave repeat → 404 `CONVERSATION_NOT_FOUND` | rows in 4.5 (Q10) |
| 11 | Hand-over note | guide: "note when the creator leaves: the role moves to the longest member" | `(joined_seq, user_id)`; the member list has `joinedAt`, not `joined_seq` | a note without a name (Q11) |
| 12 | Unread count after my own change | TRD 7.5: only my USER message moves my read position | the actor's position moves, without `conversation.read` | treat a SYSTEM message with me as actor as read (Q12) |
| 13 | Details panel | TRD 8.2: "Details panel (members, group info) ≥ 1280 px", optional | — | a modal dialog at every width (Q13) |
| 14 | Header | guide: "group header (name, member count)" | — | the name as `h1`, a "3 members" button (Q14) |
| 15 | Sidebar | TRD 7.5: "F6 adds the groups section"; 8.2 shows Groups above DMs; 8.8 Alt+↑/↓ in the sidebar order | — | Groups above Direct messages; one "Show more"; Alt keys follow (Q15) |
| 16 | SYSTEM previews | TRD 7.5 lists preview texts for USER messages only | list responses have no `people` | a name-free text per type (Q16) |
| 17 | `conversation.updated` | TRD 7.8.6: "update the conversation"; F5 reloads it over REST | "apply it only when `seq` is newer" | keep REST; mark the member list stale (Q17) |
| 18 | Notice on `conversation.left` | TRD 7.9: "You are no longer in this conversation." | `reason`: `left`, `removed`, `leftOrganization` | a sentence per reason with the group's name, once (Q18) |
| 19 | Live region | TRD 8.6, F5 Q9: "New message from {{name}}" | — | a SYSTEM message is announced with its sentence (Q19) |
| 20 | Where "New group" lives | silent | — | a "+" in the Groups heading; the new group opens (Q20) |
| 21 | The composer in groups | the guide's F6 bullets do not mention it | PRD flow F4 step 4: Sara writes in the group | enable it (Q23) |
| 22 | Integration data | guide: "PRD flows F4 and F5 with Sara, Mehmet and Ines" | the seed checks the roster of "Release team"; F5 removes Ines and Sara leaves | a new group per run (Q22) |
| 23 | e2e fake fidelity | FQA/TRD 9.5: mocks follow the backend text | history `people` includes system actors and subjects (TRD 9.2); counts and creators come from rows | `FakeGroups` (PR 10) |
| 24 | Esc in a combobox inside a dialog | TRD 8.8: "Esc closes dialogs" | — | the inner owner wins (Dialog, Step 4.1; H10) |
| 25 | Realtime schema for SYSTEM | F5 Q15: BC-13 (any `system.type`), BC-14 (extra fields) | still open in the backend | unchanged: the parser accepts both; Doc fix |
| 26 | TRD 7.4 mutation keys | lists F4 keys only | — | F6 keys in Step 0.1 (Doc fix) |

---

## 3. Concepts primer (for the owner)

Read these before the steps that use them. Each one says what the idea is, gives a backend analogy where one fits,
names the steps, and links the official documentation.

### H1. An accessible multi-select people picker: the ARIA combobox pattern

**What it is.** A *combobox* is a text box that controls a popup list. ARIA (Accessible Rich Internet Applications) is
a set of HTML attributes that tells screen readers what a custom widget is and what state it is in. The W3C "ARIA
Authoring Practices Guide" (APG) describes the combobox pattern: the text box has `role="combobox"`,
`aria-expanded` (is the list open?), `aria-controls` (the ID of the list) and `aria-autocomplete="list"`. The popup has
`role="listbox"`, and each entry `role="option"` with `aria-selected`. For several choices the listbox gets
`aria-multiselectable="true"`, and the chosen people show as a separate list of buttons ("Remove @ines"), so they can be
reviewed and removed with the keyboard. The keys are part of the pattern: ↓/↑ move through the options, Enter chooses,
Esc closes the list, typing filters. A screen reader user hears "People, combo box, collapsed", then "Sara, 2 of 3,
not selected".

Why not a `<select multiple>`? It cannot filter by typing, is hard to use with hundreds of people and looks different
in every browser. Why not a list of checkboxes? It does not scale past a few dozen people.

**Backend analogy.** ARIA is an interface contract, like an OpenAPI document for assistive technology: the widget
promises "I am a combobox, I am expanded, the active option is X", and screen readers rely on that contract. Breaking
it (a `div` with a click handler and no role) is like returning a 200 with an undocumented body.

**Where.** Steps 4.2 (the picker), 5.1, 6.1, 10.3 (the keyboard e2e test). **Docs.**
[APG combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) ·
[APG listbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)

### H2. `aria-activedescendant`: the focus stays in the text box

**What it is.** In our picker the keyboard focus never leaves the text box, so you can keep typing. The "active"
option (the one ↓/↑ moved to, shown with a background color) is announced through `aria-activedescendant="<option
id>"` on the text box. The options are never focused and never in the Tab order (`tabIndex={-1}` only satisfies the lint
rule that an interactive role must be focusable). A mouse choice uses `mousedown` with `preventDefault()`: a normal
`click` would first move the focus to the option and close the list on `blur`.

**Backend analogy.** A cursor in a result set: the connection (focus) stays where it is; you only move a pointer to the
current row.

**Where.** Step 4.2. **Docs.**
[aria-activedescendant (MDN)](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-activedescendant)

### H3. i18n templates with interpolated components: react-i18next `<Trans>`

**What it is.** A UI sentence with a name inside ("Sara added احمد.") must stay one translatable template: word order
differs between languages, so we never glue `name + " added " + other` together (TRD 8.4). i18next templates use
`{{actor}}` for a value. `<Trans>` from react-i18next goes one step further: the template may contain **tags**, and you
map each tag name to a React element. In `en.json`:

```json
"membersAdded": "<actor>{{actor}}</actor> added <people></people>."
```

and in the component:

```tsx
<Trans i18nKey="system.membersAdded" values={{ actor: 'Sara' }}
  components={{ actor: <bdi dir="auto" />, people: <PeopleList ids={ids} /> }} />
```

React renders `<bdi dir="auto">Sara</bdi> added <PeopleList …/>.`: the tag's content (`{{actor}}` → "Sara") becomes the
element's children. A tag with no content (`<people></people>`) keeps the element as it is, so `PeopleList` renders its
own names; it ignores `children`. Values are escaped by React (the setup turns i18next's own escaping off), so a nickname
like `<b>` is text, not HTML. F3–F5 already use `<Trans>` with `<name>{{org}}</name>` for notices.

`<Trans<ParseKeys>>` (an explicit type argument) keeps TypeScript from expanding the type of every key's values, which
otherwise ends in error TS2590 (F5 Step 10.1).

**Backend analogy.** A prepared statement with named parameters: the SQL text (the template) is fixed and reviewed; the
values are bound separately and can never change the statement's structure. `<Trans>` binds *elements* as well as
values.

**Where.** Steps 0.3 (catalog), 1.3 (system rows), 6.1, 7.2, 8.1 (dialog titles). **Docs.**
[Trans component](https://react.i18next.com/latest/trans-component) ·
[Interpolation](https://www.i18next.com/translation-function/interpolation)

### H4. The Unicode bidirectional algorithm in practice

**What it is.** Text is stored in *logical* order (the order you type and read), and the browser reorders it for display
with the Unicode Bidirectional Algorithm (UBA, UAX #9). Each character has a *bidi type*: **strong** left-to-right
(Latin letters), **strong** right-to-left (Persian, Arabic, Hebrew letters), **weak** (digits, `+`, `%`) and
**neutral** (spaces, most punctuation such as `,` `.` `(`). The paragraph has a base direction (our UI: `ltr`). The
algorithm groups characters into *runs*; strong characters decide a run's direction; weak and neutral characters take
the direction of their neighbors. The classic bugs in an English UI with Persian names:

- Two Persian names separated by ", " form **one** right-to-left run, because the comma and the space sit between two
  right-to-left letters. "Sara added احمد, نسرین" then shows the names in reverse order: the reader sees "نسرین ,احمد".
- A Persian name followed by a number or by punctuation can pull those characters into its run: "احمد 2 messages"
  can show "2" on the wrong side.
- An English sentence that *starts* with a Persian name gets a right-to-left base direction if the paragraph uses
  `dir="auto"`: the period jumps to the other end. That is why system sentences stay plain `ltr` UI text, and only the
  names inside them are isolated (H5).

**How to see it.** In DevTools › Elements select a `<bdi>` and run `$0.matches(':dir(rtl)')` in the Console. Or type a
Persian name between two English words in any text field and watch the cursor jump at the run boundaries.

**Backend analogy.** Collation and encoding: bytes are stored in one order, but sorting and display follow rules that
depend on character properties. You never "fix" it by changing the stored data; you declare the rules (here: isolate
each name).

**Where.** Steps 1.1, 1.3, 10.3 (the order test). **Docs.**
[Unicode bidi basics (W3C)](https://www.w3.org/International/articles/inline-bidi-markup/uba-basics) ·
[UAX #9](https://www.unicode.org/reports/tr9/)

### H5. `<bdi>`, `dir="auto"` and isolation

**What it is.** `<bdi>` ("bidirectional isolate") wraps user content inside a UI sentence. Its content gets its own
direction from its first strong character (`dir="auto"` is the default for `<bdi>`), and — the important part — the
outside text treats the whole element as **one neutral character**. So "Sara added ⟨احمد⟩ and ⟨نسرین⟩." keeps the
English word order, and each name reads correctly inside. Rules in Lalo (TRD 8.4, 8.11): a nickname gets `<bdi
dir="auto">`; an `@username` is ASCII and gets `dir="ltr"`; **every** name gets its **own** `<bdi>` (one `<bdi>` around
a whole list would make the list one right-to-left run again, H4). A group name inside a sentence is user content too.
Elements that show only user content (a group name in the sidebar, the header) get `dir="auto"` directly.

**Backend analogy.** Quoting identifiers in SQL: `"Order Items"` is one token whatever characters it contains, so the
parser never reads its spaces as separators.

**Where.** Steps 1.1, 1.3, 2.2, 5.1, 8.1, 10.3. **Docs.**
[`<bdi>` (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/bdi) ·
[Inline markup and bidirectional text (W3C)](https://www.w3.org/International/articles/inline-bidi-markup/)

### H6. Lists of names: `Intl.ListFormat` and `formatToParts`

**What it is.** "احمد, @ines, and Olivia" needs commas and "and" in the right places, and the rules differ by language
(English adds a comma before "and" in a list of three: the CLDR data for `en`). `new Intl.ListFormat('en', { type:
'conjunction' })` knows them. `format()` returns one string, which we cannot use: each name must be its own `<bdi>`
(H5). `formatToParts()` returns pieces such as `[{ type: 'element', value: '0' }, { type: 'literal', value: ', ' }, …]`.
We pass placeholders `"0"`, `"1"`, … and replace each `element` part with the React element of that name. More than four
people show three names and "N other people" (Q2).

**Backend analogy.** A formatter that returns tokens instead of a string, like a lexer: you keep the structure and
render each token your way.

**Where.** Step 1.1 (`PeopleList`). **Docs.**
[Intl.ListFormat.formatToParts (MDN)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/ListFormat/formatToParts)

### H7. Keeping mocks honest until (and after) the contract exists

**What it is.** The e2e tests run against a **fake backend** inside Playwright (`page.route()` for REST,
`routeWebSocket()` for the socket). A fake is only useful if it behaves like the real server; a fake that is "nicer"
than the server hides bugs that appear only in the integration test, or worse, in production. Rules this plan follows:

1. **The contract decides the shapes.** Paths, fields, status codes and error codes come from `contracts/openapi.json`
   and `contracts/realtime/`. The generated TypeScript types make a wrong path or body a compile error in the app.
2. **The backend TRD decides the rules.** `FakeGroups` (Step 10.1) implements backend TRD 8.5–8.7 and 9.1 as written:
   the order of checks (inactive people before creator removals), indexed errors (`userIds[1]`), the hand-over by
   `(joined_seq, user_id)`, the actor's read position, the Idempotency-Key replay and `422 IDEMPOTENCY_KEY_REUSED`,
   `404` for a group I am not in. Each rule has a comment that names its section.
3. **Every guess is written down.** When the contract and the TRD disagree or are silent, the plan lists it (2.6) and
   asks (section 8); the fake follows the recommended answer and the decision log names the section.
4. **One integration test per flow** checks the fake against the real server (Step 11.1): if the fake drifted, that
   test fails, not production.
5. **Contract tests for the socket** (F5) run sample frames through the backend's JSON Schemas (Ajv) and our parsers.

Before milestones 14 and 15 existed, the same rules would have applied with the backend TRD text as the only source,
and every guess as a question. F6 did not need that: the contract was ready.

**Backend analogy.** A consumer-driven contract test (Pact) or a Testcontainers fake: the stub must be generated from,
or checked against, the provider's contract, or it becomes a second, wrong implementation.

**Where.** Steps 10.1–10.3, 11.1. **Docs.** [Mock APIs (Playwright)](https://playwright.dev/docs/mock) ·
[WebSocketRoute (Playwright)](https://playwright.dev/docs/api/class-websocketroute)

### H8. One Idempotency-Key per user action (recap)

**What it is.** Create and add use an `Idempotency-Key` header (backend TRD 9.1). The app makes the key **once per
click** with `nextAttempt()` (F2 C5): the same body as the last failed attempt keeps the key (a create that did reach
the server is replayed, not repeated); a changed body gets a new key (reusing it would give `422
IDEMPOTENCY_KEY_REUSED`); a success resets it. The key travels in the mutation's **variables**, so TanStack Query's
automatic retries (network errors, 5xx, `409 IDEMPOTENCY_KEY_IN_USE`) send the same key; `429` is never retried
automatically for these writes (TRD 7.3). The error mapping reads `mutation.variables` — the body that was **sent** —
because indexed errors (`memberIds[2]`) point into that list, not into whatever the person changed since.

**Backend analogy.** Exactly the server side of it, seen from the client: the key is the request ID your service
stores in its replay table.

**Where.** Steps 3.3, 5.1, 6.1. **Docs.**
[The Idempotency-Key HTTP header (IETF draft)](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/)

### H9. Native `<dialog>` stacking: dialogs as siblings, not children

**What it is.** `showModal()` puts a `<dialog>` into the browser's *top layer*, above everything, and makes the rest of
the page inert. A second `showModal()` stacks another dialog on top; Esc closes the top one. Our `Dialog` primitive
also wraps Tab inside the dialog with a `keydown` listener on its own element (F3 Q9). If a second dialog were a DOM
**child** of the first, every key press in the inner dialog would also bubble to the outer dialog's listener, which
would compute "the last focusable element" over both and could move focus to the wrong place. So the group details
render their sub-dialogs (add, remove, leave, rename) as **siblings** in a fragment, and only one of them is open at a
time: the details close while a sub-dialog is open and come back when it closes (Step 8.1).

**Backend analogy.** Two transactions should not share one connection's state: keep them separate and hand control
from one to the other explicitly.

**Where.** Step 8.1. **Docs.** [`<dialog>` (MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) ·
[Top layer (MDN)](https://developer.mozilla.org/en-US/docs/Glossary/Top_layer)

### H10. Esc belongs to the innermost owner

**What it is.** In a modal dialog the browser turns Esc into a `cancel` event on the `<dialog>`, and our `Dialog` then
closes. But in the people picker the first Esc must only close the list (APG). The picker's `keydown` handler calls
`event.preventDefault()`. Chromium may still fire `cancel` for that key press, and React handles keys at its root, after
the dialog element's own listeners. So the `Dialog` listens on `window` (the last stop of the bubbling event), notes "a
child handled this Esc" when `event.defaultPrevented` is true, and ignores the `cancel` of the same key press (the note
is cleared with `setTimeout(…, 0)`, after the browser's `cancel` task). The next Esc, with the list closed, closes the
dialog.

**Backend analogy.** Exception handling: the innermost handler that can deal with the error catches it and marks it
handled; outer layers only act on what reaches them unhandled.

**Where.** Step 4.1; tested in 4.1, 4.2 and in Chromium in 10.3. **Docs.**
[HTMLDialogElement: cancel event (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/cancel_event) ·
[Event.defaultPrevented (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Event/defaultPrevented)

### H11. Infinite queries for a read-mostly list

**What it is.** The group member list is a cursor-paged REST list that people read and rarely change, like the
organization member list (F3). `useInfiniteQuery` keeps the pages loaded so far under **one** key, fetches the next
page with `fetchNextPage()` ("Show more"), and refetches all loaded pages when the key is invalidated. A group has at
most 100 members by default and the API allows 100 per page, so one page is the normal case. The rows are `memo`
components with one stable click handler that reads `data-user-id` (TRD 8.7). The picker reads the organization's
active member pages the same way.

**Backend analogy.** Keyset pagination with a cached page list per query: the cursor is opaque, and invalidating the
query means "refetch every page you hold, from page one".

**Where.** Steps 3.3, 4.2, 8.1. **Docs.**
[Infinite queries (TanStack)](https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries)

### H12. Invalidate, do not refetch: stale data for whoever looks next

**What it is.** After a group change the member list may be wrong. `queryClient.invalidateQueries({ queryKey, exact:
true })` marks that one entry stale: if a screen shows it now (the details dialog is open), TanStack refetches it at
once; if not, the next screen that uses it refetches. `{ cancelRefetch: false }` keeps a refetch that is already running
instead of cancelling it and starting another — useful when two events (the SYSTEM message and `conversation.updated`)
arrive a few milliseconds apart. The summary, by contrast, is read with `refreshConversation()` because the header and
the sidebar always show it.

**Backend analogy.** Cache eviction versus cache warming: evict the key and let the next reader load it, unless you know
someone is reading it right now.

**Where.** Steps 3.3, 9.1. **Docs.**
[Query invalidation (TanStack)](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation)

### H13. Where a feature sits in the import graph

**What it is.** Features import each other one way only (TRD 6.2), and ESLint stops imports that bypass a feature's
`index.ts`. F6 puts `groups` on top of the chat chain: `groups → timeline → conversations → members → organizations`.
`groups` needs the timeline (to catch up after my change), the conversation writers and the names; nobody below needs
`groups`. Where a lower feature must show something from `groups`, the page passes it in: the sidebar's "+" button
reaches `ConversationList` as a `groupAction` prop from `OrgLayout`, and the group details reach `ConversationHeader` as
`actions` from `ConversationPage` (both in `app/`). System rows are part of the timeline (they are timeline rows) and
live there. Q1 asks you to confirm this.

**Backend analogy.** Spring Modulith's allowed dependencies (backend TRD 6.2): a module talks to lower modules through
their public API, and an upward call becomes an event or a callback passed in by the application layer.

**Where.** Steps 2.2, 5.2, 8.1; TRD 6.1–6.2 in Step 0.1. **Docs.**
[no-restricted-imports (ESLint)](https://eslint.org/docs/latest/rules/no-restricted-imports)

### H14. Plural keys in i18next: `count` must be a number

**What it is.** i18next picks `groups.added_one` or `groups.added_other` from the `count` value, using
`Intl.PluralRules` for the language. It does that **only when `count` is a number**: with the string `"2"` it skips the
plural lookup and shows the key. Our notification store kept values as strings only; Step 0.2 allows numbers. In code
you write the base key (`t('groups.added', { count: 2 })`); the catalog has the suffixed keys.

**Backend analogy.** `MessageFormat` with a `{0,choice,…}` pattern: the argument must be a number, or the choice never
applies.

**Where.** Steps 0.2, 0.3, 6.1. **Docs.** [Plurals (i18next)](https://www.i18next.com/translation-function/plurals)

### H15. Asserting text order in a browser test: `innerText` and boxes

**What it is.** `element.innerText` returns the text in **logical** order (the DOM order), not the order on screen. It
proves that the template put the words in the right order (no concatenation mistakes, the right "and", the period at the
end). It cannot prove the *visual* order of right-to-left runs. For that the test reads the boxes:
`getBoundingClientRect().left` of the `<bdi>` of "احمد" must be smaller than that of "نسرین" in an English (`ltr`)
sentence. Without one isolate per name the two names would form one right-to-left run (H4) and the order would flip.
Playwright also checks `:dir(rtl)` on each name and `direction: ltr` on the sentence.

**Backend analogy.** Testing a serializer: compare the logical structure (the parsed result) and, separately, the
byte-level output when the wire format matters.

**Where.** Steps 1.3 (jsdom: logical order and isolates), 10.3 (Chromium: boxes). **Docs.**
[HTMLElement.innerText (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/innerText) ·
[getBoundingClientRect (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Element/getBoundingClientRect)

### H16. Finding elements by role in tests

**What it is.** Testing Library (`getByRole('combobox', { name: 'People' })`) and Playwright (`page.getByRole(…)`) find
elements the way a screen reader does: by ARIA role and accessible name. A test that finds the picker by role fails
when the picker loses its role, so the tests double as accessibility checks. A `<section>` with `aria-labelledby` has
the role `region` (the history warning, the sidebar sections). `fireEvent` in Vitest dispatches one synthetic event;
Playwright's `keyboard.press` and `click` drive a real browser with real focus, so the Esc and focus behavior of H10 is
proven only in the e2e test.

**Backend analogy.** Testing through the public API rather than through private fields: the test survives refactoring
and fails when the contract breaks.

**Where.** Steps 4.2, 5.1, 6.1, 8.1, 10.3. **Docs.** [ByRole (Testing Library)](https://testing-library.com/docs/queries/byrole/) ·
[Locators (Playwright)](https://playwright.dev/docs/locators)

---

## 4. Design

### 4.1 Modules, files and dependency direction

```mermaid
flowchart TB
    app["app/ (routes, exits, main.tsx)"] --> groups
    app --> realtime
    app --> composer
    groups["groups (F6): dialogs, picker, details, group API"] --> timeline
    realtime["realtime (F5)"] --> timeline
    composer["composer (F4)"] --> timeline
    timeline["timeline: + system rows, catch-up, name repair"] --> conversations
    conversations["conversations: + Groups section, previews"] --> members
    members["members: + names in sentences, PeopleList"] --> organizations
    groups --> conversations
    groups --> members
    realtime --> conversations
    shared["shared/api, shared/ui, shared/i18n"]:::s
    classDef s fill:#eef,stroke:#88a
```

`groups`, `composer` and `realtime` never import each other. `shared` imports no feature.

| Module | New files | Changed files |
| --- | --- | --- |
| `shared/api` | — | `models.ts` (`GroupMember`, `AddMembersResult`), `problem.ts` (5 codes), `query-keys.ts` (5 mutation keys), `people.ts` (`personOfGroupMember`) |
| `shared/lib`, `shared/ui`, `shared/i18n` | — | `notifications.ts` (number values), `Dialog.tsx` (Esc owned by a child), `en.json` |
| `members` | `ui/sentence-name.ts`, `ui/PeopleList.tsx` | `index.ts` |
| `timeline` | `model/system-message.ts`, `ui/SystemMessageRow.tsx` | `model/timeline-row{,s}.ts`, `ui/{MessageRow,Timeline,ConversationTimeline}.tsx`, `api/live.ts`, `index.ts` |
| `conversations` | — | `model/{preview,neighbour,conversation-list}.ts`, `ui/{ConversationList,ConversationListItem,ConversationHeader}.tsx` |
| `groups` (new) | `model/{group-rules,people-filter}.ts`, `api/{queries,mutations,after-change}.ts`, `ui/{PeoplePicker,CreateGroupDialog,NewGroupButton,AddPeopleDialog,RemoveFromGroupDialog,LeaveGroupDialog,RenameGroupDialog,GroupMembers,GroupDetails}.tsx`, `index.ts` | — |
| `realtime` | — | `api/{dispatch,create-realtime}.ts`, `index.ts` |
| `app` | — | `conversation-exit.ts` (group exit + context), `providers/AppProviders.tsx`, `routes/{ConversationPage,OrgLayout,ShellPreviewPage}.tsx`, `shell/use-conversation-keys.ts`, `main.tsx` |
| e2e | `support/{fake-groups,groups}.ts`, `groups/{groups,group-events}.spec.ts`; `e2e-integration/groups.spec.ts` | `support/{chat-data,fake-conversations,frames}.ts`, `conversations/{list,read}.spec.ts` |

### 4.2 Flows

**Create a group (GRP-01–GRP-04).**

```mermaid
sequenceDiagram
    participant U as Person
    participant D as CreateGroupDialog
    participant M as useCreateGroupMutation
    participant Q as Query cache
    participant B as Backend
    U->>D: name, people, "Create group"
    D->>D: normalize + check name (client rules); ≥ 1 person
    D->>D: attempt = nextAttempt(previous, body) — key once per click
    D->>M: mutate(attempt)
    M->>B: POST /groups, Idempotency-Key: K
    Note over M,B: network error or 5xx → retry with the SAME K (server replays)
    B-->>M: 201 summary
    M->>Q: writeConversation (list + detail + people)
    D->>U: navigate to /o/:orgId/c/:id (Q20)
    B-->>Q: (push) conversation.created, groupCreated message — deduplicated by id
```

**Add people with the warning (GRP-05, GRP-06, GRP-11).**

```mermaid
stateDiagram-v2
    [*] --> pick: dialog opens (content renders only while open)
    pick --> warn: Next (≥ 1 person)
    warn --> pick: Back
    warn --> sending: "Add and share history" (the ONLY place that sends)
    sending --> [*]: 200, alreadyMembers empty → notice "1 person was added."
    sending --> result: 200, someone was already in
    sending --> pick: 422 NOT_ACTIVE_MEMBERS / 403 REMOVED_BY_CREATOR → chips marked
    sending --> warn: other error → alert, same key on the next click
    result --> [*]: Done
```

After a 200 with `seq`, `afterGroupChange()` reads the summary over REST (member count, my read position), marks the
member list stale, and fills the open timeline up to `seq`, so "You added نسرین." shows even without the push.

**Leave (GRP-09, GRP-10) and its echo.**

```mermaid
sequenceDiagram
    participant D as LeaveGroupDialog
    participant B as Backend
    participant X as exitGroup (app)
    participant R as Dispatcher
    D->>B: POST /leave (never retried automatically)
    B-->>D: 204 (or 404 CONVERSATION_NOT_FOUND on a manual retry after a lost 204 → also "left")
    D->>X: onLeft → exitGroup(org, id, 'left')
    X->>X: name from the cache; navigate to /o/:orgId; remove the group's entries; "You left Release team."
    B-->>R: conversation.left (reason left) — my own echo
    R->>X: exitGroup(org, id, 'left')
    X->>X: nothing cached any more → no second notice
```

### 4.3 Events and the cache (TRD 7.8.6, F6 changes in bold)

| Event | Writers | Keys written | Requests |
| --- | --- | --- | --- |
| `conversation.created` (GROUP), `conversation.joined` | `refreshConversation` (F5) | list, detail, people | `GET /conversations/{id}` |
| `conversation.updated` | `refreshConversation` (F5) **+ invalidate the member list** | detail, list; **members marked stale** | `GET /conversations/{id}` when listed; **members only if the details are open** |
| `conversation.left` | `exitGroup(org, id, reason)` **with the reason** | removes detail, timeline, **members**, list item | none |
| SYSTEM `message.created` | `writeMessageCreated`, `applyLiveMessage` (F5) **+ invalidate members for membership types + `repairNames`** | list, detail, timeline; **people** | gap fill when on screen; **one history read (`limit=1`) when the message names someone the people entry does not know** |

### 4.4 Cache keys read and written

| Key | Read by | Written by |
| --- | --- | --- |
| `['org', o, 'conversations']` | sidebar (Groups and DMs), Alt keys | create (`writeConversation`), every summary read, events |
| `['org', o, 'conversation', id]` | header, details button, composer label | create, rename (the answer), `refreshConversation` after add and remove |
| `['org', o, 'conversation', id, 'timeline']` | timeline | catch-up after my change (`catchUpTimeline`), events |
| `['org', o, 'conversation', id, 'members']` (TRD 7.4) | details dialog, "already in the group" in the add picker | `groupMembersQuery`; invalidated after my changes and by events |
| `['org', o, 'members', { status: 'ACTIVE' }]` | the people picker | `membersQuery` (F3); invalidated after `NOT_ACTIVE_MEMBERS` |
| `['org', o, 'people']` | every name | member pages, group member pages, history pages (incl. the name repair) |

Mutation keys (Step 0.2): `['org', o, 'conversations', 'group']` (create); `['org', o, 'conversation', id, 'members',
'add' | 'remove']`; `['org', o, 'conversation', id, 'rename']`; `['org', o, 'groups', 'leave']`. The three keys with the
conversation at index 3 make a `404 CONVERSATION_NOT_FOUND` run the conversation exit (TRD 7.9). Leave's key does not,
on purpose (Q10).

### 4.5 Retry rules (TRD 7.3 rows added in Step 0.1)

| Request | Automatic retry | Notes |
| --- | --- | --- |
| `POST /groups`, `POST /{id}/members` | network, 408, 5xx, `409 IDEMPOTENCY_KEY_IN_USE` (≥ `Retry-After`), up to 3 | one key per action; never 429 automatically |
| `DELETE /{id}/members/{userId}` | network, 408, 5xx, up to 3 | `404 NOT_A_GROUP_MEMBER` means "already removed" |
| `POST /{id}/leave` | never | a manual retry that gets `404 CONVERSATION_NOT_FOUND` means "already left" |
| `PATCH /{id}` (rename) | network, 408, 5xx, up to 3 | the same name twice is a no-op |
| `GET /{id}/members` | the GET rule | — |

### 4.6 Errors and what the person sees

| Code | Where | UI |
| --- | --- | --- |
| `VALIDATION_FAILED` on `name` | create, rename | the field's message from `fields.groupName.*` (80, not the organization's 100) |
| `VALIDATION_FAILED` on `memberIds…`/`userIds…` | create, add | the picker's message from `fields.people.*` |
| `NOT_ACTIVE_MEMBERS` (422, indexed) | create, add | the picker's message; each refused person's chip says "No longer an active member"; the picker's source reloads |
| `REMOVED_BY_CREATOR` (403, indexed) | add | back to the list; the chip says "Only the group creator can add this person back" |
| `GROUP_FULL` | create, add | "This group has too many members. A group can have up to 100 members." (Q5) |
| `NOT_GROUP_CREATOR` | remove, rename | the dialog's alert; the summary and the members reload (the creator changed) |
| `NOT_A_GROUP_MEMBER` | remove | "احمد is no longer in the group." (info); the members reload |
| `CONVERSATION_NOT_FOUND` | add, remove, rename, members | the global conversation exit (TRD 7.9) |
| `CONVERSATION_NOT_FOUND` | leave | "You left Release team." (Q10) |
| `NOT_A_MEMBER`, `ORGANIZATION_NOT_FOUND` | all | the global organization exit (TRD 7.9) |
| `RATE_LIMITED`, `IDEMPOTENCY_KEY_IN_USE` after retries, network, 5xx | all | `errors.<CODE>` in the dialog's alert; the next click keeps the key |

### 4.7 UI and copy (FQ-10, Q2)

**Sidebar** (Q15, Q16, Q20): a "Groups" section above "Direct messages", each a labelled `section` (role `region`).
The Groups heading has a "+" button (accessible name "New group"). A group item shows the group's avatar letter, its name
(`dir="auto"`), a one-line preview and the unread badge. A SYSTEM preview names nobody: "Group created", "People were
added", "A person was removed", "A person left", "The group has a new creator", "The group name changed", else "The
group changed.". One "Show more" button under both sections (one cursor). Alt+↑/↓ follow the visual order.

**Conversation page** (Q13, Q14, Q23): the header `h1` is the group name (`dir="auto"`); next to it a button "3
members" (accessible name "Group details, 3 members") opens the details dialog. The timeline's label is "Messages in
Release team"; the composer works in groups ("Message to Release team").

**Details dialog** (GRP-15): title = the group name in a `<bdi>`; the members (avatar, name, "Group creator" badge,
"You"); for the creator a "Remove" button on every other active row; then "Add people" (everyone), "Change name"
(creator), "Leave group" (everyone, danger style), "Close".

**System messages** (GRP-12; templates in `en.json` → `system.*`; every name in its own `<bdi>`):

| Type | Sentence |
| --- | --- |
| `groupCreated` | "Sara created the group." / "You created the group." |
| `membersAdded` | "Mehmet added احمد." / "Sara added you and @ines." / "Sara added احمد, @ines, Olivia, and 2 other people." |
| `memberRemoved` | "Sara removed @ines from the group." |
| `memberLeft` | "Sara left the group." |
| `memberLeftOrganization` | "A removed member left the group because they are no longer in this organization." |
| `creatorChanged` | "Mehmet is now the group creator." / "You are now the group creator." |
| `groupRenamed` | "Sara changed the group name to تیم انتشار." |
| unknown | "The group changed." |

Names in sentences: the nickname, else `@username` (TRD 8.11); me → "You"/"you"; a former member → "A removed
member"/"a removed member" (never the old name); a deleted account → "A deleted user"; a person the cache does not know
yet → "Someone"/"someone" (Q3). Lists: up to four names, else three and "N other people".

**Other copy** (all in `en.json`, Step 0.3): the create dialog ("Create a group", "Group name", hint "1 to 80
characters. Any language and emoji are fine.", "People", hint "Choose 1 to 99 people from this organization.", the note
"Anyone in the group can add more people later. People who join can read all earlier messages."); the warning ("They
can read the whole history" / "احمد and @ines will be able to read all messages in this group, also the messages from
before they join." / buttons "Back", "Add and share history"); results ("Added: …", "Already in the group: …",
"Nobody new was added.", notice "1 person was added."); remove ("Remove احمد from the group?" / "They can no longer read
this group or send messages to it. Only the group creator can add them back."); leave ("Leave Release team?" / "You can
no longer read this group or send messages to it. A member can add you again." / creator: "You are the group creator.
When you leave, the member who has been in the group the longest becomes the group creator." / last member: "You are the
last member. When you leave, the group closes and nobody can open it again."); exit notices ("You left Release team.",
"You were removed from Release team.", "You are no longer in Release team.").

**People picker keys** (H1, H2):

| Key | With the list closed | With the list open |
| --- | --- | --- |
| ↓ / ↑ | open the list, first (last) option active | move the active option (disabled options are skipped) |
| Enter | submits the form (create) / goes to the warning (add) | choose or unchoose the active option; the box clears |
| Esc | clears the typed text, then the dialog's own Esc | closes the list only |
| Backspace (empty box) | removes the last chosen person | the same |
| Tab | leaves the box | closes the list, leaves the box |

### 4.8 TRD edits after your answers (Step 0.1)

With the recommended options, frontend TRD **0.7.0** changes: 1.3 (F6 status); 6.1 (`groups/` without "system messages";
system rows in `timeline/`); 6.2 (the chat chain with `groups → timeline`; `groupAction` and `actions` slots; Q1); 7.3
(the retry rows of 4.5; Q10); 7.4 (F6 mutation keys and why leave's key differs; the group members key's writers); 7.5
(the Groups section, name-free SYSTEM previews, my own SYSTEM change is read; Q12, Q15, Q16); 7.8.6 (the F6 rows of 4.3;
Q3, Q17, Q18); 7.9 (the group exit with a reason and its notices; Q18); 8.1 (no new route; the details dialog; Q13);
8.2 (the header button, the details dialog instead of the ≥ 1280 px panel; Q13, Q14); 8.4 (lists of names: one `<bdi>` per
name, `Intl.ListFormat`; Q2); 8.6 (the live region announces a SYSTEM sentence, not my own; Q19); 8.8 (the picker keys;
Esc owned by the innermost control; H10); 8.10 (number values for `count`); 8.11 (names inside sentences: "You",
"someone", "a removed member"; Q2, Q3); 11 (BC-15; Q7); 12.2 (FQ-10 answered by Q2). `AGENTS.md`: the chat chain with
`groups`, and the rule "every name in its own `<bdi>`". The guide: the F6 decisions and the agent prompt link.

### 4.9 Security and privacy

- Group names and nicknames are user content: rendered as text by React (`<Trans>` values are escaped by React), never
  as HTML; no new HTML sink. They are never logged: the dispatcher still logs only an event `type`, and `reportError`
  only names and codes.
- No new storage key, no new origin, no new dependency. Notices hold a group name in memory only and are cleared at
  sign-out (F1).
- The people picker requests `status=ACTIVE`, which every role may (backend TRD 9.2); it shows only names, never email
  addresses.
- A former member's name is never shown (the API returns null names; the UI says "a removed member").

---

## 5. PR order

Each PR is one branch (`mf6/pr<NN>`), about 400 changed lines or fewer (test data excluded), and ends with `npm run
verify` green and a report in section 9. PR 10 is mostly test code and larger; split it into two branches if you
review it in pieces (10.1–10.2, then 10.3). After PR 03, PRs 04–05 and PR 09 can run in parallel.

| PR | Title | Main files | Est. lines | Depends on |
| --- | --- | --- | --- | --- |
| 00 | Answers, shared group types, the catalog | docs; `shared/api/{models,problem,query-keys,people}.ts`, `shared/lib/notifications.ts`, `en.json` | 190 + docs | — |
| 01 | Names in sentences and system rows | `members/ui/{sentence-name.ts,PeopleList.tsx}`; `timeline/model/system-message.ts`, `timeline/ui/{SystemMessageRow,MessageRow,Timeline,ConversationTimeline}.tsx`, row model (+ tests) | 430 | 00 |
| 02 | The sidebar's Groups section | `conversations/model/{preview,neighbour,conversation-list}.ts`, `conversations/ui/{ConversationList,ConversationListItem,ConversationHeader}.tsx`, `app/shell/use-conversation-keys.ts`, two e2e specs (+ tests) | 330 | 00 |
| 03 | Group rules and the group API | `groups/model/*`, `groups/api/*`, `timeline/api/live.ts` (+ tests) | 520 | 01 |
| 04 | The people picker | `shared/ui/Dialog.tsx`, `groups/ui/PeoplePicker.tsx` (+ tests) | 520 | 03 |
| 05 | Create a group | `groups/ui/{CreateGroupDialog,NewGroupButton}.tsx`, `groups/index.ts`, `app/routes/OrgLayout.tsx` (+ test) | 330 | 02, 04 |
| 06 | Add people with the history warning | `groups/ui/AddPeopleDialog.tsx` (+ test) | 370 | 04 |
| 07 | Remove, leave, rename and the group exit | `groups/ui/{RemoveFromGroupDialog,LeaveGroupDialog,RenameGroupDialog}.tsx`, `app/conversation-exit.ts`, `AppProviders.tsx`, `main.tsx` (+ tests) | 390 | 03 |
| 08 | The group header and details | `groups/ui/{GroupMembers,GroupDetails}.tsx`, `groups/index.ts`, `app/routes/ConversationPage.tsx` (+ test) | 430 | 05, 06, 07 |
| 09 | Group events | `realtime/api/{dispatch,create-realtime}.ts`, `realtime/index.ts`, `main.tsx` (+ tests) | 120 | 03, 07 |
| 10 | e2e fakes and group specs | `e2e/support/{fake-groups,groups,chat-data,fake-conversations,frames}.ts`, `e2e/groups/*.spec.ts` | 1,100 (tests) | 08, 09 |
| 11 | Integration and milestone close | `e2e-integration/groups.spec.ts`, README, guide, TRD 1.3, this plan | 160 | 10 |

### 5.1 Work packages for one agent

An agent that implements the whole milestone loads less context when it groups work by the files it touches. The agent
prompt [`prompts/milestone_f6.md`](prompts/milestone_f6.md) runs **unattended** in these six work packages on the branch
`mf6/agent`, one commit each; it decides where the documents do not fit and logs each decision with its effects
([section 9](#9-reports)). Every plan step belongs to exactly one package.

| WP | Title | Plan steps | Ends with |
| --- | --- | --- | --- |
| 1 | Foundations: answers, shared pieces, names and system rows | 0.1, 0.2, 0.3, 1.1, 1.2, 1.3 | `npm run verify` |
| 2 | Sidebar, group rules and the group API | 2.1, 2.2, 2.3, 3.1, 3.2, 3.3 | `npm run verify` |
| 3 | The people picker and creating groups | 4.1, 4.2, 5.1, 5.2 | `npm run verify` |
| 4 | Add, remove, leave, rename, details, group events | 6.1, 7.1, 7.2, 8.1, 9.1 | `npm run verify` |
| 5 | e2e fakes and group specs | 10.1, 10.2, 10.3 | `npm run verify` |
| 6 | Integration test and milestone close | 11.1, 11.2 | `npm run verify`, `npm run test:integration` |

The Playwright specs were type-checked but not run during planning (no Chromium on the planning machine). WP2 is the
first package whose change older specs can see (the group shows in the sidebar); WP5 is where the group specs meet a
browser for the first time: fix wait conditions and selectors as the specs need, keep every assertion of section 7, and
log anything that changes what a test checks.

---

## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR (or work package, 5.1) ends with `npm run verify` green and a
report in section 9. The code implements the **recommended option** of every question in section 8; a step names the
question where an answer shapes the code. Diffs are against `main` (`559b2e1`). New files are shown in full; their
first line is a comment with the path only where the file itself has one.

**How to run the app against the local backend** (used in many "How to check it yourself" parts): in `../lalo-backend`
run `make up`, `make run`, then `make seed` in a second terminal; here run `npm run dev` and open
<http://127.0.0.1:3000>. Sign in as `sara@acme.test` in one Chrome profile, `mehmet@acme.test` in a second profile and
`ines@acme.test` in an incognito window (password `Local-dev-pass-1`). Open the React Query Devtools with the flower
button at the bottom left (development builds only) to see the keys of 4.4. To read an element's accessibility, select
it in DevTools › Elements and open the **Accessibility** pane (role, name, `aria-*` state). To check a direction, select
the element and type `$0.matches(':dir(rtl)')` in the Console.

### PR 00 — Answers, shared group types, the catalog (`mf6/pr00`)

#### Step 0.1 — Record your answers in the TRD

**Why.** The TRD wins over the plan (AGENTS.md). Your answers to section 8 change TRD sections (4.8 lists them for the
recommended options). Writing them down before code depends on them keeps the TRD, the plan and the code in step, as in
F4 and F5 Step 0.1.

**Concepts.** None new.

**Files.** `docs/TRD.md` (version **0.7.0** and date), `docs/TRD-changelog.md` (a 0.7.0 entry), `AGENTS.md`,
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (the F6 "Decisions" paragraph stays empty until 11.2; FQ-10 in
"Open questions to settle" is answered by Q2), this plan (an **Answer** and an **Applied** line under each question).

**Key code.** No code. Checklist:

- For each question: the answer under it, and an `Applied:` line naming the TRD sections and plan steps it shaped.
- The TRD sections of 4.8 say what the answers say. A non-recommended answer: change the step code named in the
  question's **Effect** line before you implement that step.
- TRD 11: add **BC-15** (Q7): "OpenAPI: reference `ValidationProblem` (with `errors`) for `422 NOT_ACTIVE_MEMBERS` on
  create and add, and add a `ValidationProblem` body schema to `403 REMOVED_BY_CREATOR` on add | Backend contract | F6 |
  Indexed errors are part of backend TRD 9.4 but not of the response schemas."
- TRD 12.2: FQ-10 → "Answered in the F6 plan, Q2 (copy in TRD 8.4 and `en.json`)".
- `AGENTS.md`, "Folder structure and module boundaries": the chat chain becomes `groups → timeline → conversations →
  members → organizations` next to `composer`/`realtime → timeline → …`; "`groups`, `composer` and `realtime` never
  import each other". In "UI rules", Direction: "Every name inside a UI sentence gets its own `<bdi>`; a list of names
  uses `PeopleList` (one `<bdi>` per name)."
- TRD 1.3: the 14–15 row says "F6 in progress".

**Tests.** None (documents).

**How to check it yourself.** `git diff -- docs AGENTS.md` shows only the answers. Search the TRD for "F6 Q": every hit
names a question whose answer is recorded here.

**Common mistakes.** Writing the TRD to match the code later (write it now); committing `docs/plans/prompts/` (it is
git-ignored on purpose).

**Review checklist.** Version, date and changelog entry; every `Applied` line names real sections.

#### Step 0.2 — Group types, error codes, mutation keys and number values in notices

**Why.** The generated types mark every field optional (FQ-03), so the app keeps strict models by hand (TRD 7.3). F6
needs two more: a group member row and the add result. The UI decides by error **code**, so the five group codes join
`ErrorCodes`. Group writes need mutation keys whose shape lets the global exits find the conversation (TRD 7.9). A
notice "2 people were added." needs a number `count` (H14).

**Concepts.** H14. TRD 7.3 (strict models), TRD 7.4 (key factory), F4 Q17 (the conversation exit reads index 3).

**Files.** `src/shared/api/{models,problem,query-keys,people}.ts`, `src/shared/api/query-keys.test.ts`,
`src/shared/lib/notifications.ts`.

**Key code.**

```diff
diff --git a/src/shared/api/models.ts b/src/shared/api/models.ts
--- a/src/shared/api/models.ts
+++ b/src/shared/api/models.ts
@@ -44,6 +44,10 @@ export interface MessagePage {
   readonly hasMore: boolean;
   readonly people: readonly Person[];
 }
+/** F6: one row of GET …/conversations/{id}/members (backend TRD 9.2). REMOVED = an organization exit not cleaned up yet. */
+export type GroupMember = Strict<Schemas['GroupMemberResponse']>;
+/** F6: POST …/conversations/{id}/members. `seq` is null when nobody was added (backend TRD 8.6). */
+export type AddMembersResult = Strict<Schemas['AddMembersResponse']>;
 export type Invitation = Strict<Schemas['InvitationResponse']>;
 export type InvitationPreview = Strict<Schemas['InvitationPreviewResponse']>;
 export type RealtimeTicket = Strict<Schemas['RealtimeTicket']>;
diff --git a/src/shared/api/people.ts b/src/shared/api/people.ts
--- a/src/shared/api/people.ts
+++ b/src/shared/api/people.ts
@@ -1,5 +1,5 @@
 import { queryOptions, type QueryClient } from '@tanstack/react-query';
-import type { Member } from './models';
+import type { GroupMember, Member } from './models';
 import { queryKeys } from './query-keys';
 
 /** How a person appears inside one organization (TRD 8.11). Never profile names. */
@@ -73,3 +73,13 @@ export function personOfMember(member: Member): PersonName {
     member.details === undefined || member.details.status === 'ACTIVE' ? 'ACTIVE' : 'REMOVED';
   return { userId: member.userId, username: member.username, nickname: member.nickname, status };
 }
+
+/** F6: a group member row as a person (backend TRD 9.2: REMOVED with null names for a pending organization exit). */
+export function personOfGroupMember(member: GroupMember): PersonName {
+  return {
+    userId: member.userId,
+    username: member.username,
+    nickname: member.nickname,
+    status: member.status,
+  };
+}
diff --git a/src/shared/api/problem.ts b/src/shared/api/problem.ts
--- a/src/shared/api/problem.ts
+++ b/src/shared/api/problem.ts
@@ -62,6 +62,12 @@ export const ErrorCodes = {
   INVITATION_EMAIL_MISMATCH: 'INVITATION_EMAIL_MISMATCH',
   MEMBER_LIMIT_REACHED: 'MEMBER_LIMIT_REACHED',
   REALTIME_UNAVAILABLE: 'REALTIME_UNAVAILABLE',
+  /** F6: group errors (backend TRD 9.5, milestone 14). */
+  NOT_A_GROUP: 'NOT_A_GROUP',
+  NOT_GROUP_CREATOR: 'NOT_GROUP_CREATOR',
+  NOT_A_GROUP_MEMBER: 'NOT_A_GROUP_MEMBER',
+  REMOVED_BY_CREATOR: 'REMOVED_BY_CREATOR',
+  GROUP_FULL: 'GROUP_FULL',
   IDEMPOTENCY_KEY_IN_USE: 'IDEMPOTENCY_KEY_IN_USE',
   INTERNAL_ERROR: 'INTERNAL_ERROR',
 } as const;
diff --git a/src/shared/api/query-keys.ts b/src/shared/api/query-keys.ts
--- a/src/shared/api/query-keys.ts
+++ b/src/shared/api/query-keys.ts
@@ -44,6 +44,16 @@ export const mutationKeys = {
   deleteMessage: (orgId: string, id: string) =>
     ['org', orgId, 'conversation', id, 'delete'] as const,
   markRead: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'read'] as const,
+  // F6 (TRD 7.4). Group writes on an existing group keep the conversation ID at index 3, so a 404
+  // CONVERSATION_NOT_FOUND runs the conversation exit (TRD 7.9). Leave does not: its own onError turns that 404
+  // into "you left" (a retry after a lost 204, Q10).
+  createGroup: (orgId: string) => ['org', orgId, 'conversations', 'group'] as const,
+  addToGroup: (orgId: string, id: string) =>
+    ['org', orgId, 'conversation', id, 'members', 'add'] as const,
+  removeFromGroup: (orgId: string, id: string) =>
+    ['org', orgId, 'conversation', id, 'members', 'remove'] as const,
+  renameGroup: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'rename'] as const,
+  leaveGroup: (orgId: string) => ['org', orgId, 'groups', 'leave'] as const,
 
   updateOwnNames: (orgId: string) => ['org', orgId, 'names', 'update'] as const,
   changeRole: (orgId: string) => ['org', orgId, 'role', 'update'] as const,
diff --git a/src/shared/lib/notifications.ts b/src/shared/lib/notifications.ts
--- a/src/shared/lib/notifications.ts
+++ b/src/shared/lib/notifications.ts
@@ -10,7 +10,8 @@ export type NoticeKind = 'info' | 'success' | 'error';
 export interface NoticeInput {
   readonly kind: NoticeKind;
   readonly key: ParseKeys;
-  readonly values?: Readonly<Record<string, string>>;
+  /** F6: numbers too, so `count` picks the plural form (i18next ignores a string count). */
+  readonly values?: Readonly<Record<string, string | number>>;
 }
 export interface Notice extends NoticeInput {
   readonly id: number;
```

**Tests.**

```diff
diff --git a/src/shared/api/query-keys.test.ts b/src/shared/api/query-keys.test.ts
--- a/src/shared/api/query-keys.test.ts
+++ b/src/shared/api/query-keys.test.ts
@@ -88,3 +88,13 @@ it('TRD 7.9: every chat mutation carries its owner and conversation', () => {
   expect(isTimelineKey(keys.timeline('a', 'c'))).toBe(true);
   expect(conversationOfKey(keys.conversations('a'))).toBeNull();
 });
+
+it('TRD 7.9 (F6): group writes on a group carry its ID at index 3; create and leave do not', () => {
+  const target = { orgId: 'a', conversationId: 'g' };
+  expect(conversationOfKey(mutationKeys.addToGroup('a', 'g'))).toEqual(target);
+  expect(conversationOfKey(mutationKeys.removeFromGroup('a', 'g'))).toEqual(target);
+  expect(conversationOfKey(mutationKeys.renameGroup('a', 'g'))).toEqual(target);
+  expect(conversationOfKey(mutationKeys.createGroup('a'))).toBeNull();
+  expect(conversationOfKey(mutationKeys.leaveGroup('a'))).toBeNull(); // Q10: its own 404 means "you left"
+  expect(orgIdOfKey(mutationKeys.leaveGroup('a'))).toBe('a'); // access loss still applies
+});
```

- `TRD 7.9 (F6): group writes on a group carry its ID at index 3; create and leave do not` — add, remove and rename
  resolve to the conversation; create and leave do not; leave still names the organization (access loss applies).

**How to check it yourself.** `npx vitest run src/shared/api`. In your editor hover `GroupMember`: every field is
required except none (the backend always sends them).

**Common mistakes.** Putting leave under the conversation prefix: a manual retry after a lost 204 would then show "We
could not find this conversation." (Q10). Making `values` accept anything: keep `string | number`.

**Review checklist.** Keys start with `['org', orgId]`; no `as` cast added; `ErrorCodes` values equal their names.

#### Step 0.3 — The English catalog for F6

**Why.** Every UI string lives in `en.json` (TRD 8.10), in simple English. The texts are the proposals of 4.7 (FQ-10,
Q2). Group names get their own field messages: the organization's `fields.name.SIZE` says 100 characters, a group name
allows 80.

**Concepts.** H3 (tags in templates), H14 (`_one`/`_other`).

**Files.** `src/shared/i18n/locales/en.json`.

**Key code.**

```diff
diff --git a/src/shared/i18n/locales/en.json b/src/shared/i18n/locales/en.json
--- a/src/shared/i18n/locales/en.json
+++ b/src/shared/i18n/locales/en.json
@@ -101,7 +101,20 @@
     "deleteBody": "Everyone in this conversation will see “This message was deleted.” You cannot undo this.",
     "loadFailed": "We could not load more messages.",
     "systemChange": "The group changed.",
-    "newMessageFrom": "New message from <name>{{name}}</name>"
+    "newMessageFrom": "New message from <name>{{name}}</name>",
+    "groupLabel": "Messages in {{name}}"
+  },
+  "system": {
+    "groupCreated": "<actor>{{actor}}</actor> created the group.",
+    "membersAdded": "<actor>{{actor}}</actor> added <people></people>.",
+    "memberRemoved": "<actor>{{actor}}</actor> removed <person>{{person}}</person> from the group.",
+    "memberLeft": "<person>{{person}}</person> left the group.",
+    "memberLeftOrganization": "<person>{{person}}</person> left the group because they are no longer in this organization.",
+    "memberLeftOrganizationYou": "You left the group because you are no longer in this organization.",
+    "creatorChanged": "<person>{{person}}</person> is now the group creator.",
+    "creatorChangedYou": "You are now the group creator.",
+    "groupRenamed": "<actor>{{actor}}</actor> changed the group name to <name>{{name}}</name>.",
+    "unknown": "The group changed."
   },
   "composer": {
     "label": "Message to {{name}}",
@@ -210,6 +223,20 @@
       "PATTERN": "Write the nickname on one line.",
       "VISIBLE": "Use at least 2 visible characters, or leave it empty."
     },
+    "groupName": {
+      "NOT_BLANK": "Enter a group name.",
+      "SIZE": "Use at most 80 characters.",
+      "PATTERN": "Write the name on one line."
+    },
+    "people": {
+      "NOT_NULL": "Choose at least 1 person.",
+      "SIZE": "Choose at least 1 person.",
+      "DUPLICATE": "Choose each person only once.",
+      "SELF": "Choose other people. You are in the group already.",
+      "INVALID_FORMAT": "Choose people from the list.",
+      "NOT_ACTIVE_MEMBERS": "Some people are no longer active members. Remove them and try again.",
+      "REMOVED_BY_CREATOR": "Only the group creator can add some of these people back. Remove them and try again."
+    },
     "emails": {
       "NOT_BLANK": "Enter at least one email address.",
       "SIZE": "Invite at most 50 people at a time.",
@@ -266,7 +293,20 @@
     "useDeviceTimeZone": "Use this device's time zone",
     "saved": "Profile saved."
   },
-  "people": { "deletedUser": "Deleted user", "removedMember": "Removed member" },
+  "people": {
+    "deletedUser": "Deleted user",
+    "removedMember": "Removed member",
+    "you": "You",
+    "youLower": "you",
+    "someone": "Someone",
+    "someoneLower": "someone",
+    "aRemovedMember": "A removed member",
+    "aRemovedMemberLower": "a removed member",
+    "aDeletedUser": "A deleted user",
+    "aDeletedUserLower": "a deleted user",
+    "others_one": "1 other person",
+    "others_other": "{{count}} other people"
+  },
   "names": {
     "open": "Your names",
     "title": "Your names in <name>{{org}}</name>",
@@ -363,7 +403,90 @@
     "edited": "(edited)",
     "noMessages": "No messages yet",
     "badgeMore": "99+",
-    "left": "You are no longer in this conversation."
+    "left": "You are no longer in this conversation.",
+    "groupsTitle": "Groups",
+    "groupsEmpty": "No groups yet.",
+    "leftGroup": "You left <name>{{name}}</name>.",
+    "removedFromGroup": "You were removed from <name>{{name}}</name>.",
+    "noLongerInGroup": "You are no longer in <name>{{name}}</name>.",
+    "systemPreview": {
+      "groupCreated": "Group created",
+      "membersAdded": "People were added",
+      "memberRemoved": "A person was removed",
+      "memberLeft": "A person left",
+      "creatorChanged": "The group has a new creator",
+      "groupRenamed": "The group name changed",
+      "unknown": "The group changed."
+    }
+  },
+  "groups": {
+    "new": "New group",
+    "createTitle": "Create a group",
+    "name": "Group name",
+    "nameHint": "1 to 80 characters. Any language and emoji are fine.",
+    "people": "People",
+    "peopleHint": "Choose 1 to {{max}} people from this organization.",
+    "historyNote": "Anyone in the group can add more people later. People who join can read all earlier messages.",
+    "create": "Create group",
+    "creating": "Creating…",
+    "full": "This group has too many members. A group can have up to {{max}} members.",
+    "personNotActive": "No longer an active member",
+    "personRemovedByCreator": "Only the group creator can add this person back",
+    "details_one": "Group details, 1 member",
+    "details_other": "Group details, {{count}} members",
+    "memberCount_one": "1 member",
+    "memberCount_other": "{{count}} members",
+    "membersTitle": "Members",
+    "creator": "Group creator",
+    "you": "You",
+    "showMore": "Show more",
+    "loadingMembers": "Loading members…",
+    "close": "Close",
+    "add": "Add people",
+    "addTitle": "Add people to <name>{{name}}</name>",
+    "addHint": "Choose 1 to {{max}} people.",
+    "next": "Next",
+    "back": "Back",
+    "warningTitle": "They can read the whole history",
+    "warningBody": "<people></people> will be able to read all messages in this group, also the messages from before they join.",
+    "addConfirm": "Add and share history",
+    "adding": "Adding…",
+    "added_one": "1 person was added.",
+    "added_other": "{{count}} people were added.",
+    "addedList": "Added: <people></people>.",
+    "alreadyList": "Already in the group: <people></people>.",
+    "addedNone": "Nobody new was added.",
+    "done": "Done",
+    "inGroup": "In the group",
+    "rename": "Change name",
+    "renameTitle": "Change the group name",
+    "save": "Save",
+    "saving": "Saving…",
+    "renamed": "The group name was changed.",
+    "removeOf": "Remove {{name}} from the group",
+    "remove": "Remove",
+    "removeTitle": "Remove <name>{{name}}</name> from the group?",
+    "removeBody": "They can no longer read this group or send messages to it. Only the group creator can add them back.",
+    "removing": "Removing…",
+    "removed": "<name>{{name}}</name> was removed from the group.",
+    "alreadyRemoved": "<name>{{name}}</name> is no longer in the group.",
+    "leave": "Leave group",
+    "leaveTitle": "Leave <name>{{name}}</name>?",
+    "leaveBody": "You can no longer read this group or send messages to it. A member can add you again.",
+    "leaveCreator": "You are the group creator. When you leave, the member who has been in the group the longest becomes the group creator.",
+    "leaveLast": "You are the last member. When you leave, the group closes and nobody can open it again.",
+    "leaving": "Leaving…",
+    "picker": {
+      "options": "People in this organization",
+      "selected": "Selected people",
+      "removeChip": "Remove {{name}}",
+      "selectedCount_one": "1 person selected.",
+      "selectedCount_other": "{{count}} people selected.",
+      "noMatches": "Nobody matches.",
+      "loading": "Loading people…",
+      "loadMore": "Load more people",
+      "max": "You can choose at most {{max}} people."
+    }
   },
   "realtime": {
     "connecting": "Connecting to live updates…",
```

**Tests.** The existing `locales.test.ts` checks that no string is empty and that every `{{variable}}` has a simple
name. Typed keys make a wrong key a compile error from Step 1.3 on.

**How to check it yourself.** `npx vitest run src/shared/i18n`. Read the `system` and `groups` blocks aloud: short
sentences, one idea each (NFR-15).

**Common mistakes.** Writing a name into a template without a tag (`"{{actor}} added …"`): then nobody can wrap it in a
`<bdi>`. Using `<people/>` (self-closing) — keep `<people></people>`, which is what the tests prove works.

**Review checklist.** Every new key is used; every name sits inside a tag; `max` values are not hard-coded into the
text ("{{max}}").

### PR 01 — Names in sentences and system rows (`mf6/pr01`)

#### Step 1.1 — Names inside a sentence, and lists of names

**Why.** A system sentence names people in three roles: the person who did it ("Sara added …"), the person it
happened to ("… removed @ines") and a list ("… added احمد and نسرین."). Each name must be the newest label (TRD 8.11),
each in its own isolate (H4, H5), "You" for the signed-in person, and never "Removed member" for someone the cache simply
does not know yet (Q3). These helpers live in `members`, which owns names, so the timeline and the group dialogs share
them.

**Concepts.** H4, H5, H6. TRD 8.11 (`memberLabel`, the people entry).

**Files.** `src/features/members/ui/sentence-name.ts` (new), `src/features/members/ui/PeopleList.tsx` (new),
`src/features/members/index.ts`.

**Key code.**

```ts
// src/features/members/ui/sentence-name.ts
import { useTranslation } from 'react-i18next';
import { memberLabel } from '../model/member-label';
import { usePerson } from './use-person';

/**
 * A person inside an English UI sentence (TRD 8.4, 8.11, F6 Q2): the text for a <Trans> value and the direction of
 * the <bdi> around it. Nickname → its own direction (auto); @username → ltr; the signed-in person → "You"/"you";
 * a person the cache does not know yet → "Someone"; a former member → "A removed member" (never their old name).
 * `start` picks the capital form for the first word of a sentence.
 */
export interface SentenceName {
  readonly text: string;
  readonly dir: 'auto' | 'ltr' | undefined;
}

export function useSentenceName(
  orgId: string,
  meId: string,
  userId: string | null,
  start: boolean,
): SentenceName {
  const { t } = useTranslation();
  const person = usePerson(orgId, userId ?? ''); // always called: the rules of hooks
  if (userId?.toLowerCase() === meId.toLowerCase())
    return { text: t(start ? 'people.you' : 'people.youLower'), dir: undefined };
  if (userId === null || person === undefined)
    return { text: t(start ? 'people.someone' : 'people.someoneLower'), dir: undefined };
  const label = memberLabel(person);
  switch (label.kind) {
    case 'nickname':
      return { text: label.text, dir: 'auto' };
    case 'username':
      return { text: `@${label.text}`, dir: 'ltr' };
    case 'deleted':
      return {
        text: t(start ? 'people.aDeletedUser' : 'people.aDeletedUserLower'),
        dir: undefined,
      };
    case 'removed':
      return {
        text: t(start ? 'people.aRemovedMember' : 'people.aRemovedMemberLower'),
        dir: undefined,
      };
  }
}
```

```tsx
// src/features/members/ui/PeopleList.tsx
import { Fragment, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useSentenceName } from './sentence-name';

/** Show every name up to 4; from 5 on, three names and "N other people" (Q2). */
export const MAX_LISTED_NAMES = 3;
const LIST = new Intl.ListFormat('en', { type: 'conjunction', style: 'long' });

/**
 * "احمد, @ines, and you": every name in its OWN <bdi>, so two right-to-left names never swap places (G3). The
 * separators come from Intl.ListFormat (English, TRD 7.11), never from string concatenation (TRD 8.4).
 * <Trans> passes this element for a `<people></people>` tag; it ignores `children` on purpose.
 */
export function PeopleList({
  orgId,
  meId,
  ids,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly ids: readonly string[];
}) {
  const { t } = useTranslation();
  const shown = ids.length <= MAX_LISTED_NAMES + 1 ? ids : ids.slice(0, MAX_LISTED_NAMES);
  const rest = ids.length - shown.length;
  const items: ReactElement[] = shown.map((id) => (
    <ListedName key={id} orgId={orgId} meId={meId} userId={id} />
  ));
  if (rest > 0) items.push(<Fragment key="rest">{t('people.others', { count: rest })}</Fragment>);
  // Placeholders "0", "1", … go through the formatter; each "element" part is replaced by its React element.
  const parts = LIST.formatToParts(items.map((_, index) => String(index)));
  return (
    <>
      {parts.map((part, index) =>
        part.type === 'element' ? (
          items[Number(part.value)]
        ) : (
          <Fragment key={`literal-${String(index)}`}>{part.value}</Fragment>
        ),
      )}
    </>
  );
}

function ListedName({
  orgId,
  meId,
  userId,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly userId: string;
}) {
  const name = useSentenceName(orgId, meId, userId, false);
  return <bdi dir={name.dir}>{name.text}</bdi>;
}
```

```diff
diff --git a/src/features/members/index.ts b/src/features/members/index.ts
--- a/src/features/members/index.ts
+++ b/src/features/members/index.ts
@@ -1,9 +1,14 @@
 export { MemberName } from './ui/MemberName';
 export { usePerson, useLabelString } from './ui/use-person';
-export { memberLabel, labelText, initialSource } from './model/member-label';
+export { memberLabel, labelText, initialSource, hasVisibleNickname } from './model/member-label';
 
 export { OwnNamesDialog } from './ui/OwnNamesDialog';
 
 export { MemberList } from './ui/MemberList';
 
 export { LeaveOrganizationSection } from './ui/LeaveOrganizationSection';
+
+// F6: names inside sentences (system messages, group dialogs) and the active-member pages for the people picker
+export { useSentenceName, type SentenceName } from './ui/sentence-name';
+export { PeopleList, MAX_LISTED_NAMES } from './ui/PeopleList';
+export { membersQuery, type MemberFilter } from './api/queries';
```

**Tests.** Through the system row in Step 1.3 (`SystemMessageRow.test.tsx`): the "someone" case, "You", one `<bdi>` per
name, `dir="ltr"` for `@username`, the "N other people" rule.

**How to check it yourself.** After Step 1.3: open a group with history (seeded "Release team" after PR 02, or
`/dev/preview`), select a name in a system row and check `$0.tagName` (`BDI`) and `$0.dir`.

**Common mistakes.** One `<bdi>` around the whole list (two Persian names swap places, H4). Calling `usePerson` only
when the ID is not null (the rules of hooks: always call it, with `''` for "nobody"). Returning "Removed member" for an
unknown person.

**Review checklist.** No string concatenation of names; `start` decides only the capital letter; `PeopleList` ignores
`children` on purpose (comment says so).

#### Step 1.2 — What a SYSTEM message says (pure)

**Why.** The mapping from `system.type` to a sentence has edge cases: a known type without the people it needs, an
unknown type (clients must accept new values), me as the subject ("You are now the group creator."). As a pure function
it gets a unit test per type. The same module answers three more questions for later steps: is this my own change
(Step 1.3, Q19), which people does a message name (Step 3.2, Q3), and does it change the member list (Step 9.1).

**Concepts.** E1 (pure model files, F4). Backend TRD 7.2 table (2.2).

**Files.** `src/features/timeline/model/system-message.ts` (new) and its test.

**Key code.**

```ts
// src/features/timeline/model/system-message.ts
import type { Message, SystemEvent } from '@/shared/api';

/**
 * F6 (GRP-12, backend TRD 7.2 and 9.3): what a SYSTEM message says, as data. The row turns it into an English
 * sentence with <Trans> (ui/SystemMessageRow.tsx). Pure, so every type and edge case has a unit test.
 *
 * - `key` is the catalog key under `system.*` (en.json).
 * - `actorId` is the first name of the sentence (the person who did it), `personId` the person it happened to,
 *   `peopleIds` a list of people (membersAdded), `name` the new group name (groupRenamed).
 * - An unknown type, or a known type without the people it needs, becomes the generic row (Clients must accept new
 *   values, backend TRD 9.3).
 */
export type SystemKey =
  | 'groupCreated'
  | 'membersAdded'
  | 'memberRemoved'
  | 'memberLeft'
  | 'memberLeftOrganization'
  | 'memberLeftOrganizationYou'
  | 'creatorChanged'
  | 'creatorChangedYou'
  | 'groupRenamed'
  | 'unknown';

export interface SystemSentence {
  readonly key: SystemKey;
  readonly actorId: string | null;
  readonly personId: string | null;
  readonly peopleIds: readonly string[];
  readonly name: string | null;
}

const UNKNOWN: SystemSentence = {
  key: 'unknown',
  actorId: null,
  personId: null,
  peopleIds: [],
  name: null,
};
const sentence = (key: SystemKey, parts: Partial<SystemSentence> = {}): SystemSentence => ({
  ...UNKNOWN,
  key,
  ...parts,
});
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase(); // TRD 7.10

export function systemSentence(event: SystemEvent, meId: string): SystemSentence {
  const { actorId } = event;
  const subject = event.userIds[0] ?? null;
  switch (event.type) {
    case 'groupCreated':
      return sentence('groupCreated', { actorId });
    case 'membersAdded':
      return event.userIds.length === 0
        ? UNKNOWN
        : sentence('membersAdded', { actorId, peopleIds: event.userIds });
    case 'memberRemoved':
      return subject === null ? UNKNOWN : sentence('memberRemoved', { actorId, personId: subject });
    case 'memberLeft': {
      const person = subject ?? actorId; // the departing person is actor and subject (backend TRD 7.2)
      return person === null ? UNKNOWN : sentence('memberLeft', { personId: person });
    }
    case 'memberLeftOrganization':
      if (subject === null) return UNKNOWN;
      return same(subject, meId)
        ? sentence('memberLeftOrganizationYou')
        : sentence('memberLeftOrganization', { personId: subject });
    case 'creatorChanged':
      if (subject === null) return UNKNOWN;
      return same(subject, meId)
        ? sentence('creatorChangedYou')
        : sentence('creatorChanged', { personId: subject });
    case 'groupRenamed':
      return event.name === null
        ? UNKNOWN
        : sentence('groupRenamed', { actorId, name: event.name });
    default:
      return UNKNOWN;
  }
}

/** True when the signed-in person did it: the live region stays quiet for my own changes (Q19). */
export function isMySystemChange(event: SystemEvent, meId: string): boolean {
  return event.actorId !== null && same(event.actorId, meId);
}

/** Every person a message names: its sender, or the actor and the subjects of a SYSTEM message (backend TRD 9.2). */
export function personIdsOf(message: Pick<Message, 'senderId' | 'system'>): readonly string[] {
  const ids = [
    message.senderId,
    message.system?.actorId ?? null,
    ...(message.system?.userIds ?? []),
  ];
  return [...new Set(ids.filter((id): id is string => id !== null).map((id) => id.toLowerCase()))];
}

/** A new or departed member changes the member list; a rename does not (TRD 7.4, F6 Step 8.1). */
const MEMBERSHIP_TYPES = new Set([
  'groupCreated',
  'membersAdded',
  'memberRemoved',
  'memberLeft',
  'memberLeftOrganization',
  'creatorChanged',
]);
export function changesMembers(event: SystemEvent): boolean {
  return MEMBERSHIP_TYPES.has(event.type);
}
```

**Tests.**

```ts
// src/features/timeline/model/system-message.test.ts
import { describe, expect, it } from 'vitest';
import type { SystemEvent } from '@/shared/api';
import { changesMembers, isMySystemChange, personIdsOf, systemSentence } from './system-message';

const ME = '00000000-0000-4000-8000-000000000004';
const SARA = '00000000-0000-4000-8000-000000000003';
const AHMED = '00000000-0000-4000-8000-000000000002';
const event = (type: string, parts: Partial<SystemEvent> = {}): SystemEvent => ({
  type,
  actorId: SARA,
  userIds: [],
  name: null,
  ...parts,
});

describe('GRP-12: system sentences', () => {
  it('GRP-12: groupCreated names the creator', () => {
    expect(systemSentence(event('groupCreated', { userIds: [AHMED] }), ME)).toMatchObject({
      key: 'groupCreated',
      actorId: SARA,
    });
  });
  it('GRP-12: membersAdded names the actor and every added person', () => {
    expect(systemSentence(event('membersAdded', { userIds: [AHMED, ME] }), ME)).toMatchObject({
      key: 'membersAdded',
      actorId: SARA,
      peopleIds: [AHMED, ME],
    });
  });
  it('GRP-12: memberRemoved names the creator and the removed person', () => {
    expect(systemSentence(event('memberRemoved', { userIds: [AHMED] }), ME)).toMatchObject({
      key: 'memberRemoved',
      actorId: SARA,
      personId: AHMED,
    });
  });
  it('GRP-12: memberLeft names the departing person (actor and subject)', () => {
    const left = event('memberLeft', { actorId: AHMED, userIds: [AHMED] });
    expect(systemSentence(left, ME)).toMatchObject({ key: 'memberLeft', personId: AHMED });
  });
  it('GRP-14: memberLeftOrganization has no actor; "You" when it is me', () => {
    const exit = (id: string) => event('memberLeftOrganization', { actorId: null, userIds: [id] });
    expect(systemSentence(exit(AHMED), ME)).toMatchObject({
      key: 'memberLeftOrganization',
      personId: AHMED,
    });
    expect(systemSentence(exit(ME.toUpperCase()), ME).key).toBe('memberLeftOrganizationYou');
  });
  it('GRP-10: creatorChanged names the new creator; "You are now …" when it is me', () => {
    const handover = (id: string) => event('creatorChanged', { actorId: null, userIds: [id] });
    expect(systemSentence(handover(AHMED), ME)).toMatchObject({
      key: 'creatorChanged',
      personId: AHMED,
    });
    expect(systemSentence(handover(ME), ME).key).toBe('creatorChangedYou');
  });
  it('GRP-19: groupRenamed carries the new name', () => {
    expect(systemSentence(event('groupRenamed', { name: 'تیم انتشار 🚀' }), ME)).toMatchObject({
      key: 'groupRenamed',
      actorId: SARA,
      name: 'تیم انتشار 🚀',
    });
  });
  it('GRP-12: an unknown type, or a known type without its people, is the generic row', () => {
    expect(systemSentence(event('groupArchived'), ME).key).toBe('unknown');
    expect(systemSentence(event('membersAdded'), ME).key).toBe('unknown');
    expect(systemSentence(event('memberRemoved'), ME).key).toBe('unknown');
    expect(systemSentence(event('groupRenamed'), ME).key).toBe('unknown');
    expect(systemSentence(event('memberLeft', { actorId: null }), ME).key).toBe('unknown');
  });
});

it('GRP-12: my own change is not announced; a change without an actor is', () => {
  expect(isMySystemChange(event('membersAdded', { actorId: ME }), ME)).toBe(true);
  expect(isMySystemChange(event('creatorChanged', { actorId: null }), ME)).toBe(false);
});

it('GRP-12: personIdsOf lists the sender or the actor and subjects once, in lowercase', () => {
  expect(personIdsOf({ senderId: SARA, system: null })).toEqual([SARA]);
  expect(
    personIdsOf({
      senderId: null,
      system: event('membersAdded', { userIds: [AHMED.toUpperCase(), SARA] }),
    }),
  ).toEqual([SARA, AHMED]);
});

it('GRP-15: membership messages change the member list, a rename does not', () => {
  expect(changesMembers(event('membersAdded'))).toBe(true);
  expect(changesMembers(event('creatorChanged'))).toBe(true);
  expect(changesMembers(event('groupRenamed'))).toBe(false);
  expect(changesMembers(event('somethingNew'))).toBe(false);
});
```

**How to check it yourself.** `npx vitest run src/features/timeline/model/system-message.test.ts`: 11 tests, one per
type plus the edge cases.

**Common mistakes.** Comparing IDs without lowercasing (TRD 7.10). Treating `memberLeft` without `userIds` as unknown
even though the actor is the same person (the code falls back to the actor).

**Review checklist.** Every type of the backend table has a case and a test; the `default` returns the generic row.

#### Step 1.3 — System rows and the live region

**Why.** F4 rendered every SYSTEM message as "The group changed.". F6 renders its sentence (GRP-12). The row model gets
the cached `system` object; it never changes (version 1), so the memo row keeps its identity (TRD 8.7). The live region
(F5 Q9) announces a SYSTEM message with its sentence, except my own change (Q19). `meId` reaches the rows as a primitive
prop.

**Concepts.** H3, H5, H15; E3 (stable props for memo rows, F4); G14 (polite live region, F5).

**Files.** `src/features/timeline/model/{timeline-row,timeline-rows}.ts`, `src/features/timeline/ui/SystemMessageRow.tsx`
(new), `src/features/timeline/ui/{MessageRow,Timeline,ConversationTimeline}.tsx`, the tests that build rows by hand
(`timeline-row.test.ts`, `visible-range.test.ts`, `MessageRow.test.tsx`, `render-isolation.test.tsx`), and the preview
data (`src/mocks/sample-data.ts`, `src/app/routes/ShellPreviewPage.tsx`).

**Key code.**

```diff
diff --git a/src/features/timeline/model/timeline-row.ts b/src/features/timeline/model/timeline-row.ts
--- a/src/features/timeline/model/timeline-row.ts
+++ b/src/features/timeline/model/timeline-row.ts
@@ -1,4 +1,5 @@
 // src/features/timeline/model/timeline-row.ts — new row types (senderName goes: names come from the people entry)
+import type { SystemEvent } from '@/shared/api';
 import type { Seq } from '@/shared/lib/seq';
 
 export type TimelineRowStatus = 'sent' | 'sending' | 'retrying' | 'failed';
@@ -10,6 +11,8 @@ export interface TimelineMessageRow {
   readonly seq: Seq | null;
   readonly senderId: string | null; // null for SYSTEM
   readonly system: boolean;
+  /** F6: what a SYSTEM message says (the cached object: it never changes, version 1). Null for USER rows. */
+  readonly systemEvent: SystemEvent | null;
   readonly text: string | null; // null when deleted
   readonly createdAt: string;
   readonly edited: boolean;
diff --git a/src/features/timeline/model/timeline-rows.ts b/src/features/timeline/model/timeline-rows.ts
--- a/src/features/timeline/model/timeline-rows.ts
+++ b/src/features/timeline/model/timeline-rows.ts
@@ -79,6 +79,7 @@ export function createRowBuilder(): (
         seq: m.seq,
         senderId: m.senderId,
         system,
+        systemEvent: m.system,
         text: m.text,
         createdAt: m.createdAt,
         edited: m.editedAt !== null,
@@ -104,6 +105,7 @@ export function createRowBuilder(): (
           seq: null,
           senderId: ctx.meId,
           system: false,
+          systemEvent: null,
           text: p.text,
           createdAt: p.createdAt,
           edited: false,
```

```tsx
// src/features/timeline/ui/SystemMessageRow.tsx
import { memo } from 'react';
import type { ParseKeys } from 'i18next';
import { Trans } from 'react-i18next';
import type { SystemEvent } from '@/shared/api';
import { PeopleList, useSentenceName } from '@/features/members';
import { systemSentence } from '../model/system-message';

/**
 * One SYSTEM message as an English sentence (GRP-12, TRD 8.4, F6 Q2). <Trans> fills the catalog template: every
 * name sits in its own <bdi> (`<actor>`, `<person>`, `<name>`, and one per name in `<people>`), so a Persian
 * nickname keeps its own direction and never reorders the English words around it (G2, G3).
 */
export const SystemMessageText = memo(function SystemMessageText({
  orgId,
  meId,
  event,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly event: SystemEvent;
}) {
  const s = systemSentence(event, meId);
  // The actor always starts its sentence; the person starts it only when there is no actor.
  const actor = useSentenceName(orgId, meId, s.actorId, true);
  const person = useSentenceName(orgId, meId, s.personId, s.actorId === null);
  return (
    // The explicit key type keeps TypeScript from expanding every key's values (TS2590, F5 Step 10.1).
    <Trans<ParseKeys>
      i18nKey={`system.${s.key}`}
      values={{ actor: actor.text, person: person.text, name: s.name ?? '' }}
      components={{
        actor: <bdi dir={actor.dir} />,
        person: <bdi dir={person.dir} />,
        name: <bdi dir="auto" />,
        people: <PeopleList orgId={orgId} meId={meId} ids={s.peopleIds} />,
      }}
    />
  );
});

/** The row: a centred, muted line without an avatar (rows are memo, TRD 8.7). */
export const SystemMessageRow = memo(function SystemMessageRow({
  orgId,
  meId,
  event,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly event: SystemEvent;
}) {
  return (
    <p className="px-4 py-1 text-center text-sm text-ink-muted" data-system={event.type}>
      <SystemMessageText orgId={orgId} meId={meId} event={event} />
    </p>
  );
});
```

```diff
diff --git a/src/app/routes/ShellPreviewPage.tsx b/src/app/routes/ShellPreviewPage.tsx
--- a/src/app/routes/ShellPreviewPage.tsx
+++ b/src/app/routes/ShellPreviewPage.tsx
@@ -54,6 +54,7 @@ export function ShellPreviewPage() {
         messageId: null,
         seq: null,
         system: false,
+        systemEvent: null,
         errorCode: null,
         text,
         createdAt: new Date().toISOString(),
diff --git a/src/features/timeline/ui/ConversationTimeline.tsx b/src/features/timeline/ui/ConversationTimeline.tsx
--- a/src/features/timeline/ui/ConversationTimeline.tsx
+++ b/src/features/timeline/ui/ConversationTimeline.tsx
@@ -163,6 +163,7 @@ export function ConversationTimeline(p: ConversationTimelineProps) {
       <Timeline
         sectionRef={sectionRef}
         orgId={orgId}
+        meId={meId}
         rows={data.rows}
         label={p.label}
         formatTime={formatTime}
diff --git a/src/features/timeline/ui/MessageRow.tsx b/src/features/timeline/ui/MessageRow.tsx
--- a/src/features/timeline/ui/MessageRow.tsx
+++ b/src/features/timeline/ui/MessageRow.tsx
@@ -7,9 +7,12 @@ import { usePerson, MemberName, initialSource, memberLabel } from '@/features/me
 import { canRetrySend } from '../model/pending';
 import { errorKeyOfCode } from '@/shared/i18n';
 import { MessageActions } from './MessageActions';
+import { SystemMessageRow } from './SystemMessageRow';
 
 export interface MessageRowProps {
   readonly orgId: string;
+  /** F6: system sentences say "You" for the signed-in person (a primitive prop, TRD 8.7). */
+  readonly meId: string;
   readonly row: TimelineMessageRow;
   readonly formatTime: (iso: string) => string;
   readonly highlighted: boolean; // a primitive, not the highlight state (E3)
@@ -19,6 +22,7 @@ export interface MessageRowProps {
 /** One message. memo: it renders again only when its own props change (TRD 8.7). */
 export const MessageRow = memo(function MessageRow({
   orgId,
+  meId,
   row,
   formatTime,
   highlighted,
@@ -28,7 +32,13 @@ export const MessageRow = memo(function MessageRow({
   // TRD 8.11: the newest name of the sender; a select on ONE person, so a new nickname re-renders only these rows.
   const person = usePerson(orgId, row.senderId ?? '');
   if (row.system)
-    return <p className="px-4 py-1 text-sm text-ink-muted">{t('timeline.systemChange')}</p>;
+    return row.systemEvent === null ? (
+      <p className="px-4 py-1 text-center text-sm text-ink-muted">{t('system.unknown')}</p>
+    ) : (
+      <RenderProbe id={`message:${row.key}`}>
+        <SystemMessageRow orgId={orgId} meId={meId} event={row.systemEvent} />
+      </RenderProbe>
+    );
   const label = person === undefined ? null : memberLabel(person);
   return (
     <RenderProbe id={`message:${row.key}`}>
diff --git a/src/features/timeline/ui/Timeline.tsx b/src/features/timeline/ui/Timeline.tsx
--- a/src/features/timeline/ui/Timeline.tsx
+++ b/src/features/timeline/ui/Timeline.tsx
@@ -15,6 +15,9 @@ import { pillKind, nextUnseen } from '../model/pill';
 import { TimelinePill } from './TimelinePill';
 import { usePerson, useLabelString } from '@/features/members';
 import { seqRangeOf, type SeqRange } from '../model/visible-range';
+import type { SystemEvent } from '@/shared/api';
+import { isMySystemChange } from '../model/system-message';
+import { SystemMessageText } from './SystemMessageRow';
 
 function Divider({ text, accent }: { text: string; accent?: boolean }) {
   return (
@@ -28,16 +31,29 @@ function Divider({ text, accent }: { text: string; accent?: boolean }) {
   );
 }
 
-/** Q9: the polite announcement of a new message from someone else: "New message from @ines". */
+/**
+ * Q9: the polite announcement of a new message from someone else: "New message from @ines". F6 (Q19): a SYSTEM
+ * message is announced with its own sentence ("Sara added احمد.").
+ */
 function Arrival({
   orgId,
+  meId,
   senderId,
+  systemEvent,
 }: {
   readonly orgId: string;
+  readonly meId: string;
   readonly senderId: string | null;
+  readonly systemEvent: SystemEvent | null;
 }) {
   const { t } = useTranslation();
   const name = useLabelString(usePerson(orgId, senderId ?? ''));
+  if (systemEvent !== null)
+    return (
+      <span>
+        <SystemMessageText orgId={orgId} meId={meId} event={systemEvent} />
+      </span>
+    );
   return (
     <span>
       {senderId === null ? (
@@ -64,6 +80,8 @@ const LOAD_EDGE_ROWS = 10; // TRD 8.6
 export interface TimelineProps {
   sectionRef?: RefObject<HTMLElement | null>;
   readonly orgId: string;
+  /** F6: the signed-in person, for "You" in system sentences. Empty in /dev/preview. */
+  readonly meId?: string;
   readonly rows: readonly TimelineRow[];
   readonly label: string;
   readonly formatTime: (iso: string) => string;
@@ -84,6 +102,7 @@ export interface TimelineProps {
 export function Timeline({
   sectionRef,
   orgId,
+  meId = '',
   rows,
   label,
   formatTime,
@@ -203,18 +222,22 @@ export function Timeline({
   const [announcement, setAnnouncement] = useState<{
     readonly key: string;
     readonly senderId: string | null;
+    readonly systemEvent: SystemEvent | null;
   } | null>(null);
+  const lastSystem = last?.kind === 'message' ? last.systemEvent : null;
+  const mineToAnnounce = lastIsOwn || (lastSystem !== null && isMySystemChange(lastSystem, meId));
   if (previousTail !== lastKey) {
     setPreviousTail(lastKey);
     if (
       !hasNewer &&
-      !lastIsOwn &&
+      !mineToAnnounce &&
       previousTail !== null &&
       rows.some((row) => row.key === previousTail)
     )
       setAnnouncement({
         key: lastKey ?? '',
         senderId: last?.kind === 'message' ? last.senderId : null,
+        systemEvent: lastSystem,
       });
   }
   const lastOwnKey = last?.kind === 'message' && last.isOwn ? last.key : null;
@@ -269,6 +292,7 @@ export function Timeline({
                   ) : (
                     <MessageRow
                       orgId={orgId}
+                      meId={meId}
                       row={row}
                       formatTime={formatTime}
                       highlighted={row.key === highlightKey}
@@ -283,7 +307,13 @@ export function Timeline({
       </section>
       <div aria-live="polite" className="sr-only">
         {announcement && (
-          <Arrival key={announcement.key} orgId={orgId} senderId={announcement.senderId} />
+          <Arrival
+            key={announcement.key}
+            orgId={orgId}
+            meId={meId}
+            senderId={announcement.senderId}
+            systemEvent={announcement.systemEvent}
+          />
         )}
       </div>
       {pill !== null && (
diff --git a/src/mocks/sample-data.ts b/src/mocks/sample-data.ts
--- a/src/mocks/sample-data.ts
+++ b/src/mocks/sample-data.ts
@@ -75,6 +75,7 @@ export function sampleTimelineRows(
       messageId: null,
       seq: null,
       system: false,
+      systemEvent: null,
       errorCode: null,
       text: deleted ? null : text,
       createdAt,
```

**Tests.**

```tsx
// src/features/timeline/ui/SystemMessageRow.test.tsx
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writePeople, type SystemEvent } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import { SystemMessageRow } from './SystemMessageRow';

const ORG = 'org-1';
const ME = '00000000-0000-4000-8000-000000000004';
const SARA = '00000000-0000-4000-8000-000000000003';
const AHMED = '00000000-0000-4000-8000-000000000002';
const INES = '00000000-0000-4000-8000-000000000005';
const NASRIN = '00000000-0000-4000-8000-000000000006';
const OLIVIA = '00000000-0000-4000-8000-000000000001';
const GONE = '00000000-0000-4000-8000-000000000009';

function setup(event: SystemEvent) {
  const { wrapper, queryClient } = withQuery(vi.fn());
  writePeople(queryClient, ORG, [
    { userId: SARA, username: 'sara', nickname: 'Sara', status: 'ACTIVE' },
    { userId: AHMED, username: 'ahmed', nickname: 'احمد', status: 'ACTIVE' },
    { userId: INES, username: 'ines', nickname: null, status: 'ACTIVE' },
    { userId: NASRIN, username: 'nasrin', nickname: 'نسرین', status: 'ACTIVE' },
    { userId: OLIVIA, username: 'olivia', nickname: 'Olivia', status: 'ACTIVE' },
    { userId: GONE, username: null, nickname: null, status: 'REMOVED' },
    { userId: ME, username: 'mehmet', nickname: null, status: 'ACTIVE' },
  ]);
  const view = render(<SystemMessageRow orgId={ORG} meId={ME} event={event} />, { wrapper });
  const p = view.container.querySelector('p');
  if (p === null) throw new Error('no row');
  return { p, bdis: [...p.querySelectorAll('bdi')] };
}
const event = (type: string, parts: Partial<SystemEvent> = {}): SystemEvent => ({
  type,
  actorId: SARA,
  userIds: [],
  name: null,
  ...parts,
});

it.each([
  [event('groupCreated', { userIds: [AHMED] }), 'Sara created the group.'],
  [event('membersAdded', { actorId: ME, userIds: [AHMED] }), 'You added احمد.'],
  [event('memberRemoved', { userIds: [INES] }), 'Sara removed @ines from the group.'],
  [event('memberLeft', { actorId: INES, userIds: [INES] }), '@ines left the group.'],
  [
    event('memberLeftOrganization', { actorId: null, userIds: [GONE] }),
    'A removed member left the group because they are no longer in this organization.',
  ],
  [event('creatorChanged', { actorId: null, userIds: [AHMED] }), 'احمد is now the group creator.'],
  [event('creatorChanged', { actorId: null, userIds: [ME] }), 'You are now the group creator.'],
  [
    event('groupRenamed', { name: 'تیم انتشار 🚀' }),
    'Sara changed the group name to تیم انتشار 🚀.',
  ],
  [event('somethingNew'), 'The group changed.'],
])('GRP-12: %j reads "%s"', (e, text) => {
  expect(setup(e).p.textContent).toBe(text);
});

it('GRP-12: every name sits in its own <bdi>; a nickname follows its text, a username is ltr', () => {
  const { bdis } = setup(event('membersAdded', { userIds: [AHMED, INES] }));
  expect(bdis.map((b) => [b.textContent, b.getAttribute('dir')])).toEqual([
    ['Sara', 'auto'],
    ['احمد', 'auto'],
    ['@ines', 'ltr'],
  ]);
});

it('GRP-12: two Persian names in a list are two isolates with an English separator between them', () => {
  const { p, bdis } = setup(event('membersAdded', { userIds: [AHMED, NASRIN] }));
  expect(p.textContent).toBe('Sara added احمد and نسرین.');
  expect(bdis.slice(1).map((b) => b.textContent)).toEqual(['احمد', 'نسرین']);
});

it('GRP-12: five or more people show three names and "N other people"', () => {
  const ids = [AHMED, INES, NASRIN, OLIVIA, ME];
  expect(setup(event('membersAdded', { userIds: ids })).p.textContent).toBe(
    'Sara added احمد, @ines, نسرین, and 2 other people.',
  );
  expect(setup(event('membersAdded', { userIds: ids.slice(0, 4) })).p.textContent).toBe(
    'Sara added احمد, @ines, نسرین, and Olivia.',
  );
});

it('GRP-12: a person the cache does not know yet is "someone", never "Removed member"', () => {
  const stranger = '00000000-0000-4000-8000-0000000000aa';
  expect(setup(event('membersAdded', { userIds: [stranger] })).p.textContent).toBe(
    'Sara added someone.',
  );
});
```

```diff
diff --git a/src/features/timeline/model/timeline-row.test.ts b/src/features/timeline/model/timeline-row.test.ts
--- a/src/features/timeline/model/timeline-row.test.ts
+++ b/src/features/timeline/model/timeline-row.test.ts
@@ -8,6 +8,7 @@ const row = (text: string | null, continuesGroup = false): TimelineMessageRow =>
   messageId: null,
   seq: null,
   system: false,
+  systemEvent: null,
   errorCode: null,
   text,
   createdAt: '2026-12-16T09:30:00Z',
diff --git a/src/features/timeline/model/visible-range.test.ts b/src/features/timeline/model/visible-range.test.ts
--- a/src/features/timeline/model/visible-range.test.ts
+++ b/src/features/timeline/model/visible-range.test.ts
@@ -9,6 +9,7 @@ const message = (seq: number | null): TimelineRow => ({
   seq,
   senderId: 's',
   system: false,
+  systemEvent: null,
   text: 'x',
   createdAt: '2026-12-08T09:30:00Z',
   edited: false,
diff --git a/src/features/timeline/ui/MessageRow.test.tsx b/src/features/timeline/ui/MessageRow.test.tsx
--- a/src/features/timeline/ui/MessageRow.test.tsx
+++ b/src/features/timeline/ui/MessageRow.test.tsx
@@ -11,6 +11,7 @@ const row: TimelineMessageRow = {
   messageId: null,
   seq: null,
   system: false,
+  systemEvent: null,
   text: 'sample',
   createdAt: 'now',
   edited: false,
@@ -26,6 +27,7 @@ it('CHT-07: a failed row carries the action and key and offers Retry only for tr
   const show = (errorCode: string | null) => (
     <MessageRow
       orgId="o"
+      meId="me"
       row={{ ...row, errorCode }}
       highlighted={false}
       onAction={onAction}
diff --git a/src/features/timeline/ui/render-isolation.test.tsx b/src/features/timeline/ui/render-isolation.test.tsx
--- a/src/features/timeline/ui/render-isolation.test.tsx
+++ b/src/features/timeline/ui/render-isolation.test.tsx
@@ -155,6 +155,7 @@ it('E8: the probe sees a forced re-render', () => {
     <MessageRow
       row={{ ...row }}
       orgId={ORG}
+      meId={ME}
       formatTime={String}
       highlighted={false}
       onAction={noop}
```

- `GRP-12: %j reads "%s"` (9 cases) — every type, "You", "A removed member", the generic row.
- `GRP-12: every name sits in its own <bdi>…` — `dir="auto"` for a nickname, `dir="ltr"` for `@ines`.
- `GRP-12: two Persian names in a list are two isolates…` — `textContent` order and two `<bdi>`.
- `GRP-12: five or more people show three names and "N other people"`; four show all four.
- `GRP-12: a person the cache does not know yet is "someone", never "Removed member"`.

**How to check it yourself.** `npx vitest run src/features/timeline`. With the backend: open "Release team" as Mehmet
(after PR 02 the sidebar shows it). The first row says "Sara created the group.". In DevTools › Elements, the row is a
`<p data-system="groupCreated">`; "Sara" is a `<bdi dir="auto">`. In a second browser (Sara), add or remove someone
with `dev/http/groups.http` in `../lalo-backend` (or wait for PR 07): Mehmet's row appears live and a screen reader
(or the Elements panel, the `div[aria-live="polite"]` at the end of the timeline) gets the same sentence.

**Common mistakes.** Passing `event.system` through a new object in the row builder (breaks memo: `sameRow` compares
with `Object.is`). Wrapping the whole sentence in `dir="auto"` (a sentence that starts with a Persian name becomes
right to left, H4). Announcing my own change.

**Review checklist.** `systemEvent` is the cached object; `MessageRow` gets `meId` as a string; the row still has a
`RenderProbe` (TRD 8.7); no `t('timeline.systemChange')` left in rows.

### PR 02 — The sidebar's Groups section (`mf6/pr02`)

#### Step 2.1 — Name-free SYSTEM previews and the sidebar order

**Why.** The sidebar previews come from list responses, which carry no `people` (backend TRD 9.2), so a SYSTEM preview
cannot name anyone without extra requests. A short, name-free text per type tells the reader what happened (Q16).
Alt+↑/↓ must follow what the reader sees: Groups first, then Direct messages (TRD 8.8, Q15).

**Concepts.** E2 (select, F4). TRD 8.8.

**Files.** `src/features/conversations/model/{preview,neighbour}.ts`, their tests, `src/app/shell/use-conversation-keys.ts`.

**Key code.**

```diff
diff --git a/src/app/shell/use-conversation-keys.ts b/src/app/shell/use-conversation-keys.ts
--- a/src/app/shell/use-conversation-keys.ts
+++ b/src/app/shell/use-conversation-keys.ts
@@ -2,7 +2,7 @@ import { useQueryClient } from '@tanstack/react-query';
 import { useNavigate } from 'react-router';
 import { useEffect } from 'react';
 import { queryKeys } from '@/shared/api';
-import { type ConversationListState, neighbour } from '@/features/conversations';
+import { type ConversationListState, neighbour, sidebarOrder } from '@/features/conversations';
 
 export function useConversationKeys(orgId: string): void {
   const client = useQueryClient();
@@ -16,7 +16,7 @@ export function useConversationKeys(orgId: string): void {
       )
         return;
       const state = client.getQueryData<ConversationListState>(queryKeys.conversations(orgId));
-      const ids = (state?.items ?? []).filter((c) => c.kind === 'DIRECT').map((c) => c.id); // the sidebar order (Q1)
+      const ids = sidebarOrder(state?.items ?? []); // the sidebar order: groups, then DMs (F6 Q15)
       const current =
         /^\/o\/[^/]+\/c\/([^/?#]+)/.exec(window.location.pathname)?.[1]?.toLowerCase() ?? null;
       const next = neighbour(ids, current, event.key === 'ArrowUp' ? -1 : 1);
diff --git a/src/features/conversations/model/neighbour.ts b/src/features/conversations/model/neighbour.ts
--- a/src/features/conversations/model/neighbour.ts
+++ b/src/features/conversations/model/neighbour.ts
@@ -1,4 +1,6 @@
 // src/features/conversations/model/neighbour.ts
+import type { Conversation } from '@/shared/api';
+
 /** TRD 8.8: the conversation above (-1) or below (+1) in the sidebar order; the first one when none is open. */
 export function neighbour(
   ids: readonly string[],
@@ -11,3 +13,11 @@ export function neighbour(
   const next = ids[Math.min(ids.length - 1, Math.max(0, index + step))];
   return next === undefined || next === current ? null : next;
 }
+
+/** F6 (TRD 8.2): the sidebar shows the Groups section above Direct messages, each in list order. */
+export function sidebarOrder(items: readonly Conversation[]): readonly string[] {
+  return [
+    ...items.filter((c) => c.kind === 'GROUP'),
+    ...items.filter((c) => c.kind === 'DIRECT'),
+  ].map((c) => c.id);
+}
diff --git a/src/features/conversations/model/preview.ts b/src/features/conversations/model/preview.ts
--- a/src/features/conversations/model/preview.ts
+++ b/src/features/conversations/model/preview.ts
@@ -1,10 +1,30 @@
 // src/features/conversations/model/preview.ts
 import type { MessagePreview } from '@/shared/api';
 
+/** F6 (Q16): the sidebar names no people for a SYSTEM preview (a list response carries no names). */
+export type SystemPreviewKey =
+  | 'groupCreated'
+  | 'membersAdded'
+  | 'memberRemoved'
+  | 'memberLeft'
+  | 'creatorChanged'
+  | 'groupRenamed'
+  | 'unknown';
+
+const SYSTEM_PREVIEWS: Readonly<Record<string, SystemPreviewKey>> = {
+  groupCreated: 'groupCreated',
+  membersAdded: 'membersAdded',
+  memberRemoved: 'memberRemoved',
+  memberLeft: 'memberLeft',
+  memberLeftOrganization: 'memberLeft',
+  creatorChanged: 'creatorChanged',
+  groupRenamed: 'groupRenamed',
+};
+
 /** What the second line of a sidebar item says (backend TRD 9.2; Q22 for "You:"). */
 export type PreviewLine =
   | { readonly kind: 'none' } // no message yet
-  | { readonly kind: 'system' } // groups (F6)
+  | { readonly kind: 'system'; readonly key: SystemPreviewKey } // groups (F6)
   | { readonly kind: 'deleted'; readonly own: boolean }
   | {
       readonly kind: 'text';
@@ -15,7 +35,13 @@ export type PreviewLine =
 
 export function previewLine(preview: MessagePreview | null, meId: string): PreviewLine {
   if (preview === null) return { kind: 'none' };
-  if (preview.kind !== 'USER') return { kind: 'system' };
+  if (preview.kind !== 'USER') {
+    const type = preview.system?.type ?? '';
+    return {
+      kind: 'system',
+      key: Object.hasOwn(SYSTEM_PREVIEWS, type) ? (SYSTEM_PREVIEWS[type] ?? 'unknown') : 'unknown',
+    };
+  }
   const own = preview.senderId === meId;
   if (preview.deletedAt !== null || preview.text === null) return { kind: 'deleted', own };
   return { kind: 'text', text: preview.text, own, edited: preview.editedAt !== null };
```

**Tests.**

```ts
// src/features/conversations/model/preview.test.ts
import { expect, it } from 'vitest';
import type { MessagePreview } from '@/shared/api';
import { previewLine } from './preview';

const system = (type: string): MessagePreview => ({
  id: 'm',
  seq: 1,
  kind: 'SYSTEM',
  senderId: null,
  version: 1,
  text: null,
  textTruncated: false,
  createdAt: '2026-12-08T10:00:00Z',
  editedAt: null,
  deletedAt: null,
  system: { type, actorId: null, userIds: [], name: null },
});

it.each([
  ['groupCreated', 'groupCreated'],
  ['membersAdded', 'membersAdded'],
  ['memberRemoved', 'memberRemoved'],
  ['memberLeft', 'memberLeft'],
  ['memberLeftOrganization', 'memberLeft'],
  ['creatorChanged', 'creatorChanged'],
  ['groupRenamed', 'groupRenamed'],
  ['somethingNew', 'unknown'],
  ['toString', 'unknown'],
])('GRP-12: a %s preview names nobody (%s)', (type, key) => {
  expect(previewLine(system(type), 'me')).toEqual({ kind: 'system', key });
});
```

```diff
diff --git a/src/features/conversations/model/neighbour.test.ts b/src/features/conversations/model/neighbour.test.ts
--- a/src/features/conversations/model/neighbour.test.ts
+++ b/src/features/conversations/model/neighbour.test.ts
@@ -1,6 +1,31 @@
 import { it, expect } from 'vitest';
-import { neighbour } from './neighbour';
+import type { Conversation } from '@/shared/api';
+import { neighbour, sidebarOrder } from './neighbour';
 it('TRD 8.8: keys stop at ends', () => {
   expect(neighbour(['a', 'b'], 'a', -1)).toBeNull();
   expect(neighbour(['a', 'b'], 'a', 1)).toBe('b');
 });
+const item = (id: string, kind: 'DIRECT' | 'GROUP'): Conversation => ({
+  id,
+  kind,
+  createdAt: '2026-12-08T10:00:00Z',
+  lastMessage: null,
+  lastSeq: 0,
+  lastReadSeq: 0,
+  unreadCount: 0,
+  memberCount: kind === 'DIRECT' ? 2 : 3,
+  name: kind === 'GROUP' ? id : null,
+  lastMessageAt: null,
+  creatorId: null,
+  otherUser: null,
+  otherUserId: null,
+});
+it('TRD 8.8: Alt+↑/↓ follow the sidebar: groups first, then direct messages', () => {
+  const items = [
+    item('d1', 'DIRECT'),
+    item('g1', 'GROUP'),
+    item('d2', 'DIRECT'),
+    item('g2', 'GROUP'),
+  ];
+  expect(sidebarOrder(items)).toEqual(['g1', 'g2', 'd1', 'd2']);
+});
```

**How to check it yourself.** `npx vitest run src/features/conversations/model`. In the app: press Alt+↑ on the first
direct message: the last group opens.

**Common mistakes.** Looking the type up with `SYSTEM_PREVIEWS[type]` alone: `toString` is a key of every object;
`Object.hasOwn` guards it (there is a test).

**Review checklist.** `memberLeftOrganization` maps to "A person left"; unknown → "The group changed.".

#### Step 2.2 — The Groups section and group items

**Why.** F4 kept groups out of the sidebar (F4 Q1). F6 shows them in their own section above Direct messages (TRD 8.2),
with the "+" button that PR 05 adds through a slot, because `conversations` must not import `groups` (H13). A group item
shows the group's own name in its own direction. The header gets an `actions` slot for the details button (PR 08).

**Concepts.** H5, H13; E2 (one select per section: a section re-renders only when its items change).

**Files.** `src/features/conversations/ui/{ConversationList,ConversationListItem,ConversationHeader}.tsx`, the item
test, `e2e/conversations/{list,read}.spec.ts` (two older specs change: the group was hidden; Alt+↑ now reaches it).

**Key code.**

```tsx
// src/features/conversations/ui/ConversationList.tsx
import { useTranslation } from 'react-i18next';
import { useId, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { InlineError } from '@/shared/ui';
import { useApiClient, type Conversation } from '@/shared/api';
import { conversationsQuery } from '../api/queries';
import { useLoadMoreConversations } from '../api/mutations';
import type { ConversationListState } from '../model/conversation-list';
import { ConversationListItem } from './ConversationListItem';

// One small select per kind: a section re-renders only when its own items change (E2). F6 shows both kinds (Q15).
const selectGroups = (s: ConversationListState) => s.items.filter((c) => c.kind === 'GROUP');
const selectDirect = (s: ConversationListState) => s.items.filter((c) => c.kind === 'DIRECT');
const selectHasMore = (s: ConversationListState) => s.nextCursor !== null;

/**
 * The sidebar list (TRD 7.5, 8.2): a Groups section above Direct messages, one cache entry for both (F4 Q1). The
 * "New group" button comes from the groups feature through `groupAction`: groups imports conversations, never the
 * reverse (TRD 6.2, Q1).
 */
export function ConversationList({
  orgId,
  meId,
  groupAction,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly groupAction?: ReactNode;
}) {
  const { t } = useTranslation();
  const api = useApiClient();
  const groups = useQuery({ ...conversationsQuery(api, orgId), select: selectGroups });
  const direct = useQuery({ ...conversationsQuery(api, orgId), select: selectDirect }).data;
  const hasMore =
    useQuery({ ...conversationsQuery(api, orgId), select: selectHasMore }).data ?? false;
  const more = useLoadMoreConversations(orgId);
  if (groups.isPending)
    return (
      <p aria-busy="true" className="px-4 py-3 text-sm">
        {t('conversations.loading')}
      </p>
    );
  if (groups.isError)
    return (
      <div className="px-4 py-3">
        <InlineError
          error={groups.error}
          onRetry={() => {
            void groups.refetch();
          }}
        />
      </div>
    );
  return (
    <div className="min-h-0 overflow-y-auto px-2 py-3">
      <Section
        orgId={orgId}
        meId={meId}
        title={t('conversations.groupsTitle')}
        empty={t('conversations.groupsEmpty')}
        items={groups.data}
        action={groupAction}
      />
      <Section
        orgId={orgId}
        meId={meId}
        title={t('conversations.title')}
        empty={t('conversations.empty')}
        items={direct ?? []}
      />
      {hasMore && (
        <button
          type="button"
          disabled={more.isPending}
          onClick={() => {
            more.mutate();
          }}
          className="px-2 py-1 hover:bg-sidebar-active focus-visible:outline-2"
        >
          {more.isPending ? t('conversations.loadingMore') : t('conversations.showMore')}
        </button>
      )}
    </div>
  );
}

function Section(props: {
  readonly orgId: string;
  readonly meId: string;
  readonly title: string;
  readonly empty: string;
  readonly items: readonly Conversation[];
  readonly action?: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="pb-3">
      <div className="flex items-center justify-between gap-2 px-2 pb-1">
        <h2
          id={headingId}
          className="text-xs font-semibold tracking-wide text-sidebar-ink-muted uppercase"
        >
          {props.title}
        </h2>
        {props.action}
      </div>
      {props.items.length === 0 ? (
        <p className="px-2 text-sm text-sidebar-ink-muted">{props.empty}</p>
      ) : (
        <ul>
          {props.items.map((c) => (
            <ConversationListItem
              key={c.id}
              orgId={props.orgId}
              meId={props.meId}
              conversation={c}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
```

```diff
diff --git a/src/features/conversations/ui/ConversationHeader.tsx b/src/features/conversations/ui/ConversationHeader.tsx
--- a/src/features/conversations/ui/ConversationHeader.tsx
+++ b/src/features/conversations/ui/ConversationHeader.tsx
@@ -1,5 +1,5 @@
 import { useTranslation } from 'react-i18next';
-import type { Ref } from 'react';
+import type { ReactNode, Ref } from 'react';
 import { PaneHeader } from '@/shared/ui';
 import { type Conversation, personName } from '@/shared/api';
 import { usePerson, MemberName } from '@/features/members';
@@ -8,10 +8,13 @@ export function ConversationHeader({
   orgId,
   conversation,
   headingRef,
+  actions,
 }: {
   readonly orgId: string;
   readonly conversation: Conversation | undefined;
   readonly headingRef: Ref<HTMLHeadingElement>;
+  /** F6: the group details button (from the groups feature, passed in by the page, TRD 6.2). */
+  readonly actions?: ReactNode;
 }) {
   const { t } = useTranslation();
   const peer = usePerson(
@@ -34,6 +37,8 @@ export function ConversationHeader({
       title={title}
       back={{ to: `/o/${orgId}`, label: t('shell.back') }}
       headingRef={headingRef}
-    />
+    >
+      {actions}
+    </PaneHeader>
   );
 }
diff --git a/src/features/conversations/ui/ConversationListItem.tsx b/src/features/conversations/ui/ConversationListItem.tsx
--- a/src/features/conversations/ui/ConversationListItem.tsx
+++ b/src/features/conversations/ui/ConversationListItem.tsx
@@ -17,11 +17,15 @@ export const ConversationListItem = memo(function ConversationListItem({
   readonly conversation: Conversation;
 }) {
   const { t } = useTranslation();
+  const isGroup = conversation.kind === 'GROUP';
   const peerId = conversation.otherUserId ?? '';
   const fallback = conversation.otherUser === null ? undefined : personName(conversation.otherUser);
   const peer = usePerson(orgId, peerId, fallback); // TRD 8.11: the newest name
   const label = peer === undefined ? null : memberLabel(peer);
   const line = previewLine(conversation.lastMessage, meId);
+  // F6: a group shows its own name (user content, any direction); its avatar letter comes from that name.
+  const groupName = conversation.name ?? '';
+  const avatarName = isGroup ? groupName : label === null ? '?' : initialSource(label);
   const unread = conversation.unreadCount;
   return (
     <RenderProbe id={`conversation:${conversation.id}`}>
@@ -30,13 +34,16 @@ export const ConversationListItem = memo(function ConversationListItem({
           to={`/o/${orgId}/c/${conversation.id}`}
           className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-sidebar-active focus-visible:outline-2 aria-[current=page]:bg-sidebar-active"
         >
-          <Avatar
-            id={peerId || conversation.id}
-            name={label === null ? '?' : initialSource(label)}
-          />
+          <Avatar id={peerId || conversation.id} name={avatarName} />
           <span className="min-w-0 flex-1">
             <span className={`block truncate ${unread > 0 ? 'font-semibold' : ''}`}>
-              {peer === undefined ? t('people.removedMember') : <MemberName person={peer} />}
+              {isGroup ? (
+                <span dir="auto">{groupName}</span>
+              ) : peer === undefined ? (
+                t('people.removedMember')
+              ) : (
+                <MemberName person={peer} />
+              )}
             </span>
             <PreviewText line={line} />
           </span>
@@ -59,7 +66,7 @@ function PreviewText({ line }: { readonly line: PreviewLine }) {
     <span className="block truncate text-xs text-sidebar-ink-muted">
       {own && <>{t('conversations.you')} </>}
       {line.kind === 'none' && t('conversations.noMessages')}
-      {line.kind === 'system' && t('timeline.systemChange')}
+      {line.kind === 'system' && t(`conversations.systemPreview.${line.key}`)}
       {line.kind === 'deleted' && t('timeline.deleted')}
       {line.kind === 'text' && (
         <>
```

**Tests.**

```diff
diff --git a/e2e/conversations/list.spec.ts b/e2e/conversations/list.spec.ts
--- a/e2e/conversations/list.spec.ts
+++ b/e2e/conversations/list.spec.ts
@@ -21,7 +21,9 @@ test('CHT-10: the sidebar lists direct messages with names, previews and unread
   await expect(link.locator('bdi:dir(rtl)').last()).toBeVisible();
   await expect(page.locator(`a[href$="${DM_SARA}"]`)).toContainText(t('conversations.edited'));
   await expect(page.locator(`a[href$="${DM_INES}"]`)).toContainText(t('people.removedMember'));
-  await expect(page.locator(`a[href$="${GROUP_RELEASE}"]`)).toHaveCount(0);
+  // F6 (Q15): the group shows in its own section, above the direct messages, with a name-free system preview.
+  const groups = page.getByRole('region', { name: t('conversations.groupsTitle') });
+  await expect(groups.locator(`a[href$="${GROUP_RELEASE}"]`)).toContainText('Release team');
   await expectNoA11yViolations(page);
 });
 test('CHT-10: Show more loads the next page', async ({ page, context, t }) => {
diff --git a/e2e/conversations/read.spec.ts b/e2e/conversations/read.spec.ts
--- a/e2e/conversations/read.spec.ts
+++ b/e2e/conversations/read.spec.ts
@@ -2,7 +2,7 @@ import { test, expect } from '../support/fixtures';
 import { FakeApi } from '../support/fake-api';
 import { FakeKeycloak } from '../support/fake-keycloak';
 import { openConversation } from '../support/auth-flow';
-import { DM_SARA, DM_AHMED } from '../support/chat-data';
+import { DM_SARA, DM_AHMED, GROUP_RELEASE } from '../support/chat-data';
 import { setVisibility, startHidden } from '../support/page-state';
 
 test.beforeEach(async ({ context }) => {
@@ -106,7 +106,11 @@ test('Q12: the new messages divider stays until I reply', async ({ page, context
   await page.keyboard.press('Enter');
   await expect(marker).toHaveCount(0);
 });
-test('TRD 8.8: Alt+↓ and Alt+↑ move between direct messages', async ({ page, context, t }) => {
+test('TRD 8.8: Alt+↓ and Alt+↑ move through the sidebar: groups, then direct messages', async ({
+  page,
+  context,
+  t,
+}) => {
   await page.clock.install();
   const api = new FakeApi();
   await api.install(context);
@@ -115,4 +119,6 @@ test('TRD 8.8: Alt+↓ and Alt+↑ move between direct messages', async ({ page,
   await expect(page).toHaveURL(new RegExp(DM_SARA + '$'));
   await page.keyboard.press('Alt+ArrowUp');
   await expect(page).toHaveURL(new RegExp(DM_AHMED + '$'));
+  await page.keyboard.press('Alt+ArrowUp'); // F6: the Groups section is above
+  await expect(page).toHaveURL(new RegExp(GROUP_RELEASE + '$'));
 });
diff --git a/src/features/conversations/ui/ConversationListItem.test.tsx b/src/features/conversations/ui/ConversationListItem.test.tsx
--- a/src/features/conversations/ui/ConversationListItem.test.tsx
+++ b/src/features/conversations/ui/ConversationListItem.test.tsx
@@ -55,3 +55,39 @@ it('TRD 8.11: cached organization names win over the old preview', () => {
   );
   expect(screen.getByRole('link')).toHaveTextContent('احمد');
 });
+it('GRP-12: a group item shows its own name (any direction) and a system preview without names', () => {
+  const { wrapper } = withQuery(vi.fn());
+  render(
+    <MemoryRouter>
+      <ul>
+        <ConversationListItem
+          orgId="o"
+          meId="me"
+          conversation={{
+            ...conversation,
+            kind: 'GROUP',
+            name: 'تیم انتشار 🚀',
+            otherUserId: null,
+            memberCount: 4,
+            lastMessage: {
+              id: 'm',
+              seq: 42,
+              kind: 'SYSTEM',
+              senderId: null,
+              version: 1,
+              text: null,
+              textTruncated: false,
+              createdAt: '2026-12-08T10:00:00Z',
+              editedAt: null,
+              deletedAt: null,
+              system: { type: 'membersAdded', actorId: 'p', userIds: ['q'], name: null },
+            },
+          }}
+        />
+      </ul>
+    </MemoryRouter>,
+    { wrapper },
+  );
+  expect(screen.getByText('تیم انتشار 🚀')).toHaveAttribute('dir', 'auto');
+  expect(screen.getByRole('link')).toHaveTextContent(en.conversations.systemPreview.membersAdded);
+});
```

- `GRP-12: a group item shows its own name (any direction) and a system preview without names`.
- `CHT-10: the sidebar lists …` (changed): the group is in the Groups region.
- `TRD 8.8: Alt+↓ and Alt+↑ move through the sidebar: groups, then direct messages` (changed).

**How to check it yourself.** As Mehmet: the sidebar shows "Groups" with "Release team" and its unread badge, then
"Direct messages". In DevTools › Accessibility the two sections are regions named "Groups" and "Direct messages".
Network: one `GET /conversations` for both sections.

**Common mistakes.** Two `useQuery` calls without `select` (every list change re-renders both sections). Rendering the
loading or error state twice (one per section): the component shows it once for the whole list.

**Review checklist.** `groupAction` is optional (PR 05 fills it); a group item has `dir="auto"` on its name; one "Show
more" button.

#### Step 2.3 — My own SYSTEM change is read

**Why.** When I add, remove, rename or create, the server moves **my** read position to that SYSTEM message, but sends
no `conversation.read` (backend TRD 8.5–8.7). Without this step my other devices would show "1 unread" for my own change
until the next REST refresh (Q12). The rule mirrors the server exactly: the actor has read it; `creatorChanged` has no
actor and stays unread for everyone.

**Concepts.** E1 (pure reducers). TRD 7.5.

**Files.** `src/features/conversations/model/conversation-list.ts` and its test.

**Key code.**

```diff
diff --git a/src/features/conversations/model/conversation-list.ts b/src/features/conversations/model/conversation-list.ts
--- a/src/features/conversations/model/conversation-list.ts
+++ b/src/features/conversations/model/conversation-list.ts
@@ -166,8 +166,11 @@ export function conversationAfterMessage(
 ): Conversation {
   const isNewest = message.seq >= item.lastSeq;
   const lastSeq = maxSeq(item.lastSeq, message.seq);
-  const lastReadSeq =
-    message.senderId === meId ? maxSeq(item.lastReadSeq, message.seq) : item.lastReadSeq;
+  // My own message is read. F6 (Q12): so is a SYSTEM message about MY change (I added, removed, renamed, created):
+  // the server advances the actor's read position in the same transaction and sends no conversation.read for it
+  // (backend TRD 8.5–8.7). A change without an actor (creatorChanged) stays unread for everyone (GRP-12).
+  const mine = message.senderId === meId || (meId !== '' && message.system?.actorId === meId);
+  const lastReadSeq = mine ? maxSeq(item.lastReadSeq, message.seq) : item.lastReadSeq;
   const replacesPreview =
     isNewest && (item.lastMessage?.id !== message.id || message.version > item.lastMessage.version);
   const next: Conversation = {
```

**Tests.**

```diff
diff --git a/src/features/conversations/model/conversation-list.test.ts b/src/features/conversations/model/conversation-list.test.ts
--- a/src/features/conversations/model/conversation-list.test.ts
+++ b/src/features/conversations/model/conversation-list.test.ts
@@ -1,10 +1,11 @@
 import { describe, it, expect } from 'vitest';
-import type { Conversation } from '@/shared/api';
+import type { Conversation, Message } from '@/shared/api';
 import {
   firstPage,
   applyRead,
   appendPage,
   conversationAfterRead,
+  conversationAfterMessage,
   type ConversationPage,
 } from './conversation-list';
 
@@ -54,3 +55,44 @@ describe('conversationAfterRead (F5, CHT-11)', () => {
     expect(conversationAfterRead(item, 3)).toBe(item);
   });
 });
+
+describe('GRP-12: SYSTEM messages and my read position', () => {
+  const group: Conversation = {
+    id: 'g',
+    kind: 'GROUP',
+    createdAt: '2026-12-08T10:00:00Z',
+    lastMessage: null,
+    lastSeq: 5,
+    lastReadSeq: 5,
+    unreadCount: 0,
+    memberCount: 3,
+    name: 'Release team',
+    lastMessageAt: '2026-12-08T10:00:00Z',
+    creatorId: 's',
+    otherUser: null,
+    otherUserId: null,
+  };
+  const system = (seq: number, actorId: string | null): Message => ({
+    id: `m${String(seq)}`,
+    seq,
+    kind: 'SYSTEM',
+    senderId: null,
+    clientMessageId: null,
+    text: null,
+    version: 1,
+    createdAt: '2026-12-08T10:05:00Z',
+    editedAt: null,
+    deletedAt: null,
+    system: {
+      type: actorId === null ? 'creatorChanged' : 'membersAdded',
+      actorId,
+      userIds: ['x'],
+      name: null,
+    },
+  });
+  it('GRP-12: a change that I made is read at once; someone else’s change counts as unread', () => {
+    expect(conversationAfterMessage(group, system(6, 'me'), 'me').unreadCount).toBe(0);
+    expect(conversationAfterMessage(group, system(6, 's'), 'me').unreadCount).toBe(1);
+    expect(conversationAfterMessage(group, system(6, null), 'me').unreadCount).toBe(1);
+  });
+});
```

**How to check it yourself.** After PR 08, with two Mehmet tabs: add someone in tab A; tab B's badge for the group does
not go up.

**Common mistakes.** Treating every SYSTEM message as read (GRP-12: they count as unread for the others).

**Review checklist.** `meId !== ''` guards the preview page, which has no signed-in person.

### PR 03 — Group rules and the group API (`mf6/pr03`)

#### Step 3.1 — Group rules and the people filter (pure)

**Why.** The dialogs check names and lists before they send (early feedback; the server stays the authority). They
send the value the server would store (normalized), map indexed errors back to people (Q8), choose the leave note (Q11),
and filter the picker's people. All of it is pure and unit-tested.

**Concepts.** H8 (why the error mapping needs the sent list). Backend TRD 12.7.

**Files.** `src/features/groups/model/group-rules.ts`, `src/features/groups/model/people-filter.ts` (new) and their
tests.

**Key code.**

```ts
// src/features/groups/model/group-rules.ts
import type { FieldViolation } from '@/shared/api';
import { codePoints, hasLineSeparator, isJavaBlank, normalizeSingleLine } from '@/shared/lib/text';

/** GRP-02, backend TRD 12.7: a single-line name of 1–80 code points after normalization (Cc removed, NFC, trimmed). */
export const GROUP_NAME_MAX = 80;
/** GRP-03 (Q5): the default limit `lalo.chat.groups.max-members`, creator included. The server decides (GROUP_FULL). */
export const GROUP_MAX_MEMBERS = 100;
/** Create: at least 1 and at most 99 other people (backend TRD 8.5). */
export const CREATE_MAX_PEOPLE = GROUP_MAX_MEMBERS - 1;
/** Add: 1–50 people per request (backend TRD 8.6, AddMembersRequest maxItems). */
export const ADD_MAX_PEOPLE = 50;

export type GroupNameProblem = 'NOT_BLANK' | 'SIZE' | 'PATTERN';

/** The value the server would store (backend Text.singleLine), so the request carries exactly that. */
export const normalizeGroupName = normalizeSingleLine;

/** Client checks in the server's order and terms (backend TRD 9.4). The server stays the authority. */
export function checkGroupName(name: string): GroupNameProblem | null {
  if (isJavaBlank(name)) return 'NOT_BLANK';
  if (codePoints(name) > GROUP_NAME_MAX) return 'SIZE';
  if (hasLineSeparator(name)) return 'PATTERN';
  return null;
}

/**
 * Backend TRD 9.4: group admission errors (422 NOT_ACTIVE_MEMBERS, 403 REMOVED_BY_CREATOR) name each rejected entry
 * by its position: `memberIds[2]` is the third ID of the request. Map them back to people, so the dialog can mark
 * those chips. `ids` must be the list that was SENT (the attempt's body), not the current selection.
 */
export function problemsByPerson(
  errors: readonly FieldViolation[],
  field: 'memberIds' | 'userIds',
  ids: readonly string[],
): ReadonlyMap<string, string> {
  const result = new Map<string, string>();
  const pattern = new RegExp(`^${field}\\[(\\d+)\\]$`, 'u');
  for (const error of errors) {
    const index = pattern.exec(error.field)?.[1];
    const id = index === undefined ? undefined : ids[Number(index)];
    if (id !== undefined && !result.has(id)) result.set(id, error.reason);
  }
  return result;
}

/** GRP-10 (Q11): which note the leave confirmation shows. */
export type LeaveNote = 'last' | 'creator' | null;
export function leaveNote(input: {
  readonly isCreator: boolean;
  readonly memberCount: number;
}): LeaveNote {
  if (input.memberCount <= 1) return 'last'; // the group closes (GRP-10, GRP-24)
  return input.isCreator ? 'creator' : null; // the role moves to the longest member
}

/** Add or remove one person; never more than `max`, never twice (backend TRD 12.7: distinct IDs). */
export function toggleChoice(
  selected: readonly string[],
  userId: string,
  max: number,
): readonly string[] {
  if (selected.includes(userId)) return selected.filter((id) => id !== userId);
  return selected.length >= max ? selected : [...selected, userId];
}
```

```ts
// src/features/groups/model/people-filter.ts
import type { PersonName } from '@/shared/api';

/**
 * The people picker's list (F6 Q4): active members except me, sorted by the label people see (TRD 8.11), filtered by
 * what the person typed. Matching ignores case and a leading "@", and compares composed (NFC) text, so "@IN",
 * "ines" and a Persian nickname all match. Pure, so the combobox UI stays small.
 */
const COLLATOR = new Intl.Collator('en', { sensitivity: 'base' });
const fold = (text: string) => text.normalize('NFC').toLocaleLowerCase('en');

/** The label people see (TRD 8.11) without its "@", so usernames sort among nicknames. */
function sortKey(person: PersonName, visibleNickname: (nickname: string | null) => boolean) {
  return visibleNickname(person.nickname) ? (person.nickname ?? '') : (person.username ?? '');
}

export function filterPeople(
  people: readonly PersonName[],
  query: string,
  options: {
    readonly meId: string;
    readonly visibleNickname: (nickname: string | null) => boolean;
  },
): readonly PersonName[] {
  const me = options.meId.toLowerCase();
  const wanted = fold(query.trim()).replace(/^@/u, '');
  const matches = people
    .filter((p) => p.status === 'ACTIVE' && p.userId.toLowerCase() !== me)
    .filter(
      (p) =>
        wanted === '' ||
        fold(p.username ?? '').includes(wanted) ||
        (options.visibleNickname(p.nickname) && fold(p.nickname ?? '').includes(wanted)),
    );
  return [...matches].sort((a, b) =>
    COLLATOR.compare(sortKey(a, options.visibleNickname), sortKey(b, options.visibleNickname)),
  );
}
```

**Tests.**

```ts
// src/features/groups/model/group-rules.test.ts
import { describe, expect, it } from 'vitest';
import {
  checkGroupName,
  CREATE_MAX_PEOPLE,
  leaveNote,
  normalizeGroupName,
  problemsByPerson,
  toggleChoice,
} from './group-rules';

describe('GRP-02: group names', () => {
  it.each([
    ['Release team', null],
    ['تیم انتشار', null],
    ['🚀'.repeat(80), null], // 80 code points (160 UTF-16 units)
    ['x'.repeat(81), 'SIZE'],
    ['', 'NOT_BLANK'],
    ['\u00a0', 'NOT_BLANK'], // trimmed like every single-line name (backend TRD 12.7)
    ['a\u2028b', 'PATTERN'],
  ])('GRP-02: %j → %s', (name, problem) => {
    expect(checkGroupName(normalizeGroupName(name))).toBe(problem);
  });
  it('GRP-02: normalization trims spaces, removes controls and composes (NFC)', () => {
    expect(normalizeGroupName('  Cafe\u0301\u0007 team ')).toBe('Café team');
  });
});

it('GRP-04: indexed errors map back to the people that were sent', () => {
  const problems = problemsByPerson(
    [
      { field: 'memberIds[2]', reason: 'NOT_ACTIVE_MEMBERS', message: 'x' },
      { field: 'memberIds[0]', reason: 'NOT_ACTIVE_MEMBERS', message: 'x' },
      { field: 'name', reason: 'SIZE', message: 'x' },
      { field: 'userIds[1]', reason: 'REMOVED_BY_CREATOR', message: 'x' },
    ],
    'memberIds',
    ['a', 'b', 'c'],
  );
  expect([...problems]).toEqual([
    ['c', 'NOT_ACTIVE_MEMBERS'],
    ['a', 'NOT_ACTIVE_MEMBERS'],
  ]);
});

it('GRP-10: the leave note: last member, creator, or none', () => {
  expect(leaveNote({ isCreator: true, memberCount: 1 })).toBe('last');
  expect(leaveNote({ isCreator: true, memberCount: 3 })).toBe('creator');
  expect(leaveNote({ isCreator: false, memberCount: 3 })).toBeNull();
});

it('GRP-03: a choice never repeats a person and stops at the limit', () => {
  const full = Array.from({ length: CREATE_MAX_PEOPLE }, (_, i) => String(i));
  expect(toggleChoice(full, 'new', CREATE_MAX_PEOPLE)).toBe(full);
  expect(toggleChoice(['a'], 'a', 2)).toEqual([]);
  expect(toggleChoice(['a'], 'b', 2)).toEqual(['a', 'b']);
});
```

```ts
// src/features/groups/model/people-filter.test.ts
import { expect, it } from 'vitest';
import type { PersonName } from '@/shared/api';
import { hasVisibleNickname } from '@/features/members';
import { filterPeople } from './people-filter';

const person = (userId: string, username: string, nickname: string | null): PersonName => ({
  userId,
  username,
  nickname,
  status: 'ACTIVE',
});
const PEOPLE = [
  person('me', 'mehmet', null),
  person('i', 'ines', null),
  person('a', 'ahmed', 'احمد'),
  person('s', 'sara', 'Sara'),
  person('z', 'zero', '\u200b\u200b'), // invisible nickname: shown as @zero (TRD 8.11)
  { ...person('l', 'lea', 'Lea'), status: 'REMOVED' },
];
const ids = (query: string) =>
  filterPeople(PEOPLE, query, { meId: 'ME', visibleNickname: hasVisibleNickname }).map(
    (p) => p.userId,
  );

it('GRP-04: the picker offers active members except me, sorted by the label people see', () => {
  expect(ids('')).toEqual(['i', 's', 'z', 'a']); // ines, Sara, zero, احمد (English collation, "@" ignored)
});
it('GRP-01: typing matches a username with or without "@", or a visible nickname, in any case', () => {
  expect(ids('@IN')).toEqual(['i']);
  expect(ids('sar')).toEqual(['s']);
  expect(ids('احم')).toEqual(['a']);
  expect(ids('\u200b')).toEqual([]); // an invisible nickname never matches
});
```

**How to check it yourself.** `npx vitest run src/features/groups/model`. Try a name in the test table: `'🚀'.repeat(80)`
passes (80 code points), `'x'.repeat(81)` fails, a no-break space alone is blank after trimming.

**Common mistakes.** Counting `name.length` (UTF-16 units: an emoji counts 2). Setting `maxLength={80}` on the input:
the browser counts UTF-16 units too, so 41 emoji would be cut. Matching invisible nicknames in the filter (they show as
`@username`, TRD 8.11).

**Review checklist.** The limits are constants with their sources; `problemsByPerson` uses the sent list.

#### Step 3.2 — Catch-up after my change, and names for pushed messages

**Why.** Two timeline helpers. `catchUpTimeline`: after my own add, remove or rename the answer (or the summary) names
the new last `seq`; an open timeline at the live end fills up to it at once, so my system row shows even when the push is
late or lost. `repairNames` (Q3): a pushed message carries IDs only; when a timeline on screen shows a person the people
entry does not know, one history read of that single message brings the names (every history page carries `people`).

**Concepts.** G7 (REST stays the source of truth, F5), H12. TRD 7.6 (gap fill), backend TRD 9.2 (history `people`).

**Files.** `src/features/timeline/api/live.ts`, `src/features/timeline/index.ts`, `src/features/timeline/api/live.test.ts`.

**Key code.**

```diff
diff --git a/src/features/timeline/api/live.ts b/src/features/timeline/api/live.ts
--- a/src/features/timeline/api/live.ts
+++ b/src/features/timeline/api/live.ts
@@ -7,7 +7,11 @@ import {
   mutationKeys,
   isApiError,
   ErrorCodes,
+  NO_PEOPLE,
+  type People,
 } from '@/shared/api';
+import type { Seq } from '@/shared/lib/seq';
+import { personIdsOf } from '../model/system-message';
 import { fillGap, type GapFill } from '../model/gap-fill';
 import {
   type Gap,
@@ -205,3 +209,53 @@ export async function reconcileTimeline(
     w === undefined ? w : refreshRange(w, page.items),
   );
 }
+
+/**
+ * F6: after my own group change (add, remove, rename) the answer names the new last `seq` (or REST does). Bring a
+ * timeline on screen at the live end up to it now, so "You added احمد." shows even when the push is late or lost.
+ * The push of the same SYSTEM message is deduplicated by id (FQA-08).
+ */
+export async function catchUpTimeline(
+  api: LaloApiClient,
+  client: QueryClient,
+  orgId: string,
+  conversationId: string,
+  seq: Seq,
+): Promise<void> {
+  await afterFirstLoad(api, client, orgId, conversationId);
+  const current = client.getQueryData<TimelineWindow>(queryKeys.timeline(orgId, conversationId));
+  if (current === undefined || current.hasNewer) return; // away from the live end: "Jump to latest" covers it
+  const last = current.messages.at(-1)?.seq ?? 0;
+  if (last >= seq || !onScreen(entry(client, orgId, conversationId))) return;
+  await fillThenInsert(
+    api,
+    client,
+    orgId,
+    conversationId,
+    { afterSeq: last, beforeSeq: seq + 1 },
+    null,
+  );
+}
+
+/**
+ * F6 (Q3): a pushed message carries IDs, not names (AsyncAPI: "Get names over REST"). When a timeline on screen shows
+ * a person the people entry does not know yet — a new member's first message, the people of a SYSTEM message — read
+ * that one message over REST: every history page carries the names of the people it mentions (backend TRD 9.2).
+ * Until then the row says "someone". A failure leaves it so; the next history read brings the names.
+ */
+export async function repairNames(
+  api: LaloApiClient,
+  client: QueryClient,
+  orgId: string,
+  conversationId: string,
+  message: Message,
+): Promise<void> {
+  if (!onScreen(entry(client, orgId, conversationId))) return;
+  const people = client.getQueryData<People>(queryKeys.people(orgId)) ?? NO_PEOPLE;
+  if (personIdsOf(message).every((id) => Object.hasOwn(people, id))) return;
+  await readLiveHistory(api, client, orgId, conversationId, {
+    afterSeq: message.seq - 1,
+    beforeSeq: message.seq + 1,
+    limit: 1,
+  });
+}
diff --git a/src/features/timeline/index.ts b/src/features/timeline/index.ts
--- a/src/features/timeline/index.ts
+++ b/src/features/timeline/index.ts
@@ -21,4 +21,7 @@ export { timelineQuery } from './api/queries';
 
 // F5: real-time writers and the visible range (TRD 7.6, 7.8.5)
 export { applyLiveMessage, applyLivePatch, reconcileTimeline } from './api/live';
+// F6: group changes and names in pushed messages; system sentences
+export { catchUpTimeline, repairNames } from './api/live';
+export { changesMembers } from './model/system-message';
 export { reportVisibleRange, seqRangeOf, type SeqRange } from './model/visible-range';
```

**Tests.**

```diff
diff --git a/src/features/timeline/api/live.test.ts b/src/features/timeline/api/live.test.ts
--- a/src/features/timeline/api/live.test.ts
+++ b/src/features/timeline/api/live.test.ts
@@ -1,7 +1,7 @@
 import { expect, it, vi } from 'vitest';
 import { QueryClient, QueryObserver } from '@tanstack/react-query';
-import { createApiClient, queryKeys } from '@/shared/api';
-import { applyLiveMessage } from './live';
+import { createApiClient, queryKeys, type Message, type People } from '@/shared/api';
+import { applyLiveMessage, catchUpTimeline, repairNames } from './live';
 import { timelineQuery } from './queries';
 import { message, page } from '../model/fixtures.test-data';
 import type { TimelineWindow } from '../model/timeline-window';
@@ -30,3 +30,65 @@ it('FQA-08: a message that arrives while the first page loads waits for that pag
   expect(fetch).toHaveBeenCalledOnce(); // joined the running request
   unsubscribe();
 });
+
+/** A timeline on screen (an observer) at the live end with messages 1–2; `respond` answers every request. */
+async function onScreenTimeline(respond: (url: URL) => Response) {
+  const urls: URL[] = [];
+  const fetch = vi.fn((request: Request) => {
+    const url = new URL(request.url);
+    urls.push(url);
+    return Promise.resolve(urls.length === 1 ? Response.json(page(2, 1)) : respond(url));
+  });
+  const api = createApiClient({ baseUrl: '/', fetch });
+  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
+  const unsubscribe = new QueryObserver(client, timelineQuery(api, 'o', 'c')).subscribe(
+    () => undefined,
+  );
+  await vi.waitFor(() => {
+    expect(client.getQueryData(queryKeys.timeline('o', 'c'))).toBeDefined();
+  });
+  return { api, client, urls, unsubscribe };
+}
+const seqs = (client: QueryClient) =>
+  client.getQueryData<TimelineWindow>(queryKeys.timeline('o', 'c'))?.messages.map((m) => m.seq);
+
+it('GRP-05: after my own change the open timeline catches up to the answer’s seq at once', async () => {
+  const { api, client, urls, unsubscribe } = await onScreenTimeline(() =>
+    Response.json({ items: [message(3)], people: [], hasMore: false }),
+  );
+  await catchUpTimeline(api, client, 'o', 'c', 3);
+  expect(seqs(client)).toEqual([1, 2, 3]);
+  expect(urls[1]?.searchParams.get('afterSeq')).toBe('2');
+  expect(urls[1]?.searchParams.get('beforeSeq')).toBe('4');
+  await catchUpTimeline(api, client, 'o', 'c', 3); // already there: no request
+  expect(urls).toHaveLength(2);
+  unsubscribe();
+});
+
+it('GRP-12: a pushed message that names an unknown person reads that one message for its names', async () => {
+  const system: Message = {
+    ...message(3),
+    kind: 'SYSTEM',
+    senderId: null,
+    text: null,
+    system: { type: 'membersAdded', actorId: 'sara', userIds: ['ahmed'], name: null },
+  };
+  const { api, client, urls, unsubscribe } = await onScreenTimeline(() =>
+    Response.json({
+      items: [system],
+      hasMore: false,
+      people: [
+        { userId: 'sara', username: 'sara', nickname: 'Sara', status: 'ACTIVE' },
+        { userId: 'ahmed', username: 'ahmed', nickname: 'احمد', status: 'ACTIVE' },
+      ],
+    }),
+  );
+  await repairNames(api, client, 'o', 'c', system);
+  expect(urls[1]?.searchParams.get('afterSeq')).toBe('2');
+  expect(urls[1]?.searchParams.get('beforeSeq')).toBe('4');
+  expect(urls[1]?.searchParams.get('limit')).toBe('1');
+  expect(client.getQueryData<People>(queryKeys.people('o'))?.ahmed?.nickname).toBe('احمد');
+  await repairNames(api, client, 'o', 'c', system); // known now: no second request
+  expect(urls).toHaveLength(2);
+  unsubscribe();
+});
```

- `GRP-05: after my own change the open timeline catches up to the answer’s seq at once` — one request
  `afterSeq=2&beforeSeq=4`; a second call does nothing.
- `GRP-12: a pushed message that names an unknown person reads that one message for its names` — `limit=1`, the people
  entry gets "احمد"; a second call does nothing.

**How to check it yourself.** `npx vitest run src/features/timeline/api/live.test.ts`. In the app after PR 06: DevTools
› Network, add someone; after the `POST …/members` you see `GET …/conversations/{id}` (the summary) and `GET
…/messages?…afterSeq=…&beforeSeq=…` (the catch-up).

**Common mistakes.** Catching up a window that is away from the live end (`hasNewer`): it would put a message after a
gap. Repairing names for a timeline nobody looks at (the next open loads names anyway).

**Review checklist.** Both helpers use the history mutation key (`readLiveHistory`), so access loss runs the exits
(F5 D-17); both return early when not on screen.

#### Step 3.3 — The group API: members query and five mutations

**Why.** One place for every group request, with the retry rule of 4.5 and the cache effects of 4.3. The dialogs only
call `mutate()` and read the state.

**Concepts.** H8, H11, H12; E5 (mutation scope and retry, F4); C5 (Idempotency-Key in variables, F2).

**Files.** `src/features/groups/api/{queries,after-change,mutations}.ts` (new).

**Key code.**

```ts
// src/features/groups/api/queries.ts
import { infiniteQueryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  unwrapPage,
  writePeople,
  personOfGroupMember,
  type GroupMember,
  type LaloApiClient,
} from '@/shared/api';

/** backend TRD 9.2: 1–100 rows per page, ordered by user ID; a group has at most 100 members by default. */
const PAGE_SIZE = 100;
const FIRST_PAGE: string | null = null;

/**
 * GRP-15: the group members with the creator's role (TRD 7.4: ['org', orgId, 'conversation', id, 'members'], 30 s).
 * A read-mostly list: pages with "Show more", not virtualized (TRD 8.7). Every page updates the people entry (TRD 8.11).
 * The key sits under the conversation, so the conversation exit removes it too (TRD 7.9).
 */
export function groupMembersQuery(api: LaloApiClient, orgId: string, conversationId: string) {
  return infiniteQueryOptions({
    queryKey: queryKeys.groupMembers(orgId, conversationId),
    queryFn: async ({ pageParam, signal, client }) => {
      const page = await unwrapPage<GroupMember>(
        api.GET('/v1/orgs/{orgId}/conversations/{id}/members', {
          params: {
            path: { orgId, id: conversationId },
            query: { limit: PAGE_SIZE, ...(pageParam === null ? {} : { cursor: pageParam }) },
          },
          signal,
        }),
      );
      if (!signal.aborted) writePeople(client, orgId, page.items.map(personOfGroupMember));
      return page;
    },
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}
```

```ts
// src/features/groups/api/after-change.ts
import type { QueryClient } from '@tanstack/react-query';
import { queryKeys, type Conversation, type LaloApiClient } from '@/shared/api';
import { toSeq, type Seq } from '@/shared/lib/seq';
import { refreshConversation } from '@/features/conversations';
import { catchUpTimeline } from '@/features/timeline';

/**
 * After MY group change succeeded (add, remove): the answer has no summary (remove: 204; add: counts only), so
 * read the summary over REST (member count, my read position, the preview), mark the member list stale (it reloads
 * if the details are open), and bring an open timeline up to the change's SYSTEM message. Never throws: the change
 * itself succeeded, and the cache hooks already handled a failed read (TRD 7.9).
 */
export async function afterGroupChange(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  seq: Seq | null,
): Promise<void> {
  void client.invalidateQueries(
    { queryKey: queryKeys.groupMembers(orgId, conversationId), exact: true },
    { cancelRefetch: false },
  );
  try {
    await refreshConversation(api, client, orgId, conversationId);
    const detail = client.getQueryData<Conversation>(queryKeys.conversation(orgId, conversationId));
    const target = seq ?? (detail === undefined ? null : toSeq(detail.lastSeq));
    if (target !== null) await catchUpTimeline(api, client, orgId, conversationId, target);
  } catch {
    // REST repairs it later (reconcile, polling, the next open). The global handlers saw any access loss.
  }
}
```

```ts
// src/features/groups/api/mutations.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  checkConversation,
  ErrorCodes,
  isApiError,
  mutationKeys,
  queryKeys,
  shouldRetryIdempotentPost,
  shouldRetryIdempotentWrite,
  unwrap,
  unwrapModel,
  useApiClient,
  writeRetryDelay,
  type AddMembersResult,
  type Conversation,
} from '@/shared/api';
import type { IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { toSeq } from '@/shared/lib/seq';
import { refreshConversation, writeConversation } from '@/features/conversations';
import { catchUpTimeline } from '@/features/timeline';
import { afterGroupChange } from './after-change';

export interface CreateGroupBody {
  readonly name: string;
  readonly memberIds: readonly string[];
}
export interface AddPeopleBody {
  readonly userIds: readonly string[];
}

/** The people picker's source may hold someone who left meanwhile (422 NOT_ACTIVE_MEMBERS): reload it. */
function onAdmissionError(client: ReturnType<typeof useQueryClient>, orgId: string) {
  return (error: unknown) => {
    if (isApiError(error) && error.is(ErrorCodes.NOT_ACTIVE_MEMBERS))
      void client.invalidateQueries({ queryKey: queryKeys.membersAll(orgId) });
  };
}

/** The creator changed meanwhile (403 NOT_GROUP_CREATOR): reload the summary and the members (GRP-10). */
function onCreatorError(
  api: ReturnType<typeof useApiClient>,
  client: ReturnType<typeof useQueryClient>,
  orgId: string,
  conversationId: string,
) {
  return (error: unknown) => {
    if (!isApiError(error) || !error.is(ErrorCodes.NOT_GROUP_CREATOR)) return;
    void refreshConversation(api, client, orgId, conversationId).catch(() => undefined);
    void client.invalidateQueries({ queryKey: queryKeys.groupMembers(orgId, conversationId) });
  };
}

/**
 * GRP-01–GRP-04: POST /groups with an Idempotency-Key per action (TRD 7.3, F2 C5). The key travels in the
 * variables, so TanStack's retries send the same one; the dialog makes the attempt once per click (nextAttempt).
 */
export function useCreateGroupMutation(orgId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.createGroup(orgId),
    mutationFn: async ({ key, body }: IdempotentAttempt<CreateGroupBody>) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.POST('/v1/orgs/{orgId}/conversations/groups', {
            params: { path: { orgId }, header: { 'Idempotency-Key': key } },
            body: { name: body.name, memberIds: [...body.memberIds] },
          }),
        ),
      ),
    retry: shouldRetryIdempotentPost, // network, 408, 5xx, 409 IDEMPOTENCY_KEY_IN_USE; never 429
    retryDelay: writeRetryDelay,
    onSuccess: (group) => {
      writeConversation(client, orgId, group); // the sidebar shows it at once; the page opens it next
    },
    onError: onAdmissionError(client, orgId),
  });
}

/** GRP-05, GRP-06, GRP-11: add 1–50 people. Every member may add; the dialog warns first (Q6). */
export function useAddPeopleMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const onAdmission = onAdmissionError(client, orgId);
  return useMutation({
    mutationKey: mutationKeys.addToGroup(orgId, conversationId),
    mutationFn: async ({ key, body }: IdempotentAttempt<AddPeopleBody>) => {
      const result = await unwrapModel<AddMembersResult>(
        api.POST('/v1/orgs/{orgId}/conversations/{id}/members', {
          params: { path: { orgId, id: conversationId }, header: { 'Idempotency-Key': key } },
          body: { userIds: [...body.userIds] },
        }),
      );
      if (result.seq !== null) toSeq(result.seq); // FE-ADR-010 at the boundary
      return result;
    },
    retry: shouldRetryIdempotentPost,
    retryDelay: writeRetryDelay,
    onSuccess: (result) => {
      // Nobody new (seq null): nothing changed on the server (backend TRD 8.6 step 4.5).
      if (result.seq !== null)
        void afterGroupChange(api, client, orgId, conversationId, toSeq(result.seq));
    },
    onError: (error) => {
      onAdmission(error);
      onCreatorError(api, client, orgId, conversationId)(error);
    },
  });
}

/**
 * GRP-07: the creator removes one person. DELETE repeats safely (TRD 7.3): after a lost 204 the retry gets
 * 404 NOT_A_GROUP_MEMBER, which means "already removed" (Q10).
 */
export function useRemoveFromGroupMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.removeFromGroup(orgId, conversationId),
    mutationFn: ({ userId }: { readonly userId: string }) =>
      unwrap(
        api.DELETE('/v1/orgs/{orgId}/conversations/{id}/members/{userId}', {
          params: { path: { orgId, id: conversationId, userId } },
        }),
      ),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    onSuccess: () => {
      void afterGroupChange(api, client, orgId, conversationId, null);
    },
    onError: (error) => {
      if (isApiError(error) && error.is(ErrorCodes.NOT_A_GROUP_MEMBER))
        void afterGroupChange(api, client, orgId, conversationId, null);
      onCreatorError(api, client, orgId, conversationId)(error);
    },
  });
}

/**
 * GRP-09: leave. Never retried automatically (backend: @NotIdempotent; the caller loses access). The key is outside
 * the conversation prefix, so the global exit does not show "We could not find this conversation." for a manual retry
 * after a lost 204: the dialog treats that 404 as "you left" (Q10). The page runs the exit (onLeft).
 */
export function useLeaveGroupMutation(orgId: string) {
  const api = useApiClient();
  return useMutation({
    mutationKey: mutationKeys.leaveGroup(orgId),
    mutationFn: ({ conversationId }: { readonly conversationId: string }) =>
      unwrap(
        api.POST('/v1/orgs/{orgId}/conversations/{id}/leave', {
          params: { path: { orgId, id: conversationId } },
        }),
      ),
    retry: false,
  });
}

/** True when a leave failed only because I am already out (a retry after a lost 204, or another device). */
export function isAlreadyLeft(error: unknown): boolean {
  return isApiError(error) && error.is(ErrorCodes.CONVERSATION_NOT_FOUND);
}

/** GRP-19: the creator renames. The answer is the summary (also for an unchanged name, backend TRD 9.2). */
export function useRenameGroupMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.renameGroup(orgId, conversationId),
    mutationFn: async (name: string) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.PATCH('/v1/orgs/{orgId}/conversations/{id}', {
            params: { path: { orgId, id: conversationId } },
            body: { name },
          }),
        ),
      ),
    retry: shouldRetryIdempotentWrite, // the same name twice is a no-op (backend TRD 8.7)
    retryDelay: writeRetryDelay,
    onSuccess: (group) => {
      writeConversation(client, orgId, group);
      void catchUpTimeline(api, client, orgId, conversationId, toSeq(group.lastSeq)).catch(
        () => undefined,
      );
    },
    onError: onCreatorError(api, client, orgId, conversationId),
  });
}
```

**Tests.** Through the dialogs (PRs 05–08): the Idempotency-Key reuse and the new key, the indexed errors, the
`DELETE` and `POST /leave` paths, the catch-up. The mutation options themselves have no logic of their own to test.

**How to check it yourself.** After PR 05: DevTools › Network › the `POST …/groups` request › Headers: an
`Idempotency-Key` UUID. Throttle the network to "Offline" right after you click "Create group" and back to "No
throttling": the retry carries the same key and the response has `Idempotent-Replayed: true` if the first one reached the
server.

**Common mistakes.** Creating the key inside `mutationFn` (every retry would get a new key, H8). Returning the promise
of `afterGroupChange` from `onSuccess` (a failed summary read would turn a successful add into an error). Retrying leave.

**Review checklist.** Every mutation has a key from the factory; create and add use `shouldRetryIdempotentPost`;
remove and rename `shouldRetryIdempotentWrite`; leave `retry: false`; `toSeq()` checks `seq` at the boundary.

### PR 04 — The people picker (`mf6/pr04`)

#### Step 4.1 — Esc that a control inside the dialog already handled

**Why.** The first Esc in the picker closes its list (APG); the dialog must stay open. Chromium can still fire `cancel`
on the `<dialog>` for that key press, so the dialog needs to know that a child handled it (H10).

**Concepts.** H10.

**Files.** `src/shared/ui/Dialog.tsx`, `src/shared/ui/Dialog.test.tsx`.

**Key code.**

```diff
diff --git a/src/shared/ui/Dialog.tsx b/src/shared/ui/Dialog.tsx
--- a/src/shared/ui/Dialog.tsx
+++ b/src/shared/ui/Dialog.tsx
@@ -29,6 +29,8 @@ export function Dialog(props: DialogProps) {
   const { open, onClose, busy = false, initialFocus, fallbackFocus } = props;
   const ref = useRef<HTMLDialogElement>(null);
   const opener = useRef<HTMLElement | null>(null);
+  /** F6: a control inside handled Esc itself (a combobox closed its list): the dialog stays open (G1). */
+  const escapeHandled = useRef(false);
   const titleId = useId();
   const descriptionId = useId();
 
@@ -79,9 +81,21 @@ export function Dialog(props: DialogProps) {
       }
     }
 
+    // React handles keys at the root, after this element's own listeners: watch on window (the last stop of the
+    // bubble) whether a child called preventDefault() on Esc. Chromium then may still fire `cancel` in the same task.
+    function noteHandledEscape(event: KeyboardEvent): void {
+      if (event.key !== 'Escape' || !event.defaultPrevented) return;
+      escapeHandled.current = true;
+      setTimeout(() => {
+        escapeHandled.current = false; // a later task: the `cancel` of this key press has run by then
+      }, 0);
+    }
+
     dialog.addEventListener('keydown', wrapTab);
+    window.addEventListener('keydown', noteHandledEscape);
     return () => {
       dialog.removeEventListener('keydown', wrapTab);
+      window.removeEventListener('keydown', noteHandledEscape);
     };
   }, [open]);
   return (
@@ -91,7 +105,7 @@ export function Dialog(props: DialogProps) {
       aria-describedby={props.description === undefined ? undefined : descriptionId}
       onCancel={(event) => {
         event.preventDefault(); // React decides: the parent sets open=false
-        if (!busy) onClose();
+        if (!busy && !escapeHandled.current) onClose();
       }}
       onClose={() => {
         restoreFocus();
```

**Tests.**

```diff
diff --git a/src/shared/ui/Dialog.test.tsx b/src/shared/ui/Dialog.test.tsx
--- a/src/shared/ui/Dialog.test.tsx
+++ b/src/shared/ui/Dialog.test.tsx
@@ -44,3 +44,26 @@ it.each([true, false])('TRD 8.8: returns focus when opener was removed = %s', (r
   rerender(view(false, !removed));
   expect(removed ? fallback.current : opener).toHaveFocus();
 });
+
+it('TRD 8.8: Esc that a control inside already handled (a combobox list) does not close the dialog', () => {
+  vi.useFakeTimers();
+  const onClose = vi.fn();
+  render(
+    <Dialog open onClose={onClose} title="Pick">
+      <input
+        aria-label="Search"
+        onKeyDown={(event) => {
+          if (event.key === 'Escape') event.preventDefault();
+        }}
+      />
+    </Dialog>,
+  );
+  const dialog = screen.getByRole('dialog', { name: 'Pick' });
+  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search' }), { key: 'Escape' });
+  fireEvent(dialog, new Event('cancel', { cancelable: true }));
+  expect(onClose).not.toHaveBeenCalled();
+  vi.runAllTimers(); // the next Esc is the dialog's again
+  fireEvent(dialog, new Event('cancel', { cancelable: true }));
+  expect(onClose).toHaveBeenCalledOnce();
+  vi.useRealTimers();
+});
```

- `TRD 8.8: Esc that a control inside already handled (a combobox list) does not close the dialog` — fake timers; the
  next Esc closes it.

**How to check it yourself.** After PR 05: open "New group", click the People box, press ↓ (the list opens), press Esc
(the list closes, the dialog stays), press Esc again (the dialog closes and the focus is back on "+").

**Common mistakes.** Listening on the dialog element (React's handler has not run yet when the dialog's own listener
runs). Resetting the flag in a microtask (it is cleared before the `cancel` task).

**Review checklist.** The listener is removed on close; `busy` still blocks Esc.

#### Step 4.2 — The people picker (combobox)

**Why.** Create and add need a multi-select picker that works with a keyboard and a screen reader (TRD 8.8, WCAG 2.2
AA). Until F8 brings member search, the options come from the active member pages (Q4).

**Concepts.** H1, H2, H11, H16; E3 (memo rows, F4).

**Files.** `src/features/groups/ui/PeoplePicker.tsx` (new) and its test.

**Key code.**

```tsx
// src/features/groups/ui/PeoplePicker.tsx
import {
  memo,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import { personOfMember, useApiClient, type PersonName } from '@/shared/api';
import { Avatar } from '@/shared/ui';
import {
  hasVisibleNickname,
  initialSource,
  memberLabel,
  membersQuery,
  MemberName,
  useLabelString,
  usePerson,
} from '@/features/members';
import { filterPeople } from '../model/people-filter';
import { toggleChoice } from '../model/group-rules';

export interface PeoplePickerProps {
  readonly orgId: string;
  readonly meId: string;
  readonly label: string;
  readonly hint?: string;
  readonly selected: readonly string[];
  readonly onChange: (ids: readonly string[]) => void;
  readonly max: number;
  /** People who cannot be chosen (already in the group): shown disabled with a note. */
  readonly excluded?: ReadonlySet<string>;
  /** Per-person problems from the server (backend TRD 9.4 indexed errors), shown on their chips. */
  readonly problems?: ReadonlyMap<string, string>;
  readonly error?: string | undefined;
  readonly disabled?: boolean;
  readonly inputRef?: Ref<HTMLInputElement>;
}

const NONE: ReadonlySet<string> = new Set();
const NO_PROBLEMS: ReadonlyMap<string, string> = new Map();
const ACTIVE_ONLY = { status: 'ACTIVE' } as const; // allowed for every role (backend TRD 9.2)

/**
 * A multi-select people picker: the ARIA combobox pattern with a listbox popup (G1, APG). Focus stays in the text
 * box; ↑/↓ move the active option (aria-activedescendant), Enter chooses or unchooses it, Esc closes the list (and
 * does not close the dialog around it), Backspace in an empty box removes the last chosen person. Chosen people show
 * as buttons ("Remove @ines") in a list above the box.
 *
 * Until member search (F8) the options come from the active member pages; "Load more people" reads the next page
 * (Q4). F8 replaces the source and keeps this component.
 */
export function PeoplePicker({
  orgId,
  meId,
  label,
  hint,
  selected,
  onChange,
  max,
  excluded = NONE,
  problems = NO_PROBLEMS,
  error,
  disabled = false,
  inputRef,
}: PeoplePickerProps) {
  const { t } = useTranslation();
  const api = useApiClient();
  const members = useInfiniteQuery(membersQuery(api, orgId, ACTIVE_ONLY));
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (userId: string) => `${id}-option-${userId}`;

  const people = useMemo(
    () => members.data?.pages.flatMap((page) => page.items.map(personOfMember)) ?? [],
    [members.data],
  );
  const options = useMemo(
    () => filterPeople(people, query, { meId: meId, visibleNickname: hasVisibleNickname }),
    [people, query, meId],
  );
  const full = selected.length >= max;
  const choosable = (userId: string) =>
    !excluded.has(userId) && (!full || selected.includes(userId));
  const enabled = options.filter((o) => choosable(o.userId)).map((o) => o.userId);
  const activeId = active !== null && enabled.includes(active) ? active : null;

  function choose(userId: string) {
    if (!choosable(userId)) return;
    onChange(toggleChoice(selected, userId, max));
    setQuery(''); // ready for the next name
    setActive(userId);
  }
  function move(step: 1 | -1) {
    if (!open) setOpen(true);
    if (enabled.length === 0) return;
    const index = activeId === null ? -1 : enabled.indexOf(activeId);
    const next = index === -1 ? (step === 1 ? 0 : enabled.length - 1) : index + step;
    setActive(enabled[Math.min(enabled.length - 1, Math.max(0, next))] ?? null);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        move(-1);
        return;
      case 'Enter':
        if (open && activeId !== null) {
          event.preventDefault(); // choose; do not submit the form
          choose(activeId);
        }
        return;
      case 'Escape':
        if (open || query !== '') {
          // APG: Esc closes the list, then clears the box. The dialog closes only on the next Esc (Dialog, Step 4.1).
          event.preventDefault();
          event.stopPropagation();
          if (open) setOpen(false);
          else setQuery('');
        }
        return;
      case 'Backspace': {
        const last = selected.at(-1);
        if (query === '' && last !== undefined) onChange(selected.slice(0, -1));
        return;
      }
      default:
    }
  }
  // One handler for every option: it reads the person from data-user-id. mousedown, not click: focus stays in the box.
  const onOptionMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const userId = event.currentTarget.dataset.userId;
    if (userId !== undefined) choose(userId);
  };

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const statusId = `${id}-status`;
  const describedBy = [
    hint === undefined ? null : hintId,
    error === undefined ? null : errorId,
    statusId,
  ]
    .filter((part) => part !== null)
    .join(' ');
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-input`} className="font-medium text-ink">
        {label}
      </label>
      {selected.length > 0 && (
        <ul aria-label={t('groups.picker.selected')} className="flex flex-wrap gap-2 py-1">
          {selected.map((userId) => (
            <Chip
              key={userId}
              orgId={orgId}
              userId={userId}
              problem={problems.get(userId) ?? null}
              disabled={disabled}
              onRemove={(removed) => {
                onChange(selected.filter((x) => x !== removed));
              }}
            />
          ))}
        </ul>
      )}
      <input
        id={`${id}-input`}
        ref={inputRef}
        type="text"
        role="combobox"
        dir="auto"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && activeId !== null ? optionId(activeId) : undefined}
        aria-describedby={describedBy}
        aria-invalid={error === undefined ? undefined : true}
        readOnly={disabled}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onClick={() => {
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setOpen(false);
        }}
        className="rounded-md border border-line bg-surface px-3 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[invalid=true]:border-danger"
      />
      {/* Always in the page (hidden when closed), so aria-controls never points at nothing. */}
      <div
        id={listId}
        role="listbox"
        aria-label={t('groups.picker.options')}
        aria-multiselectable="true"
        hidden={!open}
        className="max-h-60 overflow-y-auto rounded-md border border-line bg-surface py-1"
      >
        {members.isPending ? (
          <p className="px-3 py-2 text-sm text-ink-muted">{t('groups.picker.loading')}</p>
        ) : options.length === 0 ? (
          <p className="px-3 py-2 text-sm text-ink-muted">{t('groups.picker.noMatches')}</p>
        ) : (
          options.map((person) => (
            <PickerOption
              key={person.userId}
              id={optionId(person.userId)}
              orgId={orgId}
              person={person}
              selected={selected.includes(person.userId)}
              disabled={!choosable(person.userId)}
              inGroup={excluded.has(person.userId)}
              active={person.userId === activeId}
              onMouseDown={onOptionMouseDown}
            />
          ))
        )}
      </div>
      {members.hasNextPage && (
        <button
          type="button"
          disabled={members.isFetchingNextPage}
          onClick={() => {
            void members.fetchNextPage();
          }}
          className="self-start text-sm text-accent underline"
        >
          {t('groups.picker.loadMore')}
        </button>
      )}
      {hint !== undefined && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
      <p id={statusId} aria-live="polite" className="text-sm text-ink-muted">
        {t('groups.picker.selectedCount', { count: selected.length })}
        {full && <> {t('groups.picker.max', { max: max })}</>}
      </p>
    </div>
  );
}

/** One option (memo, TRD 8.7). `tabIndex={-1}`: never in the Tab order; focus stays in the text box (G1). */
const PickerOption = memo(function PickerOption(props: {
  readonly id: string;
  readonly orgId: string;
  readonly person: PersonName;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly inGroup: boolean;
  readonly active: boolean;
  readonly onMouseDown: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  const { t } = useTranslation();
  const person = usePerson(props.orgId, props.person.userId, props.person) ?? props.person;
  return (
    <div
      id={props.id}
      role="option"
      tabIndex={-1}
      aria-selected={props.selected}
      aria-disabled={props.disabled}
      data-user-id={props.person.userId}
      data-active={props.active ? '' : undefined}
      onMouseDown={props.onMouseDown}
      className="flex cursor-pointer items-center gap-2 px-3 py-1.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-selected:font-semibold data-[active]:bg-accent-soft"
    >
      <Avatar id={props.person.userId} name={initialSource(memberLabel(person))} />
      <span className="min-w-0 flex-1 truncate">
        <MemberName person={person} />
      </span>
      {props.inGroup && <span className="text-xs text-ink-muted">{t('groups.inGroup')}</span>}
      {props.selected && (
        <span aria-hidden="true" className="text-accent">
          ✓
        </span>
      )}
    </div>
  );
});

function Chip(props: {
  readonly orgId: string;
  readonly userId: string;
  readonly problem: string | null;
  readonly disabled: boolean;
  readonly onRemove: (userId: string) => void;
}) {
  const { t } = useTranslation();
  const person = usePerson(props.orgId, props.userId);
  const name = useLabelString(person);
  return (
    <li
      data-problem={props.problem ?? undefined}
      className="flex items-center gap-1 rounded-full border border-line bg-surface-muted ps-3 pe-1 text-sm data-[problem]:border-danger"
    >
      {person === undefined ? name : <MemberName person={person} />}
      {props.problem !== null && (
        <span className="text-xs text-danger">
          {props.problem === 'REMOVED_BY_CREATOR'
            ? t('groups.personRemovedByCreator')
            : t('groups.personNotActive')}
        </span>
      )}
      <button
        type="button"
        disabled={props.disabled}
        aria-label={t('groups.picker.removeChip', { name })}
        onClick={() => {
          props.onRemove(props.userId);
        }}
        className="rounded-full px-2 hover:bg-surface focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        <span aria-hidden="true">×</span>
      </button>
    </li>
  );
}
```

**Tests.**

```tsx
// src/features/groups/ui/PeoplePicker.test.tsx
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { PeoplePicker } from './PeoplePicker';

const member = (userId: string, username: string, nickname: string | null) => ({
  userId,
  username,
  nickname,
});
const PAGE = {
  items: [
    member('me', 'mehmet', null),
    member('i', 'ines', null),
    member('a', 'ahmed', 'احمد'),
    member('s', 'sara', 'Sara'),
  ],
  nextCursor: null,
};

function setup(props: { max?: number; excluded?: ReadonlySet<string> } = {}) {
  const urls: string[] = [];
  const { wrapper } = withQuery((request) => {
    urls.push(request.url);
    return Promise.resolve(Response.json(PAGE));
  });
  const changes: (readonly string[])[] = [];
  function Host() {
    const [selected, setSelected] = useState<readonly string[]>([]);
    return (
      <PeoplePicker
        orgId="o"
        meId="me"
        label="People"
        selected={selected}
        onChange={(ids) => {
          changes.push(ids);
          setSelected(ids);
        }}
        max={props.max ?? 99}
        {...(props.excluded === undefined ? {} : { excluded: props.excluded })}
      />
    );
  }
  render(<Host />, { wrapper });
  const box = screen.getByRole('combobox', { name: 'People' });
  return { box, urls, changes };
}

it('GRP-01: the combobox names its list, opens with ↓ and points at the active option', async () => {
  const { box, urls } = setup();
  expect(box).toHaveAttribute('aria-expanded', 'false');
  expect(box).toHaveAttribute('aria-autocomplete', 'list');
  const list = screen.getByRole('listbox', { hidden: true });
  expect(box).toHaveAttribute('aria-controls', list.id); // exists even while closed
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(box).toHaveAttribute('aria-expanded', 'true');
  const options = within(screen.getByRole('listbox')).getAllByRole('option');
  expect(options).toHaveLength(3); // never me
  ['@ines', 'Sara', 'احمد'].forEach((name, index) => {
    expect(options[index]).toHaveAccessibleName(name);
  });
  expect(box).toHaveAttribute('aria-activedescendant', options[0]?.id);
  expect(new URL(urls[0] ?? '', 'http://x').searchParams.get('status')).toBe('ACTIVE');
});

it('GRP-01: Enter chooses the active option, keeps the list open and shows a chip', async () => {
  const { box, changes } = setup();
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(changes.at(-1)).toEqual(['s']);
  expect(screen.getByRole('option', { name: /Sara/ })).toHaveAttribute('aria-selected', 'true');
  const chips = screen.getByRole('list', { name: en.groups.picker.selected });
  expect(within(chips).getByRole('button', { name: 'Remove Sara' })).toBeVisible();
  expect(screen.getByText('1 person selected.')).toBeVisible();
});

it('GRP-01: typing filters; a mouse choice keeps focus in the box; Backspace removes the last chip', async () => {
  const { box, changes } = setup();
  await screen.findAllByRole('option', { hidden: true });
  box.focus();
  fireEvent.change(box, { target: { value: '@IN' } });
  const ines = screen.getByRole('option', { name: '@ines' });
  expect(screen.getAllByRole('option')).toHaveLength(1);
  fireEvent.mouseDown(ines);
  expect(changes.at(-1)).toEqual(['i']);
  expect(box).toHaveFocus();
  expect(box).toHaveValue(''); // cleared for the next name
  fireEvent.keyDown(box, { key: 'Backspace' });
  expect(changes.at(-1)).toEqual([]);
});

it('TRD 8.8: Esc closes the list first and is marked handled; the next Esc is left to the dialog', async () => {
  const { box } = setup();
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  // fireEvent returns false when a handler called preventDefault() (the Dialog then stays open, Step 4.1).
  expect(fireEvent.keyDown(box, { key: 'Escape' })).toBe(false);
  expect(box).toHaveAttribute('aria-expanded', 'false');
  expect(fireEvent.keyDown(box, { key: 'Escape' })).toBe(true);
});

it('GRP-05: people already in the group are disabled; the limit disables the rest', async () => {
  const { box, changes } = setup({ max: 1, excluded: new Set(['a']) });
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  const ahmed = screen.getByRole('option', { name: /احمد/ });
  expect(ahmed).toHaveAttribute('aria-disabled', 'true');
  expect(ahmed).toHaveTextContent(en.groups.inGroup);
  fireEvent.mouseDown(ahmed);
  expect(changes).toEqual([]);
  fireEvent.mouseDown(screen.getByRole('option', { name: '@ines' }));
  expect(screen.getByRole('option', { name: /Sara/ })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByText(/You can choose at most 1 people\./)).toBeVisible();
});
```

**How to check it yourself.** After PR 05: open "New group". DevTools › Accessibility on the People box: role
`combobox`, "expanded: false". Press ↓: "expanded: true", `aria-activedescendant` names the first option, which has a
background color. Type "@in": only "@ines" is left. Enter: a chip "@ines" with a "Remove @ines" button appears, the box
is empty again, the status line says "1 person selected.". Backspace removes the chip. With VoiceOver (macOS: ⌘F5) you
hear "People, combo box", then each option with "selected" or "not selected".

**Common mistakes.** `onClick` on options (the input blurs first and the list closes before the click lands — use
`mousedown` with `preventDefault`). Removing the listbox from the DOM when closed (`aria-controls` then points at nothing;
the code uses `hidden`). Moving the focus to the options.

**Review checklist.** No `div` without a role gets a handler; `aria-expanded`, `aria-controls`, `aria-activedescendant`,
`aria-selected`, `aria-disabled` are present; the status line is `aria-live="polite"`; the picker never offers me.

### PR 05 — Create a group (`mf6/pr05`)

#### Step 5.1 — The create dialog

**Why.** GRP-01–GRP-04: a name, 1–99 people, one Idempotency-Key per action, and clear answers to `GROUP_FULL` and
`NOT_ACTIVE_MEMBERS`. No history warning here: a new group has no history (Q6); a note says what joining later means.

**Concepts.** H5 (`dir="auto"` on the name input), H8, H16.

**Files.** `src/features/groups/ui/CreateGroupDialog.tsx` (new) and its test.

**Key code.**

```tsx
// src/features/groups/ui/CreateGroupDialog.tsx
import { useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorCodes, isApiError, type Conversation } from '@/shared/api';
import { errorKey, fieldErrorKey, type FieldErrorKey } from '@/shared/i18n';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { Dialog, TextField } from '@/shared/ui';
import { useCreateGroupMutation, type CreateGroupBody } from '../api/mutations';
import {
  checkGroupName,
  CREATE_MAX_PEOPLE,
  GROUP_MAX_MEMBERS,
  normalizeGroupName,
  problemsByPerson,
} from '../model/group-rules';
import { PeoplePicker } from './PeoplePicker';

export interface CreateGroupDialogProps {
  readonly orgId: string;
  readonly meId: string;
  readonly open: boolean;
  readonly onClose: () => void;
  /** The group exists: the caller closes the dialog and opens the group (Q20). */
  readonly onCreated: (group: Conversation) => void;
}

/** GRP-01–GRP-04: name and people. No history warning here: a new group has no history yet (Q6). */
export function CreateGroupDialog(props: CreateGroupDialogProps) {
  const { t } = useTranslation();
  const create = useCreateGroupMutation(props.orgId);
  const close = () => {
    create.reset();
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={close}
      busy={create.isPending}
      title={t('groups.createTitle')}
    >
      <CreateGroupForm {...props} create={create} onCancel={close} />
    </Dialog>
  );
}

function CreateGroupForm({
  orgId,
  meId,
  onCreated,
  create,
  onCancel,
}: CreateGroupDialogProps & {
  readonly create: ReturnType<typeof useCreateGroupMutation>;
  readonly onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [people, setPeople] = useState<readonly string[]>([]);
  // Client checks shown after a submit; server answers are derived from `create.error` below.
  const [shown, setShown] = useState<{
    readonly name?: FieldErrorKey;
    readonly people?: FieldErrorKey;
  }>({});
  const attempt = useRef<IdempotentAttempt<CreateGroupBody> | null>(null); // one key per action (TRD 7.3)
  const nameRef = useRef<HTMLInputElement>(null);
  const peopleRef = useRef<HTMLInputElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending) return;
    const body: CreateGroupBody = { name: normalizeGroupName(name), memberIds: people };
    const nameProblem = checkGroupName(body.name);
    const next = {
      ...(nameProblem === null ? {} : { name: fieldErrorKey('groupName', nameProblem) }),
      ...(people.length === 0 ? { people: fieldErrorKey('people', 'SIZE') } : {}),
    };
    setShown(next);
    if (next.name !== undefined) nameRef.current?.focus();
    else if (next.people !== undefined) peopleRef.current?.focus();
    if (nameProblem !== null || people.length === 0) return;
    attempt.current = nextAttempt(attempt.current, body); // same body after an error → same key
    create.mutate(attempt.current, {
      onSuccess: (group) => {
        attempt.current = null;
        onCreated(group);
      },
    });
  }

  // The server's answer, in the dialog's terms (backend TRD 9.4, 9.5).
  const error = create.isError ? create.error : null;
  const sent = create.variables?.body.memberIds ?? []; // the list that was SENT: errors index into it
  const fieldErrors = isApiError(error) ? error.fieldErrors : [];
  const serverName = fieldErrors.find((e) => e.field === 'name');
  const serverPeople = fieldErrors.find((e) => e.field.startsWith('memberIds'));
  const byPerson = problemsByPerson(fieldErrors, 'memberIds', sent);
  const nameError =
    shown.name ?? (serverName ? fieldErrorKey('groupName', serverName.reason) : undefined);
  const peopleError =
    shown.people ??
    (isApiError(error) && error.is(ErrorCodes.NOT_ACTIVE_MEMBERS)
      ? fieldErrorKey('people', 'NOT_ACTIVE_MEMBERS')
      : serverPeople
        ? fieldErrorKey('people', serverPeople.reason)
        : undefined);
  const formError =
    error === null || serverName !== undefined || peopleError !== undefined
      ? null
      : isApiError(error) && error.is(ErrorCodes.GROUP_FULL)
        ? t('groups.full', { max: GROUP_MAX_MEMBERS })
        : t(errorKey(error));

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        ref={nameRef}
        name="groupName"
        label={t('groups.name')}
        hint={t('groups.nameHint')}
        dir="auto" // user content (TRD 8.4)
        autoComplete="off"
        readOnly={create.isPending}
        value={name}
        error={nameError === undefined ? undefined : t(nameError)}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <PeoplePicker
        orgId={orgId}
        meId={meId}
        label={t('groups.people')}
        hint={t('groups.peopleHint', { max: CREATE_MAX_PEOPLE })}
        selected={people}
        onChange={setPeople}
        max={CREATE_MAX_PEOPLE}
        problems={byPerson}
        error={peopleError === undefined ? undefined : t(peopleError)}
        disabled={create.isPending}
        inputRef={peopleRef}
      />
      <p className="text-sm text-ink-muted">{t('groups.historyNote')}</p>
      {formError !== null && (
        <p role="alert" className="text-danger">
          {formError}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} disabled={create.isPending}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 text-on-accent"
          disabled={create.isPending}
        >
          {create.isPending ? t('groups.creating') : t('groups.create')}
        </button>
      </div>
    </form>
  );
}
```

**Tests.**

```tsx
// src/features/groups/ui/CreateGroupDialog.test.tsx
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { CreateGroupDialog } from './CreateGroupDialog';

const MEMBERS = {
  items: [
    { userId: 'i', username: 'ines', nickname: null },
    { userId: 'a', username: 'ahmed', nickname: 'احمد' },
  ],
  nextCursor: null,
};
const GROUP = {
  id: 'g',
  kind: 'GROUP',
  name: 'Release team',
  creatorId: 'me',
  memberCount: 3,
  otherUserId: null,
  otherUser: null,
  lastSeq: 1,
  lastReadSeq: 1,
  unreadCount: 0,
  lastMessageAt: '2026-12-08T10:00:00Z',
  lastMessage: null,
  createdAt: '2026-12-08T10:00:00Z',
};
const problem = (status: number, code: string, errors: unknown[] = []) =>
  Response.json({ status, code, title: code, traceId: 'a'.repeat(32), errors }, { status });

function setup(answers: Response[]) {
  const posts: { key: string | null; body: unknown }[] = [];
  const { wrapper } = withQuery(async (request) => {
    if (request.method === 'GET') return Response.json(MEMBERS);
    posts.push({ key: request.headers.get('Idempotency-Key'), body: await request.json() });
    return answers.shift() ?? Response.json(GROUP, { status: 201 });
  });
  const onCreated = vi.fn();
  render(<CreateGroupDialog orgId="o" meId="me" open onClose={vi.fn()} onCreated={onCreated} />, {
    wrapper,
  });
  const name = screen.getByRole('textbox', { name: en.groups.name });
  const box = screen.getByRole('combobox', { name: en.groups.people });
  const choose = async (label: string) => {
    fireEvent.click(box);
    fireEvent.mouseDown(await screen.findByRole('option', { name: label }));
  };
  const submit = () => {
    fireEvent.click(screen.getByRole('button', { name: en.groups.create }));
  };
  return { posts, onCreated, name, box, choose, submit };
}

it('GRP-02: a blank name and no people are refused before any request', () => {
  const { posts, name, submit } = setup([]);
  submit();
  expect(screen.getByText(en.fields.groupName.NOT_BLANK)).toBeVisible();
  expect(screen.getByText(en.fields.people.SIZE)).toBeVisible();
  expect(name).toHaveFocus();
  expect(posts).toHaveLength(0);
});

it('GRP-01: a manual retry keeps the Idempotency-Key; a changed choice gets a new key', async () => {
  // 429 is never retried automatically for these writes (TRD 7.3): the person clicks again.
  const { posts, onCreated, name, choose, submit } = setup([
    problem(429, 'RATE_LIMITED'),
    problem(429, 'RATE_LIMITED'),
  ]);
  fireEvent.change(name, { target: { value: '  تیم انتشار 🚀 ' } });
  await choose('@ines');
  submit();
  await screen.findByRole('alert');
  submit(); // the same body: the same key, so a create that did reach the server is replayed, not repeated
  await vi.waitFor(() => {
    expect(posts).toHaveLength(2);
  });
  await choose('احمد');
  submit();
  await vi.waitFor(() => {
    expect(onCreated).toHaveBeenCalledOnce();
  });
  expect(posts[0]?.body).toEqual({ name: 'تیم انتشار 🚀', memberIds: ['i'] }); // normalized before sending
  expect(posts[1]?.key).toBe(posts[0]?.key);
  expect(posts[2]?.key).not.toBe(posts[0]?.key);
  expect(posts[2]?.body).toEqual({ name: 'تیم انتشار 🚀', memberIds: ['i', 'a'] });
});

it('GRP-04: 422 NOT_ACTIVE_MEMBERS marks the person at the reported index', async () => {
  const { name, choose, submit } = setup([
    problem(422, 'NOT_ACTIVE_MEMBERS', [
      { field: 'memberIds[1]', reason: 'NOT_ACTIVE_MEMBERS', message: 'x' },
    ]),
  ]);
  fireEvent.change(name, { target: { value: 'Release team' } });
  await choose('@ines');
  await choose('احمد');
  submit();
  expect(await screen.findByText(en.fields.people.NOT_ACTIVE_MEMBERS)).toBeVisible();
  const chips = screen.getByRole('list', { name: en.groups.picker.selected });
  const marked = within(chips).getByText(en.groups.personNotActive).closest('li');
  expect(marked).toHaveTextContent('احمد');
});

it('GRP-03: GROUP_FULL says how big a group may be', async () => {
  const { name, choose, submit } = setup([problem(409, 'GROUP_FULL')]);
  fireEvent.change(name, { target: { value: 'Release team' } });
  await choose('@ines');
  submit();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'This group has too many members. A group can have up to 100 members.',
  );
});
```

**How to check it yourself.** As Mehmet: "+" in Groups → type ` تیم انتشار 🚀 ` (with spaces) → choose Sara and
احمد → Create group. Network: the body has `"name":"تیم انتشار 🚀"` (trimmed) and the two IDs; the header
`Idempotency-Key`. The page opens the new group; the first row says "You created the group."; Sara's sidebar shows the
group within a second (her socket). Try 81 "x": the field says "Use at most 80 characters." and no request leaves.

**Common mistakes.** Reading the sent list from the current selection for the indexed errors (the person may have
changed it; read `create.variables`). Showing the server's `title` (always the catalog text by code).

**Review checklist.** Focus moves to the first invalid field; the alert is `role="alert"`; the submit button shows
"Creating…" and the dialog ignores Esc while busy.

#### Step 5.2 — The "+" button in the sidebar

**Why.** The entry point for creating a group (Q20). After a success the new group opens (Q20).

**Concepts.** H13 (the button reaches the sidebar through `groupAction`).

**Files.** `src/features/groups/ui/NewGroupButton.tsx` (new), `src/features/groups/index.ts` (new),
`src/app/routes/OrgLayout.tsx`.

**Key code.**

```tsx
// src/features/groups/ui/NewGroupButton.tsx
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CreateGroupDialog } from './CreateGroupDialog';

/** The "+" in the sidebar's Groups heading (F6 Q20). After a create, the new group opens. */
export function NewGroupButton({ orgId, meId }: { readonly orgId: string; readonly meId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
        className="rounded-md px-2 text-lg leading-none text-sidebar-ink-muted hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        <span aria-hidden="true">+</span>
        <span className="sr-only">{t('groups.new')}</span>
      </button>
      <CreateGroupDialog
        orgId={orgId}
        meId={meId}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        onCreated={(group) => {
          setOpen(false);
          void navigate(`/o/${orgId}/c/${group.id}`);
        }}
      />
    </>
  );
}
```

`src/features/groups/index.ts` grows step by step; its final form is in Step 8.1. In this PR export only what exists:

```ts
// Public API of the groups feature (F6). Import only from here (TRD 6.2). Groups imports timeline, conversations,
// members and organizations; nothing imports groups except app/ (Q1).
export { NewGroupButton } from './ui/NewGroupButton';
export { CreateGroupDialog, type CreateGroupDialogProps } from './ui/CreateGroupDialog';
export { PeoplePicker, type PeoplePickerProps } from './ui/PeoplePicker';
export { groupMembersQuery } from './api/queries';
export {
  GROUP_MAX_MEMBERS,
  GROUP_NAME_MAX,
  ADD_MAX_PEOPLE,
  CREATE_MAX_PEOPLE,
} from './model/group-rules';
```

```diff
diff --git a/src/app/routes/OrgLayout.tsx b/src/app/routes/OrgLayout.tsx
--- a/src/app/routes/OrgLayout.tsx
+++ b/src/app/routes/OrgLayout.tsx
@@ -13,6 +13,7 @@ import { FeatureErrorBoundary, InlineError } from '@/shared/ui';
 import { LoadingScreen } from './LoadingScreen';
 import { NotFoundPage } from './NotFoundPage';
 import { ConversationList } from '@/features/conversations';
+import { NewGroupButton } from '@/features/groups';
 import { usePendingSendsGuard } from '../shell/use-pending-sends-guard';
 import { useConversationKeys } from '../shell/use-conversation-keys';
 import { RealtimeBanner } from '../realtime/RealtimeBanner';
@@ -59,7 +60,13 @@ function OrgArea({ orgId }: { orgId: string }) {
         sidebar={
           <FeatureErrorBoundary area="sidebar" resetKey={location.pathname}>
             <OrgSwitcher orgId={orgId} />
-            {userId && <ConversationList orgId={orgId} meId={userId} />}
+            {userId && (
+              <ConversationList
+                orgId={orgId}
+                meId={userId}
+                groupAction={<NewGroupButton orgId={orgId} meId={userId} />}
+              />
+            )}
             <OrgNav orgId={orgId} role={org.data.role} />
             <UserMenu org={org.data} />
           </FeatureErrorBoundary>
```

**Tests.** The e2e create specs (Step 10.3). `OrgLayout.test.tsx` keeps passing (the button renders inside the
sidebar).

**How to check it yourself.** `npm run build && npm run check:bundle`: a `groups-*.js` chunk of about 6.5 KiB appears;
the entry stays below 170 KiB. Tab through the sidebar: the "+" button is reachable and announced as "New group,
button, has popup dialog".

**Common mistakes.** Importing `@/features/groups` from `conversations` (ESLint stops a deep import, but an index
import would create a cycle; review catches it).

**Review checklist.** The visible "+" is `aria-hidden`; the accessible name is "New group".

### PR 06 — Add people with the history warning (`mf6/pr06`)

#### Step 6.1 — The add dialog: pick, warn, send

**Why.** GRP-05: every member can add people. GRP-06 and PRD Q9: added people read the whole history, and the app
**must warn before it sends**. The warning names the people in a sentence, and the only button that sends is on that
warning ("Add and share history"). Because the dialog's content renders only while it is open, every add starts again
at "pick" and passes the warning — the deliverable "the history warning before every add". People already in the group
are disabled in the list; the server's `alreadyMembers` (someone was faster) shows on a result step (Q9). A refused
person goes back to the list with a marked chip (Q8).

**Concepts.** H3, H6, H8, H16.

**Files.** `src/features/groups/ui/AddPeopleDialog.tsx` (new) and its test.

**Key code.**

```tsx
// src/features/groups/ui/AddPeopleDialog.tsx
import { useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { ParseKeys } from 'i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ErrorCodes, isApiError, useApiClient, type AddMembersResult } from '@/shared/api';
import { errorKey, fieldErrorKey } from '@/shared/i18n';
import { nextAttempt, type IdempotentAttempt } from '@/shared/lib/idempotent-attempt';
import { notify } from '@/shared/lib/notifications';
import { Dialog } from '@/shared/ui';
import { PeopleList } from '@/features/members';
import { useAddPeopleMutation, type AddPeopleBody } from '../api/mutations';
import { groupMembersQuery } from '../api/queries';
import { ADD_MAX_PEOPLE, GROUP_MAX_MEMBERS, problemsByPerson } from '../model/group-rules';
import { PeoplePicker } from './PeoplePicker';

export interface AddPeopleDialogProps {
  readonly orgId: string;
  readonly conversationId: string;
  readonly groupName: string;
  readonly meId: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

type Step = 'pick' | 'warn' | { readonly result: AddMembersResult };

/**
 * GRP-05, GRP-06, GRP-11 (Q6): choose people → the history warning names them → only "Add and share history" sends
 * the request. The dialog's content renders only while open, so EVERY add starts at "pick" and passes the warning.
 */
export function AddPeopleDialog(props: AddPeopleDialogProps) {
  const add = useAddPeopleMutation(props.orgId, props.conversationId);
  const close = () => {
    add.reset();
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={close}
      busy={add.isPending}
      title={
        <Trans<ParseKeys>
          i18nKey="groups.addTitle"
          values={{ name: props.groupName }}
          components={{ name: <bdi dir="auto" /> }}
        />
      }
    >
      <AddPeopleSteps {...props} add={add} onDone={close} />
    </Dialog>
  );
}

function AddPeopleSteps({
  orgId,
  conversationId,
  meId,
  add,
  onDone,
}: AddPeopleDialogProps & {
  readonly add: ReturnType<typeof useAddPeopleMutation>;
  readonly onDone: () => void;
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('pick');
  const [people, setPeople] = useState<readonly string[]>([]);
  const attempt = useRef<IdempotentAttempt<AddPeopleBody> | null>(null);
  // People already in the group (the loaded pages) cannot be chosen; the server still answers alreadyMembers.
  const members = useInfiniteQuery(groupMembersQuery(useApiClient(), orgId, conversationId));
  const inGroup = useMemo(
    () =>
      new Set(
        members.data?.pages.flatMap((page) =>
          page.items.filter((m) => m.status === 'ACTIVE').map((m) => m.userId),
        ) ?? [],
      ),
    [members.data],
  );
  const error = add.isError ? add.error : null;
  const sent = add.variables?.body.userIds ?? [];
  const byPerson = problemsByPerson(isApiError(error) ? error.fieldErrors : [], 'userIds', sent);
  const personProblem =
    isApiError(error) &&
    (error.is(ErrorCodes.NOT_ACTIVE_MEMBERS) || error.is(ErrorCodes.REMOVED_BY_CREATOR));

  function confirm() {
    attempt.current = nextAttempt(attempt.current, { userIds: people });
    add.mutate(attempt.current, {
      onSuccess: (result) => {
        attempt.current = null;
        if (result.alreadyMembers.length === 0) {
          notify({
            kind: 'success',
            key: 'groups.added',
            values: { count: result.added.length },
          });
          onDone();
        } else setStep({ result }); // GRP-05: say who was already in the group
      },
      onError: (failure) => {
        // A person the server refused: back to the list with their chips marked (backend TRD 9.4).
        if (
          isApiError(failure) &&
          (failure.is(ErrorCodes.NOT_ACTIVE_MEMBERS) || failure.is(ErrorCodes.REMOVED_BY_CREATOR))
        )
          setStep('pick');
      },
    });
  }

  if (typeof step === 'object') {
    const { added, alreadyMembers } = step.result;
    return (
      <div className="flex flex-col gap-3">
        <p>
          {added.length === 0 ? (
            t('groups.addedNone')
          ) : (
            <Trans<ParseKeys>
              i18nKey="groups.addedList"
              components={{ people: <PeopleList orgId={orgId} meId={meId} ids={added} /> }}
            />
          )}
        </p>
        <p>
          <Trans<ParseKeys>
            i18nKey="groups.alreadyList"
            components={{ people: <PeopleList orgId={orgId} meId={meId} ids={alreadyMembers} /> }}
          />
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onDone}
            className="rounded-md bg-accent px-4 py-2 text-on-accent"
          >
            {t('groups.done')}
          </button>
        </div>
      </div>
    );
  }
  if (step === 'warn')
    return (
      <div className="flex flex-col gap-3">
        <section
          aria-labelledby="history-warning"
          className="rounded-lg border border-accent bg-accent-soft p-3 text-ink"
        >
          <h3 id="history-warning" className="font-semibold">
            {t('groups.warningTitle')}
          </h3>
          <p>
            <Trans<ParseKeys>
              i18nKey="groups.warningBody"
              components={{ people: <PeopleList orgId={orgId} meId={meId} ids={people} /> }}
            />
          </p>
        </section>
        {error !== null && (
          <p role="alert" className="text-danger">
            {isApiError(error) && error.is(ErrorCodes.GROUP_FULL)
              ? t('groups.full', { max: GROUP_MAX_MEMBERS })
              : t(errorKey(error))}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={add.isPending}
            onClick={() => {
              add.reset();
              setStep('pick');
            }}
          >
            {t('groups.back')}
          </button>
          <button
            type="button"
            disabled={add.isPending}
            onClick={confirm}
            className="rounded-md bg-accent px-4 py-2 text-on-accent"
          >
            {add.isPending ? t('groups.adding') : t('groups.addConfirm')}
          </button>
        </div>
      </div>
    );
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (people.length > 0) setStep('warn');
      }}
      className="flex flex-col gap-4"
    >
      <PeoplePicker
        orgId={orgId}
        meId={meId}
        label={t('groups.people')}
        hint={t('groups.addHint', { max: ADD_MAX_PEOPLE })}
        selected={people}
        onChange={setPeople}
        max={ADD_MAX_PEOPLE}
        excluded={inGroup}
        problems={byPerson}
        error={
          personProblem && isApiError(error) ? t(fieldErrorKey('people', error.code)) : undefined
        }
      />
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={people.length === 0}
          className="rounded-md bg-accent px-4 py-2 text-on-accent disabled:opacity-60"
        >
          {t('groups.next')}
        </button>
      </div>
    </form>
  );
}
```

**Tests.**

```tsx
// src/features/groups/ui/AddPeopleDialog.test.tsx
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { AddPeopleDialog } from './AddPeopleDialog';

const ORG_MEMBERS = {
  items: [
    { userId: 's', username: 'sara', nickname: 'Sara' },
    { userId: 'i', username: 'ines', nickname: null },
    { userId: 'a', username: 'ahmed', nickname: 'احمد' },
  ],
  nextCursor: null,
};
const GROUP_MEMBERS = {
  items: [
    {
      userId: 's',
      username: 'sara',
      nickname: 'Sara',
      status: 'ACTIVE',
      role: 'CREATOR',
      joinedAt: 'x',
    },
    {
      userId: 'me',
      username: 'mehmet',
      nickname: null,
      status: 'ACTIVE',
      role: 'MEMBER',
      joinedAt: 'x',
    },
  ],
  nextCursor: null,
};
const problem = (status: number, code: string, errors: unknown[] = []) =>
  Response.json({ status, code, title: code, traceId: 'a'.repeat(32), errors }, { status });

function setup(answers: Response[]) {
  const posts: { key: string | null; body: unknown }[] = [];
  const { wrapper } = withQuery(async (request) => {
    const path = new URL(request.url).pathname;
    if (request.method === 'GET')
      return Response.json(path.endsWith('/conversations/g/members') ? GROUP_MEMBERS : ORG_MEMBERS);
    posts.push({ key: request.headers.get('Idempotency-Key'), body: await request.json() });
    return (
      answers.shift() ?? Response.json({ added: [], alreadyMembers: [], memberCount: 2, seq: null })
    );
  });
  const onClose = vi.fn();
  const view = render(
    <AddPeopleDialog
      orgId="o"
      conversationId="g"
      groupName="Release team"
      meId="me"
      open
      onClose={onClose}
    />,
    { wrapper },
  );
  const choose = async (name: string) => {
    fireEvent.click(screen.getByRole('combobox', { name: en.groups.people }));
    fireEvent.mouseDown(await screen.findByRole('option', { name }));
  };
  const next = () => {
    fireEvent.click(screen.getByRole('button', { name: en.groups.next }));
  };
  const confirm = () => {
    fireEvent.click(screen.getByRole('button', { name: en.groups.addConfirm }));
  };
  return { posts, onClose, choose, next, confirm, view };
}

it('GRP-06: the history warning names the chosen people, and nothing is sent before its confirmation', async () => {
  const { posts, choose, next, confirm, onClose } = setup([
    Response.json({ added: ['a', 'i'], alreadyMembers: [], memberCount: 4, seq: 42 }),
  ]);
  await choose('احمد');
  await choose('@ines');
  next();
  const warning = screen.getByRole('region', { name: en.groups.warningTitle });
  expect(warning).toHaveTextContent(
    'احمد and @ines will be able to read all messages in this group, also the messages from before they join.',
  );
  expect(
    within(warning)
      .getAllByText(/احمد|@ines/)
      .every((el) => el.tagName === 'BDI'),
  ).toBe(true);
  expect(posts).toHaveLength(0); // GRP-06: warned first
  confirm();
  await vi.waitFor(() => {
    expect(onClose).toHaveBeenCalledOnce();
  });
  expect(posts).toHaveLength(1);
  expect(posts[0]?.body).toEqual({ userIds: ['a', 'i'] });
  expect(posts[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
});

it('GRP-05: people already in the group cannot be chosen; alreadyMembers from the server are listed', async () => {
  const { choose, next, confirm } = setup([
    Response.json({ added: ['a'], alreadyMembers: ['i'], memberCount: 3, seq: 43 }),
  ]);
  fireEvent.click(screen.getByRole('combobox', { name: en.groups.people }));
  expect(await screen.findByRole('option', { name: /Sara/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await choose('احمد');
  await choose('@ines'); // joined meanwhile on another device: the server knows better
  next();
  confirm();
  expect(await screen.findByText(/Already in the group:/)).toHaveTextContent(
    'Already in the group: @ines.',
  );
  expect(screen.getByText(/Added:/)).toHaveTextContent('Added: احمد.');
});

it('GRP-11: REMOVED_BY_CREATOR goes back to the list with that person marked; a manual retry keeps the key', async () => {
  const { posts, choose, next, confirm } = setup([
    problem(403, 'REMOVED_BY_CREATOR', [
      { field: 'userIds[1]', reason: 'REMOVED_BY_CREATOR', message: 'x' },
    ]),
  ]);
  await choose('احمد');
  await choose('@ines');
  next();
  confirm();
  expect(await screen.findByText(en.fields.people.REMOVED_BY_CREATOR)).toBeVisible();
  const chips = screen.getByRole('list', { name: en.groups.picker.selected });
  expect(within(chips).getByText(en.groups.personRemovedByCreator).closest('li')).toHaveTextContent(
    '@ines',
  );
  fireEvent.click(within(chips).getByRole('button', { name: 'Remove @ines' }));
  next();
  expect(screen.getByRole('region', { name: en.groups.warningTitle })).toHaveTextContent(
    'احمد will be able',
  ); // warned again
  confirm();
  await vi.waitFor(() => {
    expect(posts).toHaveLength(2);
  });
  expect(posts[1]?.key).not.toBe(posts[0]?.key); // another body: another key
});
```

**How to check it yourself.** As Mehmet in "Release team": "3 members" → "Add people" → choose احمد → Next. The
warning reads "احمد will be able to read all messages in this group, also the messages from before they join.";
DevTools › Network shows **no** `POST …/members` yet. "Add and share history" → one POST with an `Idempotency-Key`; the
dialog closes; the notice says "1 person was added."; the timeline shows "You added احمد."; Sara's timeline shows
"@mehmet added احمد." live. Open "Add people" again: the warning comes again before the next request.

**Common mistakes.** A checkbox "I understand" that people tick once and forget, or a warning only on the first add.
Sending from the "Next" button. Building the warning text by joining names.

**Review checklist.** The POST is only in `confirm()`; `attempt` resets after a success; the result step uses
`PeopleList` for both lists.

### PR 07 — Remove, leave, rename and the group exit (`mf6/pr07`)

#### Step 7.1 — The group exit with a reason

**Why.** F5 runs the conversation exit for `conversation.left` with one sentence for every case. F6 says what
happened, with the group's name (Q18): "You left Release team.", "You were removed from Release team.", "You are no
longer in Release team.". My own leave on this device and its echo from the server must not show two notices: the exit
reads the name from the cache **before** it removes the group and shows a notice only when something of the group was
still cached. Pages reach the exit through a context, as they reach the organization exit (F3 Q16).

**Concepts.** C3 (exit order: leave the page first, F2), H13.

**Files.** `src/app/conversation-exit.ts`, its test, `src/app/providers/AppProviders.tsx`,
`src/app/routes/SignedInGate.test.tsx` (the provider's new prop), `src/main.tsx` (first part).

**Key code.**

```diff
diff --git a/src/app/conversation-exit.ts b/src/app/conversation-exit.ts
--- a/src/app/conversation-exit.ts
+++ b/src/app/conversation-exit.ts
@@ -1,6 +1,17 @@
+import { createContext, use } from 'react';
 import type { QueryClient } from '@tanstack/react-query';
-import { isApiError, ErrorCodes, queryKeys, conversationOfKey } from '@/shared/api';
-import { updateConversationList, removeConversation } from '@/features/conversations';
+import {
+  isApiError,
+  ErrorCodes,
+  queryKeys,
+  conversationOfKey,
+  type Conversation,
+} from '@/shared/api';
+import {
+  listedConversation,
+  updateConversationList,
+  removeConversation,
+} from '@/features/conversations';
 import type { NoticeInput } from '@/shared/lib/notifications';
 
 export interface ConversationExitDeps {
@@ -26,11 +37,54 @@ export async function leaveConversation(
   const { queryClient } = deps;
   if (conversationInPath(deps.currentPath()) === conversationId) await deps.navigate(`/o/${orgId}`);
   await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
-  queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline
+  queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline, members
   updateConversationList(queryClient, orgId, (s) => removeConversation(s, conversationId));
   if (notice !== null) deps.notify(notice);
 }
 
+/** F6: why I am out of a group: `conversation.left` reasons (contracts/realtime) or my own leave on this device. */
+export type GroupExitReason = 'left' | 'removed' | 'leftOrganization'; // rtl-check-ignore: contract values
+
+/**
+ * F6 (Q18): leave a group with a notice that names it: "You left <group>.", "You were removed from <group>.",
+ * "You are no longer in <group>.". The name is read before the cache forgets it. When nothing of the group is cached
+ * any more, another path already ran the exit (my own leave and its `conversation.left` echo): no second notice.
+ */
+export async function exitGroup(
+  deps: ConversationExitDeps,
+  orgId: string,
+  conversationId: string,
+  reason: GroupExitReason,
+): Promise<void> {
+  const { queryClient } = deps;
+  const detail = queryClient.getQueryData<Conversation>(
+    queryKeys.conversation(orgId, conversationId),
+  );
+  const listed = listedConversation(queryClient, orgId, conversationId);
+  const known =
+    detail !== undefined ||
+    listed !== undefined ||
+    queryClient.getQueryData(queryKeys.timeline(orgId, conversationId)) !== undefined;
+  const name = detail?.name ?? listed?.name ?? null;
+  await leaveConversation(
+    deps,
+    orgId,
+    conversationId,
+    known ? groupExitNotice(reason, name) : null,
+  );
+}
+
+export function groupExitNotice(reason: GroupExitReason, name: string | null): NoticeInput {
+  if (name === null) return { kind: 'info', key: 'conversations.left' };
+  const key =
+    reason === 'left' // rtl-check-ignore: a contract value
+      ? 'conversations.leftGroup'
+      : reason === 'removed'
+        ? 'conversations.removedFromGroup'
+        : 'conversations.noLongerInGroup';
+  return { kind: 'info', key, values: { name } };
+}
+
 /** TRD 7.9: the QueryCache / MutationCache error handler for CONVERSATION_NOT_FOUND (F4 Q17). */
 export function createConversationExit(deps: ConversationExitDeps) {
   return async (error: unknown, key: readonly unknown[] | undefined): Promise<void> => {
@@ -43,3 +97,16 @@ export function createConversationExit(deps: ConversationExitDeps) {
     });
   };
 }
+
+/** F6: pages reach the group exit through this context, as they reach the organization exit (F3 Q16). */
+export type ExitGroup = (
+  orgId: string,
+  conversationId: string,
+  reason: GroupExitReason,
+) => Promise<void>;
+export const GroupExitContext = createContext<ExitGroup | null>(null);
+export function useGroupExit(): ExitGroup {
+  const exit = use(GroupExitContext);
+  if (!exit) throw new Error('Missing group exit provider');
+  return exit;
+}
diff --git a/src/app/providers/AppProviders.tsx b/src/app/providers/AppProviders.tsx
--- a/src/app/providers/AppProviders.tsx
+++ b/src/app/providers/AppProviders.tsx
@@ -1,4 +1,5 @@
 import { OrgExitContext, type OrgExit } from '../org-exit';
+import { GroupExitContext, type ExitGroup } from '../conversation-exit';
 import { RealtimeContext, type RealtimeHandle } from '../realtime/realtime-handle';
 import { AuthSessionProvider, type AuthSession } from '@/features/auth';
 import { ApiClientProvider, type LaloApiClient } from '@/shared/api';
@@ -16,6 +17,7 @@ const ReactQueryDevtools = import.meta.env.DEV
 export function AppProviders({
   auth,
   exit,
+  exitGroup,
   realtime,
   api,
   config,
@@ -24,6 +26,8 @@ export function AppProviders({
 }: {
   auth: AuthSession;
   exit: OrgExit;
+  /** F6: the group exit for pages (leave a group, Q18). */
+  exitGroup: ExitGroup;
   realtime: RealtimeHandle;
   api: LaloApiClient;
   config: RuntimeConfig;
@@ -36,7 +40,9 @@ export function AppProviders({
         <AuthSessionProvider session={auth}>
           <ApiClientProvider client={api}>
             <OrgExitContext value={exit}>
-              <RealtimeContext value={realtime}>{children}</RealtimeContext>
+              <GroupExitContext value={exitGroup}>
+                <RealtimeContext value={realtime}>{children}</RealtimeContext>
+              </GroupExitContext>
             </OrgExitContext>
           </ApiClientProvider>
         </AuthSessionProvider>
```

`src/main.tsx`, first part (the second part, for real time, is in Step 9.1):

```diff
@@ -22,6 +22,7 @@ import { NotificationArea } from '@/shared/ui';
 import { initI18n } from '@/shared/i18n';
 import {
   createConversationExit,
+  exitGroup,
   leaveConversation,
   type ConversationExitDeps,
 } from './app/conversation-exit';
@@ -137,6 +138,9 @@ async function start(): Promise<void> {
       <RootErrorBoundary>
         <AppProviders
           exit={exit}
+          exitGroup={(orgId, conversationId, reason) =>
+            exitGroup(conversationDeps, orgId, conversationId, reason)
+          }
           realtime={realtime}
           config={config}
           queryClient={queryClient}
```

**Tests.**

```diff
diff --git a/src/app/conversation-exit.test.ts b/src/app/conversation-exit.test.ts
--- a/src/app/conversation-exit.test.ts
+++ b/src/app/conversation-exit.test.ts
@@ -1,7 +1,7 @@
-import { it, expect, vi } from 'vitest';
+import { describe, it, expect, vi } from 'vitest';
 import { QueryClient } from '@tanstack/react-query';
-import { ApiError, queryKeys } from '@/shared/api';
-import { createConversationExit } from './conversation-exit';
+import { ApiError, queryKeys, type Conversation } from '@/shared/api';
+import { createConversationExit, exitGroup } from './conversation-exit';
 it('TRD 7.9: leave before clearing only the missing conversation', async () => {
   const queryClient = new QueryClient();
   const key = queryKeys.timeline('o', 'c');
@@ -23,3 +23,60 @@ it('TRD 7.9: leave before clearing only the missing conversation', async () => {
   expect(queryClient.getQueryData(queryKeys.timeline('o', 'b'))).toBeDefined();
   queryClient.clear();
 });
+
+describe('GRP-08: leaving a group', () => {
+  const group = (name: string): Conversation => ({
+    id: 'g',
+    kind: 'GROUP',
+    name,
+    createdAt: '2026-12-08T10:00:00Z',
+    creatorId: 's',
+    memberCount: 3,
+    otherUserId: null,
+    otherUser: null,
+    lastSeq: 1,
+    lastMessageAt: null,
+    lastReadSeq: 1,
+    unreadCount: 0,
+    lastMessage: null,
+  });
+  function setup(path: string) {
+    const queryClient = new QueryClient();
+    queryClient.setQueryData(queryKeys.conversation('o', 'g'), group('تیم انتشار'));
+    queryClient.setQueryData(queryKeys.timeline('o', 'g'), {});
+    queryClient.setQueryData(queryKeys.groupMembers('o', 'g'), { pages: [], pageParams: [] });
+    const deps = {
+      queryClient,
+      currentPath: () => path,
+      navigate: vi.fn(() => Promise.resolve()),
+      notify: vi.fn(),
+    };
+    return { queryClient, deps };
+  }
+  it.each([
+    ['left', 'conversations.leftGroup'],
+    ['removed', 'conversations.removedFromGroup'],
+    ['leftOrganization', 'conversations.noLongerInGroup'],
+  ] as const)(
+    'GRP-08: reason %s closes the open group with %s and its name',
+    async (reason, key) => {
+      const { queryClient, deps } = setup('/o/o/c/g');
+      await exitGroup(deps, 'o', 'g', reason);
+      expect(deps.navigate).toHaveBeenCalledWith('/o/o');
+      expect(queryClient.getQueryData(queryKeys.groupMembers('o', 'g'))).toBeUndefined();
+      expect(queryClient.getQueryData(queryKeys.timeline('o', 'g'))).toBeUndefined();
+      expect(deps.notify).toHaveBeenCalledWith({
+        kind: 'info',
+        key,
+        values: { name: 'تیم انتشار' },
+      });
+    },
+  );
+  it('GRP-09: the echo of my own leave finds nothing cached and shows no second notice', async () => {
+    const { deps } = setup('/o/o');
+    await exitGroup(deps, 'o', 'g', 'left'); // rtl-check-ignore: a contract value
+    await exitGroup(deps, 'o', 'g', 'left'); // rtl-check-ignore: a contract value
+    expect(deps.notify).toHaveBeenCalledOnce();
+    expect(deps.navigate).not.toHaveBeenCalled();
+  });
+});
diff --git a/src/app/routes/SignedInGate.test.tsx b/src/app/routes/SignedInGate.test.tsx
--- a/src/app/routes/SignedInGate.test.tsx
+++ b/src/app/routes/SignedInGate.test.tsx
@@ -33,6 +33,7 @@ it.each([
   render(
     <AppProviders
       exit={() => Promise.resolve()}
+      exitGroup={() => Promise.resolve()}
       realtime={inertRealtime()}
       config={config}
       api={api}
```

- `GRP-08: reason %s closes the open group with %s and its name` (3 cases) — navigates away, removes the timeline and the
  member list, one notice with the name.
- `GRP-09: the echo of my own leave finds nothing cached and shows no second notice`.

**How to check it yourself.** `npx vitest run src/app/conversation-exit.test.ts`. In the app after PR 08: leave a group;
one notice; DevTools › Network › WS › Messages shows the `conversation.left` echo arriving after it.

**Common mistakes.** Reading the name after `removeQueries` (it is gone). Navigating after removing the queries (the
mounted page would fetch them again and get 404s).

**Review checklist.** `'left'` literals carry `// rtl-check-ignore` (the logical-CSS check reads every string as a CSS
class); the context throws a clear error when missing.

#### Step 7.2 — Remove, leave and rename dialogs

**Why.** GRP-07 (the creator removes, with a confirmation; Cancel has the first focus, TRD 8.8), GRP-09/GRP-10 (leave
with the creator's hand-over note or the last member's closing note, Q11), GRP-19 (the creator renames; an unchanged
name sends nothing). Each is a small dialog over the existing primitives.

**Concepts.** H3, H5, H9.

**Files.** `src/features/groups/ui/{RemoveFromGroupDialog,LeaveGroupDialog,RenameGroupDialog}.tsx` (new).

**Key code.**

```tsx
// src/features/groups/ui/RemoveFromGroupDialog.tsx
import type { RefObject } from 'react';
import type { ParseKeys } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { ErrorCodes, isApiError } from '@/shared/api';
import { errorKey } from '@/shared/i18n';
import { notify } from '@/shared/lib/notifications';
import { ConfirmDialog } from '@/shared/ui';
import { useLabelString, usePerson } from '@/features/members';
import { useRemoveFromGroupMutation } from '../api/mutations';

/** GRP-07: the creator removes one person after a confirmation (Cancel has the first focus, TRD 8.8). */
export function RemoveFromGroupDialog({
  orgId,
  conversationId,
  userId,
  open,
  onClose,
  fallbackFocus,
}: {
  readonly orgId: string;
  readonly conversationId: string;
  readonly userId: string;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const remove = useRemoveFromGroupMutation(orgId, conversationId);
  const name = useLabelString(usePerson(orgId, userId));
  const alreadyGone = isApiError(remove.error) && remove.error.is(ErrorCodes.NOT_A_GROUP_MEMBER);
  const close = () => {
    remove.reset();
    onClose();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      pending={remove.isPending}
      error={remove.isError && !alreadyGone ? t(errorKey(remove.error)) : undefined}
      {...(fallbackFocus === undefined ? {} : { fallbackFocus })}
      title={
        <Trans<ParseKeys>
          i18nKey="groups.removeTitle"
          values={{ name }}
          components={{ name: <bdi /> }}
        />
      }
      confirmLabel={t('groups.remove')}
      pendingLabel={t('groups.removing')}
      onConfirm={() => {
        remove.mutate(
          { userId },
          {
            onSuccess: () => {
              notify({ kind: 'success', key: 'groups.removed', values: { name } });
              close();
            },
            onError: (failure) => {
              // Q10: after a lost 204 (or someone else's removal) the person is already out.
              if (isApiError(failure) && failure.is(ErrorCodes.NOT_A_GROUP_MEMBER)) {
                notify({ kind: 'info', key: 'groups.alreadyRemoved', values: { name } });
                close();
              }
            },
          },
        );
      }}
    >
      {t('groups.removeBody')}
    </ConfirmDialog>
  );
}
```

```tsx
// src/features/groups/ui/LeaveGroupDialog.tsx
import type { RefObject } from 'react';
import type { ParseKeys } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { errorKey } from '@/shared/i18n';
import { ConfirmDialog } from '@/shared/ui';
import { isAlreadyLeft, useLeaveGroupMutation } from '../api/mutations';
import { leaveNote } from '../model/group-rules';

/**
 * GRP-09, GRP-10: leave after a confirmation. The creator reads who gets the role (the longest member, without a
 * name: Q11); the last member reads that the group closes. On success the page runs the conversation exit (onLeft).
 */
export function LeaveGroupDialog({
  orgId,
  conversationId,
  groupName,
  isCreator,
  memberCount,
  open,
  onClose,
  onLeft,
  fallbackFocus,
}: {
  readonly orgId: string;
  readonly conversationId: string;
  readonly groupName: string;
  readonly isCreator: boolean;
  readonly memberCount: number;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onLeft: () => void;
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const leave = useLeaveGroupMutation(orgId);
  const note = leaveNote({ isCreator, memberCount });
  const close = () => {
    leave.reset();
    onClose();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      pending={leave.isPending}
      error={leave.isError && !isAlreadyLeft(leave.error) ? t(errorKey(leave.error)) : undefined}
      {...(fallbackFocus === undefined ? {} : { fallbackFocus })}
      title={
        <Trans<ParseKeys>
          i18nKey="groups.leaveTitle"
          values={{ name: groupName }}
          components={{ name: <bdi dir="auto" /> }}
        />
      }
      confirmLabel={t('groups.leave')}
      pendingLabel={t('groups.leaving')}
      onConfirm={() => {
        leave.mutate(
          { conversationId },
          {
            onSuccess: onLeft,
            onError: (failure) => {
              if (isAlreadyLeft(failure)) onLeft(); // Q10: a retry after a lost 204
            },
          },
        );
      }}
    >
      <p>{t('groups.leaveBody')}</p>
      {note === 'creator' && <p className="mt-2">{t('groups.leaveCreator')}</p>}
      {note === 'last' && <p className="mt-2">{t('groups.leaveLast')}</p>}
    </ConfirmDialog>
  );
}
```

```tsx
// src/features/groups/ui/RenameGroupDialog.tsx
import { useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { isApiError } from '@/shared/api';
import { errorKey, fieldErrorKey, type FieldErrorKey } from '@/shared/i18n';
import { notify } from '@/shared/lib/notifications';
import { Dialog, TextField } from '@/shared/ui';
import { useRenameGroupMutation } from '../api/mutations';
import { checkGroupName, normalizeGroupName } from '../model/group-rules';

/** GRP-19: the creator changes the name. An unchanged name sends nothing (the server would answer 200 anyway). */
export function RenameGroupDialog(props: {
  readonly orgId: string;
  readonly conversationId: string;
  readonly currentName: string;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation();
  const rename = useRenameGroupMutation(props.orgId, props.conversationId);
  const close = () => {
    rename.reset();
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={close}
      busy={rename.isPending}
      title={t('groups.renameTitle')}
    >
      <RenameForm currentName={props.currentName} rename={rename} onDone={close} />
    </Dialog>
  );
}

function RenameForm({
  currentName,
  rename,
  onDone,
}: {
  readonly currentName: string;
  readonly rename: ReturnType<typeof useRenameGroupMutation>;
  readonly onDone: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(currentName);
  const [shown, setShown] = useState<FieldErrorKey | null>(null);
  const field = useRef<HTMLInputElement>(null);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rename.isPending) return;
    const next = normalizeGroupName(name);
    const problem = checkGroupName(next);
    setShown(problem === null ? null : fieldErrorKey('groupName', problem));
    if (problem !== null) {
      field.current?.focus();
      return;
    }
    if (next === currentName) {
      onDone();
      return;
    }
    rename.mutate(next, {
      onSuccess: () => {
        notify({ kind: 'success', key: 'groups.renamed' });
        onDone();
      },
    });
  }

  const error = rename.isError ? rename.error : null;
  const serverName = isApiError(error)
    ? error.fieldErrors.find((e) => e.field === 'name')
    : undefined;
  const fieldError = shown ?? (serverName ? fieldErrorKey('groupName', serverName.reason) : null);
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        ref={field}
        name="groupName"
        label={t('groups.name')}
        hint={t('groups.nameHint')}
        dir="auto"
        autoComplete="off"
        readOnly={rename.isPending}
        value={name}
        error={fieldError === null ? undefined : t(fieldError)}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      {error !== null && serverName === undefined && (
        <p role="alert" className="text-danger">
          {t(errorKey(error))}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone} disabled={rename.isPending}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={rename.isPending}
          className="rounded-md bg-accent px-4 py-2 text-on-accent"
        >
          {rename.isPending ? t('groups.saving') : t('groups.save')}
        </button>
      </div>
    </form>
  );
}
```

**Tests.** In `GroupDetails.test.tsx` (Step 8.1): remove after a confirmation (Cancel focused, one `DELETE`), the
creator's note and one `POST /leave`. Rename in the e2e spec (Step 10.3).

**How to check it yourself.** After PR 08, as Sara (creator of "Release team"): "3 members" → "Remove" next to @ines →
the confirmation has the focus on Cancel; Remove → "@ines was removed from the group."; the member list has two rows;
Ines's browser leaves the group within seconds with "You were removed from Release team.". "Change name" → the field
holds the current name → change it → Save → the header and the sidebar show the new name; the timeline says "You
changed the group name to …".

**Common mistakes.** Showing "Remove" on my own row (the server answers `CANNOT_REMOVE_SELF`; the UI never offers it).
Treating `NOT_A_GROUP_MEMBER` as an error (it means "already removed", Q10).

**Review checklist.** Each dialog resets its mutation on close; group names in titles sit in `<bdi dir="auto">`.

### PR 08 — The group header and details (`mf6/pr08`)

#### Step 8.1 — The header button, the details dialog and the composer in groups

**Why.** GRP-15: every member sees the members and who the creator is. The header shows the name and a "3 members"
button that opens the details (Q13, Q14). The details offer the actions each person may take (PRD 8.1): Add people for
everyone, Remove and Change name for the creator, Leave for everyone. The sub-dialogs are siblings (H9): the details
close while one is open and come back when it closes. The member list loads pages of 100 in the server's order, with
the "Group creator" badge and "You" (Q21). The composer now works in groups (Q23); the timeline is labelled "Messages in
Release team".

**Concepts.** H9, H11, H13, H16.

**Files.** `src/features/groups/ui/{GroupMembers,GroupDetails}.tsx` (new), `src/features/groups/index.ts` (final),
`src/app/routes/ConversationPage.tsx`, `src/features/groups/ui/GroupDetails.test.tsx` (new).

**Key code.**

```tsx
// src/features/groups/ui/GroupMembers.tsx
import { memo, useCallback, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useInfiniteQuery } from '@tanstack/react-query';
import { personOfGroupMember, useApiClient, type GroupMember } from '@/shared/api';
import { Avatar, InlineError } from '@/shared/ui';
import {
  initialSource,
  memberLabel,
  MemberName,
  useLabelString,
  usePerson,
} from '@/features/members';
import { groupMembersQuery } from '../api/queries';

/**
 * GRP-15: everyone in the group, with the creator badge. Server order (user ID); "Show more" for a second page.
 * The creator sees "Remove" on every other active row (GRP-07); one handler for all rows (TRD 8.7).
 */
export function GroupMembers({
  orgId,
  conversationId,
  meId,
  canRemove,
  onRemove,
}: {
  readonly orgId: string;
  readonly conversationId: string;
  readonly meId: string;
  readonly canRemove: boolean;
  readonly onRemove: (userId: string) => void;
}) {
  const { t } = useTranslation();
  const members = useInfiniteQuery(groupMembersQuery(useApiClient(), orgId, conversationId));
  const onAction = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const userId = event.currentTarget.dataset.userId;
      if (userId !== undefined) onRemove(userId);
    },
    [onRemove],
  );
  if (members.isPending) return <p aria-busy="true">{t('groups.loadingMembers')}</p>;
  if (members.isError)
    return (
      <InlineError
        error={members.error}
        onRetry={() => {
          void members.refetch();
        }}
      />
    );
  const rows = members.data.pages.flatMap((page) => page.items);
  return (
    <section aria-labelledby="group-members-title" className="flex flex-col gap-2">
      <h3 id="group-members-title" className="font-semibold">
        {t('groups.membersTitle')}
      </h3>
      <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
        {rows.map((member) => (
          <GroupMemberRow
            key={member.userId}
            orgId={orgId}
            member={member}
            isMe={member.userId.toLowerCase() === meId.toLowerCase()}
            removable={canRemove && member.status === 'ACTIVE'}
            onAction={onAction}
          />
        ))}
      </ul>
      {members.hasNextPage && (
        <button
          type="button"
          disabled={members.isFetchingNextPage}
          onClick={() => {
            void members.fetchNextPage();
          }}
          className="self-start text-accent underline"
        >
          {t('groups.showMore')}
        </button>
      )}
    </section>
  );
}

const GroupMemberRow = memo(function GroupMemberRow({
  orgId,
  member,
  isMe,
  removable,
  onAction,
}: {
  readonly orgId: string;
  readonly member: GroupMember;
  readonly isMe: boolean;
  readonly removable: boolean;
  readonly onAction: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { t } = useTranslation();
  // TRD 8.11: the newest name; REMOVED (a pending organization exit) shows "Removed member".
  const person = usePerson(orgId, member.userId, personOfGroupMember(member));
  const name = useLabelString(person);
  return (
    <li className="flex items-center gap-2 py-1">
      <Avatar
        id={member.userId}
        name={person === undefined ? '?' : initialSource(memberLabel(person))}
      />
      <span className="min-w-0 flex-1 truncate">
        {person === undefined ? name : <MemberName person={person} />}
      </span>
      {member.role === 'CREATOR' && (
        <span className="rounded-full bg-accent-soft px-2 text-xs font-semibold text-on-accent-soft">
          {t('groups.creator')}
        </span>
      )}
      {isMe && <span className="text-xs text-ink-muted">{t('groups.you')}</span>}
      {removable && !isMe && (
        <button
          type="button"
          data-user-id={member.userId}
          onClick={onAction}
          aria-label={t('groups.removeOf', { name })}
          className="rounded border border-line px-2 py-0.5 text-sm"
        >
          {t('groups.remove')}
        </button>
      )}
    </li>
  );
});
```

```tsx
// src/features/groups/ui/GroupDetails.tsx
import { useCallback, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { Conversation } from '@/shared/api';
import { Dialog } from '@/shared/ui';
import { GroupMembers } from './GroupMembers';
import { AddPeopleDialog } from './AddPeopleDialog';
import { RenameGroupDialog } from './RenameGroupDialog';
import { RemoveFromGroupDialog } from './RemoveFromGroupDialog';
import { LeaveGroupDialog } from './LeaveGroupDialog';

type Open =
  | { readonly kind: 'details' }
  | { readonly kind: 'add' }
  | { readonly kind: 'rename' }
  | { readonly kind: 'leave' }
  | { readonly kind: 'remove'; readonly userId: string };

/**
 * The group header's button and the group details (GRP-15, Q13: a modal dialog at every width, like Slack's channel
 * details). The details list the members with the creator badge and offer: Add people (everyone), Change name and
 * Remove (creator), Leave group (everyone). Each action opens its own dialog as a SIBLING of the details dialog, never
 * inside it, so the two dialogs' Tab handling never mix (G9).
 */
export function GroupDetails({
  orgId,
  meId,
  conversation,
  onLeft,
  fallbackFocus,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly conversation: Conversation;
  /** The page's conversation exit with "You left <group>." (TRD 7.9). */
  readonly onLeft: () => void;
  readonly fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Open | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const id = conversation.id;
  const name = conversation.name ?? '';
  const isCreator = conversation.creatorId?.toLowerCase() === meId.toLowerCase();
  const count = conversation.memberCount;
  const close = () => {
    setOpen(null);
  };
  const back = () => {
    setOpen({ kind: 'details' }); // a sub-dialog returns to the details
  };
  const onRemove = useCallback((userId: string) => {
    setOpen({ kind: 'remove', userId });
  }, []);
  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-haspopup="dialog"
        aria-label={t('groups.details', { count })}
        onClick={() => {
          setOpen({ kind: 'details' });
        }}
        className="shrink-0 rounded-md border border-line px-3 py-1 text-sm hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        {t('groups.memberCount', { count })}
      </button>
      <Dialog
        open={open?.kind === 'details'}
        onClose={close}
        title={<bdi dir="auto">{name}</bdi>}
        fallbackFocus={fallbackFocus}
      >
        <GroupMembers
          orgId={orgId}
          conversationId={id}
          meId={meId}
          canRemove={isCreator}
          onRemove={onRemove}
        />
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => {
              setOpen({ kind: 'add' });
            }}
            className="rounded-md bg-accent px-3 py-1.5 text-on-accent"
          >
            {t('groups.add')}
          </button>
          {isCreator && (
            <button
              type="button"
              onClick={() => {
                setOpen({ kind: 'rename' });
              }}
              className="rounded-md border border-line px-3 py-1.5"
            >
              {t('groups.rename')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen({ kind: 'leave' });
            }}
            className="rounded-md border border-danger px-3 py-1.5 text-danger"
          >
            {t('groups.leave')}
          </button>
          <button type="button" onClick={close} className="rounded-md px-3 py-1.5">
            {t('groups.close')}
          </button>
        </div>
      </Dialog>
      <AddPeopleDialog
        orgId={orgId}
        conversationId={id}
        groupName={name}
        meId={meId}
        open={open?.kind === 'add'}
        onClose={back}
      />
      <RenameGroupDialog
        orgId={orgId}
        conversationId={id}
        currentName={name}
        open={open?.kind === 'rename'}
        onClose={back}
      />
      {open?.kind === 'remove' && (
        <RemoveFromGroupDialog
          orgId={orgId}
          conversationId={id}
          userId={open.userId}
          open
          onClose={back}
          fallbackFocus={opener}
        />
      )}
      <LeaveGroupDialog
        orgId={orgId}
        conversationId={id}
        groupName={name}
        isCreator={isCreator}
        memberCount={count}
        open={open?.kind === 'leave'}
        onClose={back}
        onLeft={() => {
          setOpen(null);
          onLeft();
        }}
        fallbackFocus={opener}
      />
    </>
  );
}
```

```ts
// src/features/groups/index.ts
// Public API of the groups feature (F6). Import only from here (TRD 6.2). Groups imports timeline, conversations,
// members and organizations; nothing imports groups except app/ (Q1).
export { NewGroupButton } from './ui/NewGroupButton';
export { CreateGroupDialog, type CreateGroupDialogProps } from './ui/CreateGroupDialog';
export { GroupDetails } from './ui/GroupDetails';
export { PeoplePicker, type PeoplePickerProps } from './ui/PeoplePicker';
export { groupMembersQuery } from './api/queries';
export {
  GROUP_MAX_MEMBERS,
  GROUP_NAME_MAX,
  ADD_MAX_PEOPLE,
  CREATE_MAX_PEOPLE,
} from './model/group-rules';
```

```diff
diff --git a/src/app/routes/ConversationPage.tsx b/src/app/routes/ConversationPage.tsx
--- a/src/app/routes/ConversationPage.tsx
+++ b/src/app/routes/ConversationPage.tsx
@@ -12,6 +12,8 @@ import { usePerson, useLabelString } from '@/features/members';
 import { ConversationTimeline, parseSeqParam, timelineQuery } from '@/features/timeline';
 import type { Seq } from '@/shared/lib/seq';
 import { Composer, ComposerNote, useSendMessage } from '@/features/composer';
+import { GroupDetails } from '@/features/groups';
+import { useGroupExit } from '../conversation-exit';
 
 export function ConversationPage() {
   const { orgId = '', conversationId = '' } = useParams();
@@ -60,6 +62,9 @@ function ConversationView({
     select: hasWindow,
   }).data;
   const isDirect = detail.data?.kind === 'DIRECT';
+  const isGroup = detail.data?.kind === 'GROUP';
+  const groupName = detail.data?.name ?? '';
+  const exitGroup = useGroupExit();
   const peerLeft = isDirect && peer !== undefined && peer.status !== 'ACTIVE'; // Q10
   const { send, retry, discard } = useSendMessage(
     orgId,
@@ -86,7 +91,24 @@ function ConversationView({
   if (me === undefined) return null;
   return (
     <>
-      <ConversationHeader orgId={orgId} conversation={detail.data} headingRef={heading} />
+      <ConversationHeader
+        orgId={orgId}
+        conversation={detail.data}
+        headingRef={heading}
+        actions={
+          isGroup && detail.data !== undefined ? (
+            <GroupDetails
+              orgId={orgId}
+              meId={me.userId}
+              conversation={detail.data}
+              fallbackFocus={heading}
+              onLeft={() => {
+                void exitGroup(orgId, conversationId, 'left'); // rtl-check-ignore: a contract value
+              }}
+            />
+          ) : undefined
+        }
+      />
       {detail.isError && !isConversationGone(detail.error) && (
         <InlineError
           error={detail.error}
@@ -100,17 +122,23 @@ function ConversationView({
         conversationId={conversationId}
         meId={me.userId}
         timeZone={me.timeZone}
-        label={t('timeline.label', { name })}
+        label={
+          isGroup ? t('timeline.groupLabel', { name: groupName }) : t('timeline.label', { name })
+        }
         jumpSeq={jumpSeq}
         unreadAfterSeq={unreadAfterSeq ?? null}
         onLatest={onLatest}
         onReadableChange={setReadable}
         onSendAction={onSendAction}
       />
-      {ready && isDirect && (
+      {ready && (isDirect || isGroup) && (
         <div className="border-t border-line bg-surface p-3">
           <ComposerNote peerLeft={peerLeft} />
-          <Composer label={t('composer.label', { name })} onSend={onSend} disabled={peerLeft} />
+          <Composer
+            label={t('composer.label', { name: isGroup ? groupName : name })}
+            onSend={onSend}
+            disabled={peerLeft}
+          />
         </div>
       )}
     </>
```

**Tests.**

```tsx
// src/features/groups/ui/GroupDetails.test.tsx
import { createRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Conversation } from '@/shared/api';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { GroupDetails } from './GroupDetails';

const member = (userId: string, username: string, nickname: string | null, role = 'MEMBER') => ({
  userId,
  username,
  nickname,
  status: 'ACTIVE',
  role,
  joinedAt: '2026-12-08T10:00:00Z',
});
const MEMBERS = {
  items: [
    member('a', 'ahmed', 'احمد'),
    member('me', 'mehmet', null),
    member('s', 'sara', 'Sara', 'CREATOR'),
  ],
  nextCursor: null,
};
const group = (creatorId: string, memberCount = 3): Conversation => ({
  id: 'g',
  kind: 'GROUP',
  name: 'تیم انتشار',
  creatorId,
  memberCount,
  otherUserId: null,
  otherUser: null,
  lastSeq: 5,
  lastReadSeq: 5,
  unreadCount: 0,
  lastMessageAt: '2026-12-08T10:00:00Z',
  lastMessage: null,
  createdAt: '2026-12-08T10:00:00Z',
});

function setup(conversation: Conversation) {
  const posts: string[] = [];
  const { wrapper } = withQuery((request) => {
    if (request.method !== 'GET') posts.push(`${request.method} ${new URL(request.url).pathname}`);
    return Promise.resolve(
      request.method === 'GET' ? Response.json(MEMBERS) : new Response(null, { status: 204 }),
    );
  });
  const onLeft = vi.fn();
  render(
    <GroupDetails
      orgId="o"
      meId="me"
      conversation={conversation}
      onLeft={onLeft}
      fallbackFocus={createRef()}
    />,
    { wrapper },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Group details, 3 members' }));
  return { posts, onLeft };
}

it('GRP-15: the details list every member and mark the group creator', async () => {
  setup(group('s'));
  const dialog = screen.getByRole('dialog', { name: 'تیم انتشار' });
  const rows = await within(dialog).findAllByRole('listitem');
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringContaining('احمد'),
    expect.stringContaining('@mehmet'),
    expect.stringContaining('Sara'),
  ]);
  expect(rows[2]).toHaveTextContent(en.groups.creator);
  expect(rows[1]).toHaveTextContent(en.groups.you);
});

it('GRP-07: only the creator sees Remove (never on their own row) and Change name', async () => {
  setup(group('s'));
  const dialog = screen.getByRole('dialog', { name: 'تیم انتشار' });
  await within(dialog).findAllByRole('listitem');
  expect(within(dialog).queryByRole('button', { name: /^Remove / })).toBeNull();
  expect(within(dialog).queryByRole('button', { name: en.groups.rename })).toBeNull();
  expect(within(dialog).getByRole('button', { name: en.groups.add })).toBeVisible(); // GRP-05: everyone adds
});

it('GRP-07: the creator removes after a confirmation', async () => {
  const { posts } = setup(group('me'));
  const dialog = screen.getByRole('dialog', { name: 'تیم انتشار' });
  await within(dialog).findAllByRole('listitem');
  expect(within(dialog).getAllByRole('button', { name: /^Remove / })).toHaveLength(2); // not on "me"
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Sara from the group' }));
  const confirm = screen.getByRole('dialog', { name: 'Remove Sara from the group?' });
  expect(within(confirm).getByRole('button', { name: en.common.cancel })).toHaveFocus();
  fireEvent.click(within(confirm).getByRole('button', { name: en.groups.remove }));
  await vi.waitFor(() => {
    expect(posts).toEqual(['DELETE /v1/orgs/o/conversations/g/members/s']);
  });
});

it('GRP-10: the creator reads the hand-over note before leaving; the page runs the exit', async () => {
  const { posts, onLeft } = setup(group('me'));
  fireEvent.click(screen.getByRole('button', { name: en.groups.leave }));
  const confirm = screen.getByRole('dialog', { name: 'Leave تیم انتشار?' });
  expect(confirm).toHaveTextContent(en.groups.leaveCreator);
  fireEvent.click(within(confirm).getByRole('button', { name: en.groups.leave }));
  await vi.waitFor(() => {
    expect(onLeft).toHaveBeenCalledOnce();
  });
  expect(posts).toEqual(['POST /v1/orgs/o/conversations/g/leave']);
});
```

**How to check it yourself.** As Mehmet in "Release team": the header shows "Release team" and "3 members"; the
button's accessible name is "Group details, 3 members" (it contains the visible text, WCAG 2.5.3). The dialog lists
"@ines", "@mehmet You", "Sara Group creator"; no Remove buttons (Mehmet is not the creator). Tab moves through the
dialog's buttons and wraps; Esc closes it and the focus returns to "3 members". Type a message: it appears in Sara's and
Ines's timelines live. React Query Devtools: `['org', …, 'conversation', …, 'members']` appears when the dialog opens.

**Common mistakes.** Rendering the sub-dialogs inside the details `Dialog` (H9). Deciding "creator" from the member
list instead of the summary's `creatorId` (the list may not be loaded). Comparing IDs without lowercasing.

**Review checklist.** The header button has `aria-haspopup="dialog"`; the member rows are `memo` with one stable
handler; Remove never shows on my row or on a `REMOVED` row.

### PR 09 — Group events (`mf6/pr09`)

#### Step 9.1 — The reason, the member list and the names in the dispatcher

**Why.** Three changes to the F5 dispatcher. `conversation.left` passes its `reason` to the exit (Q18). A membership
SYSTEM message and `conversation.updated` mark the member list stale (H12), so open details reload. A pushed message
that names someone the cache does not know triggers the one-message name repair (Q3). `conversation.updated` keeps
F5's REST read (Q17).

**Concepts.** G7, G12 (F5), H12.

**Files.** `src/features/realtime/api/{dispatch,create-realtime}.ts`, `src/features/realtime/index.ts`,
`src/features/realtime/api/dispatch.test.ts`, `src/main.tsx` (second part).

**Key code.**

```diff
diff --git a/src/features/realtime/api/create-realtime.ts b/src/features/realtime/api/create-realtime.ts
--- a/src/features/realtime/api/create-realtime.ts
+++ b/src/features/realtime/api/create-realtime.ts
@@ -8,7 +8,12 @@ import {
   realtimeSocketUrl,
 } from '../transport/browser-ports';
 import { RealtimeClient } from '../transport/realtime-client';
-import { createDispatcher, createInvalidFrameHandler, type RemovalReason } from './dispatch';
+import {
+  createDispatcher,
+  createInvalidFrameHandler,
+  type GroupLeftReason,
+  type RemovalReason,
+} from './dispatch';
 import { startPolling } from './polling';
 import { createReconciler } from './reconcile';
 import { createTicketFetcher } from './ticket';
@@ -19,7 +24,11 @@ export interface RealtimeDeps {
   /** config.json `realtimeUrl` (TRD 10.2). */
   readonly realtimeUrl: string | null;
   readonly leaveOrganization: (orgId: string, reason: RemovalReason) => void;
-  readonly leaveConversation: (orgId: string, conversationId: string) => void;
+  readonly leaveConversation: (
+    orgId: string,
+    conversationId: string,
+    reason: GroupLeftReason,
+  ) => void;
   /** session.revoked or 4001 (TRD 7.2.5): `auth.endSession('revoked')`. */
   readonly endSession: () => void;
   readonly reportError: (error: unknown) => void;
diff --git a/src/features/realtime/api/dispatch.ts b/src/features/realtime/api/dispatch.ts
--- a/src/features/realtime/api/dispatch.ts
+++ b/src/features/realtime/api/dispatch.ts
@@ -10,11 +10,19 @@ import {
   writeMessageCreated,
   writeRead,
 } from '@/features/conversations';
-import { applyLiveMessage, applyLivePatch, type TimelineWindow } from '@/features/timeline';
+import {
+  applyLiveMessage,
+  applyLivePatch,
+  changesMembers,
+  repairNames,
+  type TimelineWindow,
+} from '@/features/timeline';
 import { deletionOf, editOf, messageOf, type OrgEvent, type ParsedFrame } from '../model/events';
 import { createSerialQueue } from '../model/serial';
 
 export type RemovalReason = 'left' | 'removed' | 'accountDeleted' | null; // rtl-check-ignore: contract values, not CSS classes
+/** F6: why a group left me (conversation.left reasons, contracts/realtime). */
+export type GroupLeftReason = 'left' | 'removed' | 'leftOrganization'; // rtl-check-ignore: contract values
 
 /** The organizations of my cached profile (the generated membership type has optional fields, FQ-03). */
 export const memberOrgIds = (me: Me | undefined): readonly string[] =>
@@ -25,8 +33,12 @@ export interface DispatchDeps {
   readonly client: QueryClient;
   /** TRD 7.9: the one organization exit (app/access-loss.ts). */
   readonly leaveOrganization: (orgId: string, reason: RemovalReason) => void;
-  /** Q1: a group I am no longer in (app/conversation-exit.ts). */
-  readonly leaveConversation: (orgId: string, conversationId: string) => void;
+  /** Q1: a group I am no longer in (app/conversation-exit.ts). F6: with the reason, for the notice (Q18). */
+  readonly leaveConversation: (
+    orgId: string,
+    conversationId: string,
+    reason: GroupLeftReason,
+  ) => void;
   readonly onError: (error: unknown) => void;
 }
 
@@ -46,6 +58,13 @@ export function createDispatcher(deps: DispatchDeps): (event: OrgEvent) => void
   const leftConversations = new Set<string>();
 
   const me = () => client.getQueryData<Me>(queryKeys.me());
+  /** F6: the group's member list is stale; refetched now only when a screen shows it (TRD 7.4). */
+  const invalidateMembers = (orgId: string, conversationId: string) => {
+    void client.invalidateQueries(
+      { queryKey: queryKeys.groupMembers(orgId, conversationId), exact: true },
+      { cancelRefetch: false },
+    );
+  };
   /** Q6: only organizations of the cached profile, and not one we left until GET /v1/me has been read again. */
   function isMine(orgId: string): boolean {
     const left = exitedAt.get(orgId);
@@ -90,6 +109,11 @@ export function createDispatcher(deps: DispatchDeps): (event: OrgEvent) => void
         const message = cached && cached.version > incoming.version ? cached : incoming;
         writeMessageCreated(client, orgId, conversationId, message, me()?.userId ?? '');
         await applyLiveMessage(api, client, orgId, conversationId, message);
+        // F6: a membership SYSTEM message changes the member list (reloads only if the details are open).
+        if (message.system !== null && changesMembers(message.system))
+          invalidateMembers(orgId, conversationId);
+        // F6 (Q3): names for people the cache does not know yet (a new member, the people of a SYSTEM row).
+        await repairNames(api, client, orgId, conversationId, message).catch(deps.onError);
         return;
       }
       case 'message.updated':
@@ -115,7 +139,8 @@ export function createDispatcher(deps: DispatchDeps): (event: OrgEvent) => void
           await refreshConversation(api, client, orgId, conversationId);
         return;
       case 'conversation.updated':
-        // Q1: name, creator and member count from REST, which is never older than the event.
+        // Q1 (F6 Q17): name, creator and member count from REST, which is never older than the event.
+        invalidateMembers(orgId, conversationId);
         if (listHas(client, orgId, conversationId))
           await refreshConversation(api, client, orgId, conversationId);
         return;
@@ -147,7 +172,7 @@ export function createDispatcher(deps: DispatchDeps): (event: OrgEvent) => void
       membershipSeq.set(conversationId, event.data.seq);
       if (leftConversations.has(conversationId)) return;
       leftConversations.add(conversationId);
-      deps.leaveConversation(event.orgId, conversationId);
+      deps.leaveConversation(event.orgId, conversationId, event.data.reason);
       return;
     }
     void queue.run(conversationId, () => apply(event));
diff --git a/src/features/realtime/index.ts b/src/features/realtime/index.ts
--- a/src/features/realtime/index.ts
+++ b/src/features/realtime/index.ts
@@ -27,5 +27,5 @@ export type {
 } from './transport/ports';
 export { RealtimeClient, type RealtimeClientDeps } from './transport/realtime-client';
 export { createRealtime, type RealtimeControl, type RealtimeDeps } from './api/create-realtime';
-export type { RemovalReason } from './api/dispatch';
+export type { GroupLeftReason, RemovalReason } from './api/dispatch';
 export { ConnectionBanner } from './ui/ConnectionBanner';
```

`src/main.tsx`, second part (after Step 7.1):

```diff
@@ -23,7 +23,6 @@ import { initI18n } from '@/shared/i18n';
 import {
   createConversationExit,
   exitGroup,
-  leaveConversation,
   type ConversationExitDeps,
 } from './app/conversation-exit';
 import { createRealtimeHandle } from '@/app/realtime/realtime-handle';
@@ -100,11 +99,8 @@ async function start(): Promise<void> {
       leaveOrganization: (orgId, reason) => {
         void exit(orgId, reason === 'left' ? 'LEFT' : 'NOT_A_MEMBER'); // ID-11, Q6. rtl-check-ignore: a contract value
       },
-      leaveConversation: (orgId, conversationId) => {
-        void leaveConversation(conversationDeps, orgId, conversationId, {
-          kind: 'info',
-          key: 'conversations.left',
-        }); // Q1
+      leaveConversation: (orgId, conversationId, reason) => {
+        void exitGroup(conversationDeps, orgId, conversationId, reason); // F5 Q1, F6 Q18
       },
       endSession: () => {
         auth.endSession('revoked'); // ID-12 and close 4001 (TRD 7.2.5)
```

**Tests.**

```diff
diff --git a/src/features/realtime/api/dispatch.test.ts b/src/features/realtime/api/dispatch.test.ts
--- a/src/features/realtime/api/dispatch.test.ts
+++ b/src/features/realtime/api/dispatch.test.ts
@@ -10,7 +10,11 @@ import {
   conversationLeft,
   conversationJoined,
   conversationRead,
+  conversationUpdated,
   membershipRemoved,
+  PEER,
+  SENDER,
+  systemMessageCreated,
   messageCreated,
   messageUpdated,
   messageDeleted,
@@ -236,7 +240,7 @@ describe('dispatcher (TRD 7.8.6)', () => {
     await s.show();
     s.dispatch(event(conversationLeft('removed')));
     s.dispatch(push(41));
-    expect(s.leaveConversation).toHaveBeenCalledWith(ORG, CONVERSATION);
+    expect(s.leaveConversation).toHaveBeenCalledWith(ORG, CONVERSATION, 'removed'); // F6: the reason names the notice (Q18)
     await vi.waitFor(() => {
       expect(s.client.isFetching()).toBe(0);
     });
@@ -299,3 +303,47 @@ describe('dispatcher (TRD 7.8.6)', () => {
     ).toHaveLength(2);
   });
 });
+
+describe('F6 group events (TRD 7.8.6)', () => {
+  const membersKey = queryKeys.groupMembers(ORG, CONVERSATION);
+  const stale = (s: ReturnType<typeof setup>) => s.client.getQueryState(membersKey)?.isInvalidated;
+
+  it('GRP-13: conversation.updated marks the member list stale and reloads the summary', async () => {
+    const s = setup(40);
+    await s.show();
+    s.client.setQueryData(membersKey, { pages: [], pageParams: [] });
+    s.dispatch(event(conversationUpdated(4)));
+    await vi.waitFor(() => {
+      expect(s.requests.some((u) => u.pathname.endsWith(`/conversations/${CONVERSATION}`))).toBe(
+        true,
+      );
+    });
+    expect(stale(s)).toBe(true);
+  });
+
+  it('GRP-12: a membership SYSTEM message marks members stale and reads its names once', async () => {
+    const s = setup(40);
+    await s.show();
+    s.client.setQueryData(membersKey, { pages: [], pageParams: [] });
+    s.messages.push(msg(41, { kind: 'SYSTEM', senderId: null, text: null }));
+    s.dispatch(
+      event(
+        systemMessageCreated(41, {
+          type: 'membersAdded',
+          actorId: SENDER,
+          userIds: [PEER],
+          name: null,
+        }),
+      ),
+    );
+    await vi.waitFor(() => {
+      expect(s.timeline()?.messages.at(-1)?.seq).toBe(41);
+    });
+    await vi.waitFor(() => {
+      expect(s.client.isFetching() + s.client.isMutating()).toBe(0);
+    });
+    expect(stale(s)).toBe(true);
+    const reads = s.historyRequests().map((u) => u.search);
+    expect(reads).toEqual(['?limit=1&beforeSeq=42&afterSeq=40']); // one message, with its people
+  });
+});
```

- `Q1: conversation.left removes the group and drops its late frames` (changed): the exit gets the reason.
- `GRP-13: conversation.updated marks the member list stale and reloads the summary`.
- `GRP-12: a membership SYSTEM message marks members stale and reads its names once` — exactly one history request
  `limit=1&beforeSeq=42&afterSeq=40`.

**How to check it yourself.** `npx vitest run src/features/realtime`. With three browsers: Mehmet keeps the details of
"Release team" open; Sara removes Ines; Mehmet's list drops @ines within a second without a reload (Network: one `GET
…/members` after the frames in WS › Messages); Ines's page leaves the group with "You were removed from Release team.".

**Common mistakes.** Invalidating the whole conversation prefix (it would refetch the timeline too). Awaiting the
member refetch inside the per-conversation queue (it would delay the next event).

**Review checklist.** The dropped-frame log still logs only the type; `repairNames` errors go to `onError`, which
ignores access-loss codes (F5).

### PR 10 — e2e fakes and group specs (`mf6/pr10`)

#### Step 10.1 — A group model in the fakes

**Why.** The e2e tests run against `FakeApi`. Until now its group was hidden, had a hard-coded member count and its
history named only senders. F6 needs a fake that follows backend TRD 8.5–8.7, 9.1, 9.2 and 9.4 as written (H7): member
rows with roles and end reasons, every check in the server's order, indexed errors, the hand-over by `(joined_seq,
user_id)`, the actor's read position, the Idempotency-Key replay, `404` for a group I am not in, and history `people`
for system actors and subjects. The seeded fake "Release team" gets Sara (creator), me, Ahmed, and Olivia whom Sara
removed (for GRP-11).

**Concepts.** H7, H8.

**Files.** `e2e/support/fake-groups.ts` (new), `e2e/support/chat-data.ts`, `e2e/support/fake-conversations.ts`.

**Key code.**

```ts
// e2e/support/fake-groups.ts — the group rules of backend TRD 8.5–8.7, 9.1 (Idempotency-Key), 9.2, 9.4, 9.5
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
  /** GRP-03 (`lalo.chat.groups.max-members`); a test lowers it to provoke GROUP_FULL. */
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
    const location = `/v1/orgs/${route.request().url().split('/v1/orgs/')[1]?.split('/')[0] ?? ''}/conversations/${c.id}`;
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
          : 'memberLeftOrganization';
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
```

```diff
diff --git a/e2e/support/chat-data.ts b/e2e/support/chat-data.ts
--- a/e2e/support/chat-data.ts
+++ b/e2e/support/chat-data.ts
@@ -1,5 +1,6 @@
 // e2e/support/chat-data.ts — deterministic data, in English and Persian (TRD 9.6)
 import { ME_ID } from './people';
+import type { FakeGroupMember } from './fake-groups';
 
 export const OLIVIA = '00000000-0000-4000-8000-100000000001';
 export const AHMED = '00000000-0000-4000-8000-100000000002'; // nickname احمد
@@ -8,7 +9,7 @@ export const INES = '00000000-0000-4000-8000-100000000005'; // LEFT in FakeMembe
 export const DM_AHMED = '0193a2c4-0000-7000-8000-00000000c001';
 export const DM_SARA = '0193a2c4-0000-7000-8000-00000000c002';
 export const DM_INES = '0193a2c4-0000-7000-8000-00000000c003';
-export const GROUP_RELEASE = '0193a2c4-0000-7000-8000-00000000c004'; // hidden in F4 (Q1)
+export const GROUP_RELEASE = '0193a2c4-0000-7000-8000-00000000c004'; // F6: Sara (creator), me, Ahmed
 
 export interface FakeMessage {
   id: string;
@@ -31,6 +32,8 @@ export interface FakeConversation {
   createdAt: string;
   messages: FakeMessage[]; // seq ASC, seq = index + 1
   myReadSeq: number; // read state is private: the fake keeps only mine
+  /** F6: the group's member rows (backend TRD 7.2 conversation_member); undefined for DMs. */
+  group?: FakeGroupMember[];
 }
 
 export const TEXTS = [
@@ -105,14 +108,50 @@ export function seedChats(): FakeConversation[] {
     dm(DM_AHMED, AHMED, ahmed, 117),
     dm(DM_SARA, SARA, sara, 60),
     dm(DM_INES, INES, ines, 10),
-    {
-      id: GROUP_RELEASE,
-      kind: 'GROUP',
-      peerId: null,
-      name: 'Release team',
-      createdAt: '2026-12-08T08:00:00Z',
-      messages: makeMessages(4, 5, [SARA, ME_ID], '2026-12-11T08:00:00Z'),
-      myReadSeq: 2,
-    },
+    releaseTeam(),
   ];
 }
+
+/**
+ * F6: "Release team" (backend TRD 14.8 seeds one too): Sara created it with me, Ahmed and Olivia (seq 1), then removed
+ * Olivia (seq 2), so only Sara can add her back (GRP-11). Three messages follow.
+ */
+function releaseTeam(): FakeConversation {
+  const messages = makeMessages(4, 5, [SARA, ME_ID], '2026-12-11T08:00:00Z');
+  const system = (seq: number, type: string, userIds: string[]) => {
+    const m = messages[seq - 1];
+    if (m)
+      Object.assign(m, {
+        kind: 'SYSTEM',
+        senderId: null,
+        clientMessageId: null,
+        text: null,
+        system: { type, actorId: SARA, userIds, name: null },
+      });
+  };
+  system(1, 'groupCreated', [ME_ID, AHMED, OLIVIA]);
+  system(2, 'memberRemoved', [OLIVIA]);
+  const row = (userId: string, role: 'CREATOR' | 'MEMBER'): FakeGroupMember => ({
+    userId,
+    role,
+    status: 'ACTIVE',
+    endReason: null,
+    joinedSeq: 1,
+    joinedAt: '2026-12-11T08:07:00Z',
+  });
+  return {
+    id: GROUP_RELEASE,
+    kind: 'GROUP',
+    peerId: null,
+    name: 'Release team',
+    createdAt: '2026-12-11T08:07:00Z',
+    messages,
+    myReadSeq: 2,
+    group: [
+      row(SARA, 'CREATOR'),
+      row(ME_ID, 'MEMBER'),
+      row(AHMED, 'MEMBER'),
+      { ...row(OLIVIA, 'MEMBER'), status: 'ENDED', endReason: 'REMOVED_BY_CREATOR' },
+    ],
+  };
+}
diff --git a/e2e/support/fake-conversations.ts b/e2e/support/fake-conversations.ts
--- a/e2e/support/fake-conversations.ts
+++ b/e2e/support/fake-conversations.ts
@@ -4,6 +4,7 @@ import type { FakeOrg } from './fake-api'; // type only: fake-api imports this f
 import { pageOf, problem, type FakeMembers, type Problem } from './fake-members';
 import { ME_ID } from './people';
 import { makeMessages, seedChats, type FakeConversation, type FakeMessage } from './chat-data';
+import { FakeGroups, type FakeSystem } from './fake-groups';
 
 /** The list preview of a message (backend TRD 9.2): no clientMessageId, plus textTruncated. */
 const previewOf = (m: FakeMessage) => ({
@@ -49,10 +50,43 @@ export class FakeConversations {
   /** The next PATCH, DELETE or POST /messages answers this problem. */
   problemNext: Problem | null = null;
   readonly members: FakeMembers;
+  /** F6: the group routes and rules (fake-groups.ts). */
+  readonly groups: FakeGroups;
   #ids = 0x100;
 
   constructor(members: FakeMembers) {
     this.members = members;
+    this.groups = new FakeGroups({
+      list: this.list,
+      members,
+      view: (c) => this.#view(c),
+      appendSystem: (c, system) => this.appendSystem(c, system),
+      uuid: () => this.#uuid(),
+    });
+  }
+
+  /** F6: a SYSTEM message at the next seq (backend TRD 8.3: system messages share the sequence). */
+  appendSystem(c: FakeConversation, system: FakeSystem): FakeMessage {
+    const message: FakeMessage = {
+      id: this.#uuid(),
+      seq: (c.messages.at(-1)?.seq ?? 0) + 1,
+      kind: 'SYSTEM',
+      senderId: null,
+      clientMessageId: null,
+      text: null,
+      version: 1,
+      createdAt: new Date().toISOString(),
+      editedAt: null,
+      deletedAt: null,
+      system,
+    };
+    c.messages.push(message);
+    return message;
+  }
+
+  /** F6: the conversation by id (tests build frames from it). */
+  find(conversationId: string): FakeConversation {
+    return this.#find(conversationId);
   }
 
   /** Replace a conversation's history with `count` generated messages (FQA-04: 10,000). */
@@ -87,9 +121,21 @@ export class FakeConversations {
     if (org.slug !== 'acme-design') return route.fulfill({ json: { items: [], nextCursor: null } }); // chats only in Acme
     if (id === undefined) return method === 'GET' ? this.#list(route) : route.fallback();
     if (id === 'direct' && method === 'POST') return this.#direct(route, org);
+    if (id === 'groups' && method === 'POST') return this.groups.create(route);
     const c = this.list.find((x) => x.id === id);
-    if (c === undefined) return problem(route, 404, 'CONVERSATION_NOT_FOUND');
+    // F6 (backend TRD 8.7): a group I am not in is "not found", like a missing one.
+    if (c === undefined || (c.kind === 'GROUP' && !this.groups.isMember(c)))
+      return problem(route, 404, 'CONVERSATION_NOT_FOUND');
+    if (sub === undefined && method === 'PATCH') return this.groups.rename(route, c);
     if (sub === undefined) return route.fulfill({ json: this.#view(c) });
+    if (sub === 'members' && c.kind === 'GROUP') {
+      if (method === 'GET') return this.groups.list(route, c);
+      if (method === 'POST') return this.groups.add(route, c);
+      if (method === 'DELETE' && messageId !== undefined)
+        return this.groups.remove(route, c, messageId);
+    }
+    if (sub === 'leave' && method === 'POST' && c.kind === 'GROUP')
+      return this.groups.leave(route, c);
     if (sub === 'read' && method === 'PUT') return this.#read(route, c);
     if (sub === 'messages' && messageId === undefined)
       return method === 'GET' ? this.#history(route, c) : this.#send(route, c);
@@ -120,9 +166,9 @@ export class FakeConversations {
       id: c.id,
       kind: c.kind,
       createdAt: c.createdAt,
-      creatorId: null,
+      creatorId: c.kind === 'DIRECT' ? null : this.groups.creatorOf(c),
       name: c.name,
-      memberCount: c.kind === 'DIRECT' ? 2 : 3,
+      memberCount: c.kind === 'DIRECT' ? 2 : this.groups.countOf(c),
       lastSeq,
       lastMessageAt: last?.createdAt ?? null,
       lastReadSeq: c.myReadSeq,
@@ -135,7 +181,8 @@ export class FakeConversations {
 
   async #list(route: Route): Promise<void> {
     const at = (c: FakeConversation) => c.messages.at(-1)?.createdAt ?? '';
-    const sorted = [...this.list].sort(
+    const visible = this.list.filter((c) => c.kind === 'DIRECT' || this.groups.isMember(c));
+    const sorted = [...visible].sort(
       (a, b) => at(b).localeCompare(at(a)) || b.id.localeCompare(a.id),
     );
     await pageOf(
@@ -166,9 +213,15 @@ export class FakeConversations {
     );
     const ordered = after === null ? range.reverse() : range;
     const items = ordered.slice(0, limit);
-    const people = [
-      ...new Set(items.flatMap((m) => (m.senderId === null ? [] : [m.senderId]))),
-    ].map((id) => this.#person(id));
+    // backend TRD 9.2: every sender, system actor and system subject, once, in response order.
+    const ids = items.flatMap((m) => [
+      m.senderId,
+      m.system?.actorId ?? null,
+      ...(m.system?.userIds ?? []),
+    ]);
+    const people = [...new Set(ids.filter((id): id is string => id !== null))].map((id) =>
+      this.#person(id),
+    );
     await route.fulfill({ json: { items, hasMore: ordered.length > limit, people } });
   }
 
```

**Tests.** The specs of Step 10.3. Run the **whole** e2e suite once after this step: older specs now see the group in
the sidebar and its history (Step 2.2 changed the two that looked for it).

**How to check it yourself.** `npm run build && npx playwright test e2e/conversations --project=chromium`. Then `npx
playwright test --ui` and open any spec: in the browser the sidebar shows "Release team" with 3 unread.

**Common mistakes.** A fake that is kinder than the server (for example accepting any `Idempotency-Key` or skipping the
creator check): the mocked tests pass and the integration test fails. Forgetting the actor's read position (the badge
would differ from the real server).

**Review checklist.** Each rule names its backend section; errors use the real codes and the indexed `field[i]` form;
nothing in the fake reads `Date.now()` for order (only `seq`).

#### Step 10.2 — Group frames and helpers

**Why.** The specs build `conversation.joined`, `conversation.left` and `conversation.updated` frames exactly as the
AsyncAPI schemas say, and share a few helpers (an extra member, "make me the creator", open the details, choose people).

**Concepts.** G9 (the test is the server, F5).

**Files.** `e2e/support/frames.ts`, `e2e/support/groups.ts` (new).

**Key code.**

```diff
diff --git a/e2e/support/frames.ts b/e2e/support/frames.ts
--- a/e2e/support/frames.ts
+++ b/e2e/support/frames.ts
@@ -68,3 +68,27 @@ export const membershipRemoved = (orgId: string, reason: string | null) =>
   org('membership.removed', orgId, { reason });
 /** The same frame again (a repeat after a listener retry, backend TRD 10.4). */
 export const again = (frame: Frame): Frame => structuredClone(frame);
+
+// F6: group frames (contracts/realtime/schemas, backend TRD 10.2–10.3)
+export const conversationJoined = (
+  orgId: string,
+  conversationId: string,
+  group: { name: string; creatorId: string; memberCount: number; seq: number },
+) =>
+  org('conversation.joined', orgId, {
+    conversationId,
+    kind: 'GROUP',
+    ...group,
+    joinedAt: now(),
+  });
+export const conversationLeft = (
+  orgId: string,
+  conversationId: string,
+  reason: 'left' | 'removed' | 'leftOrganization', // rtl-check-ignore: contract values
+  seq: number,
+) => org('conversation.left', orgId, { conversationId, reason, seq });
+export const conversationUpdated = (
+  orgId: string,
+  conversationId: string,
+  group: { name: string; creatorId: string | null; memberCount: number; seq: number },
+) => org('conversation.updated', orgId, { conversationId, ...group });
```

```ts
// e2e/support/groups.ts — F6 helpers: people and groups that the specs add to the fakes
import type { Locator, Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';
import type { FakeApi } from './fake-api';
import { ME_ID } from './people';
import { SARA, GROUP_RELEASE } from './chat-data';

export const NASRIN = '00000000-0000-4000-8000-100000000006'; // nickname نسرین (right to left)
export const LEA = '00000000-0000-4000-8000-100000000007';

/** Another active member of Acme Design, so the people picker has someone new to offer. */
export function addMember(api: FakeApi, userId: string, username: string, nickname: string | null) {
  api.members.list.push({
    userId,
    username,
    nickname,
    role: 'MEMBER',
    status: 'ACTIVE',
    email: `${username}@acme.test`,
    joinedAt: '2026-12-06T09:00:00Z',
    endedAt: null,
  });
}
export const addNasrin = (api: FakeApi) => {
  addMember(api, NASRIN, 'nasrin', 'نسرین');
};

/** Make me the creator of "Release team" (Sara stays a member). */
export function makeMeCreator(api: FakeApi): void {
  for (const row of api.conversations.find(GROUP_RELEASE).group ?? []) {
    if (row.userId === ME_ID) row.role = 'CREATOR';
    if (row.userId === SARA) row.role = 'MEMBER';
  }
}

/** The header button of an open group opens its details (Q13). */
export async function openDetails(page: Page, t: Translate, count: number, name = 'Release team') {
  await page
    .getByRole('button', {
      name: t(count === 1 ? 'groups.details_one' : 'groups.details_other', { count }),
    })
    .click();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Choose people in a picker by the label people see (click = mousedown: focus stays in the box). */
export async function choose(scope: Locator | Page, t: Translate, ...names: RegExp[]) {
  const box = scope.getByRole('combobox', { name: t('groups.people') });
  for (const name of names) {
    await box.click();
    await scope.getByRole('option', { name }).click();
  }
}
```

**Tests.** Used by Step 10.3.

**How to check it yourself.** `npx tsc -b` (the e2e folder is type-checked by `tsconfig.node.json`).

**Common mistakes.** A frame with fields the schema does not have (the parser accepts extra fields, so the test would
not notice; the contract test of F5 would).

**Review checklist.** Every frame has `type`, `eventId`, `orgId`, `occurredAt`, `data`; reasons are contract values.

#### Step 10.3 — Group specs

**Why.** The mocked e2e deliverable of the guide: GRP-01–GRP-05, GRP-07, GRP-09, GRP-11, GRP-15, GRP-19 with the
warning before every add and `REMOVED_BY_CREATOR`; GRP-08/GRP-13 for `conversation.left` and `conversation.joined`;
GRP-12 for every system type with Persian names in the right order; the keyboard picker; axe on every new screen and
state.

**Concepts.** H10, H15, H16; G9.

**Files.** `e2e/groups/groups.spec.ts`, `e2e/groups/group-events.spec.ts` (new).

**Key code.**

```ts
// e2e/groups/groups.spec.ts
import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
import { AHMED, GROUP_RELEASE, OLIVIA, SARA } from '../support/chat-data';
import {
  addMember,
  addNasrin,
  choose,
  LEA,
  makeMeCreator,
  NASRIN,
  openDetails,
} from '../support/groups';
import { conversationLeft } from '../support/frames';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('GRP-01: a member creates a group with a Persian name and two people; it opens with its first message', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  const groups = page.getByRole('region', { name: t('conversations.groupsTitle') });
  await groups.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  await dialog.getByRole('textbox', { name: t('groups.name') }).fill('  تیم انتشار 🚀 ');
  await choose(dialog, t, /^Sara/, /^احمد/);
  await expect(
    dialog.getByRole('list', { name: t('groups.picker.selected') }).getByRole('listitem'),
  ).toHaveCount(2);
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: t('groups.create') }).click();

  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('تیم انتشار 🚀');
  await expect(heading.locator('span:dir(rtl)')).toHaveCount(1); // the name keeps its own direction
  await expect(page.getByTestId('timeline')).toContainText(
    t('system.groupCreated', { actor: t('people.you') }),
  );
  await expect(groups.getByRole('link', { name: /تیم انتشار/ })).toBeVisible();
  const [create] = api.conversations.groups.requests;
  expect(create?.key).toMatch(UUID);
  expect(create?.body).toEqual({ name: 'تیم انتشار 🚀', memberIds: [SARA, AHMED] }); // normalized
  await expectNoA11yViolations(page);
});

test('GRP-01: a lost answer is retried with the same Idempotency-Key and makes one group', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.conversations.groups.loseNextResponses = 1; // the server creates the group; the answer is lost
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  await dialog.getByRole('textbox', { name: t('groups.name') }).fill('Launch');
  await choose(dialog, t, /^Sara/);
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const [first, retry] = api.conversations.groups.requests;
  expect(api.conversations.groups.requests).toHaveLength(2);
  expect(retry?.key).toBe(first?.key); // the replay answered the retry (backend TRD 9.1)
  expect(api.conversations.list.filter((c) => c.name === 'Launch')).toHaveLength(1);
  await expect(page.getByRole('navigation').getByRole('link', { name: /Launch/ })).toHaveCount(1);
});

test('GRP-02, GRP-03, GRP-04: name rules, a full group and a person who left meanwhile', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of (409|422)/);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  const name = dialog.getByRole('textbox', { name: t('groups.name') });
  await name.fill('x'.repeat(81));
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(dialog.getByText(t('fields.groupName.SIZE'))).toBeVisible();
  await expect(dialog.getByText(t('fields.people.SIZE'))).toBeVisible();
  await expect(name).toBeFocused();
  expect(api.conversations.groups.requests).toHaveLength(0);

  await name.fill('🚀'.repeat(80)); // 80 code points are fine
  await choose(dialog, t, /^Olivia/, /^Sara/);
  api.conversations.groups.maxMembers = 2; // GRP-03: an operator lowered the limit
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(dialog.getByRole('alert')).toHaveText(t('groups.full', { max: 100 }));

  api.conversations.groups.maxMembers = 100;
  const olivia = api.members.list.find((m) => m.userId === OLIVIA);
  if (olivia) olivia.status = 'REMOVED'; // GRP-04: removed from the organization meanwhile
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(dialog.getByText(t('fields.people.NOT_ACTIVE_MEMBERS'))).toBeVisible();
  const chips = dialog.getByRole('list', { name: t('groups.picker.selected') });
  await expect(
    chips.getByRole('listitem').filter({ hasText: t('groups.personNotActive') }),
  ).toContainText('Olivia');
  const [full, refused] = api.conversations.groups.requests;
  expect(refused?.key).toBe(full?.key); // the same body: the same key (TRD 7.3)
});

test('TRD 8.8: the people picker works with the keyboard; Esc closes its list before the dialog', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  const box = dialog.getByRole('combobox', { name: t('groups.people') });
  await box.focus();
  await page.keyboard.press('ArrowDown');
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByRole('option').first()).toBeVisible(); // the member page has loaded
  await expectNoA11yViolations(page); // the open list too
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('option', { selected: true })).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(dialog).toBeVisible(); // the first Esc belonged to the list
  await page.keyboard.press('Backspace');
  await expect(dialog.getByRole('list', { name: t('groups.picker.selected') })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('GRP-15: the details list the members and mark the group creator', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const dialog = await openDetails(page, t, 3);
  const rows = dialog.getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: 'Sara' })).toContainText(t('groups.creator'));
  await expect(rows.filter({ hasText: '@mehmet' })).toContainText(t('groups.you'));
  await expect(rows.filter({ hasText: 'احمد' }).locator('span:dir(rtl)')).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: /^Remove / })).toHaveCount(0); // GRP-07: not the creator
  await expect(dialog.getByRole('button', { name: t('groups.rename') })).toHaveCount(0);
  await expectNoA11yViolations(page);
});

test('GRP-05, GRP-06: every add shows the history warning first; the change appears at once', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  addMember(api, LEA, 'lea', 'Lea');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const adds = () => api.conversations.groups.requests.filter((r) => r.method === 'POST');
  for (const round of [1, 2]) {
    const details = await openDetails(page, t, round === 1 ? 3 : 4);
    await details.getByRole('button', { name: t('groups.add') }).click();
    const dialog = page.getByRole('dialog', {
      name: t('groups.addTitle', { name: 'Release team' }),
    });
    await dialog.getByRole('combobox', { name: t('groups.people') }).click();
    await expect(dialog.getByRole('option', { name: /^Sara/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await choose(dialog, t, round === 1 ? /^نسرین/ : /^Lea/);
    await dialog.getByRole('button', { name: t('groups.next') }).click();
    const warning = dialog.getByRole('region', { name: t('groups.warningTitle') });
    await expect(warning).toBeVisible();
    expect(adds()).toHaveLength(round - 1); // GRP-06: nothing was sent before the warning
    if (round === 1) await expectNoA11yViolations(page);
    await dialog.getByRole('button', { name: t('groups.addConfirm') }).click();
    await expect(dialog).toBeHidden();
    expect(adds()).toHaveLength(round);
  }
  await expect(page.getByText(t('groups.added_one', { count: 1 })).first()).toBeVisible();
  await expect(page.getByTestId('timeline')).toContainText('You added نسرین.');
  const [first, second] = adds();
  expect(second?.key).not.toBe(first?.key); // a new action, a new key
});

test('GRP-05: people who joined meanwhile are listed as already in the group', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.add') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.addTitle', { name: 'Release team' }) });
  await choose(dialog, t, /^نسرین/);
  await dialog.getByRole('button', { name: t('groups.next') }).click();
  api.conversations.groups.othersAdd(api.conversations.find(GROUP_RELEASE), SARA, [NASRIN]); // Sara was faster
  await dialog.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(dialog.getByText(/Already in the group:/)).toHaveText(
    t('groups.alreadyList').replace('.', '') + 'نسرین.',
  );
  await expect(dialog.getByText(t('groups.addedNone'))).toBeVisible();
});

test('GRP-11: only the group creator can add back a person the creator removed', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 403/);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.add') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.addTitle', { name: 'Release team' }) });
  await choose(dialog, t, /^Olivia/);
  await dialog.getByRole('button', { name: t('groups.next') }).click();
  await dialog.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(dialog.getByText(t('fields.people.REMOVED_BY_CREATOR'))).toBeVisible();
  await expect(
    dialog.getByRole('list', { name: t('groups.picker.selected') }).getByRole('listitem'),
  ).toContainText(t('groups.personRemovedByCreator'));
});

test('GRP-07: the creator removes a person after a confirmation', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  makeMeCreator(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await expect(details.getByRole('button', { name: /^Remove / })).toHaveCount(2); // never my own row
  await details.getByRole('button', { name: t('groups.removeOf', { name: 'احمد' }) }).click();
  const confirm = page.getByRole('dialog', { name: t('groups.removeTitle', { name: 'احمد' }) });
  await expect(confirm.getByRole('button', { name: t('common.cancel') })).toBeFocused();
  await expectNoA11yViolations(page);
  await confirm.getByRole('button', { name: t('groups.remove') }).click();
  await expect(page.getByText(t('groups.removed', { name: 'احمد' }))).toBeVisible();
  const reopened = page.getByRole('dialog', { name: 'Release team' });
  await expect(reopened.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByTestId('timeline')).toContainText('You removed احمد from the group.');
  expect(api.conversations.groups.requests.map((r) => `${r.method} ${r.path}`)).toEqual([
    `DELETE /v1/orgs/${ACME.id}/conversations/${GROUP_RELEASE}/members/00000000-0000-4000-8000-100000000002`,
  ]);
});

test('GRP-09, GRP-10: the creator reads the hand-over note, leaves, and the group closes here once', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  makeMeCreator(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.leave') }).click();
  const confirm = page.getByRole('dialog', {
    name: t('groups.leaveTitle', { name: 'Release team' }),
  });
  await expect(confirm).toContainText(t('groups.leaveCreator'));
  await confirm.getByRole('button', { name: t('groups.leave') }).click();
  await expect(page).toHaveURL(new RegExp(`/o/${ACME.id}$`));
  const notice = page.getByText(t('conversations.leftGroup', { name: 'Release team' }));
  await expect(notice).toHaveCount(1);
  await expect(
    page.getByRole('navigation').getByRole('link', { name: /Release team/ }),
  ).toHaveCount(0);
  // The server's echo of my own leave changes nothing here (Q18).
  const seq = api.conversations.find(GROUP_RELEASE).messages.at(-1)?.seq ?? 0;
  api.realtime.send(conversationLeft(ACME.id, GROUP_RELEASE, 'left', seq)); // rtl-check-ignore: a contract value
  await expect(notice).toHaveCount(1);
  const roles = api.conversations.find(GROUP_RELEASE).group?.filter((m) => m.role === 'CREATOR');
  // GRP-10: everyone joined at seq 1, so the smallest user ID wins the tie (backend TRD 8.7): Ahmed.
  expect(roles?.map((m) => m.userId)).toEqual([AHMED]);
});

test('GRP-19: the creator renames the group', async ({ page, context, t }) => {
  const api = new FakeApi();
  makeMeCreator(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.rename') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.renameTitle') });
  const field = dialog.getByRole('textbox', { name: t('groups.name') });
  await expect(field).toHaveValue('Release team');
  await field.fill('تیم انتشار');
  await dialog.getByRole('button', { name: t('groups.save') }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('تیم انتشار');
  await expect(page.getByTestId('timeline')).toContainText(
    'You changed the group name to تیم انتشار.',
  );
  await expect(
    page.getByRole('navigation').getByRole('link', { name: /تیم انتشار/ }),
  ).toBeVisible();
});
```

```ts
// e2e/groups/group-events.spec.ts
import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openFromSidebar, signInLive } from '../support/realtime-flow';
import { AHMED, GROUP_RELEASE, INES, SARA } from '../support/chat-data';
import type { FakeConversation } from '../support/chat-data';
import { ME_ID } from '../support/people';
import { addNasrin, NASRIN } from '../support/groups';
import {
  conversationJoined,
  conversationLeft,
  conversationUpdated,
  messageCreated,
} from '../support/frames';
import { cachedKeys, enableTestHooks } from '../support/test-hooks';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
const RELEASE = /Release team/;

test('GRP-08: conversation.left closes the open group, removes it from the sidebar and says why', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await enableTestHooks(context);
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, RELEASE);
  const group = api.conversations.find(GROUP_RELEASE);
  const [removal] = api.conversations.groups.depart(group, ME_ID, 'REMOVED_BY_CREATOR', SARA);
  api.realtime.send(conversationLeft(ACME.id, GROUP_RELEASE, 'removed', removal?.seq ?? 0));
  await expect(page).toHaveURL(new RegExp(`/o/${ACME.id}$`));
  await expect(
    page.getByText(t('conversations.removedFromGroup', { name: 'Release team' })),
  ).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link', { name: RELEASE })).toHaveCount(0);
  // A frame of a change that committed before the removal can still arrive: it is ignored (backend TRD 10.2).
  const late = api.conversations.receive(GROUP_RELEASE, 'too late');
  api.realtime.send(messageCreated(ACME.id, GROUP_RELEASE, late));
  await expect
    .poll(async () => (await cachedKeys(page)).some((key) => key.includes(GROUP_RELEASE)))
    .toBe(false);
  await expect(page.getByRole('navigation').getByRole('link', { name: RELEASE })).toHaveCount(0);
  await expectNoA11yViolations(page);
});

test('GRP-13: conversation.joined adds the group; the new member reads why they are in it', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  const design: FakeConversation = {
    id: '0193a2c4-0000-7000-8000-00000000c005',
    kind: 'GROUP',
    peerId: null,
    name: 'تیم طراحی',
    createdAt: '2026-12-11T08:00:00Z',
    messages: [],
    myReadSeq: 0,
    group: [
      {
        userId: SARA,
        role: 'CREATOR',
        status: 'ACTIVE',
        endReason: null,
        joinedSeq: 1,
        joinedAt: '2026-12-11T08:00:00Z',
      },
    ],
  };
  api.conversations.list.push(design);
  api.conversations.appendSystem(design, {
    type: 'groupCreated',
    actorId: SARA,
    userIds: [],
    name: null,
  });
  await api.install(context);
  await signInLive(page, api, t);
  const link = page.getByRole('navigation').getByRole('link', { name: /تیم طراحی/ });
  await expect(link).toHaveCount(0);
  const added = api.conversations.groups.othersAdd(design, SARA, [ME_ID]);
  api.realtime.send(
    conversationJoined(ACME.id, design.id, {
      name: 'تیم طراحی',
      creatorId: SARA,
      memberCount: 2,
      seq: added.seq,
    }),
  );
  await expect(link).toBeVisible();
  await expect(link.locator('span:dir(rtl)')).toHaveCount(1);
  await link.click();
  await expect(page.getByTestId('timeline')).toContainText('Sara added you.');
});

test('GRP-12: every system type reads as English with each name isolated; Persian names keep the sentence order', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  const group = api.conversations.find(GROUP_RELEASE);
  const add = (
    type: string,
    actorId: string | null,
    userIds: string[],
    name: string | null = null,
  ) => api.conversations.appendSystem(group, { type, actorId, userIds, name });
  add('membersAdded', SARA, [AHMED, NASRIN]);
  add('memberRemoved', SARA, [NASRIN]);
  add('memberLeft', AHMED, [AHMED]);
  add('memberLeftOrganization', null, [INES]); // Ines left Acme Design: no name any more (TRD 8.11)
  add('creatorChanged', null, [ME_ID]);
  add('groupRenamed', SARA, [], 'تیم انتشار');
  add('groupArchived', SARA, []); // a type this app does not know yet
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, RELEASE);
  const rows = page.getByTestId('timeline').locator('p[data-system]');
  await expect(rows).toHaveCount(9); // the two seeded rows (seq 1, 2) and the seven above
  expect(await rows.allInnerTexts()).toEqual([
    'Sara created the group.',
    'Sara removed Olivia from the group.',
    'Sara added احمد and نسرین.',
    'Sara removed نسرین from the group.',
    'احمد left the group.',
    'A removed member left the group because they are no longer in this organization.',
    'You are now the group creator.',
    'Sara changed the group name to تیم انتشار.',
    'The group changed.',
  ]);
  // Two right-to-left names in one English sentence: each is its own isolate, so they keep their order on screen.
  const added = rows.nth(2);
  await expect(added).toHaveCSS('direction', 'ltr');
  await expect(added.locator('bdi:dir(rtl)')).toHaveCount(2);
  const [first, second] = await added
    .locator('bdi:dir(rtl)')
    .evaluateAll((bdis) => bdis.map((b) => b.getBoundingClientRect().left));
  expect(first).toBeLessThan(second ?? 0); // احمد is left of نسرین, as in the English word order
  await expectNoA11yViolations(page);
});

test('GRP-12: a pushed system message names a new member at once and is announced', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, RELEASE);
  const group = api.conversations.find(GROUP_RELEASE);
  const before = api.conversations.historyQueries.length;
  const message = api.conversations.groups.othersAdd(group, SARA, [NASRIN]);
  api.realtime.send(messageCreated(ACME.id, GROUP_RELEASE, message));
  api.realtime.send(
    conversationUpdated(ACME.id, GROUP_RELEASE, {
      name: 'Release team',
      creatorId: SARA,
      memberCount: 4,
      seq: message.seq,
    }),
  );
  const timeline = page.getByTestId('timeline');
  await expect(timeline.locator(`li[data-key="${message.id}"]`)).toHaveText('Sara added نسرین.');
  const reads = api.conversations.historyQueries.slice(before);
  expect(reads.filter((q) => q.get('limit') === '1')).toHaveLength(1); // one message, for its names (Q3)
  await expect(
    page.locator('[aria-live="polite"]').filter({ hasText: 'Sara added نسرین.' }),
  ).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: t('groups.details_other', { count: 4 }) }),
  ).toBeVisible();
});
```

**Tests.** The specs themselves (section 7 maps each one).

**How to check it yourself.** `npm run build && npx playwright test e2e/groups --project=chromium`. Then `npx playwright
test e2e/groups --ui`, pick "GRP-12: every system type…": the timeline shows nine centred sentences; in the trace's
DOM snapshot each name is a `<bdi>`, "احمد" is left of "نسرین".

**Common mistakes.** `waitForTimeout` (never: wait for a visible result). Asserting only screenshots. Counting options in
a closed list (hidden elements are not found by role). A second `page.goto` in a realtime spec (one page load = one
socket; use `openFromSidebar`).

**Review checklist.** Every test name starts with its ID; every new screen and state calls `expectNoA11yViolations`;
Persian content is checked with `:dir(rtl)` (TRD 9.6).

### PR 11 — Integration and milestone close (`mf6/pr11`)

#### Step 11.1 — Integration: PRD flows F4 and F5 in three browsers

**Why.** The mocked specs prove the app against the fake; this test proves the fake against the real server (H7), with
the real Keycloak, the real REST API of milestone 14 and the real frames of milestone 15. It follows PRD flows F4 and F5
step by step with Sara, Mehmet and Ines in three browser contexts, and checks Ahmed's side over REST. Each run creates
its own group so the seeded "Release team" keeps its roster (Q22).

**Concepts.** H7; G9 (F5).

**Files.** `e2e-integration/groups.spec.ts` (new), `README.md` (one line).

**Key code.**

```ts
// e2e-integration/groups.spec.ts
import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../e2e/support/fixtures';
import { orgIdBySlug, tokenFor } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

/** A conversation page or a history page from the real API, read without casts (FQ-03: fields are optional). */
function items(body: unknown): Record<string, unknown>[] {
  if (!body || typeof body !== 'object' || !('items' in body) || !Array.isArray(body.items))
    throw new Error('Invalid page');
  return body.items.filter(
    (item: unknown): item is Record<string, unknown> => item !== null && typeof item === 'object',
  );
}
async function getAs(request: APIRequestContext, email: string, path: string) {
  const response = await request.get(`http://127.0.0.1:8080${path}`, {
    headers: { Authorization: `Bearer ${await tokenFor(request, email)}` },
  });
  expect(response.ok()).toBe(true);
  return items(await response.json());
}

/**
 * PRD flows F4 and F5 with Sara, Mehmet and Ines in three browser contexts: real Keycloak, backend milestones 14 and 15,
 * BC-02. Each run creates its own group, "Release team <id>", so the seeded "Release team" keeps its roster (backend
 * TRD 14.8). The run leaves that group behind with Mehmet (now its creator) and Ahmed. Sara may create 20 groups an hour
 * (group-create, backend TRD 9.6).
 */
test('GRP-01 (integration): PRD flows F4 and F5 with Sara, Mehmet and Ines in three browsers', async ({
  browser,
  request,
  t,
  guardPage,
  expectNoA11yViolations,
}) => {
  test.setTimeout(180_000);
  const orgId = await orgIdBySlug(request, 'sara@acme.test', 'acme-design');
  const name = `Release team ${randomUUID().slice(0, 6)}`;
  const open = async (email: string) => {
    const page = await (await browser.newContext()).newPage();
    await guardPage(page);
    await signInOnKeycloak(page, t, email); // lands on Acme Design: one page load, one socket
    await expect(page).toHaveURL(new RegExp(`/o/${orgId}$`));
    return page;
  };
  const sara = await open('sara@acme.test');
  const mehmet = await open('mehmet@acme.test');
  const ines = await open('ines@acme.test');
  const groupLink = (page: Page) =>
    page.getByRole('navigation').getByRole('link', { name: new RegExp(name) });
  const timeline = (page: Page) => page.getByTestId('timeline');
  const details = async (page: Page, count: number) => {
    await page.getByRole('button', { name: t('groups.details_other', { count }) }).click();
    return page.getByRole('dialog', { name });
  };

  // F4 1–3: Sara creates the group with Mehmet and Ines; it appears on their screens without a reload (GRP-13).
  await sara.getByRole('button', { name: t('groups.new') }).click();
  const create = sara.getByRole('dialog', { name: t('groups.createTitle') });
  await create.getByRole('textbox', { name: t('groups.name') }).fill(name);
  for (const person of [/^@mehmet/, /^@ines/]) {
    await create.getByRole('combobox', { name: t('groups.people') }).click();
    await create.getByRole('option', { name: person }).click();
  }
  await create.getByRole('button', { name: t('groups.create') }).click();
  await expect(timeline(sara)).toContainText('You created the group.');
  await expect(groupLink(mehmet)).toBeVisible({ timeout: 5_000 });
  await expect(groupLink(ines)).toBeVisible({ timeout: 5_000 });
  await groupLink(mehmet).click();
  await groupLink(ines).click();
  await expect(timeline(mehmet)).toContainText('Sara created the group.');

  // F4 4: Sara writes; Mehmet and Ines see it live.
  const kickoff = `Kick-off at 10:00 (${randomUUID().slice(0, 4)})`;
  await sara.getByRole('textbox', { name: t('composer.label', { name }) }).click();
  await sara.keyboard.type(kickoff);
  await sara.keyboard.press('Enter');
  await expect(timeline(mehmet).getByText(kickoff, { exact: true })).toHaveCount(1);
  await expect(timeline(ines).getByText(kickoff, { exact: true })).toHaveCount(1);

  // F4 5–6: Mehmet (not the creator) adds Ahmed after the history warning (GRP-05, GRP-06).
  const mehmetDetails = await details(mehmet, 3);
  await mehmetDetails.getByRole('button', { name: t('groups.add') }).click();
  const add = mehmet.getByRole('dialog', { name: t('groups.addTitle', { name }) });
  await add.getByRole('combobox', { name: t('groups.people') }).click();
  await add.getByRole('option', { name: /^احمد/ }).click();
  await add.getByRole('button', { name: t('groups.next') }).click();
  await expect(add.getByRole('region', { name: t('groups.warningTitle') })).toContainText('احمد');
  await add.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(timeline(mehmet)).toContainText('You added احمد.');
  await expect(timeline(sara)).toContainText('@mehmet added احمد.');
  await expect(timeline(ines)).toContainText('@mehmet added احمد.');
  await mehmet.keyboard.press('Escape'); // close the details

  // F4 7 (Ahmed over REST): he reads the whole history; only his join message is unread.
  const ahmedGroups = await getAs(
    request,
    'ahmed@acme.test',
    `/v1/orgs/${orgId}/conversations?kind=GROUP&limit=100`,
  );
  const group = ahmedGroups.find((c) => c.name === name);
  expect(group?.unreadCount).toBe(1);
  const groupId = String(group?.id);
  const history = await getAs(
    request,
    'ahmed@acme.test',
    `/v1/orgs/${orgId}/conversations/${groupId}/messages`,
  );
  expect(history.some((m) => m.text === kickoff)).toBe(true);

  // F5 1–2: Sara removes Ines; the group leaves Ines's screen within 10 s (GRP-07, GRP-08).
  const saraDetails = await details(sara, 4);
  await saraDetails.getByRole('button', { name: t('groups.removeOf', { name: '@ines' }) }).click();
  await sara
    .getByRole('dialog', { name: t('groups.removeTitle', { name: '@ines' }) })
    .getByRole('button', { name: t('groups.remove') })
    .click();
  await expect(ines).toHaveURL(new RegExp(`/o/${orgId}$`), { timeout: 10_000 });
  await expect(ines.getByText(t('conversations.removedFromGroup', { name }))).toBeVisible();
  await expect(groupLink(ines)).toHaveCount(0);
  await expect(timeline(mehmet)).toContainText('Sara removed @ines from the group.');

  // F5 3: Mehmet cannot add Ines back (GRP-11).
  const again = await details(mehmet, 3);
  await again.getByRole('button', { name: t('groups.add') }).click();
  await add.getByRole('combobox', { name: t('groups.people') }).click();
  await add.getByRole('option', { name: /^@ines/ }).click();
  await add.getByRole('button', { name: t('groups.next') }).click();
  await add.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(add.getByText(t('fields.people.REMOVED_BY_CREATOR'))).toBeVisible();
  await mehmet.keyboard.press('Escape'); // the add dialog
  await mehmet.keyboard.press('Escape'); // the details

  // F5 4–5: Sara leaves; Mehmet has been in the group the longest and becomes its creator (GRP-09, GRP-10).
  await saraDetails.getByRole('button', { name: t('groups.leave') }).click(); // the details are open again
  const leave = sara.getByRole('dialog', { name: t('groups.leaveTitle', { name }) });
  await expect(leave).toContainText(t('groups.leaveCreator'));
  await leave.getByRole('button', { name: t('groups.leave') }).click();
  await expect(sara).toHaveURL(new RegExp(`/o/${orgId}$`));
  await expect(sara.getByText(t('conversations.leftGroup', { name }))).toBeVisible();
  await expect(timeline(mehmet)).toContainText('Sara left the group.');
  await expect(timeline(mehmet)).toContainText('You are now the group creator.');
  await expect(
    mehmet.getByRole('button', { name: t('groups.details_other', { count: 2 }) }),
  ).toBeVisible();
  await expectNoA11yViolations(mehmet);
});
```

README, in "Invitation integration test" after the line about direct message tests: "The group test creates one group
per run, "Release team <id>", and leaves it with Mehmet (its creator by then) and Ahmed. Sara may create 20 groups an
hour. Run it alone with `npm run test:integration -- groups.spec.ts`."

**Tests.** `GRP-01 (integration): PRD flows F4 and F5 with Sara, Mehmet and Ines in three browsers`.

**How to check it yourself.** `make up`, `make run`, `make seed` in `../lalo-backend`; then `npm run test:integration --
groups.spec.ts`. It takes about a minute; the ticket budget may add a pause (F5 D-13). Afterwards Mehmet's sidebar has a
new group with Ahmed; open it to read the whole story as system messages.

**Common mistakes.** Using the seeded "Release team" (the seed then warns and skips its sends on the next run).
Signing in a fourth context for Ahmed (the ticket budget; REST is enough for his side). A `page.goto` after sign-in (a
second socket).

**Review checklist.** No sleep; every wait is for a visible result; the test restarts nothing on the backend.

#### Step 11.2 — Close the milestone

**Why.** The milestone is done when every row of section 7 passes, the TRD and the changelog reflect the answers, and
the guide says so.

**Files.** `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` ("At a glance": F6 **Done**; the F6 section: a
"Decisions" paragraph and the agent prompt link, as F4 and F5 have), `docs/TRD.md` 1.3 (status line for milestones 14–15
and F6), this plan (status line, section 9).

**Key code.** No code.

**Tests.** `npm run verify`; `npm run test:integration`.

**How to check it yourself.** Section 7, row by row.

**Common mistakes.** Marking the milestone done with a `fixme` test left.

**Review checklist.** Status lines match the result.

---

## 7. Deliverable → test

Commands: unit and component `npm test -- <name>`; mocked e2e `npm run build && npx playwright test <spec>
--project=chromium`; integration `npm run test:integration -- groups.spec.ts`.

| # | Deliverable | File | Test name (start) |
| --- | --- | --- | --- |
| 1 | GRP-02 name rules | `src/features/groups/model/group-rules.test.ts` | `GRP-02: …` (7 cases), `GRP-02: normalization trims spaces…` |
| 2 | GRP-12 every system type → sentence (model) | `src/features/timeline/model/system-message.test.ts` | `GRP-12: groupCreated…`, `… membersAdded…`, `… memberRemoved…`, `… memberLeft…`, `GRP-14: memberLeftOrganization…`, `GRP-10: creatorChanged…`, `GRP-19: groupRenamed…`, `GRP-12: an unknown type…` |
| 3 | GRP-12 rendering: one `<bdi>` per name, "You", "someone", lists | `src/features/timeline/ui/SystemMessageRow.test.tsx` | `GRP-12: %j reads…`, `GRP-12: every name sits in its own <bdi>…`, `GRP-12: two Persian names…`, `GRP-12: five or more people…`, `GRP-12: a person the cache does not know yet…` |
| 4 | Picker: combobox pattern and keys | `src/features/groups/ui/PeoplePicker.test.tsx` | `GRP-01: the combobox names its list…`, `GRP-01: Enter chooses…`, `GRP-01: typing filters…`, `TRD 8.8: Esc closes the list first…`, `GRP-05: people already in the group are disabled…` |
| 5 | Esc owned by the picker, not the dialog | `src/shared/ui/Dialog.test.tsx`; `e2e/groups/groups.spec.ts` | `TRD 8.8: Esc that a control inside already handled…`; `TRD 8.8: the people picker works with the keyboard…` |
| 6 | GRP-01 one Idempotency-Key per action | `src/features/groups/ui/CreateGroupDialog.test.tsx`; `e2e/groups/groups.spec.ts` | `GRP-01: a manual retry keeps the Idempotency-Key…`; `GRP-01: a lost answer is retried with the same Idempotency-Key…` |
| 7 | GRP-01 create, GRP-02 Persian name, open the new group | `e2e/groups/groups.spec.ts` | `GRP-01: a member creates a group with a Persian name…` |
| 8 | GRP-03 `GROUP_FULL`, GRP-04 `NOT_ACTIVE_MEMBERS` | `CreateGroupDialog.test.tsx`; `groups.spec.ts` | `GRP-03: GROUP_FULL says…`, `GRP-04: 422 NOT_ACTIVE_MEMBERS marks…`; `GRP-02, GRP-03, GRP-04: name rules, a full group…` |
| 9 | GRP-06 the warning before **every** add | `src/features/groups/ui/AddPeopleDialog.test.tsx`; `groups.spec.ts` | `GRP-06: the history warning names the chosen people…`; `GRP-05, GRP-06: every add shows the history warning first…` |
| 10 | GRP-05 `alreadyMembers` | `AddPeopleDialog.test.tsx`; `groups.spec.ts` | `GRP-05: people already in the group cannot be chosen…`; `GRP-05: people who joined meanwhile…` |
| 11 | GRP-11 `REMOVED_BY_CREATOR` | `AddPeopleDialog.test.tsx`; `groups.spec.ts` | `GRP-11: REMOVED_BY_CREATOR goes back to the list…`; `GRP-11: only the group creator can add back…` |
| 12 | GRP-15 members and the creator badge | `src/features/groups/ui/GroupDetails.test.tsx`; `groups.spec.ts` | `GRP-15: the details list every member…`; `GRP-15: the details list the members and mark the group creator` |
| 13 | GRP-07 remove (creator only) | `GroupDetails.test.tsx`; `groups.spec.ts` | `GRP-07: only the creator sees Remove…`, `GRP-07: the creator removes after a confirmation`; `GRP-07: the creator removes a person…` |
| 14 | GRP-09, GRP-10 leave with the hand-over note | `GroupDetails.test.tsx`; `groups.spec.ts`; `app/conversation-exit.test.ts` | `GRP-10: the creator reads the hand-over note…`; `GRP-09, GRP-10: the creator reads the hand-over note, leaves…`; `GRP-09: the echo of my own leave…` |
| 15 | GRP-19 rename | `groups.spec.ts` | `GRP-19: the creator renames the group` |
| 16 | GRP-08 `conversation.left` closes the open group | `e2e/groups/group-events.spec.ts`; `conversation-exit.test.ts`; `realtime/api/dispatch.test.ts` | `GRP-08: conversation.left closes the open group…`; `GRP-08: reason %s closes the open group…`; `Q1: conversation.left removes the group…` |
| 17 | GRP-13 `conversation.joined` adds it; updates reach open details | `group-events.spec.ts`; `dispatch.test.ts` | `GRP-13: conversation.joined adds the group…`; `GRP-13: conversation.updated marks the member list stale…` |
| 18 | GRP-12 every type in Chromium; Persian names keep the order | `group-events.spec.ts` | `GRP-12: every system type reads as English with each name isolated…` |
| 19 | GRP-12 names of a pushed SYSTEM message; the live region | `group-events.spec.ts`; `dispatch.test.ts`; `timeline/api/live.test.ts` | `GRP-12: a pushed system message names a new member at once…`; `GRP-12: a membership SYSTEM message marks members stale…`; `GRP-12: a pushed message that names an unknown person…` |
| 20 | The catch-up after my own change | `live.test.ts`; `groups.spec.ts` | `GRP-05: after my own change the open timeline catches up…`; "You added نسرین." in `GRP-05, GRP-06: …` |
| 21 | Sidebar: Groups section, previews, Alt keys | `conversations/ui/ConversationListItem.test.tsx`, `model/{preview,neighbour}.test.ts`; `e2e/conversations/{list,read}.spec.ts` | `GRP-12: a group item shows its own name…`, `GRP-12: a %s preview names nobody…`, `TRD 8.8: Alt+↑/↓ follow the sidebar…`; `CHT-10: the sidebar lists…`, `TRD 8.8: Alt+↓ and Alt+↑ move through the sidebar…` |
| 22 | My own SYSTEM change is read | `conversations/model/conversation-list.test.ts` | `GRP-12: a change that I made is read at once…` |
| 23 | Mutation keys and the exits | `shared/api/query-keys.test.ts` | `TRD 7.9 (F6): group writes on a group carry its ID at index 3…` |
| 24 | Integration: flows F4 and F5, three contexts | `e2e-integration/groups.spec.ts` | `GRP-01 (integration): PRD flows F4 and F5 with Sara, Mehmet and Ines in three browsers` |
| 25 | Accessibility of every new screen and state | `groups.spec.ts`, `group-events.spec.ts`, integration | `expectNoA11yViolations` after the create dialog, the open picker, the details, the warning, the remove confirmation, the exit notice, the system rows |

---

## 8. Open questions

Please answer each question under it (**Answer:** A, B, … or your own text). "OK" is enough for Q24 and Q25 when you
agree with every line. Labels: **TRD unclear** (silent or two readings), **Backend differs** (the backend TRD or the
contract says something else than our TRD), **Contract** (the OpenAPI or AsyncAPI files), **Suggestion** (a design the
TRD does not have), **Scope**, **Process**. The code in section 6 implements option **A** of each question.

There are **no guesses about the group contract itself**: every path, field, status and code of section 2.2 is in
`contracts/openapi.json` or `contracts/realtime/` and in backend TRD 8.5–8.7, 9.2–9.6 and 10.2–10.3. The contract
points that are thin are Q5 (the limit), Q7 (indexed errors in the schemas) and the open BC-13/BC-14 (Q25).

### Q1 — Where `groups` sits, and where system messages render (Suggestion, TRD unclear)

TRD 6.1 gives `groups/` "create, members, add/remove/leave/rename, system messages". But system messages are timeline
rows, and the group actions need the timeline (to catch up after my change). If `groups` rendered system rows, the
timeline would import `groups` and `groups` would import the timeline: a cycle.

- **A (recommended):** `groups → timeline → conversations → members → organizations`. System rows, the sentence model
  and the live-region sentence live in `timeline`; names in sentences in `members`; `groups` owns the dialogs, the
  picker, the details and the group API. `app/` passes the "+" button to the sidebar (`groupAction`) and the details to
  the header (`actions`) (H13).
- **B:** `timeline → groups`: `groups` owns system rows; the group actions cannot catch up the timeline, so the page
  passes a callback for that.
- **C:** a separate `system-messages` feature below `timeline`.

Effect: A — as written; TRD 6.1/6.2 and AGENTS.md in Step 0.1. B — move `system-message.ts` and `SystemMessageRow.tsx`
to `groups`, `MessageRow` imports `@/features/groups`, `afterGroupChange` takes a `catchUp` callback from
`ConversationPage` (+60 lines). C — a new feature folder with the two files and an `index.ts`.

**Answer:** A

**Applied:** TRD 6.2 · Steps 1.3,5.2,8.1.

### Q2 — The copy of system messages and group texts (FQ-10; Product, Suggestion)

FQ-10 (product and design) is still open. Section 4.7 proposes the texts; `en.json` (Step 0.3) holds them. Points to
decide: "You" for the signed-in person; "a removed member" instead of the PRD's "Removed member" inside a sentence;
lists show up to four names, else three and "N other people"; "Add and share history" as the button that sends.

- **A (recommended):** the texts of 4.7 as they are; product may still change words later (one `en.json` edit).
- **B:** the PRD's plain form without "You" ("Mehmet added Ahmed" also on Mehmet's screen) and "Removed member" as the
  label everywhere.
- **C:** your own wording (write it under the answer); I apply it in Step 0.3.

Effect: A — as written. B — remove `people.you*`, `people.aRemovedMember*` keys, `creatorChangedYou`,
`memberLeftOrganizationYou`; `useSentenceName` returns the label for me and "Removed member" for former members; 6 test
expectations change. C — `en.json` and the expected strings of the tests.

**Answer:** A

**Applied:** TRD 8.4 · Steps 0.3,1.1–1.3.

### Q3 — Names in pushed messages (TRD unclear)

A pushed message carries IDs (AsyncAPI: "Get names over REST"). In a group, a new member's first message, or the
people of a SYSTEM message, can name someone the people entry does not know yet. TRD 8.11's fallback for "no person"
is "Removed member", which would be wrong for an active member.

- **A (recommended):** show "someone" (a neutral word) until the names arrive, and when a timeline on screen gets such a
  message, read that one message over REST (`afterSeq = seq − 1`, `beforeSeq = seq + 1`, `limit = 1`): history pages
  carry `people` (Step 3.2).
- **B:** load the group member list (one page of 100) when a group opens, so most names are known; removed people still
  need A.
- **C:** "someone" until the next history read; no extra request.

Effect: A — as written (`repairNames`, Step 3.2; dispatcher, Step 9.1). B — `ConversationPage` prefetches
`groupMembersQuery` for groups (+10 lines) on top of A. C — remove `repairNames` and its call and test.

**Answer:** A

**Applied:** TRD 7.8.6,8.11 · Steps 1.1,3.2,9.1.

### Q4 — The people picker's source until member search (F8) (TRD unclear, Scope)

The guide (F4) says the member list is the people picker until search exists (F8). `GET /members?status=ACTIVE` returns
50 people per page; an organization can have hundreds.

- **A (recommended):** the picker filters the pages loaded so far (by username and visible nickname) and offers "Load
  more people" under the list; F8 replaces the source with member search and keeps the component.
- **B:** load every active member page when the picker opens (at most 20 pages, 1,000 people).
- **C:** wait for F8; until then type a full `@username`.

Effect: A — as written (Step 4.2). B — `useEffect` that calls `fetchNextPage()` while `hasNextPage` and pages < 20 (an
effect that starts a read, allowed by TRD 7.4) (+15 lines), remove the button. C — scope change: the picker becomes a
username box with an exact match.

**Answer:** A

**Applied:** TRD 8.8 · Steps 4.2.

### Q5 — The group limit on the client (Contract)

The limit is configurable on the server (`lalo.chat.groups.max-members`, default 100). The API tells it only in
`GROUP_FULL`'s `detail` text ("A group can have up to {n} members."), and apps never parse `detail`.

- **A (recommended):** a client constant `GROUP_MAX_MEMBERS = 100` (99 others on create, 50 per add); the server's
  `GROUP_FULL` shows "This group has too many members. A group can have up to 100 members." If operators change the
  limit, the client constant changes with a release.
- **B:** a `groups.maxMembers` field in `config.json` (FE-ADR-008), set per environment with the server's value.
- **C:** no client limit; only the server's `GROUP_FULL` with the generic text.

Effect: A — as written (`group-rules.ts`). B — `runtime-config.ts` schema, `public/config.json`, the dialogs read the
config (+25 lines). C — remove the `max` checks and the `{{max}}` in `groups.full`.

**Answer:** A

**Applied:** TRD 8.8 · Steps 3.1.

### Q6 — The history warning in the create dialog (TRD unclear)

The guide lists "the history warning of GRP-06" under the create dialog. PRD GRP-06 says "before an app **adds**
people to a group"; a new group has no history.

- **A (recommended):** the create dialog shows a short note ("Anyone in the group can add more people later. People
  who join can read all earlier messages."); the add dialog shows the full warning step before **every** add.
- **B:** a warning step in create too.
- **C:** a required "I understand" checkbox in the add dialog instead of a separate step.

Effect: A — as written. B — a second step in `CreateGroupDialog` (+40 lines, one more click per create). C —
`AddPeopleDialog` loses its `warn` step; the deliverable test then checks that the button is disabled until the box is
ticked.

**Answer:** A

**Applied:** TRD 8.8 · Steps 5.1,6.1.

### Q7 — Indexed errors are missing from the response schemas (Contract)

Backend TRD 9.4 puts an `errors` array with `memberIds[i]` / `userIds[i]` on `422 NOT_ACTIVE_MEMBERS` and `403
REMOVED_BY_CREATOR`. The OpenAPI file names `Problem` (without `errors`) for the 422 and no body schema for the 403. The
generated types therefore do not know about `errors` there.

- **A (recommended):** read `errors` anyway (our Problem parser already reads it from every response, F2) and ask the
  backend to fix the contract: **BC-15** "reference `ValidationProblem` for `422 NOT_ACTIVE_MEMBERS` on create and add,
  and give `403 REMOVED_BY_CREATOR` a `ValidationProblem` body".
- **B:** treat both as form-level errors only (no marked chips) until BC-15 lands.

Effect: A — as written; TRD 11 BC-15 in Step 0.1. B — `problemsByPerson` and the chip problems go; the dialogs show
only the form message (−30 lines; GRP-04/GRP-11 tests check the message only).

**Answer:** A

**Applied:** TRD 7.9,11 · Steps 3.1,5.1,6.1.

### Q8 — How a refused person shows (Suggestion)

- **A (recommended):** the dialog goes back to the list; each refused person's chip says why ("No longer an active
  member", "Only the group creator can add this person back"); the person removes them and tries again (a new body
  gets a new key).
- **B:** remove the refused people automatically and say so in the message.
- **C:** only a message, no marks.

Effect: A — as written. B — `onError` filters the selection (+5 lines); the tests expect the chips gone. C — like Q7 B.

**Answer:** A

**Applied:** TRD 8.8 · Steps 4.2,5.1,6.1.

### Q9 — Showing `alreadyMembers` (Suggestion)

- **A (recommended):** when nobody was already in, close the dialog with "N people were added."; when someone was
  (another member was faster), show a result step: "Added: …" and "Already in the group: …".
- **B:** always show the result step.
- **C:** always close; the notice counts both ("1 person was added. 1 was already in the group.").

Effect: A — as written. B — remove the early close (−5 lines). C — a second notice key, no result step (−30 lines).

**Answer:** A

**Applied:** TRD 8.8 · Steps 6.1.

### Q10 — Retry rules for remove, leave and rename (TRD unclear)

TRD 7.3 has no group rows; its "never retry leave" is about the organization.

- **A (recommended):** the rows of 4.5. Remove retries like the F3 member removal, and `404 NOT_A_GROUP_MEMBER` after a
  lost 204 means "already removed". Leave never retries automatically (the backend marks it not idempotent); a manual
  retry that gets `404 CONVERSATION_NOT_FOUND` means "you left". Leave's mutation key sits outside the conversation
  prefix, so the global exit does not also say "We could not find this conversation.". Rename retries like a PATCH.
- **B:** leave's key under the conversation prefix; a manual retry after a lost 204 then shows "We could not find this
  conversation." and leaves the page.

Effect: A — as written (`query-keys.ts`, `mutations.ts`, `LeaveGroupDialog.tsx`). B — `leaveGroup(orgId, id)` under
`['org', o, 'conversation', id, 'leave']`; `isAlreadyLeft` goes; one test changes.

**Answer:** A

**Applied:** TRD 7.3,7.4 · Steps 0.2,3.3,7.1.

### Q11 — The hand-over note when the creator leaves (TRD unclear)

The guide: "note when the creator leaves: the role moves to the longest member". The server picks the smallest
`(joined_seq, user_id)`. The member list has `joinedAt`, not `joined_seq`; two changes can share one `joinedAt`.

- **A (recommended):** a note without a name: "When you leave, the member who has been in the group the longest
  becomes the group creator."; the last member reads that the group closes.
- **B:** name the predicted successor (smallest `joinedAt`, then user ID); rarely wrong when two changes share a time.

Effect: A — as written. B — `LeaveGroupDialog` reads the member list and a new key with `<name>` (+25 lines).

**Answer:** A

**Applied:** TRD 8.8 · Steps 7.2.

### Q12 — My own SYSTEM change and my unread count (Backend differs)

TRD 7.5 moves my read position only for my own USER message. The server also moves it for a SYSTEM message I caused
(create, add, remove, rename) and sends no `conversation.read` for that (backend TRD 8.5–8.7).

- **A (recommended):** treat a SYSTEM message whose `actorId` is me as read, like my own message (Step 2.3).
- **B:** leave TRD 7.5 as it is; my other devices show "1 unread" until the next REST read.

Effect: A — as written (`conversation-list.ts`). B — revert Step 2.3 and its test.

**Answer:** A

**Applied:** TRD 7.5 · Steps 2.3.

### Q13 — The group details: a dialog, not the ≥ 1280 px panel (TRD unclear, Suggestion)

TRD 8.2 draws an optional details panel at 1280 px and wider. Below that width a panel would cover the timeline
(a non-modal overlay hides focused elements, WCAG 2.4.11) or replace it (the virtualized timeline loses its place).

- **A (recommended):** a modal dialog at every width (like Slack's channel details), with the existing `Dialog`; the
  sub-dialogs are siblings (H9).
- **B:** a side panel at ≥ 1280 px and the dialog below (both modes; a `matchMedia` store; +60 lines; jsdom needs a
  `matchMedia` stand-in).
- **C:** a side panel at every width, covering the timeline below 1280 px with the rest made `inert`.

Effect: A — as written; TRD 8.2 in Step 0.1. B — `GroupDetails` renders an `<aside>` or the `Dialog` by width. C — an
`<aside>` with `inert` on the main pane while open.

**Answer:** A

**Applied:** TRD 8.2 · Steps 8.1.

### Q14 — The group header (Suggestion)

- **A (recommended):** the group name as the `h1` (`dir="auto"`) and a button "3 members" (accessible name "Group
  details, 3 members") that opens the details.
- **B:** an icon button "Group details" and the count as plain text.

Effect: A — as written. B — `GroupDetails`' button changes (+5 lines), the e2e helper `openDetails` changes.

**Answer:** A

**Applied:** TRD 8.2 · Steps 8.1.

### Q15 — The sidebar (TRD unclear)

- **A (recommended):** a "Groups" section above "Direct messages" (TRD 8.2), each sorted by the last message; one "Show
  more" under both (one cursor, F4); Alt+↑/↓ follow this order.
- **B:** one list of both kinds by the last message (like a chat app's "All").

Effect: A — as written. B — one section, `sidebarOrder` returns the list order, the e2e list spec changes.

**Answer:** A

**Applied:** TRD 7.5 · Steps 2.1,2.2.

### Q16 — SYSTEM previews in the sidebar (TRD unclear)

List responses have no `people`, so naming people in a preview would need requests per group.

- **A (recommended):** a short name-free text per type ("People were added", "A person left", …).
- **B:** the full sentence, with names when the people entry knows them and "someone" otherwise.
- **C:** keep F4's "The group changed." for every type.

Effect: A — as written (`preview.ts`). B — the list item renders `SystemMessageText` (timeline → conversations would
invert the chain: needs Q1 B or C). C — remove the per-type keys.

**Answer:** A

**Applied:** TRD 7.5 · Steps 2.1.

### Q17 — `conversation.updated` (Backend differs)

The backend says "apply it only when `seq` is newer". F5 ignores the frame's fields and reads the summary over REST,
which is never older than the frame.

- **A (recommended):** keep F5's REST read, and mark the member list stale (H12). One summary GET per change per device.
- **B:** apply the frame's `name`, `creatorId` and `memberCount` directly when its `seq` is at least the cached `lastSeq`
  (and raise `lastSeq`), else read REST.

Effect: A — as written (Step 9.1). B — a reducer `applyGroupUpdated` in `conversation-list.ts` with tests (+50 lines);
the dispatcher calls it before falling back to REST.

**Answer:** A

**Applied:** TRD 7.8.6 · Steps 9.1.

### Q18 — The notice when a group leaves me (TRD unclear)

- **A (recommended):** one sentence per reason with the group's name: "You left Release team." (`left`, also my own
  leave), "You were removed from Release team." (`removed`), "You are no longer in Release team." (`leftOrganization`);
  without a cached name: F5's "You are no longer in this conversation."; at most one notice per exit (my leave and its
  echo).
- **B:** keep F5's one sentence for every reason.

Effect: A — as written (Step 7.1). B — `exitGroup` passes F5's notice; three keys go.

**Answer:** A

**Applied:** TRD 7.9 · Steps 7.1,9.1.

### Q19 — The live region for SYSTEM messages (Suggestion)

- **A (recommended):** a new SYSTEM message at the live end is announced with its sentence ("Sara added احمد."), except
  my own change.
- **B:** keep "New messages" for SYSTEM rows.

Effect: A — as written (`Timeline.tsx`). B — `Arrival` ignores `systemEvent` (−10 lines).

**Answer:** A

**Applied:** TRD 8.6 · Steps 1.3.

### Q20 — Where people create a group, and what happens next (Suggestion)

- **A (recommended):** a "+" button ("New group") in the sidebar's Groups heading; after a success the new group opens.
- **B:** A, plus a "Create group" action on the Members page with the chosen people.
- **C:** A, but stay on the current page after a success.

Effect: A — as written. B — a selection mode on `MemberList` (+80 lines, a Members page change). C — `NewGroupButton`
does not navigate.

**Answer:** A

**Applied:** TRD 8.1 · Steps 5.2.

### Q21 — Group member pages (Suggestion)

- **A (recommended):** pages of 100 (the API maximum; a group has at most 100 members by default), in the server's order
  (user ID), with the "Group creator" badge and "You"; "Show more" when there is a next page.
- **B:** sort the loaded rows: creator first, then by name.

Effect: A — as written. B — a sort in `GroupMembers` (+10 lines).

**Answer:** A

**Applied:** TRD 7.4 · Steps 3.3.

### Q22 — Integration test data (Process)

Flows F4 and F5 remove Ines and make Sara leave. The seed checks the roster of "Release team" and skips its sends when
it changed (backend TRD 14.8).

- **A (recommended):** each run creates its own group "Release team <id>" and leaves it behind with Mehmet and Ahmed
  (like the backend's `GroupFlowIT`); Ahmed's side is checked over REST (a fourth sign-in would strain the ticket
  budget). Sara may create 20 groups an hour.
- **B:** use the seeded group and restore it at the end (add Ines back as Sara, Sara rejoins).

Effect: A — as written (Step 11.1). B — the test restores the roster through REST at the end (+40 lines) and fails the
seed check if it breaks halfway.

**Answer:** A

**Applied:** TRD 9.5 · Steps 11.1.

### Q23 — The composer in groups (Scope)

The guide's F6 bullets do not mention sending, but PRD flow F4 step 4 has Sara writing in the group, and the composer
and the send pipeline already work for any conversation.

- **A (recommended):** show the composer in groups ("Message to Release team"); the timeline is labelled "Messages in
  Release team".
- **B:** leave sending in groups to F7.

Effect: A — as written (`ConversationPage`). B — keep `ready && isDirect`; the integration test sends through REST.

**Answer:** A

**Applied:** TRD 8.1 · Steps 8.1.

### Q24 — Small defaults (Suggestion; answer "OK" or change a line)

1. The picker sorts by the label people see, with English collation and "@" ignored; typing matches the username (with
   or without "@") and a visible nickname, ignoring case; it shows every loaded match.
2. The picker's status line says "N people selected." (`aria-live="polite"`) and, at the limit, "You can choose at most N
   people.".
3. A group's sidebar preview shows "You:" before my messages and the plain text for others' (no sender name; F7 may add
   it).
4. Rename with an unchanged name sends nothing and closes.
5. No notice after create (the new group opens); success notices after add, remove and rename; info notices for exits.
6. `notify()` values may be numbers (H14).
7. No `maxLength` on the group name input (it counts UTF-16 units); the check runs on submit.
8. Contract values `'left'` carry `// rtl-check-ignore` (the logical-CSS check reads every string as a class).
9. The history warning uses the existing accent tokens (`border-accent bg-accent-soft`): no new color token.

Effect: each line is one constant or one line of code in section 6.

**Answer:** OK

**Applied:** TRD 7.5,8.8,8.10 · Steps 0.2,4.2,5.1,6.1,7.2.

### Q25 — Document drift (Process; answer "OK")

Doc fixes in Step 0.1: TRD 6.1 (`groups/` without "system messages"); TRD 6.2 and AGENTS.md (the chain with `groups`);
TRD 7.3 (group rows), 7.4 (F6 mutation keys; the group members key's writers); TRD 7.8.6 (the "F5, backend 15" row
becomes the F6 behavior); TRD 8.2 (the details dialog); TRD 12.2 FQ-10 answered; TRD 11: BC-13 and BC-14 are still open
in the backend (`message.created.json` keeps the enum and `additionalProperties: false`); TRD 1.3 (F6 status); the guide's
F6 text "F3 synced their contract" stays true (the copy is identical to backend `main` `5a77148`).

**Answer:** OK

**Applied:** TRD 1.3,6,7,8,11,12.2 · Steps 0.1.

---

## 9. Reports

An agent implements F6 in one **unattended** run with the prompt [`prompts/milestone_f6.md`](prompts/milestone_f6.md):
six work packages ([section 5.1](#51-work-packages-for-one-agent)) on the branch `mf6/agent`, one commit each. Nobody
answers questions during the run. Where the plan, the TRD, the contracts, the code or a tool do not fit together, the
agent decides, records the decision in 9.2 with its effects on later steps, tests and documents, and carries those
effects through. The owner reads 9.1 first, then the decisions marked **review: high**.

A person who implements PR by PR adds one report per PR to 9.3 instead, and leaves 9.1 and 9.2 empty.

### 9.1 Milestone summary

**Status.** Done on `mf6/agent` (2026-12-22), not merged.

**Read first.** D-09 (high) fixes a race during removal. A delayed sidebar response could show the group again.
The exit runs immediately. The client then drops an outdated list item unless access has been restored.
The review also led to fresh member reads (D-10), keyboard scrolling and retry (D-11) and stronger language checks (D-12).

**Answers.** Q1–Q23 A and Q24–Q25 OK, all applied as written. No assumed answers or deviations.
Fifteen decisions, two marked high. D-15 extends D-09 after pre-merge review.

**Open items.** No outstanding implementation or test work. BC-15 tracks the existing schema gap separately.

**Deliverable → test.** Numbers refer to the files and test names in section 7. All checks passed without skips.

| # | Deliverable | Result |
| --- | --- | --- |
| 1 | GRP-02 name rules | Pass |
| 2 | GRP-12 every system type → sentence (model) | Pass |
| 3 | GRP-12 rendering: one `<bdi>` per name, "You", "someone", lists | Pass |
| 4 | Picker: combobox pattern and keys | Pass |
| 5 | Esc owned by the picker, not the dialog | Pass |
| 6 | GRP-01 one Idempotency-Key per action | Pass |
| 7 | GRP-01 create, GRP-02 Persian name, open the new group | Pass |
| 8 | GRP-03 `GROUP_FULL`, GRP-04 `NOT_ACTIVE_MEMBERS` | Pass |
| 9 | GRP-06 the warning before **every** add | Pass |
| 10 | GRP-05 `alreadyMembers` | Pass |
| 11 | GRP-11 `REMOVED_BY_CREATOR` | Pass |
| 12 | GRP-15 members and the creator badge | Pass |
| 13 | GRP-07 remove (creator only) | Pass |
| 14 | GRP-09, GRP-10 leave with the hand-over note | Pass |
| 15 | GRP-19 rename | Pass |
| 16 | GRP-08 `conversation.left` closes the open group | Pass |
| 17 | GRP-13 `conversation.joined` adds it; updates reach open details | Pass |
| 18 | GRP-12 every type in Chromium; Persian names keep the order | Pass |
| 19 | GRP-12 names of a pushed SYSTEM message; the live region | Pass |
| 20 | The catch-up after my own change | Pass |
| 21 | Sidebar: Groups section, previews, Alt keys | Pass |
| 22 | My own SYSTEM change is read | Pass |
| 23 | Mutation keys and the exits | Pass |
| 24 | Integration: flows F4 and F5, three contexts | Pass |
| 25 | Accessibility of every new screen and state | Pass |

**Documents.** TRD 0.7.1 and its changelog, AGENTS.md, the development guide and README cover the decisions,
module boundaries, name direction, retries, group actions and the effects of local integration tests.

**Integration.** Keycloak, Mailpit, PostgreSQL, Valkey and OpenSearch were running. Ports 8080 and 3000 were free.
The backend API and realtime contracts matched and BC-02 was present. Started only the backend with `make run`,
checked readiness (401) and ran `make seed`. Playwright managed the previews. The standalone group test passed
in 7.9 seconds. All 17 tests passed in 4.2 minutes with `npm run test:integration`, including the group flow again.
The two runs left two new groups with Mehmet and Ahmed. The seeded group was unchanged. Stopped the backend
by its verified process ID. All existing containers stayed up.

**Commits.** The six original work packages are below. The pre-merge review follows WP6.

- `00e06ce` F6 WP1: Foundations: answers, shared pieces, names and system rows
- `8dcc27d` F6 WP2: Sidebar, group rules and the group API
- `842df14` F6 WP3: The people picker and creating groups
- `367b802` F6 WP4: Add, remove, leave, rename, details, group events
- `60f54a8` F6 WP5: e2e fakes and group specs
- `72001e0` F6 WP6: Integration test and milestone close

**Backend requests.** BC-15 (Q7). Specify ValidationProblem with indexed errors for 422 NOT_ACTIVE_MEMBERS on
create and add, and 403 REMOVED_BY_CREATOR on add. Backend TRD 9.4 already describes these errors. No new requests.

### 9.2 Decision log

One entry per decision, added while the work happens (not at the end), above the marker at the end of this section.
Small fixes that keep the planned behavior and the planned names (a compile error in the plan's code, a missing import,
a lint fix, a selector that needed `exact: true`) are not decisions; the WP report lists them in one line each.

Kinds:

| Kind | When |
| --- | --- |
| `interface` | A name, type, export, file path, query key, mutation key, timing constant or `en.json` key that other steps use differs from the plan. |
| `behavior` | Something the person sees, or the network or the socket receives, differs from the plan's key code. |
| `test` | A test that the plan names gets another expectation, another file or another name, or an existing test changes. |
| `design change` | The code no longer matches the TRD (0.7.0 after Step 0.1), so the TRD and its changelog change in the same commit. |
| `answer deviation` | A recorded answer of section 8 cannot work as written; the closest behavior was built. |
| `assumed answer` | A question of section 8 had no answer when the run started; the agent applied option A. |
| `deferred` | A part is left unfinished (a `fixme` test, a missing step or an unchecked deliverable). |
| `environment` | A tool, the baseline, the local stack or the machine forced a choice. |

**review: high** for `design change`, `answer deviation`, `assumed answer`, `deferred`, anything that touches the
security rules (HTML sink, logs, storage, tokens, user content in logs), anything that changes what is sent before the
GRP-06 warning, and any `behavior` or `test` entry that changes what a section 7 test checks. Otherwise **review:
normal**.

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

#### D-01 · WP1 · Step 0.1 · environment · review: normal

- **Context.** The sandbox denied creating the branch. The extraction instructions also mention git apply, outside the Git allowlist.
- **Options.** Stop, or request scoped access for allowed Git commands and use patch for diffs.
- **Choice and reason.** Use approved branch, staging and commit commands. Check each diff with patch --dry-run before applying with zero fuzz. The hard limits take priority.
- **Downstream.** All six work packages use the same local workflow. No runtime, contract or test changes.
- **Accounted for.** Done (local branch and extraction procedure). The plan keeps the original spaces in unified diff context lines.
- **Undo.** No product change to undo. Use the same patch files manually if needed.

#### D-02 · WP1 · Step 1.3 · test · review: normal

- **Context.** CHT-12 failed in verification and 3 of 5 repeats. Changing the peer during startup can disable sending before the request.
- **Options.** Wait for every startup refresh or return the documented 409 on the next send.
- **Choice and reason.** Use problemNext for a deterministic send failure. Keep all UI checks and assert a request reached the server.
- **Downstream.** Only e2e/timeline/send.spec.ts. WP5 retains the existing problemNext hook. Section 7 is unchanged.
- **Accounted for.** Done (send.spec.ts and existing FakeConversations hook).
- **Undo.** Restore the previous peer setup in the WP1 test.

#### D-03 · WP2 · Step 2.2 · test · review: normal

- **Context.** Two read.spec.ts checks and one events.spec.ts check found the same unread count on the newly visible group.
- **Options.** Change fixture counts or scope each locator by conversation.
- **Choice and reason.** Scope all three to the DM link and check the link remains. Preserve the count and network assertions.
- **Downstream.** The list spec already scopes by link. WP5 can change group data independently.
- **Accounted for.** Done (conversations/read.spec.ts and realtime/events.spec.ts).
- **Undo.** Restore page-wide badge checks in WP2 if counts become unique.

#### D-04 · WP2 · Step 2.2 · test · review: normal

- **Context.** FQA-08 reported an already handled history route and an unmocked request while Playwright removed a one-shot handler. Five isolated repeats passed.
- **Options.** Keep automatic handler removal or keep the route installed and fall back after the first capture.
- **Choice and reason.** Use a synchronous first-request flag so overlapping requests always have an installed handler. Keep both holds and all assertions.
- **Downstream.** Only the older first history case in events.spec.ts. WP5 still uses context routing.
- **Accounted for.** Done (realtime/events.spec.ts).
- **Undo.** Restore times: 1 in the WP2 history spec.

#### D-05 · WP3 · Step 4.2 · behavior · review: normal

- **Context.** A read-only input still receives Backspace, arrows and mouse actions. PeoplePicker could change a selection while creation was pending.
- **Options.** Leave the read-only input alone or lock selection handlers while disabled.
- **Choice and reason.** Guard keyboard and mouse selection and block opening while disabled. Keep focus and the submitted IDs stable.
- **Downstream.** CreateGroupDialog sets disabled while sending. AddPeopleDialog uses a separate confirmation screen. No API or copy changes.
- **Accounted for.** Done (PeoplePicker.tsx and PeoplePicker.test.tsx).
- **Undo.** Remove the disabled guards and regression test in WP3.

#### D-06 · WP3 · Step 5.2 · environment · review: normal

- **Context.** Vite put the only groups import in the lazy OrgLayout chunk (5.5 KiB). Entry is 156.4 KiB. Step 5.2 expects the final shared chunk early.
- **Options.** Force a split now or verify again with the second planned importer.
- **Choice and reason.** Keep the planned import. Vite can share the feature when ConversationPage also needs it.
- **Downstream.** Step 8.1 and the final budget check must confirm a distinct groups chunk. No configuration change.
- **Accounted for.** Done (WP3 lazy OrgLayout). Separate chunk check done in WP4 (ConversationPage, groups 6.6 KiB, entry 156.7 KiB).
- **Undo.** No product change to undo. Inspect Vite output after Step 8.1.

#### D-07 · WP5 · Step 10.3 · behavior · review: normal

- **Context.** Six Chromium tests lost the first click after picking people. Blur hid the list on pointer down and moved the button before pointer up.
- **Options.** Make tests press Esc first or fix the interaction for all users.
- **Choice and reason.** Keep layout stable through a button press and close on click. Tab and Esc still close the list. Keep the one-click browser assertions.
- **Downstream.** WP3 PeoplePicker affects create and add in groups.spec.ts and both integration flows. No change to confirmation or request bodies.
- **Accounted for.** Done (PeoplePicker.tsx and existing Chromium scenarios). Integration check done in WP6 (groups.spec.ts, both runs).
- **Undo.** Restore the original blur handler in the WP5 diff.

#### D-08 · WP5 · Step 10.3 · test · review: normal

- **Context.** The lost response deliberately aborts a request. Also, successful Add returns to Details, which blocks the next header click.
- **Options.** Change the dialogs or follow the planned return path and recognize the one expected network error.
- **Choice and reason.** Use the existing connection reset allowance in that test only. Close Details after each round. Also verify Back and Cancel send nothing.
- **Downstream.** GRP-01 and GRP-06 browser tests keep all assertions. The integration flow must account for the return to Details.
- **Accounted for.** Done (groups.spec.ts). Details check done in WP6 (integration groups.spec.ts).
- **Undo.** Restore the original flow in the WP5 browser spec.

#### D-09 · WP6 · Step 9.1 · behavior · review: high

- **Context.** Review found a departure during the first list read could be undone by the old response.
- **Options.** Delay exit, cancel the first read, or exit immediately and remove a stale row after the read.
- **Choice and reason.** Exit immediately for privacy. Join the initial read and prune only a stale row while departure still holds. Preserve a newer admission and avoid duplicate notices.
- **Downstream.** WP4 dispatch and its tests cover GRP-08. Uses existing WP2 list writers. No API, logging or storage change.
- **Accounted for.** Done (dispatch.ts and dispatch.test.ts). See 9.1.
- **Undo.** Remove the initial-page check and related test from WP6.

#### D-10 · WP6 · Step 3.2 · behavior · review: normal

- **Context.** Review found that reusing a member request started before a change can leave open details stale.
- **Options.** Reuse the pending response or cancel the obsolete read before invalidating.
- **Choice and reason.** Cancel only the exact member query. Reload active observers without holding the event queue. Inactive pages stay stale.
- **Downstream.** WP2 after-change and creator error, WP4 dispatcher and GRP-13 test use one shared API helper.
- **Accounted for.** Done (shared/api, groups/api and realtime/api).
- **Undo.** Restore previous invalidations in WP6.

#### D-11 · WP6 · Step 4.2 · behavior · review: normal

- **Context.** Review found keyboard selection could move below the visible list, load failure looked like no matches and recreated handlers defeated memoization.
- **Options.** Keep the original picker or reveal the active option and offer a retry.
- **Choice and reason.** Scroll the active row into view, use InlineError and stabilize selection callbacks. This preserves informed selection.
- **Downstream.** WP3 picker, WP5 keyboard spec and picker component tests. No changes to history confirmation.
- **Accounted for.** Done (PeoplePicker, its tests, the jsdom scroll shim in src/test/setup.ts and groups.spec.ts).
- **Undo.** Restore the earlier picker and remove added tests from WP6.

#### D-12 · WP6 · Step 11.1 · test · review: normal

- **Context.** Review found literal English in integration assertions and missing explicit LTR checks in the group browser suite.
- **Options.** Keep literal English or use fixture translations and check both directions.
- **Choice and reason.** Use the catalog for integration sentences and add LTR checks without losing the exact Persian sentence order test.
- **Downstream.** Step 10.3, Step 11.1 and section 7 rows 18 and 24 retain their expected text.
- **Accounted for.** Done (group-events.spec.ts and integration groups.spec.ts).
- **Undo.** Restore the original assertions in WP6.

#### D-13 · WP6 · Step 11.2 · environment · review: normal

- **Context.** A concurrent targeted Chromium run could not start a second Vite preview while the integration preview was active.
- **Options.** Stop integration or serialize the remaining runs.
- **Choice and reason.** Keep integration running. Run the group specs and verification after its preview exits.
- **Downstream.** Only test scheduling changes. No change to servers or package scripts.
- **Accounted for.** Done (sequential WP6 checks).
- **Undo.** No product change to undo.

#### D-14 · WP6 · Step 11.2 · environment · review: normal

- **Context.** A commit hash depends on the text of the report it contains. The summary requests all six hashes inside the sixth commit.
- **Options.** Use a seventh commit or identify WP6 by its local branch tip and give the hash in the final message.
- **Choice and reason.** Keep the required six commits, using the branch tip and exact title for WP6.
- **Downstream.** Section 9.1 and the final handoff identify the same sixth commit.
- **Accounted for.** Done (section 9.1 and handoff).
- **Undo.** Replace the tip reference with the hash in a future documentation edit.

#### D-15 · Pre-merge review · Step 9.1 · behavior · review: high

- **Context.** D-09 covered a delayed initial load. A refresh, a later page or a write could still restore the group. A delayed departure could erase a newer admission. Two concurrent exits could both notify.
- **Options.** Cancel all sidebar work or compare each response with the departure sequence at the point where it updates the cache.
- **Choice and reason.** Compare sequences so other rows and cursors survive. Share overlapping exits. Start departure immediately and queue the next admission behind cleanup. Cancel an obsolete detail read before requesting a fresh summary.
- **Downstream.** TRD 7.8.6, conversation queries and writes, app exit, realtime dispatch and GRP-08/09/11/13 tests. No new API or browser storage. A local leave has only the last known sequence until the event arrives.
- **Accounted for.** See the pre-merge report after WP6.
- **Undo.** Revert the review changes together and restore the initial-page check described in D-09.

<!-- Next decision goes above this line. -->

### 9.3 Work package reports

The agent appends one report per work package, in order, at the end of the file.

```markdown
#### WP<n> — <title> · done | done with open items | partly done · <date> · commit "F6 WP<n>: <title>"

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
changelog reflect the answers and every `design change` decision; the guide's "At a glance" row for F6 says **Done**.

<!-- Work package reports start below this line. -->

#### WP1 — Foundations: answers, shared pieces, names and system rows · done · 2026-12-22 · commit "F6 WP1: Foundations: answers, shared pieces, names and system rows"

**What changed.** Steps 0.1, 0.2, 0.3, 1.1, 1.2, 1.3. Recorded all answers in the TRD, guide, agent rules and catalog. Added group models and keys. Timeline rows now isolate names and announce other people’s changes. Answers applied — Q1–Q23=A, Q24–Q25=OK.

**How it was done.** Recorded the decisions first, then applied the shared changes before rendering the rows. Decisions — D-01, D-02.

**Downstream check.** No earlier package. Preserved diff context in the supplied plan.

**Verification.** Baseline verify:fast passed (571). CHT-12 passed five repeats after D-02. Tests  596 passed (596) · 136 passed (29.5s). New tests in `system-message.test.ts`, `SystemMessageRow.test.tsx`.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.1'   │
│ 1       │ 'typecheck'   │ 'passed' │ '2.9'   │
│ 2       │ 'lint'        │ 'passed' │ '9.8'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '10.6'  │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '29.9'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP2 — Sidebar, group rules and the group API · done · 2026-12-22 · commit "F6 WP2: Sidebar, group rules and the group API"

**What changed.** Steps 2.1, 2.2, 2.3, 3.1, 3.2, 3.3. Groups appear above direct messages in display and keyboard order. Added validation, member pages, retry rules and refresh after group changes. Answers applied — Q3–Q5, Q7, Q10, Q12, Q15–Q16, Q21=A, Q24=OK.

**How it was done.** Applied the sidebar, then pure rules and REST writes with separate leave handling. Decisions — D-03, D-04.

**Downstream check.** No outstanding actions from WP1. The existing send failure hook remains available.

**Verification.** FQA-08 passed five isolated repeats. Full verification passed. Tests  623 passed (623) · 136 passed (29.4s). New tests in `preview.test.ts`, `group-rules.test.ts`, `people-filter.test.ts`.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.1'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.1'   │
│ 2       │ 'lint'        │ 'passed' │ '9.8'   │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '10.7'  │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '29.9'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP3 — The people picker and creating groups · done · 2026-12-22 · commit "F6 WP3: The people picker and creating groups"

**What changed.** Steps 4.1, 4.2, 5.1, 5.2. The sidebar opens a creation dialog. The picker filters loaded members and keeps focus while the keyboard changes selections. Answers applied — Q4–Q6, Q8, Q20=A, Q24=OK.

**How it was done.** Updated Esc handling first, then the picker and its create dialog. Decisions — D-05, D-06.

**Downstream check.** WP2 supplies the sidebar slot. WP4 will check the shared bundle.

**Verification.** The targeted shared UI and feature run passed 459 tests. Full verification includes browser Esc checks. Tests  634 passed (634) · 136 passed (31.6s). New tests in `CreateGroupDialog.test.tsx`, `PeoplePicker.test.tsx`.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.2'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.3'   │
│ 2       │ 'lint'        │ 'passed' │ '10.6'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.5'  │
│ 7       │ 'build'       │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '32.1'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP4 — Add, remove, leave, rename, details, group events · done · 2026-12-22 · commit "F6 WP4: Add, remove, leave, rename, details, group events"

**What changed.** Steps 6.1, 7.1, 7.2, 8.1, 9.1. Group details show members and actions. Adding needs a history confirmation. The composer works in groups and group events refresh names and membership or close the view. Answers applied — Q3, Q6–Q14, Q17–Q19, Q23=A, Q24=OK.

**How it was done.** Connected the warning and membership dialogs, then passed exit reasons and refreshed members from events. Decisions — D-06.

**Downstream check.** D-06 resolved. ConversationPage now shares the groups module with OrgLayout.

**Verification.** Full verification passed, including the warning request count, creator controls and exit tests. Lazy groups 6.6 KiB, entry 156.7 KiB. Tests  647 passed (647) · 136 passed (31.7s). New tests in `AddPeopleDialog.test.tsx`, `GroupDetails.test.tsx`.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.3'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.4'   │
│ 2       │ 'lint'        │ 'passed' │ '10.7'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.1'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '11.8'  │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.0'   │
│ 9       │ 'e2e'         │ 'passed' │ '32.2'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP5 — e2e fakes and group specs · done · 2026-12-22 · commit "F6 WP5: e2e fakes and group specs"

**What changed.** Steps 10.1, 10.2, 10.3. The mock server tracks membership, creator changes and request replay. Browser tests cover group actions, events, text order and accessibility. Answers applied — Q1–Q21, Q23=A, Q24=OK.

**How it was done.** Ran the existing suite after changing the fixtures. Added browser flows and axe checks for validation, refused people, results, leave and rename. Fixed listener cleanup formatting. Decisions — D-07, D-08.

**Downstream check.** D-07 updates the WP3 picker. The fake preserves the send failure hook and follows the WP2 routing setup.

**Verification.** 136 existing browser tests passed with new fixtures. All 15 group specs passed, including Back and Cancel. Tests  647 passed (647) · 151 passed (35.6s). New tests in `group-events.spec.ts`, `groups.spec.ts`.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.2'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.2'   │
│ 2       │ 'lint'        │ 'passed' │ '11.0'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '12.3'  │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '36.1'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### WP6 — Integration test and milestone close · done · 2026-12-22 · commit "F6 WP6: Integration test and milestone close"

**What changed.** Steps 11.1, 11.2. Added a three-browser flow against the local services, documented its data and checked the deliverables. Answers applied — Q22=A, Q25=OK.

**How it was done.** Ran the new flow alone, reviewed the branch and added regression tests before the complete integration run. Guarded the jsdom scroll helper for tests without a DOM. Decisions — D-09, D-10, D-11, D-12, D-13, D-14.

**Downstream check.** D-07 and D-08 verified against the backend. D-09 protects the WP4 exit. D-10 refreshes WP2 and WP4 membership reads. D-11 and D-12 improve the WP3 picker and WP5 checks.

**Verification.** 17 integration tests passed. Targeted checks passed for 50 group and dispatcher tests and 15 group browser tests. Final entry 156.8 KiB and lazy groups 6.8 KiB. Tests  650 passed (650) · 151 passed (37.2s). New tests in `groups.spec.ts`.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '2.2'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.2'   │
│ 2       │ 'lint'        │ 'passed' │ '11.6'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '12.6'  │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '37.7'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** None.

#### Pre-merge review against main · 2026-12-22 · commit "F6 review: Keep group exits and admissions in order"

**Findings and fixes.** D-15 extends D-09. Five new regression tests failed on the original branch.
The review added ten tests in total.

- **High, GRP-08 and GRP-11.** The old first-page fix ran after the cache accepted the response. A sidebar refresh, another page or a delayed write could restore a removed group. The conversation API now checks each response against the departure sequence. The tests cover the cursor, other rows, an older copy of a rejoined group and a late read receipt.
- **High, GRP-08, GRP-09 and GRP-11.** A newer join could race navigation, a pending sidebar read or an older departure. The dispatcher waits for cleanup and pending list reads on admission. The app preserves a newer REST admission during navigation. Simultaneous leave, 404 and socket exits share one cleanup and one notice.
- **GRP-13.** A summary read started before an update could leave old details on screen. Refresh now replaces that exact read. Canceled requests check the signal before writing to other cache entries.
- **TRD 7.1.** The Add People dialog now reads mixed results from the mutation. Its existing GRP-05 component test checks both lists.

**Verification.** Fast checks passed. All 17 integration tests passed in 4.3 minutes during review.
After the final edits the group flow passed again in 8.8 seconds. These runs created two local test groups.
The backend started for this review was stopped. Existing containers stayed up.
The final merge gate passed with 660 unit and component tests and 151 Chromium tests.

```text
┌─────────┬───────────────┬──────────┬─────────┐
│ (index) │ step          │ result   │ seconds │
├─────────┼───────────────┼──────────┼─────────┤
│ 0       │ 'format'      │ 'passed' │ '8.2'   │
│ 1       │ 'typecheck'   │ 'passed' │ '3.7'   │
│ 2       │ 'lint'        │ 'passed' │ '12.0'  │
│ 3       │ 'rtl-classes' │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'   │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'    │ 'passed' │ '0.5'   │
│ 6       │ 'unit-tests'  │ 'passed' │ '13.1'  │
│ 7       │ 'build'       │ 'passed' │ '0.6'   │
│ 8       │ 'bundle-size' │ 'passed' │ '0.1'   │
│ 9       │ 'e2e'         │ 'passed' │ '37.9'  │
└─────────┴───────────────┴──────────┴─────────┘

✔ verify passed.
```

**Open points.** BC-15 remains a backend documentation request. A local leave returns 204 without a sequence.
Until the event arrives, the client can only use the last known sequence as a lower bound. REST remains the authority on access.
