# Milestone F8 — Search: PR plan

Status: **Done** (branch `mf8/agent`, 2026-12-25), not merged. The questions in [section 8](#8-open-questions) had no answers; option A was applied (D-02 to D-16).

Sources read: `AGENTS.md`, `CLAUDE.md`; `docs/TRD.md` (0.8.1) sections 1.3, 3, 5, 6, 7.1–7.6, 7.8.6, 7.9–7.11, 8.1–8.4,
8.7, 8.8, 8.10, 8.11, 9.4–9.8, 10.4, 10.6–10.9, 11 (BC-05), 12; `docs/TRD-changelog.md`;
`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (rules, plan file structure, F8, F9, F10, open questions);
`docs/plans/f6_prs.md` (Q4, the people picker), `docs/plans/f7_prs.md` (structure, Q9, Q13, Q14, section 9),
`docs/plans/prompts/milestone_f7.md`; `contracts/openapi.json` (no search path). Backend:
`../lalo-backend/docs/TRD-v3.md` (**0.3.31**, 23 December) §§6.4, 8.9, 9.1, 9.2, 9.4–9.6, 11, 12.7, 14.8, ADR-020;
**`../lalo-backend/docs/m17_prs.md`** (plan, 16 questions, decision log); `PRD-v3.md` SRC-01…SRC-12, flows F6 and F7;
the development guide, milestones 16 and 17; `api/openapi.json`; `SearchErrorCode.java`. Prototype:
`../lalo-ui-prototype/src/features/search/**`. Code: `src/app/**`,
`src/features/{conversations,timeline,members,groups,realtime,auth}/**`, `src/shared/**`, `e2e/**`,
`e2e-integration/**`, root configs. Installed sources: `@tanstack/query-core` 5.108.7 (`queryObserver.ts`).

**Three things to know first.**

1. **The search endpoints are being built right now.** `contracts/openapi.json` has no search path. But backend
   milestone 17 has a plan (`../lalo-backend/docs/m17_prs.md`), a TRD (0.3.31) and an agent at work on the branch
   `m17/agent`. When I last looked (23 December, 13:17 UTC), member search was committed there (`972e2a6`) and message
   search was in the uncommitted `api/openapi.json`. So F8 is planned against **that milestone's contract**, not against
   guesses of mine. It sits in **one** file, `src/shared/api/search-paths.ts`, until the real one arrives.
2. **You have not confirmed that contract yet.** All 16 questions of milestone 17 have an empty answer, and the agent
   applied its option A to each ("assumed answer, review: high"). F8 depends on ten of them (Q1 to Q9 and Q11).
   [Q1](#q1--the-highlight-format-bc-05-contract-not-confirmed) (the highlight format) and
   [Q2](#q2--the-other-backend-defaults-that-f8-builds-on-contract-not-confirmed) list them. If you want something else,
   say so before that branch is merged: today it costs a few lines, later it is a contract change.
3. You wrote that F0 to F6 are done; `main` (`a81ca36`) also has F7. The plan builds on it.

In this plan "Q5" is a question of this file, and "**M17-Q5**" is a question of `m17_prs.md`.

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner) (K1–K9; the primers of F2
(C) to F7 (J) still apply). Then [Design](#4-design), the list of [differences between the
documents](#26-where-the-documents-disagree-or-are-silent) and the [open questions](#8-open-questions). **The code in
[section 6](#6-steps) implements option A, the recommended one, of every question.** When you choose another option, the
question's **Effect** line says what changes.

**How the code in this plan was checked.** I built every file of section 6 in a scratch copy outside your repository
(your files are unchanged, except this plan and the prompt), with `npm ci` from your lock file, on Node 22 and Linux.

- One commit per step: each step type-checks and passes ESLint on its own, in this order.
- At the end: **884** Vitest tests (`main` has 782) and **194** Playwright tests of the `chromium` project (`main` has
  180) pass, in Google Chrome 159. `npm run verify` passed at the end of each of the four work packages (section 5.1).
  In a run on an earlier version of the code, two older tests failed once: `CHT-09: ?seq=1234 of 5,000…` (known to be
  flaky on `main`) and `GRP-08: reconnect leaves a conversation…`; the second then passed more than 50 times in a row,
  with and without F8.
- The search specs also ran five times in a row without a failure (70 runs).
- The code blocks below were cut out of the checked commits by a script. Extracting them from this document again gives
  the same files.
- I also tried the day the real contract arrives (Step 5.2), in a scratch copy with the `openapi.json` from the working
  tree of `m17/agent` (13:17 UTC, both search paths). The alarm went off, the swap changed two files, and everything
  compiled and passed the 883 remaining Vitest tests. In another copy I renamed a field and the sort values: the
  compiler named the places.

**Not** checked: the integration test (Step 5.1). It type-checks, but there is no finished backend endpoint to run it
against.

**Size.** F8 adds about 3,470 lines, about 1,730 of them tests and fakes. There is no new dependency. The plan has six
PRs for a person who implements step by step. PR 02 is pure TypeScript (URL state, dates, a small parser), so it feels
like backend work. An agent that implements the whole milestone works in four work packages instead ([section
5.1](#51-work-packages-for-one-agent)).

---

## 1. Deliverable

From the F8 section of the development guide. Every point has a test that proves it; test names start with the PRD or
TRD ID (TRD 6.4). [Section 7](#7-deliverable--test) maps each point to its file and command.

- **SRC-01** typing "mar" finds the nickname "Maria" and the username `maria.k` after the debounce; earlier requests are
  aborted. → `e2e/search/people.spec.ts`, `features/members/ui/MemberCombobox.test.tsx`
- **ORG-07** the email shows only when the API returns it. → same files
- **SRC-02…SRC-05** filters and sort become the right query parameters; results come in pages; a result opens the
  conversation at the right row. → `e2e/search/messages.spec.ts`, `features/search/model/search-state.test.ts`,
  `features/search/ui/MessageSearch.test.tsx`
- **SRC-09** the query words fill the filters. → `features/search/model/query-words.test.ts`,
  `e2e/search/messages.spec.ts`
- **SRC-07 (client view)** after `membership.removed` or `conversation.left`, cached results of that organization or
  conversation are gone. → `e2e/search/limits.spec.ts`, `shared/api/message-hits.test.ts`,
  `features/search/api/queries.test.ts`, `app/conversation-exit.test.ts`, `features/search/ui/MessageSearch.test.tsx`
- **TRD 10.6** snippets never create an element other than `<mark>` (XSS corpus). →
  `features/search/ui/Snippet.test.tsx`, `e2e/search/messages.spec.ts`
- **TRD 7.3, 7.9** after a `429` the app says so, sends nothing until `Retry-After` is over and then searches again. →
  `shared/api/search-gate.test.ts`, `e2e/search/limits.spec.ts`
- **Integration** (after backend 17): PRD flow F6. → `e2e-integration/search.spec.ts`; it skips itself until the
  endpoints exist.

---

## 2. Baseline

### 2.1 What exists in the web app (F0–F7)

| Area | What exists | F8 uses it for |
| --- | --- | --- |
| Query keys | `queryKeys.memberSearch(orgId, q)` and `messageSearch(orgId, params)` since F2. Nobody uses them | as they are, plus two prefixes |
| Jump to a message | `?seq=<n>` on the conversation page (F4 Q13): loads 25 messages on each side, scrolls, highlights | a result is a plain link to it; **no change** |
| Names | the people entry, `usePerson()`, `MemberName`, `memberLabel()` (TRD 8.11) | sender, options, filters |
| Combobox | `PeoplePicker` in groups: many people, filter over loaded pages. F6 Q4: "F8 replaces the source and keeps the component" | the same ARIA pattern for one person; the picker gets the new source (Q7) |
| Exits | `app/access-loss.ts` removes every `['org', orgId]` key; `app/conversation-exit.ts` removes one conversation | the first already covers search; the second gets one line |
| Retry | `shouldRetryQuery`, `queryRetryDelay`: 429 waits for `Retry-After` | unchanged; plus a gate for both searches (Q9) |
| Dates | `datetime.ts` formats instants in the profile time zone | the other direction is missing: a day → an instant |
| Dialogs, fields, headers | `TextField`, `SelectField`, `useFieldErrors()`, `PaneHeader`, `InlineError` | the search form |
| e2e | `FakeApi` with members, conversations, groups, realtime | a new `FakeSearch` beside them |

### 2.2 What the backend offers

**On `main` today: no search endpoint.** What milestone 17 builds (backend TRD 0.3.31 §§8.9, 9.2, 9.5, 11.3;
`m17_prs.md` Steps 2.2 and 3.4). [Section 4.7](#47-the-search-contract-backend-milestone-17) has examples.

| Fact | Source |
| --- | --- |
| `GET /v1/orgs/{orgId}/search/members?q=&cursor=&limit=` for every active member; `q` has 1–100 code points | §9.2 |
| A member hit has `userId`, `username`, `nickname`, `highlights`, and `email` only with `MEMBER_DETAILS_READ` (Owners, Admins) | §9.2, M17-Q3 |
| `GET /v1/orgs/{orgId}/search/messages?q=&from=&with=&conversationId=&before=&after=&sort=&cursor=&limit=` | §9.2 |
| `from`, `with`, `conversationId` are UUIDs; `after` (inclusive) and `before` (exclusive) are RFC 3339 instants; `sort` is `relevance` or `date` | M17-Q4, Q5, Step 3.4 |
| `q` has up to 200 code points and may be empty when another filter is set; then the order is by date. Several words are joined with AND | §9.2, M17-Q6 |
| A message hit has `messageId`, `conversationId`, `seq`, `senderId`, `createdAt`, `editedAt`, `snippet`; the page also has `people` | §9.2, M17-Q1 |
| **Highlights are parts**: `"snippet": [{ "text": "Our ", "match": false }, { "text": "release", "match": true }]`. Plain text, no HTML | §9.2, M17-Q2 |
| The server also reads `from:@name`, `before:`, `after:` and quotes in `q`; days in these words are **UTC** days; an unknown username gives an empty page | §8.9, M17-Q5 |
| 30 searches a minute per user, member and message search **combined**; `429` with `Retry-After` in whole seconds | §9.6 |
| `503 SEARCH_UNAVAILABLE` with `Retry-After` when OpenSearch does not answer | §9.5, M17-Q11 |

### 2.3 Server rules that shape the client

- **Access is checked at query time** (ADR-020). The server never returns a hit from a conversation I am not in. The
  client only has to forget what it already has (SRC-07, client view).
- **Refill at the interval boundary** (§9.6): after 30 searches the bucket stays empty until the minute is over. So
  `Retry-After` can be up to 60 seconds, and trying earlier is pointless.
- **A page can be shorter than `limit`, even empty, while `nextCursor` is set.** The server takes deleted messages out
  after the search (M17-Q8). "No items" is not "nothing found"; only a null cursor ends the list.
- **A cursor belongs to one query** (M17-Q7). The app follows it only inside the same query key, so it always fits.
- **New messages are searchable within 5 seconds** (SRC-06), not at once.

### 2.4 Data for local checks

`make seed` in `../lalo-backend` gives the accounts of backend TRD 14.8 (password `Local-dev-pass-1`). Until milestone
17 runs there, the app answers a search with "We could not find this." (`404 NOT_FOUND`). To play with the finished
screens, use the fake backend of the tests:

```bash
npm run build
npx playwright test e2e/search/messages.spec.ts -g "SRC-05" --project=chromium --debug
```

Playwright opens a browser and stops before the first line. Click **Step over** in the Inspector until the page you want
is open. Now the page is yours: type, click, open DevTools. The fake answers everything.

### 2.5 What is missing

The people search and its place in the shell; the message search page, its route and its link; a parser for the query
words; snippet parts → `<mark>`; days → instants; one place that respects the search limit; cleanup of cached hits;
names of conversations that are not open; the strings; the fake.

### 2.6 Where the documents disagree or are silent

"Q" points to section 8. "Doc fix" means only our documents need an edit (Q15).

| # | Topic | What the documents say | What I found | Plan |
| --- | --- | --- | --- | --- |
| 1 | Highlight format | our BC-05, FQ-09: open | backend TRD 0.3.31: parts `{text, match}`, by default, not by you | parts (Q1) |
| 2 | Fields, IDs, sort values, limits | backend TRD 0.3.31 §9.2 and `m17_prs.md` | not in `contracts/` yet, not confirmed by you | as written there (Q2) |
| 3 | Search without words | PRD SRC-03 is silent; backend: allowed with a filter | a useful case: "everything from Ines in November" | allowed (Q8) |
| 4 | Which day is `after:2026-11-01`? | backend: a **UTC** day in the query words, an instant in the parameters. Our TRD 7.11: the profile time zone | the same words can mean two moments | Q3 |
| 5 | Who reads `from:@ines` | backend TRD §8.9: the server. Guide F8: a helper that fills the filters | both, and they must agree | Q4 |
| 6 | Name of the conversation of a hit | guide 17: only the ID | the sidebar has 50 conversations; the 51st has no name | Q5 |
| 7 | Place of the people search | TRD 8.1 has a route only for messages | the prototype puts it into the sidebar | Q6 |
| 8 | Group picker | F6 Q4: "F8 replaces the source"; the guide's F8 scope does not name it | — | Q7 |
| 9 | When a search goes out | guide: 250 ms debounce for people; silent for messages | 30 a minute for both together | Q8 |
| 10 | `429` | TRD 7.3: reads wait and retry. TRD 7.9: user actions show a text | a search is both | Q9 |
| 11 | Cache time | TRD 7.4: `staleTime` 0 for message search | every Back would search again, once per loaded page | Q10 |
| 12 | Live changes | TRD 7.8.6 does not name search results | a result can show text that was edited or deleted since | Q11 |
| 13 | Text of a snippet | — | it is a piece of Markdown source | Q12 |
| 14 | Feature imports | TRD 6.2 has no row for search | groups needs people search, and nobody may import `search` | people search in `members`, message search in `search` (Q15) |
| 15 | Conversation exit | TRD 7.9 removes `['org', o, 'conversation', id]` | hits of that conversation live under another key | one more cleanup (Step 3.1) |
| 16 | Focus after navigation | TRD 8.8: the `h1` | on an empty search page everybody wants the text box | Q14 |
| 17 | Backend status | TRD 1.3: "16–17 Search: not started" | 16 is merged, 17 is in progress | Doc fix |

---

## 3. Concepts primer (for the owner)

Read these before the steps that use them. Each one says what the idea is, gives a backend analogy where one fits, names
the steps, and links the official documentation.

### K1. Debouncing

**What it is.** A person types "maria" in about a second. Five keys would be five requests, and four of them are
useless. *Debouncing* waits until nothing has happened for a short time (here 250 ms) and then acts once, with the last
value. Each new key starts the wait again. In React the timer lives in an effect: when the value changes, React first
runs the *cleanup* of the old effect (`clearTimeout`) and then the new effect (`setTimeout`), so there is never more
than one timer. Do not confuse it with *throttling*, which acts at most once per interval while the events go on.

**Backend analogy.** A write-behind buffer that flushes when the input has been quiet for a moment; or a deployment
pipeline that builds only the last of five quick pushes.

**Where.** Steps 1.1, 1.2. **Docs.** [Debounce (MDN)](https://developer.mozilla.org/en-US/docs/Glossary/Debounce) ·
[useEffect cleanup (React)](https://react.dev/reference/react/useEffect#parameters)

### K2. `AbortController` and the query signal

**What it is.** Debouncing is not enough: the answer to "mar" can still be on its way when the person types "i". An
`AbortController` has a `signal`; you give the signal to `fetch`, and `controller.abort()` cancels the request. The
browser closes the stream, the promise rejects with an `AbortError`, and DevTools shows the request as *(canceled)*. You
never create a controller here. TanStack Query makes one per request and passes its `signal` to your `queryFn`. When no
component needs that key any more (the text changed, the page closed), it aborts the signal. This works only if the
`queryFn` really uses the signal; if it ignores it, the request runs to its end.

An abort is not an error for the person: the query goes back to the state it had before. And the server may still do the
work, so an aborted search still costs one of the 30.

**Backend analogy.** Cancelling the context of a request (`context.WithCancel` in Go, or a client disconnect that
interrupts a reactive pipeline): everything below that listens stops.

**Where.** Steps 1.1, 1.2, 1.6, 3.1. **Docs.** [Query cancellation
(TanStack)](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation) · [AbortController
(MDN)](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)

### K3. Search state in the URL (`useSearchParams`)

**What it is.** Which search is on the screen? If a component holds that in `useState`, then reload, Back, a bookmark
and "open in a new tab" all lose it. So the address bar holds it: `/search?q=plan&from=…&sort=date`. React Router's
`useSearchParams()` works like `useState`, but the value is the query string: it returns the current `URLSearchParams`
and a function that sets new ones. Setting them is a *navigation*: it adds an entry to the browser history, and every
component that reads the parameters renders again. Everybody can type into the address bar, so the parameters are
untrusted input: `parseSearch()` checks every value and ignores what is not valid.

**Backend analogy.** The URL is the request and the page is a pure function of it: a GET endpoint without a server-side
session.

**Where.** Steps 2.1, 3.3. **Docs.** [useSearchParams (React Router)](https://reactrouter.com/api/hooks/useSearchParams)
· [URLSearchParams (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)

### K4. Placeholders: `keepPreviousData` in TanStack Query v5

**What it is.** The query key holds the text. A new text is a new key, and a new key has no data yet, so the list would
disappear and come back on every pause: it flashes. `placeholderData` gives the query something to show until its own
data arrives. The library's function `keepPreviousData` returns the data of the last key (in v4 it was an option with
that name). While it is shown, `isPlaceholderData` is `true` and the status says "Searching…". A placeholder is **not**
written to the cache: it is only lent to the component.

Two consequences matter here:

- Old results are right only while they still mean something. "mar" → "mari" refines the same search. "mar" → "sara"
  does not, so the people search uses its own small function instead of `keepPreviousData`.
- A placeholder is out of reach of the cache. If I am removed from a group while its hits are only a placeholder,
  cleaning the cache does not clean the screen. A test found this during planning; Step 3.1 shows the solution.

**Backend analogy.** `stale-while-revalidate` in HTTP caching, across two different cache keys.

**Where.** Steps 1.2, 3.1, 3.2. **Docs.** [Paginated queries
(TanStack)](https://tanstack.com/query/latest/docs/framework/react/guides/paginated-queries) · [Placeholder data
(TanStack)](https://tanstack.com/query/latest/docs/framework/react/guides/placeholder-query-data)

### K5. Highlighting without HTML

**What it is.** Search engines like to answer with HTML: `the <em>release</em> plan`. To show that, the page has to put
a string into `innerHTML`, and the string contains text that another person wrote. One missing escape is an XSS hole.
The safe way keeps text and markup apart. The server cuts the text into *parts* and says for each one whether it
matched:

```json
[{ "text": "the ", "match": false }, { "text": "release", "match": true }, { "text": " plan", "match": false }]
```

The app gives each part to React. React creates a *text node* for each string, and a text node cannot become an element:
`<img onerror=…>` shows as those characters. The only element is the `<mark>` that our own code writes around a match.

Another common format is the plain text with *ranges* (`start: 4, end: 11`). It is just as safe, but both sides must
count the same way: "👍" has length 2 in Java and JavaScript (UTF-16 units) and length 1 in Python and PostgreSQL (code
points). Parts have no such question, so our code does not count anything.

A detail for Persian and Arabic: letters of one word are joined. Padding or a different font weight on `<mark>` breaks
the join when only a part of the word is marked, so our `<mark>` has only a background color.

**Backend analogy.** A prepared statement: the text and the structure travel separately, so the text cannot change the
structure.

**Where.** Steps 2.3, 4.1. **Docs.** [`<mark>`
(MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/mark) · [textContent and innerHTML
(MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent#differences_from_innerhtml) ·
[dangerouslySetInnerHTML, what we avoid
(React)](https://react.dev/reference/react-dom/components/common#dangerously-setting-the-inner-html)

### K6. One gate in front of two queries

**What it is.** TanStack Query retries each query on its own: after a `429` it waits for `Retry-After`. But the person
types on, and each new text is a new query that knows nothing about the wait. It would run into the same `429` again and
again. So both searches pass one small object, the *search gate*. A `429` closes it for `Retry-After`; `queryFn` waits
at the gate before it calls the API; a query whose text was replaced meanwhile is aborted at the gate and never goes
out. The gate is plain TypeScript outside React, like the notices of F2. Components read "seconds left" with
`useSyncExternalStore` (F5).

**Backend analogy.** A circuit breaker in the client, shared by all callers of one downstream service, that opens for
exactly as long as the service asked.

**Where.** Steps 1.1, 1.3, 3.2. **Docs.** [useSyncExternalStore
(React)](https://react.dev/reference/react/useSyncExternalStore) · [Retry-After
(MDN)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)

### K7. A calendar day is not an instant

**What it is.** A date field gives `2026-11-01`: a day without a time zone. A message has an instant,
`2026-10-31T21:15:00Z`. In Tehran that message was written on 1 November, in London on 31 October. To filter, the day
must become an instant: "the moment 1 November starts for this person". JavaScript can format an instant in any time
zone, but has no built-in function for the way back that every supported browser knows. `startOfDay()` asks `Intl` for
the zone's offset and corrects for days with a clock change, also for the rare days that have no midnight.

**Backend analogy.** `LocalDate.atStartOfDay(ZoneId)` in `java.time`; we rebuild that one method.

**Where.** Step 2.1. **Docs.** [`<input type="date">`
(MDN)](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date) · [Intl.DateTimeFormat
(MDN)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)

### K8. A draft beside the URL: adjusting state while rendering

**What it is.** The form has a *draft* (what you are typing) and the URL has the search that runs. They differ until you
press Enter. When the URL changes by itself (Back, a link), the draft must follow. An effect that copies the URL into
the state would first draw the old text and then the new one. A `key` on the form would throw the text box away together
with its focus. React's documented third way: remember the last URL in state, compare during rendering, and set the
draft right there. React then renders again before anything is drawn. F4 uses the same trick for the "New messages"
line.

**Backend analogy.** Optimistic locking: keep the version you started from, and reload when the current version differs.

**Where.** Step 3.3. **Docs.** [Adjusting some state when a prop changes
(React)](https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes)

### K9. Types as an alarm

**What it is.** The typed client knows only paths that are in the contract. For the two missing paths we copy the types
from the backend's plan by hand, in the same form and with the same names as the generated file, and join both (`paths &
SearchPaths`). A test holds a constant whose type is "true as long as the real contract does not have these paths". It
costs nothing at runtime. On the day the synced contract brings the paths, `npm run typecheck` fails at that line and
points to the step that removes our copy. Nobody has to remember it.

**Backend analogy.** A consumer-driven contract stub with an expiry date that the build checks.

**Where.** Steps 0.2, 5.2. **Docs.** [Conditional types
(TypeScript)](https://www.typescriptlang.org/docs/handbook/2/conditional-types.html)

---

## 4. Design

### 4.1 Modules, files and dependency direction

```mermaid
flowchart TB
    app["app/<br/>SearchPage · FindPeople (sidebar) · conversation-exit"] --> search
    app --> conversations
    app --> members
    search["features/search (new)<br/>message search: form, results, query words, snippets"] --> conversations
    search --> members
    groups["features/groups<br/>PeoplePicker"] --> members
    conversations["features/conversations<br/>names of conversations that are not open"] --> members
    members["features/members<br/>member search: hook + combobox"] --> api
    search --> api
    app --> api
    api["shared/api<br/>search-paths (provisional) · search gate · forget hits · query keys"]
```

People search lives in `members`, because the sidebar, the "From" filter **and** the group picker need it, and groups
must not import a feature above it. Message search lives in `search`. Only the lazy route in `app/` imports `search`.
This adds one row to TRD 6.2: `search → conversations → members → organizations`. The code that forgets hits after an
exit is in `shared/api`, like `invalidateGroupMembers()` of F6: the exit belongs to the start of the app, and an import
from the feature would load the whole search page with every visit (I tried it: 4.5 KiB more at the start).

| Module | New files | Changed files |
| --- | --- | --- |
| `shared/api` | `search-paths.ts` (provisional contract), `search-gate.ts`, `use-search-pause.ts`, `message-hits.ts` | `client.ts`, `models.ts`, `problem.ts`, `query-keys.ts`, `index.ts` |
| `shared/lib`, `shared/ui`, `shared/content`, `shared/i18n` | `calendar-date.ts`, `use-debounced-value.ts`, `attacks.test-data.ts` | `ui/index.ts`, `markdown.test.ts`, `en.json` |
| `members` | `model/member-search.ts`, `api/member-search.ts`, `ui/use-member-search.ts`, `ui/MemberCombobox.tsx` | `api/mutations.ts`, `index.ts` |
| `groups` | — | `ui/PeoplePicker.tsx` |
| `conversations` | `ui/use-conversation-place.ts`, `ui/use-conversation-choices.ts` | `index.ts` |
| `search` | `model/{search-state,query-words,results}.ts`, `api/queries.ts`, `ui/{MessageSearch,SearchForm,SearchResults,SearchResult,Snippet}.tsx`, `index.ts` | — |
| `app` | `routes/SearchPage.tsx`, `shell/FindPeople.tsx` | `router.tsx`, `conversation-exit.ts`, `routes/OrgLayout.tsx`, `shell/{OrgNav.tsx,use-route-focus.ts}`, `main.tsx` |
| tests | `e2e/support/fake-search.ts`, `e2e/search/*.spec.ts`, `e2e-integration/search.spec.ts` | `e2e/support/fake-api.ts` |

**From the prototype** (`lalo-ui-prototype/src/features/search`) I took the place of the people search (sidebar), the
fields of the form and the row layout. Four things are different on purpose: names follow TRD 8.11 (the prototype shows
profile names); `<mark>` has no padding (K5); nothing searches while you type in the message form (Q8); and the search
is in the URL, not in `useState` (K3).

### 4.2 Flows

**People search: debounce, abort, placeholder** (Steps 1.1–1.3).

```mermaid
sequenceDiagram
    participant P as Person
    participant C as MemberCombobox
    participant Q as TanStack Query
    participant G as Search gate
    participant S as Backend
    P->>C: "m", "ma", "mar"
    Note over C: 250 ms after the last key
    C->>Q: key […, 'members', 'mar']
    Q->>G: queryFn(signal)
    G->>S: GET …/search/members?q=mar
    P->>C: "mari"
    Note over C: the rows of "mar" stay (refines the same text)
    C->>Q: key […, 'members', 'mari']
    Q--xS: signal aborts "mar"
    Q->>S: GET …?q=mari
    S-->>Q: Maria, @maria.k
    Q-->>C: new rows · names go into the people entry
    P->>C: ↓ Enter
    C->>P: opens the direct message (POST …/direct, F4)
```

**Message search: the URL is the source** (Steps 2.1, 2.2, 3.1–3.3).

```mermaid
flowchart LR
    F["Form (draft)"] -->|"Enter: takeQueryWords() → filters"| U["/search?q=…&from=…&after=…"]
    B["Back · reload · link"] --> U
    U -->|"parseSearch()"| S["SearchState"]
    S -->|"days → instants, time zone"| K["query = cache key"]
    K --> R["results: pages, <mark>"]
    S --> F
    R -->|"link ?seq=n"| T["conversation page (F4 jump)"]
```

**The search gate** (Step 1.1).

```mermaid
stateDiagram-v2
    [*] --> open
    open --> closed: 429, Retry-After n
    closed --> closed: typing goes on, nothing is sent
    closed --> open: n seconds later, the newest search goes out
    closed --> open: sign-out (clear)
```

**Lost access** (Step 3.1). An organization needs nothing new: every search key starts with `['org', orgId]`. For one
conversation:

```mermaid
sequenceDiagram
    participant W as WebSocket or a 404
    participant X as conversation-exit
    participant C as Query cache
    participant P as Search page
    W->>X: conversation.left
    X->>C: remove detail, timeline, members (F4, F6)
    X->>C: drop the hits of this conversation, "no page yet" for a search without an answer
    C-->>P: the hits disappear at once
    X->>C: invalidate: a search on screen asks again, and an old answer on its way is aborted
    X->>P: notice "You were removed from …"; the page stays open
```

### 4.3 Cache keys read and written

| Key | staleTime | Written by | Read by |
| --- | --- | --- | --- |
| `['org', o, 'search', 'members', q]` | 30 s (TRD 7.4) | `memberSearchQuery` | sidebar, "From", group picker |
| `['org', o, 'search', 'messages', query]` | 30 s (TRD 7.4 says 0: Q10) | `messageSearchQuery`; `forgetConversationHits` | the results |
| `['org', o, 'people']` | — | both searches merge names into it | every name |
| `['org', o, 'conversations']`, `['org', o, 'conversation', id]` | as before | `conversationQuery`, when a hit's conversation is not in the sidebar (Q5) | the place of a hit, the "In" filter |

`q` in the second key is the whole request: text, IDs, instants, sort. No new mutation key and no new storage key.

### 4.4 UI and copy

- **Sidebar**, under the organization name: "Find people", a text box with a popup. Each row shows the label (TRD 8.11),
  then `@username` when the label is a nickname (as in the member list), then the email when the API sent it.
- **Navigation:** "Search messages" is the first entry above Members.
- **Search page:** "Words to find" with a hint about quotes and query words; "From", "In", "On or after", "Before";
  Search and Clear. Below: "20 messages shown.", "Sort by" (Best match, Newest first; only when there are words), the
  rows, "Show more". Under 640 px the filters wait behind a button that says how many are set.
- **A row:** "**Sara** in Release team · December 10, 2026 at 11:37 AM", then the snippet. The whole row is a link.

| State | Text |
| --- | --- |
| no search yet | "Enter a word or set a filter. Then select Search." |
| loading, also with old results on screen | "Searching…" |
| nothing found | "No messages found. Try fewer words or fewer filters." |
| a page without hits, but more pages follow | "Nothing on this page. Select “Show more”." |
| after a 429 | "Too many searches in a short time. Lalo searches again when the wait is over." and "12 s" |
| 503 after three retries | "Search is not available right now. Try again later." with "Try again" |
| no word and no filter | "Enter a word or set a filter." |
| more than 200 characters | "Use at most 200 characters." |
| dates in the wrong order | "Choose a day after the “On or after” day." |

### 4.5 Performance and bundle

- One request per pause, not per key; superseded requests are aborted.
- A result row is a `memo` component and gets the cached object, so "Show more" renders only new rows.
- The seconds of the wait re-render only the components that show them.
- Bundle (gzip): a new lazy chunk of 4.6 KiB for the page; members grows from 4.9 to 6.4 KiB; the entry chunk from 159.0
  to 158.5 KiB (limit 170); all JavaScript from 406.5 to 414.8 KiB (limit 450). F9 has about 35 KiB left.

### 4.6 TRD edits after your answers (Step 0.1)

With the recommended options, frontend TRD **0.9.0** changes: 1.3 (16 done, 17 in progress, F8 status); 6.1 (`search/`,
`shared/api` and `shared/lib` additions); 6.2 (the import row of 4.1); 7.3 (both searches pass one gate; Q9); 7.4
(message search `staleTime` 30 s; Q10; placeholders); 7.8.6 (events do not change search results; Q11); 7.9
(conversation exit forgets hits); 7.11 (days → instants in the profile time zone; Q3); 8.1 (the parameters of
`/o/:orgId/search`; the people search in the sidebar; Q6); 8.2 (filters under 640 px); 8.4 (snippets: `<mark>` without
padding); 8.8 (focus of an empty search page; the combobox); 10.6 (a row for snippets); 11 (BC-05: parts `{text,
match}`, and the new BC-16 for the rest of the search contract, both "in backend TRD 0.3.31, not synced yet"); 12.2
(FQ-09). `AGENTS.md`: the import chain, "Snippets only through `<Snippet>`", and the provisional contract file. The
guide: F8 decisions and the agent prompt link.

### 4.7 The search contract (backend milestone 17)

This is what the code of section 6 expects. I took it from backend TRD 0.3.31 §9.2 and from Steps 2.2 and 3.4 of
`m17_prs.md`. It matches the `api/openapi.json` in the working tree of `m17/agent` (23 December, 13:17 UTC). That branch
is not merged, so it can still change. The schema names are theirs too (`MessageSearchResponse`, `MessageHitResponse`,
`TextPartResponse`, …).

```json
GET /v1/orgs/{orgId}/search/messages?q="release plan"&from=<userId>&after=2026-10-31T20:30:00Z&sort=relevance&limit=20
{
  "items": [
    {
      "messageId": "0193b000-…",
      "conversationId": "0193a2c4-…",
      "seq": 71,
      "senderId": "0193a2c6-…",
      "createdAt": "2026-12-10T08:07:00Z",
      "editedAt": null,
      "snippet": [
        { "text": "Let's review the ", "match": false },
        { "text": "release plan", "match": true },
        { "text": ".", "match": false }
      ]
    }
  ],
  "nextCursor": null,
  "people": [{ "userId": "0193a2c6-…", "username": "ines", "nickname": null, "status": "ACTIVE" }]
}

GET /v1/orgs/{orgId}/search/members?q=mar&limit=10
{
  "items": [
    { "userId": "…", "username": "maria.k", "nickname": "Maria", "email": "only for Owners and Admins", "highlights": { … } }
  ],
  "nextCursor": null
}
```

How the app uses it:

- **Parts are shown in order, each as text.** Whether a phrase arrives as one matching part or as two with a space
  between them makes no difference to the app.
- **`highlights` of a member hit are not used** ([Q14](#q14--small-defaults-suggestion-answer-ok-or-change-a-line), line
  12).
- **A result opens with the jump of F4** (`?seq=71`), which loads the messages on both sides. The backend's hint "open
  it with `afterSeq = seq − 1`" is for clients without such a jump.
- **`people`** goes into the people entry, so a sender has a name even when the app has never met them.
- **Names in the app come from the newest answer** (D3), so a renamed person can show the new name beside a hit that the
  index found by the old one. That is fine.

**The backend's search is good for this page as planned.** Two remarks for milestone 17:

- **A small gap:** `SearchPersonResponse.username` is a plain `string` in that `openapi.json`, but a sender who left has
  null names (`PersonResponse` of the history says `string | null`). The app handles null; the contract should say it.
- **Optional:** names of conversations in the page ([Q5](#q5--the-name-of-the-conversation-of-a-result-suggestion)).

### 4.8 Security and privacy

- **No HTML from the server, no new HTML sink.** Snippets are React text nodes (K5). The XSS corpus of the timeline now
  lives in one file and runs against both places.
- **Search text is user content.** It is in the address bar and the browser history (TRD 8.1 decided `?q=`). It is never
  logged; error reports carry route templates only (TRD 10.8). `Referrer-Policy: no-referrer` keeps it out of other
  sites. When a session ends on this page, the existing re-sign-in record keeps the address, with the text, for at most
  10 minutes (TRD 7.2.5, 10.7).
- **Lost access** removes hits from the cache, from answers that are on their way, and from placeholders (Step 3.1).
- **Emails** show only when the API sent them; the app never asks for them and never keeps them in the people entry.
- **No new dependency, origin or storage key.**

---

## 5. PR order

Each PR is one branch (`mf8/pr<NN>`), ends with `npm run verify` green and a report in section 9. PR 01 and PR 03 are
larger than 400 lines because of tests; split them at the step borders if you like.

| PR | Title | Main files | Est. lines (tests) | Depends on |
| --- | --- | --- | --- | --- |
| 00 | Answers, provisional contract, strings | docs; `search-paths.ts`, `en.json` | 195 + docs (15) | — |
| 01 | People search | `search-gate.ts`, `MemberCombobox.tsx`, `FindPeople.tsx`, `PeoplePicker.tsx`, `fake-search.ts` | 1,155 (605) | 00 |
| 02 | Message search without a screen | `search-state.ts`, `calendar-date.ts`, `query-words.ts`, `Snippet.tsx` | 480 (230) | 00 |
| 03 | The search page | `queries.ts`, `message-hits.ts`, `SearchForm.tsx`, `SearchResults.tsx`, `SearchPage.tsx` | 1,180 (425) | 01, 02 |
| 04 | End-to-end specs for messages | `e2e/search/{messages,limits}.spec.ts` | 385 (385) | 03 |
| 05 | Integration, the real contract, milestone close | `e2e-integration/search.spec.ts`, README, docs | 75 + docs (65) | 04, backend 17 for Step 5.2 |

### 5.1 Work packages for one agent

An agent that implements the whole milestone loads less context when it groups work by the files it touches. The agent
prompt [`prompts/milestone_f8.md`](prompts/milestone_f8.md) runs **unattended** in these four work packages on the
branch `mf8/agent`, one commit each; it decides where the documents do not fit and logs each decision with its effects
([section 9](#9-reports)). Every plan step belongs to exactly one package.

| WP | Title | Plan steps | Ends with |
| --- | --- | --- | --- |
| 1 | Foundations and people search | 0.1, 0.2, 0.3, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6 | `npm run verify` |
| 2 | Message search: logic and cache | 2.1, 2.2, 2.3, 3.1 | `npm run verify` |
| 3 | The search page and its specs | 3.2, 3.3, 3.4, 4.1, 4.2 | `npm run verify` |
| 4 | Integration, contract check and close | 5.1, 5.2, 5.3 | `npm run verify`, `npm run test:integration` |

---

## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR (or work package, 5.1) ends with `npm run verify` green and a
report in section 9. The code implements the **recommended option** of every question in section 8; a step names the
question where an answer shapes the code.

**How the code is shown.** A new file is one code block whose first line is a comment with its path (that line is not
part of the file). A changed file is a `diff` block that `git apply` accepts; the diffs build on each other in step
order, starting from `main` (`a81ca36`). After the last step the files are exactly the checked ones.

**Where to try things.** The backend on `main` has no search yet, so most checks use the fake backend of the tests, as
[section 2.4](#24-data-for-local-checks) shows (`--debug`, then the page is yours). It exists from Step 1.6 on.

### PR 00 — Answers, provisional contract, strings (`mf8/pr00`)

#### Step 0.1 — Record your answers in the TRD

**Why.** The TRD wins over the plan (AGENTS.md). Your answers decide a contract and change a cache rule; written down
before the code, they keep the TRD, the plan and the code in step.

**Concepts.** None new.

**Files.** `docs/TRD.md` (version **0.9.0** and date), `docs/TRD-changelog.md` (a 0.9.0 entry with the effect on
existing code), `AGENTS.md`, `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` (FQ-09 in "Open questions to
settle"), this plan (an **Applied** line under each answer).

**Key code.** No code. Checklist:

- Section 4.6 lists the TRD sections for the recommended options. For another option, change the step named in the
  question's **Effect** line first, then write the TRD.
- TRD 11 gets **BC-16** ("the message and member search contract of backend TRD 0.3.31 §9.2", needed by F8), and BC-05
  names the format of Q1.
- If your answer to Q1 or Q2 differs from the backend's default, the backend changes first: write your answer into
  `../lalo-backend/docs/m17_prs.md` and tell its agent, then change section 4.7 here.
- `AGENTS.md`: "`search → conversations → members → organizations`; only app imports search"; "Show a search snippet
  only with `<Snippet>`"; "`src/shared/api/search-paths.ts` is a provisional contract: add no second one without an open
  question".

**Tests.** None (documents).

**How to check it yourself.** `git diff -- docs AGENTS.md` shows only the answers. Search the TRD for "F8 Q": every hit
names a question whose answer is recorded here.

**Common mistakes.** Writing the TRD to match the code later. Committing `docs/plans/prompts/` (git ignores it on
purpose).

**Review checklist.** Version, date and changelog entry; TRD 7.4 and 7.9 say what Steps 1.1 and 3.1 do; every
**Applied** line names real sections.

#### Step 0.2 — A provisional contract that removes itself

**Why.** The typed client refuses a path that is not in the contract, and `contracts/` and the generated file are not
ours to edit. We still want the compiler to check every search call today, and to tell us on the day our copy can go.

**Concepts.** K9. The generated file is one big TypeScript `interface` that maps a path to its parameters and answers.
`SearchPaths` has the same form, so `paths & SearchPaths` (an *intersection type*: both at once) is a complete list for
the client. The models in `models.ts` are built **from** the provisional types, so they stop compiling together with
them.

**Files.** `src/shared/api/search-paths.ts` and its test (new); `client.ts`, `models.ts`, `problem.ts`, `query-keys.ts`.

**Key code.** The names are those of the backend's plan, so the swap in Step 5.2 is small. If milestone 17 is merged
before you start, you can do Step 5.2 right after this one.

```diff
diff --git a/src/shared/api/client.ts b/src/shared/api/client.ts
--- a/src/shared/api/client.ts
+++ b/src/shared/api/client.ts
@@ -1,6 +1,7 @@
 import type { CursorPage } from './models';
 import createClient, { type Client, type Middleware } from 'openapi-fetch';
 import type { paths } from './generated/lalo-api';
+import type { SearchPaths } from './search-paths';
 import { apiErrorFromResponse, networkError } from './problem';
 
 /**
@@ -12,7 +13,8 @@ import { apiErrorFromResponse, networkError } from './problem';
  * F1 includes the auth middleware with the single-flight refresh and the one retry
  * after a 401 (TRD 7.2). Do not add a second client: every request goes through this one.
  */
-export type LaloApiClient = Client<paths>;
+type ApiPaths = paths & SearchPaths; // F8: SearchPaths goes when the contract has the search endpoints
+export type LaloApiClient = Client<ApiPaths>;
 
 export interface AccessTokenSource {
   /** A valid access token (refreshed first if needed), or null when signed out. */
@@ -39,7 +41,7 @@ export function createApiClient(options: ApiClientOptions): LaloApiClient {
     options.fetch ?? ((request: Request, init?: RequestInit) => globalThis.fetch(request, init));
   // "/" in the runtime config means "same origin as the app" (TRD 10.2).
   const baseUrl = new URL(options.baseUrl, globalThis.location.href).href.replace(/\/$/, '');
-  const client = createClient<paths>({
+  const client = createClient<ApiPaths>({
     baseUrl,
     fetch: (request: Request) =>
       fetchImpl(request, {
```

```diff
diff --git a/src/shared/api/models.ts b/src/shared/api/models.ts
--- a/src/shared/api/models.ts
+++ b/src/shared/api/models.ts
@@ -1,4 +1,10 @@
 import type { components } from './generated/lalo-api';
+import type {
+  MemberHitResponse,
+  MessageHitResponse,
+  SearchPersonResponse,
+  TextPartResponse,
+} from './search-paths';
 
 /**
  * Domain types for API responses (TRD section 7.3).
@@ -70,3 +76,17 @@ export interface InviteResult {
   readonly role: InviteRole;
   readonly items: readonly InvitationResultItem[];
 }
+
+/**
+ * F8: search (provisional, search-paths.ts). Built from that file on purpose: when it goes, these lines stop compiling
+ * until they name the schemas of the real contract, and every field with another name then shows up.
+ */
+export type TextPart = Readonly<Strict<TextPartResponse>>;
+/** `email` is omitted for callers without MEMBER_DETAILS_READ (backend TRD 9.2). `highlights` is not used (F8 Q14). */
+export type MemberHit = Readonly<Strict<Omit<MemberHitResponse, 'highlights'>, 'email'>>;
+export type MessageHit = Readonly<Strict<Omit<MessageHitResponse, 'snippet'>>> & {
+  readonly snippet: readonly TextPart[];
+};
+export interface MessageSearchPage extends CursorPage<MessageHit> {
+  readonly people: readonly Strict<SearchPersonResponse>[];
+}
```

```diff
diff --git a/src/shared/api/problem.ts b/src/shared/api/problem.ts
--- a/src/shared/api/problem.ts
+++ b/src/shared/api/problem.ts
@@ -69,6 +69,8 @@ export const ErrorCodes = {
   REMOVED_BY_CREATOR: 'REMOVED_BY_CREATOR',
   GROUP_FULL: 'GROUP_FULL',
   IDEMPOTENCY_KEY_IN_USE: 'IDEMPOTENCY_KEY_IN_USE',
+  /** F8: the search engine is down (503, backend TRD 9.5). Reads retry it (TRD 7.3). */
+  SEARCH_UNAVAILABLE: 'SEARCH_UNAVAILABLE',
   INTERNAL_ERROR: 'INTERNAL_ERROR',
 } as const;
 
```

```diff
diff --git a/src/shared/api/query-keys.ts b/src/shared/api/query-keys.ts
--- a/src/shared/api/query-keys.ts
+++ b/src/shared/api/query-keys.ts
@@ -25,6 +25,9 @@ export const queryKeys = {
   timeline: (orgId: string, id: string) => ['org', orgId, 'conversation', id, 'timeline'] as const,
   groupMembers: (orgId: string, id: string) =>
     ['org', orgId, 'conversation', id, 'members'] as const,
+  /** F8: every member search and every message search of an organization. */
+  memberSearchAll: (orgId: string) => ['org', orgId, 'search', 'members'] as const,
+  messageSearchAll: (orgId: string) => ['org', orgId, 'search', 'messages'] as const,
   memberSearch: (orgId: string, q: string) => ['org', orgId, 'search', 'members', q] as const,
   messageSearch: (orgId: string, params: Params) =>
     ['org', orgId, 'search', 'messages', params] as const,
```

```ts
// src/shared/api/search-paths.ts
/**
 * PROVISIONAL CONTRACT. The two search endpoints are not in contracts/openapi.json yet: backend milestone 17 builds
 * them. This file copies their shape from backend TRD 9.2 and 11.3 (0.3.31) and docs/m17_prs.md (Steps 2.2 and 3.4), with
 * the same schema names, in the form that openapi-typescript generates. So the typed client checks every call today.
 *
 * When `npm run contracts:sync && npm run api:generate` brings the real paths, search-paths.test.ts stops compiling.
 * Then follow Step 5.2 of docs/plans/f8_prs.md: delete this file, and the compiler shows every parameter and field
 * that differs. It cannot see a different meaning (is `before` exclusive?): the integration test does.
 */
export interface SearchPaths {
  '/v1/orgs/{orgId}/search/members': {
    parameters: Record<'query' | 'header' | 'path' | 'cookie', never>;
    get: {
      parameters: {
        path: { orgId: string };
        query: {
          q: string; // 1 to 100 code points
          cursor?: string;
          limit?: number;
        };
      };
      responses: {
        200: {
          headers: Record<string, unknown>;
          content: { 'application/json': MemberSearchResponse };
        };
      };
    };
  };
  '/v1/orgs/{orgId}/search/messages': {
    parameters: Record<'query' | 'header' | 'path' | 'cookie', never>;
    get: {
      parameters: {
        path: { orgId: string };
        query: {
          q?: string; // up to 200 code points; may be absent when another filter is set
          from?: string; // user ID of the sender
          with?: string; // user ID of the DM partner
          conversationId?: string;
          after?: string; // RFC 3339 instant, inclusive
          before?: string; // RFC 3339 instant, exclusive
          sort?: 'relevance' | 'date'; // default relevance; without q always date
          cursor?: string;
          limit?: number;
        };
      };
      responses: {
        200: {
          headers: Record<string, unknown>;
          content: { 'application/json': MessageSearchResponse };
        };
      };
    };
  };
}

/** One run of text; `match` = it holds a search word. Plain text, never HTML (BC-05). */
export interface TextPartResponse {
  text?: string;
  match?: boolean;
}
export interface MemberSearchResponse {
  items?: MemberHitResponse[];
  nextCursor?: string | null;
}
export interface MemberHitResponse {
  userId?: string;
  username?: string;
  nickname?: string | null;
  email?: string; // only for callers with MEMBER_DETAILS_READ (ORG-07)
  highlights?: {
    username?: TextPartResponse[];
    nickname?: TextPartResponse[];
    email?: TextPartResponse[];
  };
}
export interface MessageSearchResponse {
  /** Can hold fewer items than `limit`, even none, while `nextCursor` is not null. */
  items?: MessageHitResponse[];
  nextCursor?: string | null;
  people?: SearchPersonResponse[]; // the senders of this page
}
/** As in a history page: REMOVED with null names for a person who left (ORG-19). */
export interface SearchPersonResponse {
  userId?: string;
  username?: string | null;
  nickname?: string | null;
  status?: string;
}
export interface MessageHitResponse {
  messageId?: string;
  conversationId?: string;
  seq?: number;
  senderId?: string;
  createdAt?: string;
  editedAt?: string | null;
  snippet?: TextPartResponse[]; // about 120 characters of the stored text (Markdown source)
}
```

```ts
// src/shared/api/search-paths.test.ts
import { expect, it } from 'vitest';
import type { paths } from './generated/lalo-api';
import type { SearchPaths } from './search-paths';

/**
 * A compile-time alarm. While the committed contract has no search paths, this type is `true`. After a contract sync
 * that brings them, `npm run typecheck` fails on the next line: follow Step 5.2 of docs/plans/f8_prs.md.
 */
type StillProvisional = [Extract<keyof SearchPaths, keyof paths>] extends [never] ? true : false;
const stillProvisional: StillProvisional = true;

it('F8: the search contract is provisional until the synced contract has the paths', () => {
  expect(stillProvisional).toBe(true);
});
```

**Tests.** `F8: the search contract is provisional…`: at runtime it checks almost nothing; its value is that it does not
compile once the contract has the paths.

**How to check it yourself.** Run `npm run typecheck`. Then change `'/v1/orgs/{orgId}/search/members'` in
`search-paths.ts` to `'/v1/orgs/{orgId}/members'` (a path the contract has) and run it again: the test file fails with
"Type 'true' is not assignable to type 'false'". That is the alarm. Change it back.

**Common mistakes.** Editing `contracts/openapi.json` by hand: the next sync removes your change without a word. Writing
the models by hand beside the types: then a renamed field in the real contract would compile and show nothing on the
screen.

**Review checklist.** Nothing under `contracts/` or `generated/` changed; every field of section 4.7 is there, and no
other.

#### Step 0.3 — The English strings

**Why.** All strings of the milestone in one place make the copy easy to review, and typed keys (TRD 8.10) make every
later step fail to compile when a key is wrong.

**Concepts.** None new. `filters_zero`, `_one` and `_other` are i18next's plural forms; `_zero` is used when the count
is 0.

**Files.** `src/shared/i18n/locales/en.json`.

**Key code.**

```diff
diff --git a/src/shared/i18n/locales/en.json b/src/shared/i18n/locales/en.json
--- a/src/shared/i18n/locales/en.json
+++ b/src/shared/i18n/locales/en.json
@@ -75,7 +75,8 @@
     "settings": "Organization settings",
     "profile": "Your profile",
     "members": "Members",
-    "invitations": "Invitations"
+    "invitations": "Invitations",
+    "search": "Search messages"
   },
   "timeline": {
     "edited": "edited",
@@ -178,6 +179,7 @@
     "IDEMPOTENCY_KEY_REUSED": "Something went wrong. Try again.",
     "CANNOT_REMOVE_SELF": "Use Leave to remove yourself.",
     "IDEMPOTENCY_KEY_IN_USE": "Your request is still running. Wait a moment.",
+    "SEARCH_UNAVAILABLE": "Search is not available right now. Try again later.",
     "PAYLOAD_TOO_LARGE": "This is too large. Use less text.",
     "RATE_LIMITED": "Too many requests. Wait and try again.",
     "INTERNAL_ERROR": "Something went wrong on our side. Try again later.",
@@ -237,6 +239,15 @@
       "SLUG_TAKEN": "This short name is already in use. Try another one."
     },
     "description": { "SIZE": "Use at most 500 characters." },
+    "q": {
+      "NOT_BLANK": "Enter a word or set a filter.",
+      "SIZE": "Use at most 200 characters."
+    },
+    "after": { "INVALID_FORMAT": "Enter a date, for example 2026-11-01." },
+    "before": {
+      "INVALID_FORMAT": "Enter a date, for example 2026-12-01.",
+      "ORDER": "Choose a day after the “On or after” day."
+    },
     "timeZone": { "INVALID_FORMAT": "Choose a time zone from the list." },
     "username": {
       "SIZE": "Use 3 to 32 characters.",
@@ -377,7 +388,16 @@
     "removed": "<name>{{name}}</name> was removed.",
     "alreadyGone": "<name>{{name}}</name> is no longer a member.",
     "message": "Message",
-    "messageTo": "Send a message to {{name}}"
+    "messageTo": "Send a message to {{name}}",
+    "find": {
+      "label": "Find people",
+      "hint": "Type a name, a username or an email address.",
+      "results": "People",
+      "searching": "Searching…",
+      "none": "Nobody matches.",
+      "found_one": "1 person found.",
+      "found_other": "{{count}} people found."
+    }
   },
   "leave": {
     "title": "Leave this organization",
@@ -521,5 +541,38 @@
     "unavailable": "Live updates are not available right now. Lalo checks for new messages every 30 seconds.",
     "retryIn": "Next try in {{seconds}} s",
     "tryNow": "Try now"
+  },
+  "search": {
+    "title": "Search messages",
+    "text": "Words to find",
+    "textHint": "Use quotes for an exact phrase, for example \"release plan\". You can also type from:@username, after:2026-11-01 or before:2026-12-01.",
+    "filters_zero": "Filters",
+    "filters_one": "Filters (1 set)",
+    "filters_other": "Filters ({{count}} set)",
+    "from": "From",
+    "removeFrom": "Remove {{name}}",
+    "place": "In",
+    "anywhere": "All conversations",
+    "groupPlace": "Group: {{name}}",
+    "directPlace": "Direct messages: {{name}}",
+    "after": "On or after",
+    "before": "Before",
+    "submit": "Search",
+    "clear": "Clear",
+    "start": "Enter a word or set a filter. Then select Search.",
+    "searching": "Searching…",
+    "empty": "No messages found. Try fewer words or fewer filters.",
+    "results": "Results",
+    "shown_zero": "Nothing on this page. Select “Show more”.",
+    "shown_one": "1 message shown.",
+    "shown_other": "{{count}} messages shown.",
+    "showMore": "Show more",
+    "loadingMore": "Loading…",
+    "sort": "Sort by",
+    "sortBy": { "relevance": "Best match", "date": "Newest first" },
+    "inGroup": "in <name>{{name}}</name>",
+    "inDirect": "in direct messages with <name>{{name}}</name>",
+    "paused": "Too many searches in a short time. Lalo searches again when the wait is over.",
+    "pausedFor": "{{seconds}} s"
   }
 }
```

**Tests.** `locales.test.ts` (F0) checks that no text is empty and every `{{variable}}` has a good name.

**How to check it yourself.** `npx vitest run src/shared/i18n`. Read the texts once as a non-native speaker would
(NFR-15).

**Common mistakes.** Building "in Release team" from two strings: the group name needs its own direction, so the
template has a `<name>` tag that becomes `<bdi>`.

**Review checklist.** Simple English; user content sits inside `<name>` in every template that `<Trans>` renders.

### PR 01 — People search (`mf8/pr01`)

#### Step 1.1 — The debounce and the search gate

**Why.** Two small tools come first, because both searches use them: "wait until the person stops typing" and "respect
the limit of the server for both searches together".

**Concepts.** K1, K2, K6.

**Files.** `src/shared/ui/use-debounced-value.ts`, `src/shared/api/search-gate.ts`, `src/shared/api/use-search-pause.ts`
(new, with tests); `src/shared/api/index.ts`, `src/shared/ui/index.ts`, `src/main.tsx`.

**Key code.** `throughSearchGate()` does three things: wait at the gate, run the request, close the gate on a `429`. It
throws the error on, because the retry itself is TanStack's job (`shouldRetryQuery`, TRD 7.3).

```diff
diff --git a/src/main.tsx b/src/main.tsx
--- a/src/main.tsx
+++ b/src/main.tsx
@@ -4,7 +4,7 @@ import '@/app/boot/invite-fragment-guard';
 import { initialOidcCallback } from '@/app/boot/oidc-callback-guard';
 import '@/styles/app.css';
 import { forgetLastOrg } from '@/features/organizations';
-import { createApiClient, ErrorCodes, isApiError } from '@/shared/api';
+import { createApiClient, ErrorCodes, isApiError, searchGate } from '@/shared/api';
 import { createBrowserAuthSession } from '@/features/auth';
 import { StrictMode } from 'react';
 import { createRoot } from 'react-dom/client';
@@ -127,6 +127,7 @@ async function start(): Promise<void> {
     queryClient.clear();
     notifications.clear();
     drafts.clear(); // F7: the re-sign-in draft was read before this (TRD 7.2.5)
+    searchGate.clear(); // F8: the next person has their own search limit
   });
   auth.start(); // storage watch, wake events; refreshes at once if the stored token is due
 
```

```ts
// src/shared/api/search-gate.ts
import { ErrorCodes, isApiError } from './problem';

/**
 * One gate for both searches (TRD 7.3, F8 Q9, K6). The server counts member and message searches of a person in one
 * bucket: 30 a minute (backend TRD 9.6). After a 429 the gate closes until `Retry-After` is over. Typing goes on, but
 * no search leaves the browser meanwhile; then the newest one goes out by itself. Plain TypeScript outside React,
 * like notifications.ts.
 */
export interface SearchGate {
  /** Resolves when a search may go out; rejects when `signal` aborts first (the person typed on). */
  readonly ready: (signal: AbortSignal) => Promise<void>;
  readonly close: (forMs: number) => void;
  /** Whole seconds until the gate opens; 0 = open. Changes once per second, so React can read it. */
  readonly secondsLeft: () => number;
  readonly subscribe: (listener: () => void) => () => void;
  /** Sign-out: another person has another bucket. */
  readonly clear: () => void;
}

export function createSearchGate(): SearchGate {
  let opensAt = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  const listeners = new Set<() => void>();
  const secondsLeft = () => Math.max(0, Math.ceil((opensAt - Date.now()) / 1_000));

  function tick() {
    if (secondsLeft() === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    for (const listener of [...listeners]) listener();
  }
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }
  return {
    secondsLeft,
    subscribe,
    close(forMs) {
      opensAt = Math.max(opensAt, Date.now() + forMs);
      timer ??= setInterval(tick, 1_000);
      tick();
    },
    clear() {
      opensAt = 0;
      tick();
    },
    ready(signal) {
      if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
      if (secondsLeft() === 0) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const stop = subscribe(() => {
          if (secondsLeft() > 0) return;
          done();
          resolve();
        });
        const onAbort = () => {
          done();
          reject(new DOMException('Aborted', 'AbortError'));
        };
        function done() {
          stop();
          signal.removeEventListener('abort', onAbort);
        }
        signal.addEventListener('abort', onAbort);
      });
    },
  };
}

/** The app's gate. Tests create their own with createSearchGate(). */
export const searchGate = createSearchGate();

/** The server always sends Retry-After with a 429 (backend TRD 9.6). Without one: the length of its interval. */
const DEFAULT_WAIT_MS = 60_000;

/**
 * Run one search request through the gate. A 429 closes the gate and is thrown on: TanStack Query then repeats the
 * query after Retry-After (shouldRetryQuery, queryRetryDelay), as TRD 7.3 says for reads.
 */
export async function throughSearchGate<T>(
  signal: AbortSignal,
  request: () => Promise<T>,
  gate: SearchGate = searchGate,
): Promise<T> {
  await gate.ready(signal);
  try {
    return await request();
  } catch (error) {
    if (isApiError(error) && error.is(ErrorCodes.RATE_LIMITED))
      gate.close(error.retryAfterMs ?? DEFAULT_WAIT_MS);
    throw error;
  }
}
```

```ts
// src/shared/api/use-search-pause.ts
import { useSyncExternalStore } from 'react';
import { searchGate } from './search-gate';

/** Seconds until searches go out again after a 429, or 0. The component renders once per second only while it waits. */
export function useSearchPause(): number {
  return useSyncExternalStore(searchGate.subscribe, searchGate.secondsLeft);
}
```

```ts
// src/shared/ui/use-debounced-value.ts
import { useEffect, useState } from 'react';

/**
 * `value`, but only after it stayed the same for `delayMs` (K1). Each change starts the wait again, because React runs
 * the cleanup of the old effect before the new one.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return settled;
}
```

```diff
diff --git a/src/shared/api/index.ts b/src/shared/api/index.ts
--- a/src/shared/api/index.ts
+++ b/src/shared/api/index.ts
@@ -17,6 +17,8 @@ export {
 } from './retry-policy';
 export { ApiClientProvider, useApiClient } from './ApiClientContext';
 export { unwrapModel, unwrapPage } from './client';
+export { searchGate, throughSearchGate } from './search-gate'; // F8
+export { useSearchPause } from './use-search-pause';
 export {
   queryKeys,
   mutationKeys,
```

```diff
diff --git a/src/shared/ui/index.ts b/src/shared/ui/index.ts
--- a/src/shared/ui/index.ts
+++ b/src/shared/ui/index.ts
@@ -15,5 +15,6 @@ export { ConfirmDialog } from './ConfirmDialog';
 export * from './RenderProbe';
 export * from './use-page-attention';
 export { useCoarsePointer } from './use-coarse-pointer';
+export { useDebouncedValue } from './use-debounced-value';
 
 export { renderProbe } from './render-counter';
```

```ts
// src/shared/api/search-gate.test.ts
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from './problem';
import { createSearchGate, throughSearchGate } from './search-gate';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
const signal = () => new AbortController().signal;
const tooMany = (retryAfterMs: number | null) =>
  new ApiError({ status: 429, code: 'RATE_LIMITED', title: 'x', retryAfterMs });

it('TRD 7.3: a 429 closes the gate for Retry-After; the next search waits, then goes out once', async () => {
  const gate = createSearchGate();
  await expect(
    throughSearchGate(signal(), () => Promise.reject(tooMany(12_000)), gate),
  ).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  expect(gate.secondsLeft()).toBe(12);

  const request = vi.fn(() => Promise.resolve('hits'));
  const waiting = throughSearchGate(signal(), request, gate);
  await vi.advanceTimersByTimeAsync(11_000);
  expect(request).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  await expect(waiting).resolves.toBe('hits');
  expect(request).toHaveBeenCalledOnce();
  expect(gate.secondsLeft()).toBe(0);
});

it('SRC-01: a search that is replaced while the gate is closed never goes out', async () => {
  const gate = createSearchGate();
  gate.close(5_000);
  const typedOn = new AbortController();
  const request = vi.fn(() => Promise.resolve('hits'));
  const waiting = throughSearchGate(typedOn.signal, request, gate);
  typedOn.abort();
  await expect(waiting).rejects.toMatchObject({ name: 'AbortError' });
  await vi.advanceTimersByTimeAsync(10_000);
  expect(request).not.toHaveBeenCalled();
});

it('TRD 7.3: only a 429 closes the gate; without Retry-After it waits a minute', async () => {
  const gate = createSearchGate();
  const broken = new ApiError({ status: 503, code: 'SEARCH_UNAVAILABLE', title: 'x' });
  await expect(throughSearchGate(signal(), () => Promise.reject(broken), gate)).rejects.toBe(
    broken,
  );
  expect(gate.secondsLeft()).toBe(0);
  await expect(
    throughSearchGate(signal(), () => Promise.reject(tooMany(null)), gate),
  ).rejects.toMatchObject({ status: 429 });
  expect(gate.secondsLeft()).toBe(60);
});

it('TRD 7.2.5: sign-out opens the gate and stops its clock', () => {
  const gate = createSearchGate();
  const listener = vi.fn();
  gate.subscribe(listener);
  gate.close(30_000);
  expect(vi.getTimerCount()).toBe(1);
  gate.clear();
  expect(gate.secondsLeft()).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
  expect(listener).toHaveBeenCalledTimes(2);
});
```

```ts
// src/shared/ui/use-debounced-value.test.ts
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useDebouncedValue } from './use-debounced-value';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

it('SRC-01: three quick changes give one settled value, 250 ms after the last one', () => {
  const seen: string[] = [];
  const { rerender } = renderHook(
    ({ value }) => {
      seen.push(useDebouncedValue(value, 250));
    },
    { initialProps: { value: '' } },
  );
  for (const value of ['m', 'ma', 'mar']) {
    rerender({ value });
    wait(200);
  }
  expect(seen.at(-1)).toBe('');
  wait(49);
  expect(seen.at(-1)).toBe('');
  wait(1);
  expect(seen.at(-1)).toBe('mar');
  expect(new Set(seen)).toEqual(new Set(['', 'mar'])); // never 'm' or 'ma'
});
```

**Tests.** `SRC-01: three quick changes give one settled value…`; `TRD 7.3: a 429 closes the gate for Retry-After…`;
`SRC-01: a search that is replaced while the gate is closed never goes out`; `TRD 7.3: only a 429 closes the gate…`;
`TRD 7.2.5: sign-out opens the gate…`. All use fake timers.

**How to check it yourself.** `npx vitest run src/shared/api/search-gate.test.ts
src/shared/ui/use-debounced-value.test.ts`. Then remove the `return () => { clearTimeout(timer); }` in the hook and run
it again: 'm' and 'ma' appear among the settled values. That is what the cleanup is for. Put it back.

**Common mistakes.** Keeping "seconds left" in React state: two components would count apart from each other. Forgetting
the `abort` listener: an old search would wait at the gate and go out after the newest one.

**Review checklist.** One `setInterval`, only while the gate is closed; `clear()` runs in the sign-out teardown.

#### Step 1.2 — The member search query and its hook

**Why.** The combobox, the "From" filter and the group picker need the same behavior: minimum length, debounce, abort,
old rows while refining. One hook gives it to all three.

**Concepts.** K1, K2, K4. The hook returns plain values, so a component does not know that TanStack Query is behind it.

**Files.** `src/features/members/{model/member-search.ts,api/member-search.ts,ui/use-member-search.ts}` (new);
`api/mutations.ts`.

**Key code.** Read `useMemberSearch()` line by line: `typed` is what the box says now, `settled` what it said 250 ms
ago, `q` what we ask for. An emptied box stops at once, without the delay.

```ts
// src/features/members/api/member-search.ts
import { queryOptions } from '@tanstack/react-query';
import {
  queryKeys,
  throughSearchGate,
  unwrapModel,
  writePeople,
  type LaloApiClient,
  type CursorPage,
  type MemberHit,
} from '@/shared/api';
import { MEMBER_HITS, personOfHit } from '../model/member-search';

/**
 * SRC-01: active members whose username, nickname or email starts with `q`, best match first; the server also accepts
 * small spelling errors in nicknames (SRC-08). `email` is there only for Owners and Admins (ORG-07). `signal` aborts the
 * request when nobody waits for this text any more (K2).
 */
export function memberSearchQuery(api: LaloApiClient, orgId: string, q: string) {
  return queryOptions({
    queryKey: queryKeys.memberSearch(orgId, q),
    queryFn: ({ signal, client }) =>
      throughSearchGate(signal, async () => {
        const { items } = await unwrapModel<CursorPage<MemberHit>>(
          api.GET('/v1/orgs/{orgId}/search/members', {
            params: { path: { orgId }, query: { q, limit: MEMBER_HITS } },
            signal,
          }),
        );
        signal.throwIfAborted();
        writePeople(client, orgId, items.map(personOfHit)); // D3: rows read the newest names from there
        return items;
      }),
    staleTime: 30_000, // TRD 7.4
  });
}
```

```diff
diff --git a/src/features/members/api/mutations.ts b/src/features/members/api/mutations.ts
--- a/src/features/members/api/mutations.ts
+++ b/src/features/members/api/mutations.ts
@@ -102,6 +102,7 @@ export function useRemoveMemberMutation(orgId: string) {
     markRemoved(queryClient, orgId, userId); // labels elsewhere become "Removed member" (TRD 8.11)
     // D2: 204 has no body and the row moves between filters → invalidate every filter.
     void queryClient.invalidateQueries({ queryKey: queryKeys.membersAll(orgId) });
+    void queryClient.invalidateQueries({ queryKey: queryKeys.memberSearchAll(orgId) }); // F8: search finds active members only
   };
   return useMutation({
     mutationKey: mutationKeys.removeMember(orgId),
```

```ts
// src/features/members/model/member-search.ts
import type { MemberHit, PersonName } from '@/shared/api';
import { codePoints, normalizeSingleLine } from '@/shared/lib/text';

/** Below this length every keystroke would match half of the organization and cost one of 30 searches (F8 Q8). */
export const MIN_SEARCH_LENGTH = 2;
/** The server refuses more (backend TRD 9.2). No name is longer. */
const MAX_SEARCH_LENGTH = 100;
/** One screen of a typeahead. More letters find a person faster than more rows. */
export const MEMBER_HITS = 10;

/**
 * The text to send as `q`, or null when it is too short to search. A leading "@" goes: people type "@ines", and the
 * index holds usernames without it (backend TRD 11.1).
 */
export function memberSearchText(raw: string): string | null {
  const text = normalizeSingleLine(raw).replace(/^@+/u, '');
  if (codePoints(text) < MIN_SEARCH_LENGTH) return null;
  return Array.from(text).slice(0, MAX_SEARCH_LENGTH).join(''); // code points, as the server counts
}

/** The person types on ("mar" → "mari") or deletes ("mari" → "mar"): the old rows still say something. */
export function refinesSearch(before: string, now: string): boolean {
  return now.startsWith(before) || before.startsWith(now);
}

/** A found person as the people entry stores names: never with the email. Search finds active members only (SRC-01). */
export function personOfHit({ userId, username, nickname }: MemberHit): PersonName {
  return { userId, username, nickname, status: 'ACTIVE' };
}
```

```ts
// src/features/members/ui/use-member-search.ts
import { useQuery } from '@tanstack/react-query';
import { useApiClient, type MemberHit } from '@/shared/api';
import { useDebouncedValue } from '@/shared/ui';
import { memberSearchQuery } from '../api/member-search';
import { memberSearchText, refinesSearch } from '../model/member-search';

export const SEARCH_DELAY_MS = 250;

export interface MemberSearch {
  /** The text is long enough: show this search instead of anything else. */
  readonly active: boolean;
  /** The people found, or the last ones while the next answer is on its way; undefined before the first answer. */
  readonly members: readonly MemberHit[] | undefined;
  /** The list does not belong to the typed text yet. */
  readonly pending: boolean;
  readonly error: Error | null;
  readonly retry: () => void;
}

/**
 * Member search while the person types (SRC-01): 250 ms after the last key one request goes out, and it is aborted
 * when the text changes again. While the person refines the same text, the old rows stay on screen until the new
 * answer is here (K4); for another text they would be wrong, so then the list starts empty.
 */
export function useMemberSearch(orgId: string, text: string): MemberSearch {
  const api = useApiClient();
  const typed = memberSearchText(text);
  const settled = useDebouncedValue(typed, SEARCH_DELAY_MS);
  const q = typed === null ? null : settled; // an emptied box stops at once, without the delay
  const search = useQuery({
    ...memberSearchQuery(api, orgId, q ?? ''),
    enabled: q !== null,
    placeholderData: (previous, previousQuery) =>
      previousQuery !== undefined && refinesSearch(previousQuery.queryKey[4], q ?? '')
        ? previous
        : undefined,
  });
  const active = typed !== null;
  return {
    active,
    members: active && q !== null ? search.data : undefined,
    pending: active && (typed !== settled || search.isPlaceholderData || search.isPending),
    error: active && typed === settled ? search.error : null,
    retry: () => {
      void search.refetch();
    },
  };
}
```

```ts
// src/features/members/model/member-search.test.ts
import { expect, it } from 'vitest';
import { memberSearchText, personOfHit, refinesSearch } from './member-search';

it.each([
  ['mar', 'mar'],
  ['  Mar ', 'Mar'],
  ['@maria.k', 'maria.k'],
  ['نس', 'نس'],
  ['m', null],
  ['@m', null],
  ['   ', null],
  ['', null],
  ['👍'.repeat(101), '👍'.repeat(100)], // code points, as the server counts
])('SRC-01: %j is searched as %j', (raw, expected) => {
  expect(memberSearchText(raw)).toBe(expected);
});

it('SRC-01: old rows stay only while the person refines the same text', () => {
  expect(refinesSearch('mar', 'mari')).toBe(true);
  expect(refinesSearch('mari', 'mar')).toBe(true);
  expect(refinesSearch('mar', 'sa')).toBe(false);
});

it('ORG-07: the email of a found person never goes into the people entry', () => {
  const hit = { userId: 'i', username: 'ines', nickname: null, email: 'ines@acme.test' };
  expect(personOfHit(hit)).toEqual({
    userId: 'i',
    username: 'ines',
    nickname: null,
    status: 'ACTIVE',
  });
});
```

**Tests.** `SRC-01: %j is searched as %j` (9 cases); `SRC-01: old rows stay only while the person refines the same
text`; `ORG-07: the email of a found person never goes into the people entry`. The hook itself is tested through the
combobox in Step 1.3.

**How to check it yourself.** `npx vitest run src/features/members/model/member-search.test.ts`.

**Common mistakes.** `queryFn: () => …` without `signal`: everything seems to work, but nothing is ever cancelled. Using
`keepPreviousData` here: after "mar" you type "sara" and still see Maria.

**Review checklist.** The email stays in the rows of the search and never goes into the people entry; `signal` goes to
`api.GET` **and** to the gate; after the `await`, `signal.throwIfAborted()` comes before any write into the cache;
removing a member also makes old searches stale.

#### Step 1.3 — A combobox for one person

**Why.** A box that offers people while you type must also work without a mouse and with a screen reader.

**Concepts.** The ARIA combobox pattern of F6 (H1): the focus never leaves the text box; `aria-activedescendant` tells
the screen reader which option is active. New here is a separate `role="status"` region: a listbox may contain only
options, so "2 people found" and "Searching…" live beside it. Docs: [Combobox pattern
(APG)](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).

**Files.** `src/features/members/ui/MemberCombobox.tsx` and its test (new); `src/features/members/index.ts`.

**Key code.** Enter without an active option does nothing on purpose: it must not open a direct message with the wrong
person.

```tsx
// src/features/members/ui/MemberCombobox.tsx
import {
  memo,
  useCallback,
  useId,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchPause, type MemberHit } from '@/shared/api';
import { Avatar, InlineError } from '@/shared/ui';
import { initialSource, memberLabel } from '../model/member-label';
import { personOfHit } from '../model/member-search';
import { MemberName } from './MemberName';
import { useMemberSearch } from './use-member-search';
import { usePerson } from './use-person';

export interface MemberComboboxProps {
  readonly orgId: string;
  readonly label: string;
  readonly hint?: string;
  /** Leave this person out, for example me when the choice opens a direct message. */
  readonly excludeId?: string;
  readonly onChoose: (userId: string) => void;
  readonly inputRef?: Ref<HTMLInputElement>;
  /** Colors only: the sidebar is dark. */
  readonly tone?: 'surface' | 'sidebar';
}

const NOBODY: readonly MemberHit[] = [];

/**
 * Find one person (SRC-01): the ARIA combobox pattern of F6 (H1) with member search behind it. Focus stays in the
 * text box; ↑/↓ move the active option, Enter chooses it, Esc closes the list and then clears the text. A separate
 * status region says how many people were found: a listbox may hold only options.
 */
export function MemberCombobox({
  orgId,
  label,
  hint,
  excludeId,
  onChoose,
  inputRef,
  tone = 'surface',
}: MemberComboboxProps) {
  const { t } = useTranslation();
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (userId: string) => `${id}-option-${userId}`;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const search = useMemberSearch(orgId, text);
  const paused = useSearchPause() > 0;

  const me = excludeId?.toLowerCase();
  const people = (search.members ?? NOBODY).filter((m) => m.userId.toLowerCase() !== me);
  const shown = open && search.active;
  const expanded = shown && people.length > 0;
  const activeId = expanded && people.some((m) => m.userId === active) ? active : null;

  const choose = useCallback(
    (userId: string) => {
      setText('');
      setOpen(false);
      setActive(null);
      onChoose(userId);
    },
    [onChoose],
  );
  function move(step: 1 | -1) {
    setOpen(true);
    if (people.length === 0) return;
    const index = people.findIndex((m) => m.userId === activeId);
    const next = index === -1 ? (step === 1 ? 0 : people.length - 1) : index + step;
    setActive(people[Math.min(people.length - 1, Math.max(0, next))]?.userId ?? null);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return; // the keys belong to the IME (F7 J10)
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        if (event.altKey) return; // Alt+↑/↓ move between conversations (F4 Q21)
        event.preventDefault();
        move(event.key === 'ArrowDown' ? 1 : -1);
        return;
      case 'Enter':
        // Never let Enter in this box submit the form around it.
        event.preventDefault();
        if (activeId !== null) choose(activeId);
        return;
      case 'Escape':
        if (!shown && text === '') return;
        event.preventDefault();
        event.stopPropagation();
        if (shown) setOpen(false);
        else setText('');
        return;
      default:
    }
  }
  // mousedown, not click: preventDefault keeps the focus in the text box, so onBlur does not close the list first.
  const onOptionMouseDown = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      const { userId } = event.currentTarget.dataset;
      if (userId !== undefined) choose(userId);
    },
    [choose],
  );

  const message = !shown
    ? ''
    : paused
      ? t('search.paused')
      : search.error !== null
        ? '' // InlineError below is an alert
        : search.pending && people.length === 0
          ? t('members.find.searching')
          : people.length === 0
            ? t('members.find.none')
            : t('members.find.found', { count: people.length });
  const sidebar = tone === 'sidebar';
  return (
    <div className="relative flex flex-col gap-1">
      <label
        htmlFor={`${id}-input`}
        className={
          sidebar ? 'text-xs font-semibold text-sidebar-ink-muted' : 'font-medium text-ink'
        }
      >
        {label}
      </label>
      <input
        id={`${id}-input`}
        ref={inputRef}
        type="text"
        role="combobox"
        dir="auto"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={activeId === null ? undefined : optionId(activeId)}
        aria-describedby={hint === undefined ? undefined : `${id}-hint`}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(null);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        onBlur={(event) => {
          // "Try again" in the popup takes the focus: keep the popup then.
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={onKeyDown}
        className="w-full rounded-md border border-line bg-surface px-3 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      />
      {hint !== undefined && (
        <p id={`${id}-hint`} className={sidebar ? 'sr-only' : 'text-sm text-ink-muted'}>
          {hint}
        </p>
      )}
      <p role="status" className="sr-only">
        {message}
      </p>
      <div
        hidden={!shown}
        aria-busy={search.pending}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-surface py-1 text-ink shadow-lg"
      >
        {people.length === 0 && message !== '' && (
          <p aria-hidden="true" className="px-3 py-2 text-sm text-ink-muted">
            {message}
          </p>
        )}
        {search.error !== null && !paused && (
          <div className="px-3 py-2 text-sm">
            <InlineError error={search.error} onRetry={search.retry} />
          </div>
        )}
        {/* Always in the page, so aria-controls never points at nothing. */}
        <div id={listId} role="listbox" aria-label={t('members.find.results')} hidden={!expanded}>
          {people.map((member) => (
            <MemberOption
              key={member.userId}
              id={optionId(member.userId)}
              orgId={orgId}
              member={member}
              active={member.userId === activeId}
              onMouseDown={onOptionMouseDown}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Label (TRD 8.11), then the username when the label is a nickname, then the email when the API sent it (ORG-07). */
const MemberOption = memo(function MemberOption(props: {
  readonly id: string;
  readonly orgId: string;
  readonly member: MemberHit;
  readonly active: boolean;
  readonly onMouseDown: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  const { member } = props;
  const own = personOfHit(member);
  const person = usePerson(props.orgId, member.userId, own) ?? own;
  const label = memberLabel(person);
  return (
    <div
      id={props.id}
      role="option"
      tabIndex={-1}
      aria-selected={props.active}
      data-user-id={member.userId}
      onMouseDown={props.onMouseDown}
      className="flex cursor-pointer items-center gap-2 px-3 py-1.5 hover:bg-surface-muted aria-selected:bg-accent-soft"
    >
      <Avatar id={member.userId} name={initialSource(label)} />
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          <MemberName person={person} />
        </span>
        <span className="block text-sm wrap-anywhere text-ink-muted">
          {label.kind === 'nickname' && <span dir="ltr">@{person.username}</span>}
          {member.email !== undefined && (
            <>
              {label.kind === 'nickname' && ' · '}
              <span dir="ltr">{member.email}</span>
            </>
          )}
        </span>
      </span>
    </div>
  );
});
```

```diff
diff --git a/src/features/members/index.ts b/src/features/members/index.ts
--- a/src/features/members/index.ts
+++ b/src/features/members/index.ts
@@ -12,3 +12,8 @@ export { LeaveOrganizationSection } from './ui/LeaveOrganizationSection';
 export { useSentenceName, type SentenceName } from './ui/sentence-name';
 export { PeopleList, MAX_LISTED_NAMES } from './ui/PeopleList';
 export { membersQuery, type MemberFilter } from './api/queries';
+
+// F8: member search. The sidebar and the "From" filter use the combobox, the group picker the hook.
+export { MemberCombobox } from './ui/MemberCombobox';
+export { useMemberSearch } from './ui/use-member-search';
+export { personOfHit } from './model/member-search';
```

```tsx
// src/features/members/ui/MemberCombobox.test.tsx
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { searchGate } from '@/shared/api';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { MemberCombobox } from './MemberCombobox';

const MARIA = { userId: 'm', username: 'maria.k', nickname: 'Maria' };
const MARTA = { userId: 't', username: 'marta', nickname: null };
const ME = { userId: 'me', username: 'mary', nickname: null };

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  searchGate.clear();
  vi.useRealTimers();
});

/** The fake server answers only when the test says so: `answers[i](body)`. */
function setup() {
  const sent: { q: string | null; signal: AbortSignal; answer: (response: Response) => void }[] =
    [];
  const { wrapper } = withQuery(
    (request, init) =>
      new Promise((resolve, reject) => {
        const signal = init?.signal ?? request.signal;
        signal.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
        sent.push({ q: new URL(request.url).searchParams.get('q'), signal, answer: resolve });
      }),
  );
  const onChoose = vi.fn();
  render(<MemberCombobox orgId="o" label="Find people" excludeId="ME" onChoose={onChoose} />, {
    wrapper,
  });
  return { box: screen.getByRole('combobox', { name: 'Find people' }), sent, onChoose };
}
const type = (box: HTMLElement, value: string) => {
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value } });
};
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it('SRC-01: one request 250 ms after the last key; the earlier request is aborted when the text changes', async () => {
  const { box, sent } = setup();
  type(box, 'm');
  await pass(300); // too short: nothing goes out
  type(box, 'ma');
  await pass(100);
  type(box, 'mar');
  await pass(249);
  expect(sent).toHaveLength(0);
  await pass(1);
  expect(sent.map((s) => s.q)).toEqual(['mar']);
  expect(screen.getByRole('status')).toHaveTextContent(en.members.find.searching);

  type(box, 'mart');
  await pass(250);
  expect(sent.map((s) => s.q)).toEqual(['mar', 'mart']);
  expect(sent[0]?.signal.aborted).toBe(true);
  expect(sent[1]?.signal.aborted).toBe(false);
});

it('SRC-01: the old rows stay while the person refines the text, not for another text', async () => {
  const { box, sent } = setup();
  type(box, 'mar');
  await pass(250);
  sent[0]?.answer(Response.json({ items: [MARIA, MARTA, ME] }));
  await pass(0);
  expect(screen.getAllByRole('option').map((o) => o.dataset.userId)).toEqual(['m', 't']); // never me
  expect(screen.getByRole('status')).toHaveTextContent('2 people found.');
  type(box, 'mari');
  await pass(250);
  expect(screen.getAllByRole('option')).toHaveLength(2);
  sent[1]?.answer(Response.json({ items: [MARIA] }));
  await pass(0);
  expect(screen.getAllByRole('option')).toHaveLength(1);
  type(box, 'sara');
  await pass(250);
  expect(screen.queryByRole('option')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent(en.members.find.searching);
});

it('ORG-07: the email shows only when the API returned it', async () => {
  const { box, sent } = setup();
  type(box, 'mar');
  await pass(250);
  sent[0]?.answer(Response.json({ items: [{ ...MARIA, email: 'maria@acme.test' }, MARTA] }));
  await pass(0);
  const [maria, marta] = screen.getAllByRole('option');
  expect(maria).toHaveTextContent('Maria@maria.k · maria@acme.test');
  expect(marta).toHaveTextContent('@marta');
  expect(marta).not.toHaveTextContent('acme.test');
});

it('TRD 8.8: ↓ and Enter choose; Enter without an active option and during IME input does nothing', async () => {
  const { box, sent, onChoose } = setup();
  type(box, '@mar');
  await pass(250);
  expect(sent[0]?.q).toBe('mar');
  sent[0]?.answer(Response.json({ items: [MARIA, MARTA] }));
  await pass(0);
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onChoose).not.toHaveBeenCalled();
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(box).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[1]?.id);
  fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
  expect(onChoose).not.toHaveBeenCalled();
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onChoose).toHaveBeenCalledExactlyOnceWith('t');
  expect(box).toHaveValue('');
  expect(box).toHaveAttribute('aria-expanded', 'false');
});

it('TRD 7.9: after a 429 the box says so, sends nothing more, and searches the newest text when the wait is over', async () => {
  const { box, sent } = setup();
  type(box, 'mar');
  await pass(250);
  sent[0]?.answer(
    new Response('{"code":"RATE_LIMITED"}', {
      status: 429,
      headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '20' },
    }),
  );
  await pass(0);
  expect(screen.getByRole('status')).toHaveTextContent(en.search.paused);
  type(box, 'mart');
  await pass(10_000);
  type(box, 'marta');
  await pass(9_000);
  expect(sent).toHaveLength(1);
  await pass(2_000);
  expect(sent.map((s) => s.q)).toEqual(['mar', 'marta']);
});
```

**Tests.** `SRC-01: one request 250 ms after the last key; the earlier request is aborted…`; `SRC-01: the old rows stay
while the person refines the text…`; `ORG-07: the email shows only when the API returned it`; `TRD 8.8: ↓ and Enter
choose…`; `TRD 7.9: after a 429 the box says so, sends nothing more…`.

**How to check it yourself.** `npx vitest run src/features/members/ui/MemberCombobox.test.tsx`. You see the box itself
in Step 1.4.

**Common mistakes.** Choosing on `click` instead of `mousedown`: the box loses the focus first, the popup closes, and
the click hits nothing. Forgetting `isComposing`: Enter that ends an IME word would choose a person.

**Review checklist.** `aria-controls` points at an element that always exists; the popup is `hidden`, not removed; the
email has `dir="ltr"`, the nickname `dir="auto"`.

#### Step 1.4 — "Find people" in the sidebar

**Why.** The people search needs a place that is there on every page
([Q6](#q6--where-the-people-search-lives-trd-unclear)).

**Concepts.** None new. `FindPeople` is in `app/`, because it joins two features (search in `members`, "open a direct
message" in `conversations`), and `members` must not import `conversations`.

**Files.** `src/app/shell/FindPeople.tsx` (new), `src/app/routes/OrgLayout.tsx`.

**Key code.**

```diff
diff --git a/src/app/routes/OrgLayout.tsx b/src/app/routes/OrgLayout.tsx
--- a/src/app/routes/OrgLayout.tsx
+++ b/src/app/routes/OrgLayout.tsx
@@ -1,4 +1,5 @@
 import { AppShell } from '../shell/AppShell';
+import { FindPeople } from '../shell/FindPeople';
 import { OrgNav } from '../shell/OrgNav';
 import { UserMenu } from '../shell/UserMenu';
 import { useRouteFocus } from '../shell/use-route-focus';
@@ -60,6 +61,7 @@ function OrgArea({ orgId }: { orgId: string }) {
         sidebar={
           <FeatureErrorBoundary area="sidebar" resetKey={location.pathname}>
             <OrgSwitcher orgId={orgId} />
+            {userId && <FindPeople orgId={orgId} meId={userId} />}
             {userId && (
               <ConversationList
                 orgId={orgId}
```

```tsx
// src/app/shell/FindPeople.tsx
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useOpenDirectMutation } from '@/features/conversations';
import { MemberCombobox } from '@/features/members';

/**
 * The people search in the sidebar (SRC-01, F8 Q6): choosing a person opens the direct message with them (CHT-01).
 * It lives in app/, because members must not import conversations (TRD 6.2).
 */
export function FindPeople({ orgId, meId }: { readonly orgId: string; readonly meId: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutate } = useOpenDirectMutation(orgId); // a failure shows a notice (F4)
  const onChoose = useCallback(
    (userId: string) => {
      mutate(userId, { onSuccess: (c) => void navigate(`/o/${orgId}/c/${c.id}`) });
    },
    [mutate, navigate, orgId],
  );
  return (
    <div className="px-3 pt-3">
      <MemberCombobox
        orgId={orgId}
        excludeId={meId}
        label={t('members.find.label')}
        hint={t('members.find.hint')}
        onChoose={onChoose}
        tone="sidebar"
      />
    </div>
  );
}
```

**Tests.** In Step 1.6, in a real browser.

**How to check it yourself.** `npm run dev` with the local backend, sign in as `mehmet@acme.test`, type "in" into "Find
people". DevTools › Network shows one request 250 ms after you stop, `search/members?q=in`. The backend answers 404
until milestone 17 runs there, and the box shows "We could not find this." with "Try again". That is correct today.

**Common mistakes.** Passing a new `onChoose` function on every render: the memoized rows would render again on every
key.

**Review checklist.** My own row is left out; a failure to open the conversation still shows the F4 notice.

#### Step 1.5 — The group picker finds everybody

**Why.** Since F6 the picker filters only the people it has loaded. In an organization with 500 members you had to press
"Load more people" ten times ([Q7](#q7--the-group-picker-uses-member-search-scope)).

**Concepts.** None new. The box shows the matches among loaded people at once, and the answer of the server replaces
them.

**Files.** `src/features/groups/ui/PeoplePicker.tsx` and its test.

**Key code.** The component keeps its props, so the group dialogs do not change.

```diff
diff --git a/src/features/groups/ui/PeoplePicker.tsx b/src/features/groups/ui/PeoplePicker.tsx
--- a/src/features/groups/ui/PeoplePicker.tsx
+++ b/src/features/groups/ui/PeoplePicker.tsx
@@ -11,7 +11,7 @@ import {
 } from 'react';
 import { useTranslation } from 'react-i18next';
 import { useInfiniteQuery } from '@tanstack/react-query';
-import { personOfMember, useApiClient, type PersonName } from '@/shared/api';
+import { personOfMember, useApiClient, useSearchPause, type PersonName } from '@/shared/api';
 import { Avatar, InlineError } from '@/shared/ui';
 import {
   hasVisibleNickname,
@@ -19,7 +19,9 @@ import {
   memberLabel,
   membersQuery,
   MemberName,
+  personOfHit,
   useLabelString,
+  useMemberSearch,
   usePerson,
 } from '@/features/members';
 import { filterPeople } from '../model/people-filter';
@@ -52,8 +54,8 @@ const ACTIVE_ONLY = { status: 'ACTIVE' } as const; // allowed for every role (ba
  * does not close the dialog around it), Backspace in an empty box removes the last chosen person. Chosen people show
  * as buttons ("Remove @ines") in a list above the box.
  *
- * Until member search (F8) the options come from the active member pages; "Load more people" reads the next page
- * (Q4). F8 replaces the source and keeps this component.
+ * F8 Q7: an empty box offers the active member pages ("Load more people" reads the next one). Typed text shows the
+ * matches among the loaded people at once, then the answer of member search, which knows the whole organization.
  */
 export function PeoplePicker({
   orgId,
@@ -83,10 +85,16 @@ export function PeoplePicker({
     () => members.data?.pages.flatMap((page) => page.items.map(personOfMember)) ?? [],
     [members.data],
   );
-  const options = useMemo(
-    () => filterPeople(people, query, { meId: meId, visibleNickname: hasVisibleNickname }),
-    [people, query, meId],
-  );
+  const search = useMemberSearch(orgId, query);
+  const paused = useSearchPause() > 0;
+  const found = search.members;
+  const options = useMemo(() => {
+    if (found === undefined)
+      return filterPeople(people, query, { meId: meId, visibleNickname: hasVisibleNickname });
+    // The server's order is its ranking: keep it.
+    const me = meId.toLowerCase();
+    return found.map(personOfHit).filter((p) => p.userId.toLowerCase() !== me);
+  }, [people, found, query, meId]);
   const full = selected.length >= max;
   const choosable = useCallback(
     (userId: string) => !disabled && !excluded.has(userId) && (!full || selected.includes(userId)),
@@ -247,8 +255,17 @@ export function PeoplePicker({
       >
         {members.isPending ? (
           <p className="px-3 py-2 text-sm text-ink-muted">{t('groups.picker.loading')}</p>
-        ) : members.isError && !members.data ? null : options.length === 0 ? (
-          <p className="px-3 py-2 text-sm text-ink-muted">{t('groups.picker.noMatches')}</p>
+        ) : members.isError && !members.data && found === undefined ? null : options.length ===
+          0 ? (
+          <p className="px-3 py-2 text-sm text-ink-muted">
+            {t(
+              paused && search.active
+                ? 'search.paused'
+                : search.pending
+                  ? 'members.find.searching'
+                  : 'groups.picker.noMatches',
+            )}
+          </p>
         ) : (
           options.map((person) => (
             <PickerOption
@@ -274,7 +291,8 @@ export function PeoplePicker({
           }}
         />
       )}
-      {members.hasNextPage && !members.isError && (
+      {search.error !== null && <InlineError error={search.error} onRetry={search.retry} />}
+      {members.hasNextPage && !members.isError && !search.active && (
         <button
           type="button"
           disabled={disabled || members.isFetchingNextPage}
```

```diff
diff --git a/src/features/groups/ui/PeoplePicker.test.tsx b/src/features/groups/ui/PeoplePicker.test.tsx
--- a/src/features/groups/ui/PeoplePicker.test.tsx
+++ b/src/features/groups/ui/PeoplePicker.test.tsx
@@ -1,6 +1,6 @@
 import { useState } from 'react';
-import { fireEvent, render, screen, within } from '@testing-library/react';
-import { expect, it } from 'vitest';
+import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
+import { expect, it, vi } from 'vitest';
 import { withQuery } from '@/test/render-with-query';
 import en from '@/shared/i18n/locales/en.json';
 import { PeoplePicker } from './PeoplePicker';
@@ -150,3 +150,33 @@ it('GRP-01: a failed member page offers retry instead of an empty search result'
   expect(await screen.findAllByRole('option')).toHaveLength(3);
   expect(urls).toHaveLength(2);
 });
+
+it('SRC-01: typed text also finds people beyond the loaded pages, through member search', async () => {
+  const zoe = member('z', 'zoe', 'Zoë');
+  const { wrapper } = withQuery((request) =>
+    Promise.resolve(
+      Response.json(
+        request.url.includes('/search/members')
+          ? { items: [zoe] }
+          : { ...PAGE, nextCursor: 'next' },
+      ),
+    ),
+  );
+  const onChange = vi.fn();
+  render(
+    <PeoplePicker orgId="o" meId="me" label="People" selected={[]} onChange={onChange} max={9} />,
+    { wrapper },
+  );
+  const box = screen.getByRole('combobox', { name: 'People' });
+  await screen.findAllByRole('option', { hidden: true });
+  expect(screen.getByRole('button', { name: en.groups.picker.loadMore })).toBeVisible();
+  fireEvent.change(box, { target: { value: 'zo' } });
+  expect(screen.queryByRole('button', { name: en.groups.picker.loadMore })).toBeNull();
+  await waitFor(() => {
+    expect(screen.getByRole('option')).toHaveAccessibleName('Zoë');
+  });
+  fireEvent.mouseDown(screen.getByRole('option'));
+  expect(onChange).toHaveBeenCalledWith(['z']);
+  expect(box).toHaveValue(''); // the box is empty again: the member pages are back
+  expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(3);
+});
```

**Tests.** `SRC-01: typed text also finds people beyond the loaded pages, through member search`; the seven F6 tests of
the picker stay unchanged and pass.

**How to check it yourself.** Step 1.6 has the browser test. By hand: "New group", type a name, watch the Network tab.

**Common mistakes.** Sorting the server's answer by name: its order is its ranking, and a spelling error ("Mohamad")
would sink.

**Review checklist.** "Load more people" hides only while a search is active; people already in the group stay disabled.

#### Step 1.6 — The fake search and the people specs

**Why.** `aborted` in a unit test is a flag on an object. Only a browser shows that the request really stops.

**Concepts.** K2. `page.on('requestfailed')` reports an aborted request with `net::ERR_ABORTED`. `page.clock` (F1) moves
time without waiting.

**Files.** `e2e/support/fake-search.ts`, `e2e/search/people.spec.ts` (new); `e2e/support/fake-api.ts`.

**Key code.** The fake answers in the shape of `search-paths.ts` and follows the rules of backend TRD §§8.9 and 9.2: my
conversations only, no email for a Member, `400` without a word or a filter. It is the second (and last) place that
knows the unsynced contract.

```diff
diff --git a/e2e/support/fake-api.ts b/e2e/support/fake-api.ts
--- a/e2e/support/fake-api.ts
+++ b/e2e/support/fake-api.ts
@@ -4,6 +4,7 @@ import { ME_ID } from './people';
 import type { BrowserContext, Route } from '@playwright/test';
 import { FakeConversations } from './fake-conversations';
 import { FakeRealtime } from './fake-realtime';
+import { FakeSearch } from './fake-search';
 
 export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';
 export interface FakeOrg {
@@ -75,6 +76,8 @@ export class FakeApi {
 
   readonly members = new FakeMembers(this.removedFrom);
   readonly conversations = new FakeConversations(this.members);
+  /** F8: GET …/search/members and …/search/messages. */
+  readonly search = new FakeSearch(this.members, this.conversations);
   readonly invitations = new FakeInvitations(this.members, () => this.orgs);
   /** F5: tickets and the WebSocket; session.ready lists the organizations visible at that moment. */
   readonly realtime = new FakeRealtime(() => this.#visible().map((org) => org.id));
@@ -174,6 +177,7 @@ export class FakeApi {
       if (org === undefined)
         return this.#problem(route, { status: 404, code: 'ORGANIZATION_NOT_FOUND' });
       if (rest[0] === 'conversations') return this.conversations.handle(route, org, rest);
+      if (rest[0] === 'search') return this.search.handle(route, org, rest[1]);
       if (rest[0] === 'members' || rest[0] === 'leave')
         return this.members.handle(route, org, rest);
       if (rest[0] === 'invitations') return this.invitations.handle(route, org, rest);
```

```ts
// e2e/support/fake-search.ts
import type { Route } from '@playwright/test';
import type { FakeOrg } from './fake-api';
import type { FakeConversations, Hold } from './fake-conversations';
import type { FakeConversation, FakeMessage } from './chat-data';
import { problem, type FakeMembers } from './fake-members';
import { ME_ID } from './people';

interface Hit {
  conversation: FakeConversation;
  message: FakeMessage;
  ranges: { start: number; end: number }[];
}

/**
 * The two search endpoints, as backend TRD 8.9, 9.2 and 11.3 (0.3.31) describe them, in the shape of
 * src/shared/api/search-paths.ts. Compare both with the real contract when it arrives (Step 5.2).
 */
export class FakeSearch {
  /** Every search request that arrived, in order, also the ones answered with 429. */
  readonly requests: { kind: 'members' | 'messages'; params: URLSearchParams }[] = [];
  /** The next n searches answer 429 with this Retry-After. */
  tooMany = { times: 0, retryAfterSeconds: 5 };
  /** The next search answers this problem, for example 503 SEARCH_UNAVAILABLE. */
  problemNext: { status: number; code: string; field?: string } | null = null;
  /** Searches wait for this before they answer (to see an aborted or a slow request). */
  hold: Hold | null = null;
  readonly #members: FakeMembers;
  readonly #conversations: FakeConversations;

  constructor(members: FakeMembers, conversations: FakeConversations) {
    this.#members = members;
    this.#conversations = conversations;
  }

  async handle(route: Route, org: FakeOrg, kind: string | undefined): Promise<void> {
    if (kind !== 'members' && kind !== 'messages') return route.fallback();
    const params = new URL(route.request().url()).searchParams;
    this.requests.push({ kind, params });
    if (this.tooMany.times > 0) {
      this.tooMany.times--;
      return route.fulfill({
        status: 429,
        contentType: 'application/problem+json',
        headers: { 'Retry-After': String(this.tooMany.retryAfterSeconds) },
        json: { status: 429, code: 'RATE_LIMITED', title: 'Problem' },
      });
    }
    const failure = this.problemNext;
    this.problemNext = null;
    if (failure) return problem(route, failure.status, failure.code, failure.field);
    if (this.hold) await this.hold.done;
    if (kind === 'messages' && !FILTERS.some((name) => params.get(name)))
      return problem(route, 400, 'VALIDATION_FAILED', 'q');
    const answer = kind === 'members' ? this.#findMembers(params, org) : this.#findMessages(params);
    // The page may have aborted the request while this fake was waiting.
    await route.fulfill({ json: answer }).catch(() => undefined);
  }

  /** SRC-01: active members, by the start of a word of the nickname, the username or the local part of the email. */
  #findMembers(params: URLSearchParams, org: FakeOrg) {
    const q = fold(params.get('q') ?? '');
    const starts = (text: string | null) =>
      text !== null && [text, ...text.split(/[\s._-]+/u)].some((part) => fold(part).startsWith(q));
    const items = this.#members.list
      .filter((m) => m.status === 'ACTIVE')
      .filter(
        (m) => starts(m.username) || starts(m.nickname) || starts(m.email.replace(/@.*$/u, '')),
      )
      .slice(0, Number(params.get('limit') ?? '50'))
      .map(({ userId, username, nickname, email }) => ({
        userId,
        username,
        nickname,
        ...(org.role === 'MEMBER' ? {} : { email }), // ORG-07
        highlights: {}, // the app does not use them (F8 Q14)
      }));
    return { items, nextCursor: null };
  }

  /** SRC-02…SRC-05 and SRC-07: only my conversations at this moment, never SYSTEM or deleted messages. */
  #findMessages(params: URLSearchParams) {
    const words = wordsOf(params.get('q') ?? '');
    const instant = (name: string, none: number) =>
      params.has(name) ? Date.parse(params.get(name) ?? '') : none;
    const after = instant('after', -Infinity);
    const before = instant('before', Infinity);
    const mine = this.#conversations.list.filter(
      (c) =>
        (c.kind === 'DIRECT' || this.#conversations.groups.isMember(c)) &&
        (!params.has('with') || c.peerId === params.get('with')) &&
        (!params.has('conversationId') || c.id === params.get('conversationId')),
    );
    const hits = mine.flatMap((conversation) =>
      conversation.messages.flatMap((message): Hit[] => {
        const at = Date.parse(message.createdAt);
        if (message.kind !== 'USER' || message.text === null) return [];
        if (params.has('from') && message.senderId !== params.get('from')) return [];
        if (at < after || at >= before) return [];
        const ranges = rangesOf(message.text, words);
        return ranges === null ? [] : [{ conversation, message, ranges }];
      }),
    );
    const newest = (a: Hit, b: Hit) => b.message.createdAt.localeCompare(a.message.createdAt);
    hits.sort(
      params.get('sort') === 'date' || words.length === 0
        ? newest
        : (a, b) => b.ranges.length - a.ranges.length || newest(a, b),
    );
    const start = Number(params.get('cursor') ?? '0');
    const end = start + Number(params.get('limit') ?? '50');
    const page = hits.slice(start, end);
    return {
      items: page.map(({ conversation, message, ranges }) => ({
        messageId: message.id,
        conversationId: conversation.id,
        seq: message.seq,
        senderId: message.senderId,
        createdAt: message.createdAt,
        editedAt: message.editedAt,
        snippet: partsOf(message.text ?? '', ranges),
      })),
      nextCursor: end < hits.length ? String(end) : null,
      people: [...new Set(page.map((h) => h.message.senderId ?? ME_ID))].map((id) => {
        const m = this.#members.list.find((x) => x.userId === id && x.status === 'ACTIVE');
        return {
          userId: id,
          username: m?.username ?? null,
          nickname: m?.nickname ?? null,
          status: m ? 'ACTIVE' : 'REMOVED',
        };
      }),
    };
  }
}

/** One of these makes a search (backend TRD 9.2). */
const FILTERS = ['q', 'from', 'with', 'conversationId', 'after', 'before'];
const fold = (text: string) => text.normalize('NFC').toLowerCase();
/** `"release plan" date` → ['release plan', 'date']. */
const wordsOf = (q: string) =>
  [...q.matchAll(/"([^"]+)"|[^\s"]+/gu)].map((match) => fold(match[1] ?? match[0]));

/** Every place of every word in UTF-16 code units, or null when a word is missing. */
function rangesOf(text: string, words: readonly string[]) {
  const haystack = fold(text);
  const ranges: { start: number; end: number }[] = [];
  for (const word of words) {
    let at = haystack.indexOf(word);
    if (at === -1) return null;
    for (; at !== -1; at = haystack.indexOf(word, at + word.length))
      ranges.push({ start: at, end: at + word.length });
  }
  return ranges.sort((a, b) => a.start - b.start);
}

/** The text cut at the ranges, as the API sends it: `match` parts hold a search word. */
function partsOf(text: string, ranges: Hit['ranges']) {
  const parts: { text: string; match: boolean }[] = [];
  let done = 0;
  for (const { start, end } of ranges) {
    if (start < done) continue; // inside the word before it
    if (start > done) parts.push({ text: text.slice(done, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    done = end;
  }
  if (done < text.length) parts.push({ text: text.slice(done), match: false });
  return parts;
}
```

```ts
// e2e/search/people.spec.ts
import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
import { Hold } from '../support/fake-conversations';
import { addMember, LEA, NASRIN } from '../support/groups';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

/** Maria (nickname), maria.k (username) and Nasrin (right to left). */
function withPeople(): FakeApi {
  const api = new FakeApi();
  addMember(api, LEA, 'lea.b', 'Maria');
  addMember(api, NASRIN, 'nasrin', 'نسرین');
  addMember(api, '00000000-0000-4000-8000-100000000008', 'maria.k', null);
  return api;
}

test('SRC-01: typing "mar" finds the nickname Maria and the username maria.k after the debounce; earlier requests are cancelled', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = withPeople();
  await api.install(context);
  // Before the page loads: the fake clearTimeout cannot stop a timer that the real setTimeout started.
  await page.clock.install();
  await openAcmeAs(page, api, t, 'MEMBER');
  const failed: string[] = [];
  page.on('requestfailed', (request) => {
    if (request.url().includes('/search/members'))
      failed.push(
        `${new URL(request.url()).searchParams.get('q') ?? ''}: ${request.failure()?.errorText ?? ''}`,
      );
  });
  const box = page.getByRole('combobox', { name: t('members.find.label') });
  const sent = () => api.search.requests.map((r) => r.params.get('q'));

  // Three quick keys: one request.
  await box.pressSequentially('mar');
  expect(sent()).toEqual([]);
  const hold = new Hold();
  api.search.hold = hold;
  await page.clock.runFor(250);
  await expect.poll(sent).toEqual(['mar']);

  // The person types on while the answer is still on its way: the browser aborts the first request.
  await box.pressSequentially('i');
  await page.clock.runFor(250);
  await expect.poll(sent).toEqual(['mar', 'mari']);
  await expect.poll(() => failed).toEqual(['mar: net::ERR_ABORTED']);
  hold.release();
  const options = page
    .getByRole('listbox', { name: t('members.find.results') })
    .getByRole('option');
  await expect(options).toHaveText([/Maria@lea\.b$/, /@maria\.k$/]);
  await expect(page.getByRole('navigation').getByRole('status')).toHaveText(
    t('members.find.found_other', { count: 2 }),
  );
  await expect(page.getByRole('navigation')).not.toContainText('acme.test'); // ORG-07: a Member sees no email
  await expectNoA11yViolations(page);
  expect(failed).toHaveLength(1);
});

test('SRC-01: ↓ and Enter open the direct message; Persian names read right to left', async ({
  page,
  context,
  t,
}) => {
  const api = withPeople();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  const box = page.getByRole('combobox', { name: t('members.find.label') });
  await box.fill('نس');
  const option = page.getByRole('option', { name: /نسرین/ });
  await expect(option.locator('span:dir(rtl)')).toHaveText('نسرین');
  await expect(option.locator('span:dir(ltr)').filter({ hasText: '@nasrin' }).last()).toBeVisible();
  await box.press('ArrowDown');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('نسرین');
  await expect(box).toHaveValue('');
});

test('ORG-07: an Owner finds a person by email and sees the address; Esc closes, then clears', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'OWNER');
  const box = page.getByRole('combobox', { name: t('members.find.label') });
  await box.fill('ahm');
  const option = page.getByRole('option', { name: /احمد/ });
  await expect(option).toContainText('ahmed@acme.test');
  await expectNoA11yViolations(page);
  await box.press('Escape');
  await expect(option).toBeHidden();
  await expect(box).toHaveValue('ahm');
  await box.press('Escape');
  await expect(box).toHaveValue('');
  await box.fill('zz');
  await expect(page.getByRole('navigation').getByRole('status')).toHaveText(t('members.find.none'));
  await expectNoA11yViolations(page);
});

test('SRC-01: the group picker finds people beyond the first member page', async ({
  page,
  context,
  t,
}) => {
  const api = withPeople();
  api.members.pageSize = 2; // Olivia and Ahmed
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  await dialog.getByRole('combobox', { name: t('groups.people') }).fill('maria');
  await dialog.getByRole('option', { name: /^Maria/ }).click();
  await expect(
    dialog.getByRole('list', { name: t('groups.picker.selected') }).getByText('Maria'),
  ).toBeVisible();
});
```

**Tests.** `SRC-01: typing "mar" finds the nickname Maria and the username maria.k after the debounce; earlier requests
are cancelled`; `SRC-01: ↓ and Enter open the direct message…`; `ORG-07: an Owner finds a person by email…`; `SRC-01:
the group picker finds people beyond the first member page`.

**How to check it yourself.** `npm run build && npx playwright test e2e/search/people.spec.ts --project=chromium --ui`.
Pick the first test, run it, open the **Network** tab: the first request is marked as failed. Then play by hand with
`--debug` (section 2.4): type "mar" fast and slowly, and count the requests in DevTools.

**Common mistakes.** Calling `page.clock.install()` **after** the page has loaded. The timer that the hook started at
its first render is then a real one, and the fake `clearTimeout` cannot stop it: a moment later it empties the search,
and the test fails now and then. This happened during planning. Install the clock before the first `goto`.

**Review checklist.** The fake filters by my conversations and by role itself; no test waits with a timeout.

### PR 02 — Message search without a screen (`mf8/pr02`)

Three steps of plain functions. No React, except one ten-line component.

#### Step 2.1 — One search as a value: URL, form and API

**Why.** The same search exists in three forms: the address bar (strings anybody can edit), the form (days, a chosen
person) and the API (instants, IDs). One type in the middle and three small functions keep them equal.

**Concepts.** K3, K7. `SearchPlace` is a *discriminated union* (like a sealed interface with records in Java):
"anywhere", "with this person" or "in this conversation". So the contradiction "in group A **and** in the DM with Ines"
cannot be written.

**Files.** `src/shared/lib/calendar-date.ts`, `src/features/search/model/search-state.ts` (new, with tests).

**Key code.**

```ts
// src/features/search/model/search-state.ts
import { isCalendarDate, startOfDay } from '@/shared/lib/calendar-date';
import { isUuid } from '@/shared/lib/ids';
import { codePoints } from '@/shared/lib/text';

export type SearchSort = 'relevance' | 'date';

/** The longest `q` that the server accepts, in code points (backend TRD 9.2). */
const MAX_TEXT = 200;

/** Where to search. One value, so "this conversation" and "messages with Ines" can never contradict each other. */
export type SearchPlace =
  | { readonly kind: 'anywhere' }
  | { readonly kind: 'direct'; readonly userId: string }
  | { readonly kind: 'conversation'; readonly conversationId: string };

/** A message search as the address bar holds it (TRD 7.1, 8.1). Dates are calendar days, not instants. */
export interface SearchState {
  readonly text: string;
  readonly from: string | null; // user ID
  readonly place: SearchPlace;
  readonly after: string | null; // this day and later
  readonly before: string | null; // earlier than this day
  readonly sort: SearchSort;
}

export const ANYWHERE: SearchPlace = { kind: 'anywhere' };
export const EMPTY_SEARCH: SearchState = {
  text: '',
  from: null,
  place: ANYWHERE,
  after: null,
  before: null,
  sort: 'relevance',
};

const idOf = (value: string | null) =>
  value !== null && isUuid(value) ? value.toLowerCase() : null;
const dayOf = (value: string | null) => (value !== null && isCalendarDate(value) ? value : null);

/** Anybody can type into the address bar: values that are not valid are ignored, as with ?seq= (F4 Q13). */
export function parseSearch(params: URLSearchParams): SearchState {
  const conversationId = idOf(params.get('conversationId'));
  const partner = idOf(params.get('with'));
  return {
    text: (params.get('q') ?? '').trim(),
    from: idOf(params.get('from')),
    place:
      conversationId !== null
        ? { kind: 'conversation', conversationId }
        : partner !== null
          ? { kind: 'direct', userId: partner }
          : ANYWHERE,
    after: dayOf(params.get('after')),
    before: dayOf(params.get('before')),
    sort: params.get('sort') === 'date' ? 'date' : 'relevance',
  };
}

const placeParams = (place: SearchPlace): Record<string, string> =>
  place.kind === 'direct'
    ? { with: place.userId }
    : place.kind === 'conversation'
      ? { conversationId: place.conversationId }
      : {};

/** The address of a search: only what differs from the empty search, always in the same order. */
export function toUrlParams(state: SearchState): URLSearchParams {
  return new URLSearchParams({
    ...(state.text === '' ? {} : { q: state.text }),
    ...(state.from === null ? {} : { from: state.from }),
    ...placeParams(state.place),
    ...(state.after === null ? {} : { after: state.after }),
    ...(state.before === null ? {} : { before: state.before }),
    ...(state.sort === 'relevance' ? {} : { sort: state.sort }),
  });
}

/** What the API gets (backend TRD 9.2; F8 Q3 for the days). Also the cache key of the search. */
export type SearchQuery = Readonly<{
  q?: string;
  from?: string;
  with?: string;
  conversationId?: string;
  after?: string;
  before?: string;
  sort: SearchSort;
}>;

export function toApiQuery(state: SearchState, timeZone: string): SearchQuery {
  return {
    ...(state.text === '' ? {} : { q: state.text }),
    ...(state.from === null ? {} : { from: state.from }),
    ...placeParams(state.place),
    ...(state.after === null ? {} : { after: startOfDay(state.after, timeZone) }),
    ...(state.before === null ? {} : { before: startOfDay(state.before, timeZone) }),
    sort: state.text === '' ? 'date' : state.sort, // without words there is no best match; the server does the same
  };
}

/** How many filters are set (sender, place, two days): the button on a phone says it while they are hidden. */
export function countFilters(state: SearchState): number {
  const set = [state.from, state.after, state.before].filter((value) => value !== null).length;
  return set + (state.place.kind === 'anywhere' ? 0 : 1);
}

/** Words, a filter, or both: something that the server accepts as a search (backend TRD 9.2). */
export function isSearch(state: SearchState): boolean {
  return state.text !== '' || countFilters(state) > 0;
}

/** Problems to show before a request goes out, in the form of `useFieldErrors()`. */
export function checkSearch(state: SearchState): { field: string; reason: string }[] {
  if (!isSearch(state)) return [{ field: 'q', reason: 'NOT_BLANK' }];
  if (codePoints(state.text) > MAX_TEXT) return [{ field: 'q', reason: 'SIZE' }];
  if (state.after !== null && state.before !== null && state.before <= state.after)
    return [{ field: 'before', reason: 'ORDER' }];
  return [];
}
```

```ts
// src/shared/lib/calendar-date.ts
/**
 * Calendar days ("2026-11-01", the value of <input type="date">) and the instant a day starts in a time zone
 * (TRD 7.11, K7). JavaScript has no built-in conversion from a local time to an instant that every supported browser
 * knows (Temporal is missing in Safari), so this uses Intl, which knows every IANA time zone.
 */
export function isCalendarDate(value: string): boolean {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value); // refuses 2026-02-30
}

/** How far the clocks of `timeZone` are ahead of UTC at `instant`, in milliseconds. */
function offsetAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-u-hc-h23', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const local = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
  return local - instant;
}

/**
 * The instant at which `date` starts in `timeZone`, as RFC 3339 UTC. Two offsets are possible around a clock change;
 * the right one gives a local time that is midnight. Some zones skip midnight on that day (Beirut, Santiago): then the
 * day starts at the later of the two.
 */
export function startOfDay(date: string, timeZone: string): string {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  const day = 24 * 60 * 60 * 1_000;
  const candidates = [midnight - day, midnight + day].map((t) => midnight - offsetAt(t, timeZone));
  const exact = candidates.filter((t) => t + offsetAt(t, timeZone) === midnight);
  const start = exact.length > 0 ? Math.min(...exact) : Math.max(...candidates);
  return new Date(start).toISOString().replace('.000Z', 'Z');
}
```

```ts
// src/features/search/model/search-state.test.ts
import { describe, expect, it } from 'vitest';
import {
  EMPTY_SEARCH,
  checkSearch,
  countFilters,
  isSearch,
  parseSearch,
  toApiQuery,
  toUrlParams,
  type SearchState,
} from './search-state';

const INES = '00000000-0000-4000-8000-100000000005';
const GROUP = '0193a2c4-0000-7000-8000-00000000c004';
const full: SearchState = {
  text: '"release plan" سلام',
  from: INES,
  place: { kind: 'conversation', conversationId: GROUP },
  after: '2026-11-01',
  before: '2026-12-01',
  sort: 'date',
};

describe('SRC-03: the address bar holds the whole search', () => {
  it.each<[string, SearchState]>([
    ['every filter', full],
    ['a DM partner', { ...full, place: { kind: 'direct', userId: INES }, sort: 'relevance' }],
    ['text only', { ...EMPTY_SEARCH, text: 'a&b=c #1 +2' }],
    ['nothing', EMPTY_SEARCH],
  ])('%s survives the way into the URL and back', (_name, state) => {
    expect(parseSearch(new URLSearchParams(toUrlParams(state).toString()))).toEqual(state);
  });

  it('leaves defaults out and ignores values that are not valid', () => {
    expect(toUrlParams({ ...EMPTY_SEARCH, text: 'plan' }).toString()).toBe('q=plan');
    expect(
      parseSearch(
        new URLSearchParams('q=plan&from=ines&with=1&after=2026-02-30&before=soon&sort=best'),
      ),
    ).toEqual({ ...EMPTY_SEARCH, text: 'plan' });
  });

  it('a conversation wins over a DM partner when a hand-made address has both', () => {
    const state = parseSearch(new URLSearchParams({ with: INES, conversationId: GROUP }));
    expect(state.place).toEqual({ kind: 'conversation', conversationId: GROUP });
  });
});

describe('SRC-03, SRC-05: filters and sort become query parameters', () => {
  it('sends IDs, the days as instants in the profile time zone, and the sort', () => {
    expect(toApiQuery(full, 'Asia/Tehran')).toEqual({
      q: '"release plan" سلام',
      from: INES,
      conversationId: GROUP,
      after: '2026-10-31T20:30:00Z',
      before: '2026-11-30T20:30:00Z',
      sort: 'date',
    });
  });
  it('sends no parameter for a filter that is not set', () => {
    expect(toApiQuery({ ...EMPTY_SEARCH, text: 'plan' }, 'UTC')).toEqual({
      q: 'plan',
      sort: 'relevance',
    });
  });
  it('sends no text and the date order for a search by filters alone', () => {
    const query = toApiQuery({ ...EMPTY_SEARCH, from: INES, sort: 'relevance' }, 'UTC');
    expect(query).toEqual({ from: INES, sort: 'date' });
  });
});

it('SRC-03: counts the filters that are set', () => {
  expect(countFilters(full)).toBe(4);
  expect(countFilters({ ...EMPTY_SEARCH, text: 'plan', sort: 'date' })).toBe(0);
});

it('SRC-03: words or one filter make a search', () => {
  expect(isSearch({ ...EMPTY_SEARCH, sort: 'date' })).toBe(false);
  expect(isSearch({ ...EMPTY_SEARCH, text: 'plan' })).toBe(true);
  expect(isSearch({ ...EMPTY_SEARCH, before: '2026-12-01' })).toBe(true);
});

it('SRC-03: an empty search, a long text and dates in the wrong order are refused before a request', () => {
  expect(checkSearch(EMPTY_SEARCH)).toEqual([{ field: 'q', reason: 'NOT_BLANK' }]);
  expect(checkSearch({ ...full, text: '' })).toEqual([]);
  expect(checkSearch({ ...full, text: '👍'.repeat(200) })).toEqual([]);
  expect(checkSearch({ ...full, text: '👍'.repeat(201) })).toEqual([
    { field: 'q', reason: 'SIZE' },
  ]);
  expect(checkSearch({ ...full, before: '2026-11-01' })).toEqual([
    { field: 'before', reason: 'ORDER' },
  ]);
  expect(checkSearch(full)).toEqual([]);
});
```

```ts
// src/shared/lib/calendar-date.test.ts
import { describe, expect, it } from 'vitest';
import { isCalendarDate, startOfDay } from './calendar-date';

it.each([
  ['2026-11-01', true],
  ['2024-02-29', true],
  ['2026-02-30', false],
  ['2026-13-01', false],
  ['0026-11-01', false], // a half-typed year in a date field
  ['2026-11-1', false],
  ['yesterday', false],
  ['', false],
])('SRC-03: %j is a calendar day: %s', (value, expected) => {
  expect(isCalendarDate(value)).toBe(expected);
});

describe('TRD 7.11: the start of a day in the profile time zone', () => {
  it.each([
    ['UTC', '2026-11-01', '2026-11-01T00:00:00Z'],
    ['Asia/Tehran', '2026-11-01', '2026-10-31T20:30:00Z'],
    ['America/New_York', '2026-07-01', '2026-07-01T04:00:00Z'],
    ['America/New_York', '2026-11-01', '2026-11-01T04:00:00Z'], // the clocks change at 02:00 that day
    ['America/New_York', '2026-11-02', '2026-11-02T05:00:00Z'],
    ['Pacific/Kiritimati', '2026-01-01', '2025-12-31T10:00:00Z'], // UTC+14
    ['Pacific/Pago_Pago', '2026-01-01', '2026-01-01T11:00:00Z'], // UTC-11
    ['Asia/Beirut', '2026-03-29', '2026-03-28T22:00:00Z'], // 00:00 does not exist: the day starts at 01:00
    ['America/Havana', '2026-11-01', '2026-11-01T04:00:00Z'], // 00:00 exists twice: the first one
  ])('%s, %s starts at %s', (zone, date, instant) => {
    expect(startOfDay(date, zone)).toBe(instant);
  });
});
```

**Tests.** `SRC-03: the address bar holds the whole search` (round trips); `SRC-03, SRC-05: filters and sort become
query parameters`; `SRC-03: words or one filter make a search`; `SRC-03: an empty search, a long text and dates in the
wrong order…`; `TRD 7.11: the start of a day…` for nine zones and days, among them UTC+14, Tehran (+03:30), a day
without midnight (Beirut) and a day with two (Havana).

**How to check it yourself.** `npx vitest run src/shared/lib/calendar-date.test.ts src/features/search/model`. In the
browser console: `new Date('2026-11-01')` is midnight in **UTC**, `new Date(2026, 10, 1)` midnight of your computer.
Neither is midnight in the profile time zone; that is why the function exists.

**Common mistakes.** Sending `2026-11-01T00:00:00Z` for everybody: a person in Tehran misses the first 3.5 hours of the
day. Counting `text.length` for the limit of 200: the server counts code points, and "👍" is one of them, not two.
Trusting the URL: `?after=2026-02-30` must be ignored, not sent.

**Review checklist.** Every parameter from the URL is checked; defaults do not appear in the address; the order of the
parameters is fixed, because the form compares addresses as text.

#### Step 2.2 — The query words

**Why.** `"release plan" from:@ines after:2026-11-01` is flow F6 of the PRD. Moving the words into the filters shows the
person what the app understood.

**Concepts.** None new; a tokenizer with one regular expression. It is linear, because it runs on whatever somebody
pastes.

**Files.** `src/features/search/model/query-words.ts` and its test (new).

**Key code.** What the function cannot read stays in the text, because the server reads the same words
([Q4](#q4--who-reads-the-query-words-trds-differ)). Repeated words narrow the search exactly as `QueryParser` in
milestone 17 does it: the later `after`, the earlier `before`, and two different senders find nothing.

```ts
// src/features/search/model/query-words.ts
import { isCalendarDate } from '@/shared/lib/calendar-date';
import { checkUsername, normalizeUsername } from '@/shared/lib/username';

export interface QueryWords {
  /** The text without the words that became filters. */
  readonly text: string;
  readonly from?: string; // user ID
  readonly after?: string;
  readonly before?: string;
}

// A quoted phrase (also one that is not closed yet) is one piece; everything else splits at white space.
const PIECES = /"[^"]*"?|[^\s"]+/gu;
const WORD = /^(from|after|before):(.+)$/iu;

/**
 * SRC-09: `"release plan" from:@ines after:2026-11-01` → the phrase stays text, the words become filters. A word that
 * this app cannot read stays in the text, because the server reads the same words (backend TRD 8.9 step 3, F8 Q4): a
 * username that is not in the cache, for example. Words inside quotes are text. Repeated words narrow the search, as
 * on the server: the later `after`, the earlier `before`, and a second sender stays in the text (nothing matches both).
 */
export function takeQueryWords(
  raw: string,
  userIdOf: (username: string) => string | null,
): QueryWords {
  const words: { from?: string; after?: string; before?: string } = {};
  const rest: string[] = [];
  for (const piece of raw.match(PIECES) ?? []) {
    const [, name = '', value = ''] = WORD.exec(piece) ?? [];
    switch (name.toLowerCase()) {
      case 'from': {
        const username = normalizeUsername(value.replace(/^@/u, ''));
        const userId = checkUsername(username) === null ? userIdOf(username) : null;
        if (userId === null || (words.from ?? userId) !== userId) rest.push(piece);
        else words.from = userId;
        break;
      }
      case 'after':
        if (!isCalendarDate(value)) rest.push(piece);
        else if (words.after === undefined || value > words.after) words.after = value;
        break;
      case 'before':
        if (!isCalendarDate(value)) rest.push(piece);
        else if (words.before === undefined || value < words.before) words.before = value;
        break;
      default:
        rest.push(piece);
    }
  }
  return { ...words, text: rest.join(' ') };
}
```

```ts
// src/features/search/model/query-words.test.ts
import { expect, it } from 'vitest';
import { takeQueryWords } from './query-words';

const ids = new Map([
  ['ines', 'id-ines'],
  ['maria.k', 'id-maria'],
]);
const take = (raw: string) => takeQueryWords(raw, (username) => ids.get(username) ?? null);

it('SRC-09: the query of PRD flow F6 becomes a phrase and two filters', () => {
  expect(take('"release plan" from:@ines after:2026-11-01')).toEqual({
    text: '"release plan"',
    from: 'id-ines',
    after: '2026-11-01',
  });
});

it.each([
  ['plan from:Maria.K', { text: 'plan', from: 'id-maria' }], // the @ is optional, capitals do not matter
  [
    'FROM:@ines BEFORE:2026-12-01 برنامه',
    { text: 'برنامه', from: 'id-ines', before: '2026-12-01' },
  ],
  ['a after:2026-02-01 b after:2026-01-01', { text: 'a b', after: '2026-02-01' }], // the narrower one
  ['before:2026-02-01 before:2026-01-01', { text: '', before: '2026-01-01' }],
  ['from:@ines from:maria.k from:ines', { text: 'from:maria.k', from: 'id-ines' }], // nobody is both
  ['plan from:@nobody', { text: 'plan from:@nobody' }], // unknown here: the server decides
  ['plan after:yesterday before:2026-02-30', { text: 'plan after:yesterday before:2026-02-30' }],
  ['"from:@ines"', { text: '"from:@ines"' }], // quoted: text
  ['"open phrase from:@ines', { text: '"open phrase from:@ines' }],
  ['from: @ines', { text: 'from: @ines' }],
  ['https://x.example/before:1', { text: 'https://x.example/before:1' }],
  ['   ', { text: '' }],
])('SRC-09: %j', (raw, expected) => {
  expect(take(raw)).toEqual(expected);
});

it('SRC-09: a very long text is read in linear time', () => {
  const long = 'from:@ines '.repeat(20_000) + '"'.repeat(20_001);
  const start = performance.now();
  take(long);
  expect(performance.now() - start).toBeLessThan(1_000);
});
```

**Tests.** `SRC-09: the query of PRD flow F6 becomes a phrase and two filters`; twelve more texts (capitals, no @,
unknown username, repeated words, impossible date, words inside quotes, an open quote, an address with `before:` in it);
`SRC-09: a very long text is read in linear time`.

**How to check it yourself.** `npx vitest run src/features/search/model/query-words.test.ts`; add a case of your own to
the table.

**Common mistakes.** Splitting at spaces first and looking for quotes later: `"from:@ines"` in quotes is text, not a
filter.

**Review checklist.** Unknown words are never dropped silently.

#### Step 2.3 — Snippets become `<mark>`, never HTML

**Why.** This is the security step of the milestone (BC-05, TRD 10.6): text that other people wrote, with markup, on a
page that holds your session.

**Concepts.** K5.

**Files.** `src/features/search/ui/Snippet.tsx`, `src/shared/content/attacks.test-data.ts` (new, with a test);
`src/shared/content/markdown.test.ts` (uses the shared list).

**Key code.** One small component. It has no string of HTML anywhere, so there is nothing to escape and nothing to
sanitize.

```tsx
// src/features/search/ui/Snippet.tsx
import type { TextPart } from '@/shared/api';

/**
 * SRC-04, BC-05, K5: a part of the message with the search words marked. The API sends the text already cut into parts.
 * Every part is a React text node and the only elements are <p> and <mark>: no HTML string exists here, so there is
 * nothing to sanitize (TRD 10.6).
 *
 * The <mark> has no padding and no other font weight on purpose: both would break the joined letters of a Persian or
 * Arabic word that is marked only in part.
 */
export function Snippet({ parts }: { readonly parts: readonly TextPart[] }) {
  return (
    <p
      dir="auto"
      className="line-clamp-4 wrap-anywhere whitespace-pre-wrap [unicode-bidi:plaintext]"
    >
      {parts.map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-xs bg-accent-soft text-on-accent-soft">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}
```

```ts
// src/shared/content/attacks.test-data.ts
/** Texts that try to become HTML or script (TRD 10.6). Every place that shows message text is tested with all of them. */
export const ATTACKS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '[click](javascript:alert(1))',
  '[click](JaVaScRiPt:alert(1))',
  '[click](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)',
  '[click](vbscript:msgbox(1))',
  '<a href="javascript:alert(1)">x</a>',
  '<svg onload=alert(1)>',
  '<iframe src="https://evil.example"></iframe>',
  '<div style="position:fixed;inset:0">overlay</div>',
] as const;
```

```tsx
// src/features/search/ui/Snippet.test.tsx
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TextPart } from '@/shared/api';
import { ATTACKS } from '@/shared/content/attacks.test-data';
import { Snippet } from './Snippet';

const elements = (root: HTMLElement) =>
  [...root.querySelectorAll('*')].map((element) => element.tagName);
/** Cut a text into parts of `size` characters; every second part is a match. */
const cut = (text: string, size: number): TextPart[] =>
  Array.from({ length: Math.ceil(text.length / size) }, (_, i) => ({
    text: text.slice(i * size, (i + 1) * size),
    match: i % 2 === 1,
  }));

it('SRC-04: matches are <mark> elements; the text around them is unchanged', () => {
  const { container } = render(
    <Snippet
      parts={[
        { text: 'Our ', match: false },
        { text: 'release plan', match: true },
        { text: ' for\nبرنامه.', match: false },
      ]}
    />,
  );
  expect(container.querySelector('mark')?.textContent).toBe('release plan');
  expect(container.textContent).toBe('Our release plan for\nبرنامه.');
  expect(container.querySelector('p')).toHaveAttribute('dir', 'auto');
});

describe('TRD 10.6: a snippet never creates an element other than <mark>', () => {
  const wrapped = ATTACKS.map((attack) => `plan ${attack} برنامه`);
  it.each([...ATTACKS, ...wrapped])('%s', (text) => {
    // No match, everything a match, and tags cut in the middle by the marks.
    for (const parts of [
      [{ text, match: false }],
      [{ text, match: true }],
      cut(text, 3),
      cut(text, Math.ceil(text.length / 2)),
    ]) {
      const { container, unmount } = render(<Snippet parts={parts} />);
      expect(new Set(elements(container))).toEqual(
        new Set(parts.some((part) => part.match) ? ['P', 'MARK'] : ['P']),
      );
      expect(container.textContent).toBe(text); // shown as written, tags included
      unmount();
    }
  });
});
```

```diff
diff --git a/src/shared/content/markdown.test.ts b/src/shared/content/markdown.test.ts
--- a/src/shared/content/markdown.test.ts
+++ b/src/shared/content/markdown.test.ts
@@ -1,4 +1,5 @@
 import { describe, expect, it } from 'vitest';
+import { ATTACKS } from './attacks.test-data';
 import { renderMessageMarkdown, sanitizeHtml } from './markdown';
 
 function render(text: string): HTMLElement {
@@ -60,20 +61,7 @@ describe('message Markdown (CHT-04)', () => {
 });
 
 describe('XSS protection (TRD 10.6)', () => {
-  const attacks = [
-    '<script>alert(1)</script>',
-    '<img src=x onerror=alert(1)>',
-    '[click](javascript:alert(1))',
-    '[click](JaVaScRiPt:alert(1))',
-    '[click](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)',
-    '[click](vbscript:msgbox(1))',
-    '<a href="javascript:alert(1)">x</a>',
-    '<svg onload=alert(1)>',
-    '<iframe src="https://evil.example"></iframe>',
-    '<div style="position:fixed;inset:0">overlay</div>',
-  ];
-
-  it.each(attacks)('neutralizes %s', (attack) => {
+  it.each(ATTACKS)('neutralizes %s', (attack) => {
     const html = render(attack);
     expect(html.querySelector('script, img, svg, iframe, div, [style], [onerror], [onload]')).toBe(
       null,
```

**Tests.** `SRC-04: matches are <mark> elements; the text around them is unchanged`, also with a line break and Persian;
`TRD 10.6: a snippet never creates an element other than <mark>`: ten attacks, alone and inside a sentence, each as one
part, as one match, and with the marks in the middle of a tag.

**How to check it yourself.** `npx vitest run src/features/search`. For the feeling: join the parts in `Snippet.tsx` to
one string with `<mark>` in it and return that. React shows the characters `<mark>`, because a string is never markup.

**Common mistakes.** Padding on `<mark>`: it breaks joined Persian letters (Step 4.1 measures it). Trimming the parts:
the spaces between the words live in them.

**Review checklist.** No `dangerouslySetInnerHTML` (ESLint also says no); `dir="auto"` on the paragraph; the list of
attacks has all ten old entries.

### PR 03 — The search page (`mf8/pr03`)

#### Step 3.1 — The query, and forgetting hits after an exit

**Why.** The server refuses a conversation I left, but this browser still has its hits: in the cache, in an answer that
is on its way, and as a placeholder on the screen (SRC-07, client view).

**Concepts.** K2, K4. `useInfiniteQuery` (F2) keeps all loaded pages in one entry. `setQueriesData` changes every entry
under a prefix. `invalidateQueries` marks them as old; an entry on the screen is then read again, and a request that was
still running for it is aborted first.

**Files.** `src/shared/api/message-hits.ts`, `src/features/search/{model/results.ts,api/queries.ts}` (new, with tests);
`src/shared/api/index.ts`; `src/app/conversation-exit.ts` and its test.

**Key code.** `forgetConversationHits()` is three lines. Its comment says why each one is needed.

```diff
diff --git a/src/app/conversation-exit.ts b/src/app/conversation-exit.ts
--- a/src/app/conversation-exit.ts
+++ b/src/app/conversation-exit.ts
@@ -5,6 +5,7 @@ import {
   ErrorCodes,
   queryKeys,
   conversationOfKey,
+  forgetConversationHits,
   type Conversation,
 } from '@/shared/api';
 import {
@@ -68,6 +69,7 @@ export async function leaveConversation(
     await queryClient.cancelQueries({ queryKey: queryKeys.conversation(orgId, conversationId) });
     queryClient.removeQueries({ queryKey: queryKeys.conversation(orgId, conversationId) }); // detail, timeline, members
     drafts.forget(orgId, conversationId); // F7: no text of mine waits for a conversation I cannot see
+    forgetConversationHits(queryClient, orgId, conversationId); // F8 (SRC-07)
     // A REST page may have confirmed a rejoin while navigation was pending.
     const current = listedConversation(queryClient, orgId, conversationId);
     if (!current || !restoredAfterDeparture(queryClient, orgId, current))
```

```ts
// src/features/search/api/queries.ts
import { infiniteQueryOptions } from '@tanstack/react-query';
import {
  checkMessage,
  queryKeys,
  throughSearchGate,
  unwrapModel,
  writePeople,
  type LaloApiClient,
  type MessageSearchPage,
} from '@/shared/api';
import type { SearchQuery } from '../model/search-state';

const PAGE_SIZE = 20;
const FIRST_PAGE: string | null = null;

/**
 * SRC-02…SRC-05: message search with cursor pages. The key holds every parameter, so each search has its own entry and
 * Back shows the old one from the cache. The answer is a snapshot: real-time events do not change it (F8 Q11), only
 * lost access does (message-hits.ts).
 */
export function messageSearchQuery(api: LaloApiClient, orgId: string, query: SearchQuery) {
  return infiniteQueryOptions({
    queryKey: queryKeys.messageSearch(orgId, query),
    queryFn: ({ pageParam, signal, client }) =>
      throughSearchGate(signal, async () => {
        const page = await unwrapModel<MessageSearchPage>(
          api.GET('/v1/orgs/{orgId}/search/messages', {
            params: {
              path: { orgId },
              query: {
                ...query,
                limit: PAGE_SIZE,
                ...(pageParam === null ? {} : { cursor: pageParam }),
              },
            },
            signal,
          }),
        );
        signal.throwIfAborted();
        page.items.forEach(checkMessage); // FE-ADR-010: `seq` goes into a URL and back
        writePeople(client, orgId, page.people);
        return page;
      }),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: 30_000, // F8 Q10: Back from a result must not cost one of 30 searches per page
  });
}
```

```ts
// src/features/search/model/results.ts
import type { MessageHit, SearchPages } from '@/shared/api';

/** Every loaded hit once. Pages are live: a new message can move a hit from page 1 to page 2 (backend TRD 9.2). */
export function hitsOf(data: SearchPages): readonly MessageHit[] {
  const seen = new Set<string>();
  return data.pages.flatMap((page) =>
    page.items.filter((hit) => {
      if (seen.has(hit.messageId)) return false;
      seen.add(hit.messageId);
      return true;
    }),
  );
}
```

```ts
// src/shared/api/message-hits.ts
import type { QueryClient } from '@tanstack/react-query';
import type { MessageHit, MessageSearchPage } from './models';
import { queryKeys } from './query-keys';

/**
 * Search hits in the cache, and how they are forgotten (SRC-07, client view; TRD 7.9). This lives in shared/api, not in
 * features/search, because the conversation exit is part of the start of the app: importing the feature there would
 * load the whole search page with every visit.
 */

/** The cached value of a message search (TanStack's InfiniteData), written out so that model/ code can use it. */
export interface SearchPages {
  pages: MessageSearchPage[];
  pageParams: unknown[];
}

/** Drop the hits of one conversation. Unchanged pages keep their object; without such a hit, `data` itself comes back. */
export function withoutConversation(data: SearchPages, conversationId: string): SearchPages {
  const gone = (hit: MessageHit) => hit.conversationId.toLowerCase() === conversationId;
  if (!data.pages.some((page) => page.items.some(gone))) return data;
  return {
    ...data,
    pages: data.pages.map((page) =>
      page.items.some(gone) ? { ...page, items: page.items.filter((hit) => !gone(hit)) } : page,
    ),
  };
}

/** "No page yet": the results show "Searching…" for it, and a refetch loads page 1. */
const NO_PAGES: SearchPages = { pages: [], pageParams: [] };

/**
 * I left the conversation or was removed. Its hits leave every cached search at once.
 *
 * Two places are out of reach of a plain cache update:
 * - An answer on its way may bring the hits back, because the server checked my access before I left. A search on
 *   screen is invalidated, so it asks again, and TanStack aborts the request that is still running.
 * - A search without an answer shows the old results as a placeholder (K4), which TanStack keeps in the component. Such
 *   a search gets "no page yet" as data: real data replaces a placeholder at once.
 */
export function forgetConversationHits(
  client: QueryClient,
  orgId: string,
  conversationId: string,
): void {
  const queryKey = queryKeys.messageSearchAll(orgId);
  client.setQueriesData<SearchPages>({ queryKey }, (data) =>
    data === undefined ? NO_PAGES : withoutConversation(data, conversationId),
  );
  void client.invalidateQueries({ queryKey });
}
```

```diff
diff --git a/src/shared/api/index.ts b/src/shared/api/index.ts
--- a/src/shared/api/index.ts
+++ b/src/shared/api/index.ts
@@ -32,3 +32,5 @@ export * from './people';
 export { replaceInPages } from './pages';
 
 export * from './chat';
+
+export { forgetConversationHits, type SearchPages } from './message-hits'; // F8 (SRC-07)
```

```diff
diff --git a/src/app/conversation-exit.test.ts b/src/app/conversation-exit.test.ts
--- a/src/app/conversation-exit.test.ts
+++ b/src/app/conversation-exit.test.ts
@@ -135,3 +135,22 @@ it('TRD 7.9: a conversation that is gone takes only its own draft with it', asyn
   expect([drafts.get('o', 'c'), drafts.get('o', 'b')]).toEqual(['', 'y']);
   drafts.clear();
 });
+
+it('SRC-07: a conversation that is gone takes its search hits with it, not the hits of others', async () => {
+  const queryClient = new QueryClient();
+  const key = queryKeys.messageSearch('o', { q: 'plan' });
+  const hit = (conversationId: string) => ({ messageId: `m-${conversationId}`, conversationId });
+  queryClient.setQueryData(key, {
+    pages: [{ items: [hit('g'), hit('b')], nextCursor: null, people: [] }],
+    pageParams: [null],
+  });
+  const deps = {
+    queryClient,
+    currentPath: () => '/o/o/search',
+    navigate: vi.fn(() => Promise.resolve()),
+    notify: vi.fn(),
+  };
+  await exitGroup(deps, 'o', 'g', 'removed');
+  expect(queryClient.getQueryData(key)).toMatchObject({ pages: [{ items: [hit('b')] }] });
+  expect(deps.navigate).not.toHaveBeenCalled(); // the search page stays open
+});
```

```ts
// src/features/search/api/queries.test.ts
import { QueryClient, InfiniteQueryObserver } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createApiClient, forgetConversationHits } from '@/shared/api';
import { hitsOf } from '../model/results';
import { messageSearchQuery } from './queries';

const hit = (messageId: string, conversationId: string) => ({
  messageId,
  conversationId,
  seq: 1,
  senderId: 's',
  createdAt: '2026-12-10T08:00:00Z',
  editedAt: null,
  snippet: [{ text: 'plan', match: true }],
});
const page = (...items: ReturnType<typeof hit>[]) => ({ items, nextCursor: null, people: [] });

it('SRC-07: an answer from before the exit never arrives; a search on screen asks again', async () => {
  const client = new QueryClient();
  const signals: AbortSignal[] = [];
  const answers = [page(hit('1', 'gone')), page(hit('2', 'kept'))];
  const api = createApiClient({
    baseUrl: '/',
    fetch: (request, init) =>
      new Promise((resolve, reject) => {
        const signal = init?.signal ?? request.signal;
        signals.push(signal);
        signal.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
        const answer = answers[signals.length - 1];
        // The first answer would come after the exit; the second one comes at once.
        setTimeout(
          () => {
            resolve(Response.json(answer));
          },
          signals.length === 1 ? 50 : 0,
        );
      }),
  });
  const observer = new InfiniteQueryObserver(
    client,
    messageSearchQuery(api, 'o', { q: 'plan', sort: 'relevance' }),
  );
  const stop = observer.subscribe(() => undefined);
  await vi.waitFor(() => {
    expect(signals).toHaveLength(1);
  });
  forgetConversationHits(client, 'o', 'gone');
  expect(signals[0]?.aborted).toBe(true);
  await vi.waitFor(() => {
    expect(
      observer.getCurrentResult().data && hitsOf(observer.getCurrentResult().data!),
    ).toMatchObject([{ messageId: '2' }]);
  });
  expect(signals).toHaveLength(2);
  stop();
});
```

```ts
// src/features/search/model/results.test.ts
import { expect, it } from 'vitest';
import type { MessageHit } from '@/shared/api';
import { hitsOf } from './results';

const hit = (messageId: string): MessageHit => ({
  messageId,
  conversationId: 'c',
  seq: 1,
  senderId: 's',
  createdAt: '2026-12-10T08:00:00Z',
  editedAt: null,
  snippet: [{ text: 'plan', match: true }],
});
const page = (...ids: string[]) => ({ items: ids.map(hit), nextCursor: null, people: [] });

it('SRC-05: a hit that moved to the next page shows once', () => {
  const pages = { pages: [page('1', '2'), page('2', '3')], pageParams: [null, 'c1'] };
  expect(hitsOf(pages).map((h) => h.messageId)).toEqual(['1', '2', '3']);
});
```

```ts
// src/shared/api/message-hits.test.ts
import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { forgetConversationHits, withoutConversation, type SearchPages } from './message-hits';
import type { MessageHit } from './models';
import { queryKeys } from './query-keys';

const hit = (messageId: string, conversationId: string): MessageHit => ({
  messageId,
  conversationId,
  seq: 1,
  senderId: 's',
  createdAt: '2026-12-10T08:00:00Z',
  editedAt: null,
  snippet: [{ text: 'plan', match: true }],
});
const data = (...pages: MessageHit[][]): SearchPages => ({
  pages: pages.map((items) => ({ items, nextCursor: null, people: [] })),
  pageParams: pages.map(() => null),
});
const idsOf = (pages: SearchPages | undefined) =>
  pages?.pages.flatMap((page) => page.items.map((h) => h.messageId));

it('SRC-07: only the hits of the lost conversation go; everything else keeps its object', () => {
  const pages = data([hit('1', 'a')], [hit('2', 'A'), hit('3', 'b')]);
  const next = withoutConversation(pages, 'a');
  expect(idsOf(next)).toEqual(['3']);
  expect(withoutConversation(pages, 'c')).toBe(pages);
  expect(withoutConversation(next, 'a')).toBe(next);
  expect(withoutConversation(pages, 'b').pages[0]).toBe(pages.pages[0]);
});

it('SRC-07: lost access takes the hits out of every cached search of that organization only', () => {
  const client = new QueryClient();
  const searches = [
    ['o', 'plan'],
    ['o', 'date'],
    ['other', 'plan'],
  ] as const;
  for (const [orgId, q] of searches)
    client.setQueryData(
      queryKeys.messageSearch(orgId, { q }),
      data([hit('1', 'gone'), hit('2', 'kept')]),
    );
  forgetConversationHits(client, 'o', 'gone');
  expect(
    searches.map(([orgId, q]) => idsOf(client.getQueryData(queryKeys.messageSearch(orgId, { q })))),
  ).toEqual([['2'], ['2'], ['1', '2']]);
});
```

**Tests.** `SRC-05: a hit that moved to the next page shows once`; `SRC-07: only the hits of the lost conversation go…`;
`SRC-07: lost access takes the hits out of every cached search of that organization only`; `SRC-07: an answer from
before the exit never arrives; a search on screen asks again`; `SRC-07: a conversation that is gone takes its search
hits with it…`.

**How to check it yourself.** `npx vitest run src/shared/api src/features/search src/app/conversation-exit.test.ts`.
Then comment out the `invalidateQueries` line in `message-hits.ts` and run it again: two tests fail. The old answer
arrives, and the lost hits stay on the screen. The same two fail when you replace `NO_PAGES` with `undefined`.

**Common mistakes.** Believing that a clean cache is a clean screen. During planning, a test showed the text of a lost
group on the page although every cache entry was clean: TanStack keeps a placeholder in the component. That is why a
search without an answer gets "no page yet" as real data here; real data replaces a placeholder at once. Importing
`forgetConversationHits()` from the feature: it works, and the first page load gets the whole search page.

**Review checklist.** Other organizations keep their results; `seq` is checked at the boundary (FE-ADR-010).

#### Step 3.2 — The results

**Why.** One row must say who, where and when, and take the person to the message.

**Concepts.** K4, K6. The row is a real `<a>` (React Router's `Link`): keyboard, middle click and "copy link" work
without code.

**Files.** `src/features/search/ui/{SearchResult,SearchResults}.tsx`,
`src/features/conversations/ui/{use-conversation-place,use-conversation-choices}.ts` (new);
`src/features/conversations/index.ts`.

**Key code.** `useConversationPlace()` takes the name from the sidebar list and reads the detail only when it is not
there ([Q5](#q5--the-name-of-the-conversation-of-a-result-suggestion)).

```ts
// src/features/conversations/ui/use-conversation-choices.ts
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { NO_PEOPLE, peopleQuery, personName, useApiClient, type Conversation } from '@/shared/api';
import { labelText, memberLabel } from '@/features/members';
import { conversationsQuery } from '../api/queries';

export interface ConversationChoice {
  readonly id: string;
  readonly kind: Conversation['kind'];
  readonly otherUserId: string | null;
  readonly name: string;
}

const NONE: readonly Conversation[] = [];

/** The conversations of the sidebar as plain choices, for a <select>: groups first, then direct messages (F6 Q15). */
export function useConversationChoices(orgId: string): readonly ConversationChoice[] {
  const { t } = useTranslation();
  const api = useApiClient();
  const items =
    useQuery({ ...conversationsQuery(api, orgId), select: (s) => s.items }).data ?? NONE;
  const people = useQuery(peopleQuery(orgId)).data ?? NO_PEOPLE;
  const nameOf = (c: Conversation) => {
    if (c.kind === 'GROUP') return c.name ?? '';
    const person =
      people[c.otherUserId ?? ''] ?? (c.otherUser === null ? undefined : personName(c.otherUser));
    if (person === undefined) return t('people.removedMember');
    const label = memberLabel(person);
    return (
      labelText(label) ??
      t(label.kind === 'deleted' ? 'people.deletedUser' : 'people.removedMember')
    );
  };
  const choice = (c: Conversation): ConversationChoice => ({
    id: c.id,
    kind: c.kind,
    otherUserId: c.otherUserId,
    name: nameOf(c),
  });
  return [
    ...items.filter((c) => c.kind === 'GROUP').map(choice),
    ...items.filter((c) => c.kind === 'DIRECT').map(choice),
  ];
}
```

```ts
// src/features/conversations/ui/use-conversation-place.ts
import { useQuery } from '@tanstack/react-query';
import { personName, useApiClient, type Conversation } from '@/shared/api';
import { useLabelString, usePerson } from '@/features/members';
import { conversationQuery, conversationsQuery } from '../api/queries';

export interface ConversationPlace {
  readonly kind: Conversation['kind'];
  /** The group name, or the label of the other person (TRD 8.11). User content: put it into a <bdi>. */
  readonly name: string;
}

/**
 * The name of a conversation that is not open, for example the place of a search result. The sidebar list usually has
 * it; otherwise the detail is read once (F8 Q5). Null while it loads.
 */
export function useConversationPlace(
  orgId: string,
  conversationId: string,
): ConversationPlace | null {
  const api = useApiClient();
  const id = conversationId.toLowerCase();
  const list = useQuery({
    ...conversationsQuery(api, orgId),
    select: (state) => state.items.find((c) => c.id === id) ?? null,
  });
  const detail = useQuery({
    ...conversationQuery(api, orgId, id),
    enabled: id !== '' && list.data === null, // the list is loaded and does not have it
  });
  const conversation = list.data ?? detail.data;
  const peer = usePerson(
    orgId,
    conversation?.otherUserId ?? '',
    conversation?.otherUser ? personName(conversation.otherUser) : undefined,
  );
  const peerLabel = useLabelString(peer);
  if (conversation === undefined) return null;
  return {
    kind: conversation.kind,
    name: conversation.kind === 'GROUP' ? (conversation.name ?? '') : peerLabel,
  };
}
```

```tsx
// src/features/search/ui/SearchResult.tsx
import type { ParseKeys } from 'i18next';
import { memo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useConversationPlace } from '@/features/conversations';
import { MemberName, usePerson } from '@/features/members';
import type { MessageHit } from '@/shared/api';
import { Snippet } from './Snippet';

export interface SearchResultProps {
  readonly orgId: string;
  readonly meId: string;
  readonly hit: MessageHit;
  readonly formatDateTime: (iso: string) => string;
}

/**
 * One result (SRC-04): who, where, when and the snippet. The whole row is a real link to `?seq=<n>` (CHT-09, F4 Q13),
 * so the keyboard, "open in a new tab" and Back work without code. memo (TRD 8.7): `hit` is the cached object.
 */
export const SearchResult = memo(function SearchResult({
  orgId,
  meId,
  hit,
  formatDateTime,
}: SearchResultProps) {
  const { t } = useTranslation();
  const sender = usePerson(orgId, hit.senderId);
  const place = useConversationPlace(orgId, hit.conversationId);
  const mine = hit.senderId.toLowerCase() === meId.toLowerCase();
  return (
    <li>
      <Link
        to={`/o/${orgId}/c/${hit.conversationId}?seq=${String(hit.seq)}`}
        className="flex flex-col gap-1 px-4 py-3 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink-muted">
          <span className="font-semibold text-ink">
            {mine ? (
              t('people.you')
            ) : sender === undefined ? (
              t('people.removedMember')
            ) : (
              <MemberName person={sender} />
            )}
          </span>{' '}
          {place !== null && (
            <span>
              <Trans<ParseKeys>
                i18nKey={place.kind === 'GROUP' ? 'search.inGroup' : 'search.inDirect'}
                values={{ name: place.name }}
                components={{ name: <bdi /> }}
              />
            </span>
          )}{' '}
          <time dateTime={hit.createdAt}>{formatDateTime(hit.createdAt)}</time>
        </span>
        <Snippet parts={hit.snippet} />
      </Link>
    </li>
  );
});
```

```tsx
// src/features/search/ui/SearchResults.tsx
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useApiClient, useSearchPause } from '@/shared/api';
import { createDateTimeFormatter } from '@/shared/lib/datetime';
import { InlineError, SelectField } from '@/shared/ui';
import { messageSearchQuery } from '../api/queries';
import { hitsOf } from '../model/results';
import type { SearchQuery, SearchSort } from '../model/search-state';
import { SearchResult } from './SearchResult';

export interface SearchResultsProps {
  readonly orgId: string;
  readonly meId: string;
  readonly timeZone: string;
  readonly query: SearchQuery;
  readonly onSort: (sort: SearchSort) => void;
}

/** The answer of one search (SRC-04, SRC-05). The parent renders it only when there is something to search for. */
export function SearchResults({ orgId, meId, timeZone, query, onSort }: SearchResultsProps) {
  const { t } = useTranslation();
  const search = useInfiniteQuery({
    ...messageSearchQuery(useApiClient(), orgId, query),
    placeholderData: keepPreviousData, // the old results stay while a changed search loads (K4)
  });
  const seconds = useSearchPause();
  const paused = seconds > 0 && search.isFetching;
  const formatDateTime = useMemo(() => createDateTimeFormatter(timeZone), [timeZone]);
  const hits = search.data === undefined ? [] : hitsOf(search.data);
  const failed = search.isError && !paused;
  // No pages: lost access emptied this search, and its new answer is on the way (message-hits.ts).
  const loading =
    !failed && (search.isPending || search.isPlaceholderData || search.data?.pages.length === 0);

  const status = paused
    ? t('search.paused')
    : failed
      ? '' // the InlineError is an alert
      : loading
        ? t('search.searching')
        : hits.length === 0 && !search.hasNextPage // a page can be empty while more pages follow (backend TRD 9.2)
          ? t('search.empty')
          : t('search.shown', { count: hits.length });
  return (
    <section aria-label={t('search.results')} aria-busy={loading} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-ink-muted">
          <span role="status">{status}</span>
          {/* Not in the live region: a screen reader would read every second. */}
          {paused && <span aria-hidden="true"> {t('search.pausedFor', { seconds })}</span>}
        </p>
        {query.q !== undefined && ( // filters alone: always the newest first
          <SelectField
            label={t('search.sort')}
            value={query.sort}
            options={(['relevance', 'date'] as const).map((value) => ({
              value,
              label: t(`search.sortBy.${value}`),
            }))}
            onChange={(event) => {
              onSort(event.target.value === 'date' ? 'date' : 'relevance');
            }}
          />
        )}
      </div>
      {hits.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {hits.map((hit) => (
            <SearchResult
              key={hit.messageId}
              orgId={orgId}
              meId={meId}
              hit={hit}
              formatDateTime={formatDateTime}
            />
          ))}
        </ul>
      )}
      {failed && (
        <InlineError
          error={search.error}
          onRetry={() => {
            if (search.isFetchNextPageError) void search.fetchNextPage();
            else void search.refetch();
          }}
        />
      )}
      {search.hasNextPage && !failed && !search.isPlaceholderData && (
        <button
          type="button"
          disabled={search.isFetchingNextPage}
          onClick={() => {
            void search.fetchNextPage();
          }}
          className="self-start rounded-md border border-line px-3 py-2"
        >
          {search.isFetchingNextPage ? t('search.loadingMore') : t('search.showMore')}
        </button>
      )}
    </section>
  );
}
```

```diff
diff --git a/src/features/conversations/index.ts b/src/features/conversations/index.ts
--- a/src/features/conversations/index.ts
+++ b/src/features/conversations/index.ts
@@ -10,3 +10,7 @@ export * from './ui/ConversationHeader';
 
 export * from './api/use-mark-read';
 export * from './model/neighbour';
+
+// F8: names of conversations that are not open (search results, the "In" filter)
+export { useConversationPlace } from './ui/use-conversation-place';
+export { useConversationChoices, type ConversationChoice } from './ui/use-conversation-choices';
```

**Tests.** In Step 3.3 (`MessageSearch.test.tsx`), because rows need a search around them.

**How to check it yourself.** `npm run verify:fast`. The rows are on the screen from Step 3.4 on.

**Common mistakes.** Saying "No messages found" because the page is empty: the server may have taken deleted messages
out of it while more pages follow. Only a missing cursor ends the list. Putting the seconds of the wait into the
`role="status"` element: a screen reader would read every second. A `<button>` with `navigate()` instead of a link: no
"open in a new tab".

**Review checklist.** Sender by TRD 8.11, "You" for me; the group name inside `<bdi>`; `SearchResult` gets no inline
callback.

#### Step 3.3 — The form, and the URL as the source

**Why.** The page must survive reload, Back and a shared link, and the form must follow.

**Concepts.** K3, K8. `useFieldErrors()` (F2) shows an error and moves the focus to the field. A hidden field cannot
take the focus, so on a phone `flushSync` (F7) opens the filters first.

**Files.** `src/features/search/ui/{SearchForm,MessageSearch}.tsx`, `MessageSearch.test.tsx` and
`src/features/search/index.ts` (new).

**Key code.** `MessageSearch` is short on purpose: the URL goes in, the form writes the URL, the results read it.

```tsx
// src/features/search/ui/MessageSearch.tsx
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { queryKeys } from '@/shared/api';
import {
  isSearch,
  parseSearch,
  toApiQuery,
  toUrlParams,
  type SearchState,
} from '../model/search-state';
import { SearchForm } from './SearchForm';
import { SearchResults } from './SearchResults';

/**
 * Message search (SRC-02…SRC-05, TRD 8.1). The address bar is the only place that holds the search that runs (K3): the
 * form writes it, the results read it. So reload, Back, Forward and a copied link all work.
 */
export function MessageSearch({
  orgId,
  meId,
  timeZone,
}: {
  readonly orgId: string;
  readonly meId: string;
  readonly timeZone: string;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseSearch(params), [params]);
  const query = useMemo(() => toApiQuery(state, timeZone), [state, timeZone]);
  const onSearch = useCallback(
    (next: SearchState) => {
      const address = toUrlParams(next);
      if (address.toString() !== toUrlParams(state).toString()) setParams(address);
      // The same search again means "look again": start over from page 1.
      else if (isSearch(next))
        void client.resetQueries({ queryKey: queryKeys.messageSearch(orgId, query), exact: true });
    },
    [client, orgId, query, setParams, state],
  );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <SearchForm orgId={orgId} meId={meId} state={state} onSearch={onSearch} />
      {!isSearch(state) ? (
        <p className="text-ink-muted">{t('search.start')}</p>
      ) : (
        <SearchResults
          orgId={orgId}
          meId={meId}
          timeZone={timeZone}
          query={query}
          onSort={(sort) => {
            onSearch({ ...state, sort });
          }}
        />
      )}
    </div>
  );
}
```

```tsx
// src/features/search/ui/SearchForm.tsx
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useConversationChoices, useConversationPlace } from '@/features/conversations';
import { MemberCombobox, MemberName, useLabelString, usePerson } from '@/features/members';
import { queryKeys, type People } from '@/shared/api';
import { ChevronIcon, SelectField, TextField, useFieldErrors } from '@/shared/ui';
import { takeQueryWords } from '../model/query-words';
import {
  ANYWHERE,
  EMPTY_SEARCH,
  checkSearch,
  countFilters,
  toUrlParams,
  type SearchPlace,
  type SearchState,
} from '../model/search-state';

export interface SearchFormProps {
  readonly orgId: string;
  readonly meId: string;
  /** The search in the address bar. */
  readonly state: SearchState;
  readonly onSearch: (next: SearchState) => void;
}

const DAYS = ['after', 'before'] as const;

/**
 * Text and filters (SRC-03, SRC-09). The form keeps a draft; nothing is sent until Enter or "Search" (F8 Q8), then
 * the page puts the search into the address bar. Query words such as from:@ines move into the filters at that moment.
 */
export function SearchForm({ orgId, meId, state, onSearch }: SearchFormProps) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const { formRef, errors, show } = useFieldErrors();
  const filtersId = useId();
  const [filtersOpen, setFiltersOpen] = useState(false); // phones only: from 640 px the filters always show
  const [draft, setDraft] = useState(state);
  // Back, Forward and links change the address: show that search (K8, adjust state while rendering). A `key`
  // would do the same, but it would throw the text box away together with its focus.
  const address = toUrlParams(state).toString();
  const [shownAddress, setShownAddress] = useState(address);
  if (shownAddress !== address) {
    setShownAddress(address);
    setDraft(state);
  }
  const change = (part: Partial<SearchState>) => {
    setDraft((current) => ({ ...current, ...part }));
  };

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const { elements } = event.currentTarget;
    // A half-typed date has the value '' and says so only in `validity`.
    const badDays = DAYS.filter((name) => {
      const field = elements.namedItem(name);
      return field instanceof HTMLInputElement && field.validity.badInput;
    }).map((field) => ({ field, reason: 'INVALID_FORMAT' }));
    const people = client.getQueryData<People>(queryKeys.people(orgId)) ?? {};
    const words = takeQueryWords(
      draft.text,
      (username) =>
        Object.values(people).find((p) => p.status === 'ACTIVE' && p.username === username)
          ?.userId ?? null,
    );
    const next = { ...draft, ...words, sort: state.sort };
    const problems = [...badDays, ...checkSearch(next)];
    // show() moves the focus to the first wrong field: a hidden field cannot take it, so open the filters first.
    if (problems.some((p) => p.field !== 'q'))
      flushSync(() => {
        setFiltersOpen(true);
      });
    show(problems);
    if (problems.length > 0) return;
    setDraft(next); // also when the address stays the same
    onSearch(next);
  }

  return (
    <form
      ref={formRef}
      role="search"
      aria-label={t('search.title')}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4"
    >
      <TextField
        name="q"
        type="search"
        dir="auto"
        autoComplete="off"
        enterKeyHint="search"
        label={t('search.text')}
        hint={t('search.textHint')}
        error={errors.q && t(errors.q)}
        value={draft.text}
        onChange={(event) => {
          change({ text: event.target.value });
        }}
        // An empty search page starts in this box, not at its heading (TRD 8.8, F8 Q14).
        {...(address === '' ? { 'data-route-focus': 'field' } : {})}
      />
      <button
        type="button"
        aria-expanded={filtersOpen}
        aria-controls={filtersId}
        onClick={() => {
          setFiltersOpen(!filtersOpen);
        }}
        className="flex items-center gap-1 self-start rounded-md font-medium text-accent focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none sm:hidden"
      >
        {t('search.filters', { count: countFilters(draft) })}
        <ChevronIcon open={filtersOpen} />
      </button>
      <div
        id={filtersId}
        className={`${filtersOpen ? 'grid' : 'hidden'} grid-cols-1 gap-4 sm:grid sm:grid-cols-2`}
      >
        <FromFilter
          orgId={orgId}
          meId={meId}
          userId={draft.from}
          onChange={(from) => {
            change({ from });
          }}
        />
        <PlaceFilter
          orgId={orgId}
          place={draft.place}
          onChange={(place) => {
            change({ place });
          }}
        />
        {DAYS.map((name) => (
          <TextField
            key={name}
            name={name}
            type="date"
            label={t(`search.${name}`)}
            error={errors[name] && t(errors[name])}
            value={draft[name] ?? ''}
            onChange={(event) => {
              change({ [name]: event.target.value === '' ? null : event.target.value });
            }}
          />
        ))}
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {t('search.submit')}
        </button>
        <button
          type="button"
          onClick={() => {
            show([]);
            setDraft(EMPTY_SEARCH);
            onSearch(EMPTY_SEARCH);
          }}
          className="rounded-md border border-line px-4 py-2 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          {t('search.clear')}
        </button>
      </div>
    </form>
  );
}

/** "From": member search until a person is chosen, then that person with a button to remove them. */
function FromFilter(props: {
  readonly orgId: string;
  readonly meId: string;
  readonly userId: string | null;
  readonly onChange: (userId: string | null) => void;
}) {
  const { t } = useTranslation();
  const { orgId, userId, onChange } = props;
  const person = usePerson(orgId, userId ?? '');
  const label = useLabelString(person);
  const mine = userId?.toLowerCase() === props.meId.toLowerCase();
  // After a reload the name can be unknown until the first answer brings it.
  const name = mine ? t('people.you') : person === undefined ? t('people.someone') : label;
  // Choosing and removing replace the element that has the focus: move the focus to the new one.
  const input = useRef<HTMLInputElement>(null);
  const remove = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (userId === null ? input : remove).current?.focus();
  }, [userId]);
  const set = (next: string | null) => {
    moveFocus.current = true;
    onChange(next);
  };
  if (userId === null)
    return (
      <MemberCombobox orgId={orgId} label={t('search.from')} onChoose={set} inputRef={input} />
    );
  return (
    <div role="group" aria-label={t('search.from')} className="flex flex-col gap-1">
      <span aria-hidden="true" className="font-medium text-ink">
        {t('search.from')}
      </span>
      <span className="flex items-center justify-between gap-2 rounded-md border border-line bg-surface-muted py-1 ps-3 pe-1">
        <span className="min-w-0 truncate py-1">
          {mine || person === undefined ? name : <MemberName person={person} />}
        </span>
        <button
          ref={remove}
          type="button"
          aria-label={t('search.removeFrom', { name })}
          onClick={() => {
            set(null);
          }}
          className="rounded-full px-2 py-1 hover:bg-surface focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          <span aria-hidden="true">×</span>
        </button>
      </span>
    </div>
  );
}

const valueOf = (place: SearchPlace) =>
  place.kind === 'direct'
    ? `with:${place.userId}`
    : place.kind === 'conversation'
      ? `in:${place.conversationId}`
      : '';

/** "In": one select for both API filters, `with` (a DM partner) and `conversationId` (a group). */
function PlaceFilter(props: {
  readonly orgId: string;
  readonly place: SearchPlace;
  readonly onChange: (place: SearchPlace) => void;
}) {
  const { t } = useTranslation();
  const { orgId, place } = props;
  const partner = useLabelString(usePerson(orgId, place.kind === 'direct' ? place.userId : ''));
  const named = useConversationPlace(
    orgId,
    place.kind === 'conversation' ? place.conversationId : '',
  );
  const places: { place: SearchPlace; label: string }[] = [
    { place: ANYWHERE, label: t('search.anywhere') },
  ];
  for (const c of useConversationChoices(orgId)) {
    if (c.kind === 'GROUP')
      places.push({
        place: { kind: 'conversation', conversationId: c.id },
        label: t('search.groupPlace', { name: c.name }),
      });
    else if (c.otherUserId !== null)
      places.push({
        place: { kind: 'direct', userId: c.otherUserId },
        label: t('search.directPlace', { name: c.name }),
      });
  }
  // The address can name a conversation that the sidebar has not loaded: keep the choice visible.
  if (!places.some((p) => valueOf(p.place) === valueOf(place)))
    places.push({
      place,
      label:
        place.kind === 'direct'
          ? t('search.directPlace', { name: partner })
          : t(named?.kind === 'DIRECT' ? 'search.directPlace' : 'search.groupPlace', {
              name: named?.name ?? '…',
            }),
    });
  return (
    <SelectField
      name="place"
      label={t('search.place')}
      value={valueOf(place)}
      options={places.map((p) => ({ value: valueOf(p.place), label: p.label }))}
      onChange={(event) => {
        const chosen = places.find((p) => valueOf(p.place) === event.target.value);
        if (chosen !== undefined) props.onChange(chosen.place);
      }}
    />
  );
}
```

```ts
// src/features/search/index.ts
// Public API of the search feature (F8): message search. It may import conversations, members and organizations; only
// app/ imports it (TRD 6.2). Member search lives in features/members, because groups needs it too.
export { MessageSearch } from './ui/MessageSearch';
```

```tsx
// src/features/search/ui/MessageSearch.test.tsx
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  forgetConversationHits,
  queryKeys,
  searchGate,
  writePeople,
  type Conversation,
} from '@/shared/api';
import { firstPage } from '@/features/conversations';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { MessageSearch } from './MessageSearch';

const ME = '00000000-0000-4000-8000-100000000004';
const INES = '00000000-0000-4000-8000-100000000005';
const GROUP = '0193a2c4-0000-7000-8000-00000000c004';
const DM = '0193a2c4-0000-7000-8000-00000000c003';

const conversation = (id: string, part: Partial<Conversation>): Conversation => ({
  id,
  kind: 'GROUP',
  name: null,
  createdAt: '2026-12-08T10:00:00Z',
  creatorId: null,
  memberCount: 2,
  otherUserId: null,
  otherUser: null,
  lastSeq: 1,
  lastMessageAt: null,
  lastReadSeq: 1,
  unreadCount: 0,
  lastMessage: null,
  ...part,
});
const hit = (messageId: string, conversationId: string, text = 'release plan') => ({
  messageId,
  conversationId,
  seq: 71,
  senderId: INES,
  createdAt: '2026-12-10T08:07:00Z',
  editedAt: null,
  snippet: [
    { text: text.slice(0, 7), match: true },
    { text: text.slice(7), match: false },
  ],
});
const answer = (items: unknown[], nextCursor: string | null = null) =>
  Response.json({
    items,
    nextCursor,
    people: [{ userId: INES, username: 'ines', nickname: null, status: 'ACTIVE' }],
  });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  searchGate.clear();
  vi.useRealTimers();
});
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

/** The fake server records each search; the test answers it with `sent[i].answer(...)`. */
function setup(address = '') {
  const sent: { params: Record<string, string>; answer: (response: Response) => void }[] = [];
  const { wrapper, queryClient } = withQuery(
    (request, init) =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
        sent.push({
          params: Object.fromEntries(new URL(request.url).searchParams),
          answer: resolve,
        });
      }),
  );
  queryClient.setQueryData(
    queryKeys.conversations('o'),
    firstPage(
      {
        items: [
          conversation(GROUP, { name: 'تیم انتشار' }),
          conversation(DM, { kind: 'DIRECT', otherUserId: INES }),
        ],
        nextCursor: null,
      },
      0,
    ),
  );
  writePeople(queryClient, 'o', [
    { userId: INES, username: 'ines', nickname: null, status: 'ACTIVE' },
  ]);
  const router = createMemoryRouter(
    [{ path: '/search', element: <MessageSearch orgId="o" meId={ME} timeZone="Asia/Tehran" /> }],
    { initialEntries: [`/search${address}`] },
  );
  render(<RouterProvider router={router} />, { wrapper });
  return { router, sent, queryClient };
}
const field = (name: string) => screen.getByLabelText(name);
/** The status of the results; the "From" box has its own. */
const status = () =>
  within(screen.getByRole('region', { name: en.search.results })).getByRole('status');
const submit = () => {
  fireEvent.click(screen.getByRole('button', { name: en.search.submit }));
};

it('SRC-09: the query of flow F6 fills the filters, the address and the request', async () => {
  const { router, sent } = setup();
  expect(screen.getByText(en.search.start)).toBeVisible();
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: '"release plan" from:@ines after:2026-11-01' },
  });
  await settle(1_000);
  expect(sent).toHaveLength(0); // typing sends nothing
  submit();
  await settle();
  expect(router.state.location.search).toBe(`?q=%22release+plan%22&from=${INES}&after=2026-11-01`);
  expect(sent.map((s) => s.params)).toEqual([
    {
      q: '"release plan"',
      from: INES,
      after: '2026-10-31T20:30:00Z', // midnight in Tehran
      sort: 'relevance',
      limit: '20',
    },
  ]);
  expect(screen.getByRole('searchbox')).toHaveValue('"release plan"');
  expect(
    within(screen.getByRole('group', { name: en.search.from })).getByText('@ines'),
  ).toBeVisible();
  expect(field(en.search.after)).toHaveValue('2026-11-01');
});

it.each([
  [`in:${GROUP}`, { conversationId: GROUP }],
  [`with:${INES}`, { with: INES }],
])('SRC-03: the place %s becomes %j', async (value, params) => {
  const { sent } = setup('?q=plan');
  fireEvent.change(field(en.search.place), { target: { value } });
  submit();
  await settle();
  expect(sent.at(-1)?.params).toEqual({ q: 'plan', sort: 'relevance', limit: '20', ...params });
});

it('SRC-03: an empty search and dates in the wrong order show an error and send nothing', async () => {
  const { sent } = setup();
  submit();
  expect(screen.getByRole('searchbox')).toHaveAccessibleDescription(
    new RegExp(en.fields.q.NOT_BLANK),
  );
  expect(screen.getByRole('searchbox')).toHaveFocus();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'plan' } });
  fireEvent.change(field(en.search.after), { target: { value: '2026-12-01' } });
  fireEvent.change(field(en.search.before), { target: { value: '2026-12-01' } });
  submit();
  await settle();
  expect(field(en.search.before)).toHaveAccessibleDescription(en.fields.before.ORDER);
  expect(sent).toHaveLength(0);
});

it('SRC-03: filters alone are a search, newest first; there is no "Best match" to choose', async () => {
  const { router, sent } = setup(`?from=${INES}`);
  await settle();
  expect(sent[0]?.params).toEqual({ from: INES, sort: 'date', limit: '20' });
  expect(screen.queryByLabelText(en.search.sort)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: en.search.clear }));
  expect(router.state.location.search).toBe('');
  expect(screen.getByText(en.search.start)).toBeVisible();
});

it('SRC-05: a page without hits but with a cursor is not "nothing found"', async () => {
  const { sent } = setup('?q=plan');
  await settle();
  sent[0]?.answer(answer([], 'c1')); // the server took deleted messages out of the page
  await settle();
  expect(status()).toHaveTextContent(en.search.shown_zero);
  fireEvent.click(screen.getByRole('button', { name: en.search.showMore }));
  await settle();
  sent[1]?.answer(answer([]));
  await settle();
  expect(status()).toHaveTextContent(en.search.empty);
});

it('SRC-05: sort and pages; the old results stay until the new ones are here', async () => {
  const { router, sent } = setup('?q=plan');
  expect(status()).toHaveTextContent(en.search.searching);
  await settle();
  sent[0]?.answer(answer([hit('1', GROUP)], 'c1'));
  await settle();
  expect(status()).toHaveTextContent('1 message shown.');
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('href', `/o/o/c/${GROUP}?seq=71`);
  expect(link).toHaveTextContent('@ines in تیم انتشار December 10, 2026 at 11:37 AM');
  fireEvent.click(screen.getByRole('button', { name: en.search.showMore }));
  await settle();
  expect(sent[1]?.params).toMatchObject({ q: 'plan', cursor: 'c1' });
  sent[1]?.answer(answer([hit('1', GROUP), hit('2', DM)]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: en.search.showMore })).toBeNull();

  fireEvent.change(field(en.search.sort), { target: { value: 'date' } });
  await settle();
  expect(router.state.location.search).toBe('?q=plan&sort=date');
  expect(sent[2]?.params).toEqual({ q: 'plan', sort: 'date', limit: '20' }); // page 1 again
  expect(screen.getAllByRole('link')).toHaveLength(2);
  expect(screen.getByRole('region', { name: en.search.results })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  sent[2]?.answer(answer([]));
  await settle();
  expect(screen.queryByRole('link')).toBeNull();
  expect(status()).toHaveTextContent(en.search.empty);
});

it('TRD 7.1: Back shows the search before, in the form too, from the cache', async () => {
  const { router, sent } = setup('?q=plan');
  await settle();
  sent[0]?.answer(answer([hit('1', GROUP)]));
  await settle();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'budget' } });
  submit();
  await settle();
  sent[1]?.answer(answer([]));
  await settle();
  await act(() => router.navigate(-1));
  expect(screen.getByRole('searchbox')).toHaveValue('plan');
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(sent).toHaveLength(2);
  submit(); // the same search again asks the server again
  await settle();
  expect(sent).toHaveLength(3);
});

it('SRC-07: the hits of a lost conversation leave the screen, also while they are only a placeholder', async () => {
  const { sent, queryClient } = setup('?q=plan');
  await settle();
  sent[0]?.answer(answer([hit('1', GROUP, 'release secret'), hit('2', DM)]));
  await settle();
  fireEvent.change(field(en.search.sort), { target: { value: 'date' } });
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(2); // placeholder: the answer to "date" is on its way
  act(() => {
    forgetConversationHits(queryClient, 'o', GROUP);
  });
  await settle();
  expect(document.body).not.toHaveTextContent('secret');
  expect(status()).toHaveTextContent(en.search.searching);
  expect(sent).toHaveLength(3); // the search on screen asks again
  sent[2]?.answer(answer([hit('2', DM)]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(status()).toHaveTextContent('1 message shown.');
});

it('TRD 7.9: a 429 shows the wait and then searches again by itself', async () => {
  const { sent } = setup('?q=plan');
  await settle();
  sent[0]?.answer(
    new Response('{"code":"RATE_LIMITED"}', {
      status: 429,
      headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '7' },
    }),
  );
  await settle();
  expect(screen.getByRole('alert')).toBeVisible(); // retries are off in this test client
  fireEvent.click(screen.getByRole('button', { name: en.common.retry }));
  await settle();
  expect(status()).toHaveTextContent(en.search.paused);
  expect(screen.getByText('7 s')).toBeVisible();
  expect(sent).toHaveLength(1);
  await settle(7_000);
  expect(sent).toHaveLength(2);
  sent[1]?.answer(answer([hit('1', GROUP)]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
```

**Tests.** `SRC-09: the query of flow F6 fills the filters, the address and the request`; `SRC-03: the place %s becomes
%j`; `SRC-03: an empty search and dates in the wrong order…`; `SRC-03: filters alone are a search, newest first…`;
`SRC-05: a page without hits but with a cursor…`; `SRC-05: sort and pages; the old results stay…`; `TRD 7.1: Back shows
the search before, in the form too, from the cache`; `SRC-07: the hits of a lost conversation leave the screen, also
while they are only a placeholder`; `TRD 7.9: a 429 shows the wait and then searches again by itself`.

**How to check it yourself.** `npx vitest run src/features/search/ui`.

**Common mistakes.** Copying the URL into state in an effect: the old text flashes, and a fast typist loses a character.
Giving the form a `key`: the focus is lost after every search. Reading a half-typed date as "no date": a date field then
has the value `''`, and only `validity.badInput` tells the difference.

**Review checklist.** Nothing is sent while you type; searching the same thing again asks the server again, from page 1.

#### Step 3.4 — Route, link and focus

**Why.** The page needs an address (TRD 8.1), a way to it, and the caret in the right place.

**Concepts.** A `lazy` route (F2): the code of the page loads on the first visit, as its own chunk.

**Files.** `src/app/routes/SearchPage.tsx` (new); `src/app/router.tsx`, `src/app/shell/{OrgNav.tsx,use-route-focus.ts}`.

**Key code.**

```diff
diff --git a/src/app/router.tsx b/src/app/router.tsx
--- a/src/app/router.tsx
+++ b/src/app/router.tsx
@@ -84,6 +84,10 @@ export function createAppRouter(config: RuntimeConfig, deps: Parameters<typeof c
               path: 'members',
               lazy: async () => ({ Component: (await import('./routes/MembersPage')).MembersPage }),
             },
+            {
+              path: 'search',
+              lazy: async () => ({ Component: (await import('./routes/SearchPage')).SearchPage }),
+            },
 
             {
               path: 'settings',
```

```tsx
// src/app/routes/SearchPage.tsx
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { meQuery } from '@/features/profile';
import { MessageSearch } from '@/features/search';
import { useApiClient } from '@/shared/api';
import { PaneHeader } from '@/shared/ui';

export function SearchPage() {
  const { orgId = '' } = useParams();
  const { t } = useTranslation();
  const me = useQuery(meQuery(useApiClient())).data; // loaded by SignedInGate
  return (
    <>
      <PaneHeader title={t('search.title')} back={{ to: `/o/${orgId}`, label: t('shell.back') }} />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {me && <MessageSearch orgId={orgId} meId={me.userId} timeZone={me.timeZone} />}
      </div>
    </>
  );
}
```

```diff
diff --git a/src/app/shell/OrgNav.tsx b/src/app/shell/OrgNav.tsx
--- a/src/app/shell/OrgNav.tsx
+++ b/src/app/shell/OrgNav.tsx
@@ -5,6 +5,7 @@ import { useTranslation } from 'react-i18next';
 export function OrgNav({ orgId, role }: { readonly orgId: string; role: OrgRole }) {
   const { t } = useTranslation();
   const links = [
+    { to: `/o/${orgId}/search`, label: t('shell.search') },
     { to: `/o/${orgId}/members`, label: t('shell.members') },
     ...(can(role, 'invitations.manage')
       ? [{ to: `/o/${orgId}/invitations`, label: t('shell.invitations') }]
```

```diff
diff --git a/src/app/shell/use-route-focus.ts b/src/app/shell/use-route-focus.ts
--- a/src/app/shell/use-route-focus.ts
+++ b/src/app/shell/use-route-focus.ts
@@ -2,7 +2,8 @@ import { useEffect, useRef, type RefObject } from 'react';
 
 /**
  * TRD 8.8: after a navigation inside the shell, focus the heading of the visible pane — the main pane's h1,
- * or the switcher on the phone list pane. Not on the first render: on page load the browser starts at the
+ * or the switcher on the phone list pane. A page whose first task is one text box marks that box with
+ * `data-route-focus="field"` instead (F8: the empty search page). Not on the first render: on page load the browser starts at the
  * top. Comparing with the last path (not a "first render" flag) also keeps StrictMode's double effect quiet.
  */
 export function useRouteFocus(root: RefObject<HTMLElement | null>, pathname: string): void {
@@ -15,6 +16,8 @@ export function useRouteFocus(root: RefObject<HTMLElement | null>, pathname: str
     ].filter(
       (element) => element.getClientRects().length > 0, // visible: display:none has no boxes
     );
-    (targets.find((element) => element.closest('main') !== null) ?? targets[0])?.focus();
+    const inMain = targets.filter((element) => element.closest('main') !== null);
+    const field = inMain.find((element) => element.dataset.routeFocus === 'field');
+    (field ?? inMain[0] ?? targets[0])?.focus();
   }, [pathname, root]);
 }
```

**Tests.** In Steps 4.1 and 4.2.

**How to check it yourself.** `npm run dev`, open "Search messages": the caret is in the box. DevTools › Network: a file
`SearchPage-….js` loads at the first click only. Search for a word: the address changes; the request answers 404 until
backend milestone 17 runs there. Press Back and Forward, and watch the form follow the address.

**Common mistakes.** `autoFocus` on the box: it would also take the focus when you come back to old results.

**Review checklist.** Other pages still focus their `h1`; `npm run check:bundle` shows the entry chunk under 170 KiB.

### PR 04 — End-to-end specs for messages (`mf8/pr04`)

#### Step 4.1 — Filters, pages, the jump, direction, phone

**Why.** The deliverable says "a result opens the conversation at the right row". Only a browser has rows and a
viewport.

**Concepts.** None new.

**Files.** `e2e/search/messages.spec.ts` (new).

**Key code and tests.** The conversation of the paging test has 5,000 messages, and the found one is number 1,234.

```ts
// e2e/search/messages.spec.ts
import { test, expect, type Translate } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
import { AHMED, DM_AHMED, DM_SARA, GROUP_RELEASE, SARA } from '../support/chat-data';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

const results = (page: Page, t: Translate) =>
  page.getByRole('region', { name: t('search.results') });
const hits = (page: Page, t: Translate) => results(page, t).getByRole('listitem');
const words = (page: Page, t: Translate) => page.getByRole('searchbox', { name: t('search.text') });
/** The parameters of the last message search, without the page size. */
function lastSearch(api: FakeApi) {
  const { limit, ...params } = Object.fromEntries(
    api.search.requests.filter((r) => r.kind === 'messages').at(-1)?.params ?? [],
  );
  expect(limit).toBe('20');
  return params;
}

test('SRC-09: "release plan" from:@sara after:… fills the filters and finds only her messages (flow F6)', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.profile.timeZone = 'Asia/Tehran';
  api.conversations.receive(DM_SARA, 'The **release plan** is ready.');
  api.conversations.receive(DM_AHMED, 'Is the release plan ready?');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page
    .getByRole('navigation')
    .getByRole('link', { name: t('shell.search') })
    .click();
  await expect(words(page, t)).toBeFocused(); // an empty search page starts in its box
  await expect(page.getByText(t('search.start'))).toBeVisible();
  await expectNoA11yViolations(page);
  await page.keyboard.type('"release plan" from:@sara after:2026-12-01');
  await page.keyboard.press('Enter');

  await expect(hits(page, t)).toHaveCount(1);
  await expect(hits(page, t)).toContainText('Sara');
  await expect(hits(page, t).locator('mark')).toHaveText('release plan');
  expect(lastSearch(api)).toEqual({
    q: '"release plan"',
    from: SARA,
    after: '2026-11-30T20:30:00Z', // 1 December starts in Tehran
    sort: 'relevance',
  });
  await expect(words(page, t)).toHaveValue('"release plan"');
  await expect(page.getByLabel(t('search.after'))).toHaveValue('2026-12-01');
  await expect(
    page.getByRole('button', { name: t('search.removeFrom', { name: 'Sara' }) }),
  ).toBeVisible();
  await expectNoA11yViolations(page);

  // The address holds the search: a reload shows the same page.
  await page.reload();
  await expect(hits(page, t)).toHaveCount(1);
  await expect(words(page, t)).toHaveValue('"release plan"');
});

test('SRC-03: every filter and the sort map to one query parameter', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=release');
  await expect.poll(() => api.search.requests.length).toBe(1);
  const run = async () => {
    const before = api.search.requests.filter((r) => r.kind === 'messages').length;
    await page.getByRole('button', { name: t('search.submit') }).click();
    await expect
      .poll(() => api.search.requests.filter((r) => r.kind === 'messages').length)
      .toBe(before + 1);
    return lastSearch(api);
  };
  const place = page.getByLabel(t('search.place'), { exact: true });
  await place.selectOption({ label: t('search.groupPlace', { name: 'Release team' }) });
  expect(await run()).toEqual({ q: 'release', conversationId: GROUP_RELEASE, sort: 'relevance' });
  await place.selectOption({ label: t('search.directPlace', { name: 'احمد' }) });
  expect(await run()).toEqual({ q: 'release', with: AHMED, sort: 'relevance' });

  // "From" is the member search; the focus follows the choice.
  const from = page.getByRole('combobox', { name: t('search.from') });
  await from.fill('sar');
  await page.getByRole('main').getByRole('option', { name: /^Sara/ }).click();
  await expect(
    page.getByRole('button', { name: t('search.removeFrom', { name: 'Sara' }) }),
  ).toBeFocused();
  await page.getByLabel(t('search.after')).fill('2026-12-01');
  await page.getByLabel(t('search.before')).fill('2026-12-31');
  expect(await run()).toEqual({
    q: 'release',
    with: AHMED,
    from: SARA,
    after: '2026-12-01T00:00:00Z',
    before: '2026-12-31T00:00:00Z',
    sort: 'relevance',
  });
  await page.getByLabel(t('search.sort')).selectOption('date');
  await expect(page).toHaveURL(/sort=date/);
  await expect.poll(() => lastSearch(api).sort).toBe('date');

  // Filters alone are a search too: always the newest first, so there is no sort to choose.
  await page.getByRole('button', { name: t('search.removeFrom', { name: 'Sara' }) }).click();
  await words(page, t).fill('');
  expect(await run()).toEqual({
    with: AHMED,
    after: '2026-12-01T00:00:00Z',
    before: '2026-12-31T00:00:00Z',
    sort: 'date',
  });
  await expect(page.getByLabel(t('search.sort'))).toHaveCount(0);
  await expect(hits(page, t)).not.toHaveCount(0);

  await page.getByRole('button', { name: t('search.clear') }).click();
  await expect(page).toHaveURL(new RegExp(`/o/${ACME.id}/search$`));
  await expect(from).toBeVisible();
});

test('SRC-05: results come in pages; opening one jumps to its row, and Back returns to the results', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 5_000);
  const chat = api.conversations.find(DM_SARA);
  for (const m of chat.messages.filter((x) => x.seq % 100 === 34)) m.text = `budget ${m.seq}`; // 50 messages
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=budget&sort=date');
  await expect(hits(page, t)).toHaveCount(20);
  const more = page.getByRole('button', { name: t('search.showMore') });
  await more.click();
  await expect(hits(page, t)).toHaveCount(40);
  await more.click();
  await expect(hits(page, t)).toHaveCount(50);
  await expect(more).toHaveCount(0);
  await expect(results(page, t).getByRole('status')).toHaveText(
    t('search.shown_other', { count: 50 }),
  );
  const searches = api.search.requests.length;

  await results(page, t)
    .getByRole('link', { name: /budget 1234$/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/c/${DM_SARA}\\?seq=1234$`));
  await expect(page.locator('[data-seq="1234"][aria-current=true]')).toBeInViewport();
  await expect(page.locator('[data-seq="1234"]')).toContainText('budget 1234');
  await expectNoA11yViolations(page);

  await page.goBack();
  await expect(hits(page, t)).toHaveCount(50); // from the cache
  expect(api.search.requests).toHaveLength(searches);
});

test('TRD 8.4: a Persian snippet reads right to left inside the English page; marks keep the letters joined', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.conversations.receive(DM_AHMED, 'برنامه‌ی انتشار فردا آماده است.');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=%D8%A7%D9%86%D8%AA%D8%B4'); // انتش, a part of انتشار
  const snippet = hits(page, t).locator('p');
  await expect(snippet).toHaveCount(1);
  expect(await snippet.evaluate((p) => p.matches(':dir(rtl)'))).toBe(true);
  await expect(snippet.locator('mark')).toHaveText('انتش');
  await expectNoA11yViolations(page);
  // Padding or another font weight on <mark> would push the letters of one word apart: compare with the plain text.
  const [marked, plain] = await snippet.evaluate((p) => {
    const width = () => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return range.getBoundingClientRect().width;
    };
    const before = width();
    p.replaceChildren(p.textContent);
    return [before, width()];
  });
  expect(plain).toBeGreaterThan(50);
  expect(Math.abs(marked - plain)).toBeLessThan(0.5);
});

test('TRD 10.6: HTML in a found message shows as text; the page gets no element from it', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  const attack = 'plan <img src=x onerror="document.title=\'hacked\'"><script>alert(1)</script>';
  api.conversations.receive(DM_AHMED, attack);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=plan%20img');
  const snippet = hits(page, t).locator('p');
  await expect(snippet).toHaveText(attack);
  expect(
    await snippet.locator('*').evaluateAll((elements) => elements.map((e) => e.tagName)),
  ).toEqual(['MARK', 'MARK']);
  await expect(page).not.toHaveTitle('hacked');
});

test('TRD 8.2: on a phone the filters wait behind a button, nothing is wider than the screen, and an error opens them', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const api = new FakeApi();
  api.conversations.find(GROUP_RELEASE).name = 'A very long group name '.repeat(3).trim();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search');
  const button = page.getByRole('button', { name: t('search.filters_zero') });
  const before = page.getByLabel(t('search.before'));
  await expect(before).toBeHidden();
  await button.click();
  await expect(before).toBeVisible();
  const widest = await page
    .getByRole('main')
    .locator('input, select, button, a')
    .evaluateAll((elements) => Math.max(...elements.map((e) => e.getBoundingClientRect().right)));
  expect(widest).toBeLessThanOrEqual(320);
  await expectNoA11yViolations(page);
  await button.click();
  await expect(before).toBeHidden();

  // The words set two days in the wrong order: the filters open, and the focus is in the wrong field.
  await words(page, t).fill('plan after:2026-12-02 before:2026-12-01');
  await words(page, t).press('Enter');
  await expect(before).toBeFocused();
  await expect(page.getByText(t('fields.before.ORDER'))).toBeVisible();
  expect(api.search.requests).toHaveLength(0);
});
```

**How to check it yourself.** `npx playwright test e2e/search/messages.spec.ts --project=chromium --ui`. Then use
`--debug` (section 2.4) on the SRC-05 test: open a result, press Back, open the next one.

**Common mistakes.** Testing the joined letters with a text of two lines: the box around a right-aligned and a
left-aligned line is always as wide as the page, and the test proves nothing. With padding on `<mark>`, this test fails
by exactly 8 px (tried during planning).

**Review checklist.** Requests are compared as whole objects, so an extra parameter fails; axe runs on each new state.

#### Step 4.2 — Lost access, the limit, the outage

**Why.** These states are rare by hand and easy in a test.

**Concepts.** K6.

**Files.** `e2e/search/limits.spec.ts` (new).

**Key code and tests.**

```ts
// e2e/search/limits.spec.ts
import { test, expect } from '../support/fixtures';
import { ACME, FakeApi, GLOBEX } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { expectSignedIn, openAcmeAs } from '../support/auth-flow';
import { DM_AHMED, GROUP_RELEASE, SARA } from '../support/chat-data';
import { conversationLeft, membershipRemoved } from '../support/frames';
import { ME_ID } from '../support/people';
import { cachedKeys, enableTestHooks, hasOrgKeys } from '../support/test-hooks';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

test('SRC-07: conversation.left takes the hits of that group off the screen and out of the cache', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.conversations.receive(GROUP_RELEASE, 'the secret plan of the group');
  api.conversations.receive(DM_AHMED, 'our own plan');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=plan');
  const hits = page.getByRole('region', { name: t('search.results') }).getByRole('listitem');
  await expect(hits).toHaveCount(2);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);

  const group = api.conversations.find(GROUP_RELEASE);
  const [removal] = api.conversations.groups.depart(group, ME_ID, 'REMOVED_BY_CREATOR', SARA);
  api.realtime.send(conversationLeft(ACME.id, GROUP_RELEASE, 'removed', removal?.seq ?? 0));
  await expect(hits).toHaveCount(1);
  await expect(page.getByRole('main')).not.toContainText('secret');
  await expect(
    page.getByText(t('conversations.removedFromGroup', { name: 'Release team' })),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/search\?q=plan$/); // the person stays on the search page
});

test('SRC-07: membership.removed removes every cached search of that organization', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 403/);
  await enableTestHooks(context);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=release');
  await expect(page.getByRole('region', { name: t('search.results') })).toBeVisible();
  await expect
    .poll(async () => (await cachedKeys(page)).some((key) => key[2] === 'search'))
    .toBe(true);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  api.removedFrom.add(ACME.id);
  api.realtime.send(membershipRemoved(ACME.id, 'removed'));
  await expect(page).toHaveURL(/\/orgs$/);
  await expect.poll(async () => hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  await page.getByRole('link', { name: GLOBEX.name }).click();
  await expectSignedIn(page, GLOBEX);
});

test('TRD 7.9: after a 429 the page says how long it waits, sends nothing meanwhile and then searches again', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 429/);
  const api = new FakeApi();
  api.conversations.receive(DM_AHMED, 'our own plan');
  api.search.tooMany = { times: 1, retryAfterSeconds: 30 };
  await api.install(context);
  await page.clock.install();
  await openAcmeAs(page, api, t, 'MEMBER', '/search');
  await page.getByRole('searchbox').fill('plan');
  await page.getByRole('searchbox').press('Enter');
  const results = page.getByRole('region', { name: t('search.results') });
  await expect(results.getByRole('status')).toHaveText(t('search.paused'));
  await expect(results).toContainText(t('search.pausedFor', { seconds: 30 }));
  await expectNoA11yViolations(page);

  // Both searches share one limit on the server, so the people search waits too.
  await page.getByRole('combobox', { name: t('members.find.label') }).fill('sar');
  await page.clock.runFor(10_000);
  await expect(results).toContainText(t('search.pausedFor', { seconds: 20 }));
  await expect(page.getByRole('navigation').getByRole('status')).toHaveText(t('search.paused'));
  expect(api.search.requests).toHaveLength(1);
  await page.clock.runFor(21_000);
  await expect(results.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('option', { name: /^Sara/ })).toBeVisible();
  expect(api.search.requests.map((r) => r.kind).sort()).toEqual([
    'members',
    'messages',
    'messages',
  ]);
});

test('TRD 7.3: SEARCH_UNAVAILABLE shows its text after the retries, and "Try again" works', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of (503|400)/);
  const api = new FakeApi();
  api.conversations.receive(DM_AHMED, 'our own plan');
  await api.install(context);
  await page.clock.install();
  await openAcmeAs(page, api, t, 'MEMBER', '/search');
  await page.route(
    '**/search/messages?*',
    (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        headers: { 'Retry-After': '1' },
        json: { status: 503, code: 'SEARCH_UNAVAILABLE', title: 'Problem' },
      }),
    { times: 4 }, // the first request and three retries
  );
  await page.getByRole('searchbox').fill('plan');
  await page.getByRole('searchbox').press('Enter');
  const alert = page.getByRole('main').getByRole('alert');
  await expect
    .poll(async () => {
      await page.clock.runFor(10_000);
      return alert.count();
    })
    .toBe(1);
  await expect(alert).toContainText(t('errors.SEARCH_UNAVAILABLE'));
  await expectNoA11yViolations(page);
  await alert.getByRole('button', { name: t('common.retry') }).click();
  await expect(
    page.getByRole('region', { name: t('search.results') }).getByRole('listitem'),
  ).toHaveCount(1);
});
```

**How to check it yourself.** `npx playwright test e2e/search/limits.spec.ts -g "429" --project=chromium --headed`: the
seconds count down in both places, and one request goes out when they end.

**Common mistakes.** Installing the clock after the page has loaded (Step 1.6).

**Review checklist.** The page stays on `/search` when a group goes away; only the hits and the sidebar change.

### PR 05 — Integration, the real contract, milestone close (`mf8/pr05`)

#### Step 5.1 — Flow F6 against the real backend

**Why.** The fake and the types are our reading of the backend's plan. Only the real server can prove it wrong.

**Concepts.** None new.

**Files.** `e2e-integration/search.spec.ts` (new), `README.md`.

**Key code and tests.** This spec was **not** run during planning. It skips itself while the endpoint answers 404.

```diff
diff --git a/README.md b/README.md
--- a/README.md
+++ b/README.md
@@ -62,4 +62,14 @@ The composer test adds one formatted message to the same conversation per run. R
 The group test creates one group per run, `Release team <id>`, and leaves it with Mehmet as creator and Ahmed as a member.
 Sara can create 20 groups per hour. Run this flow alone with `npm run test:integration -- groups.spec.ts`.
 
+## Search
+
+"Find people" in the sidebar finds active members by the start of a nickname, a username or an email address and opens the
+direct message. "Search messages" searches the text of your conversations. Use quotes for an exact phrase. `from:@username`,
+`after:2026-11-01` and `before:2026-12-01` become filters when you press Enter. The server allows 30 searches a minute; after
+that the page waits and then searches again by itself.
+
+The search test sends one message from Ines to Mehmet per run. It skips itself while the backend has no search endpoints
+(backend milestone 17). Run it alone with `npm run test:integration -- search.spec.ts`.
+
 The integration suite may pause between sign-ins to stay within the backend limit of ten live connection tickets per minute.
```

```ts
// e2e-integration/search.spec.ts
import { randomUUID } from 'node:crypto';
import { expect, test } from '../e2e/support/fixtures';
import { orgIdBySlug, profileOf, tokenFor } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

const API = 'http://127.0.0.1:8080';

/**
 * PRD flow F6 against the local stack (backend milestone 17): Ines writes, Mehmet finds the message by a phrase, a sender
 * and a date, and opens it at its row. Each run adds one message to the seeded Mehmet–Ines conversation.
 */
test('SRC-02 (integration): flow F6 finds a new message within seconds and opens it at its row', async ({
  page,
  request,
  t,
  expectNoA11yViolations,
}) => {
  const orgId = await orgIdBySlug(request, 'ines@acme.test', 'acme-design');
  const ines = { Authorization: `Bearer ${await tokenFor(request, 'ines@acme.test')}` };
  const probe = await request.get(`${API}/v1/orgs/${orgId}/search/messages?q=plan`, {
    headers: ines,
  });
  test.skip(probe.status() === 404, 'The backend has no search endpoints yet (milestone 17).');
  expect(probe.status()).toBe(200);

  const { userId } = await profileOf(request, 'mehmet@acme.test');
  const opened = await request.post(`${API}/v1/orgs/${orgId}/conversations/direct`, {
    headers: ines,
    data: { userId },
  });
  const conversation: unknown = await opened.json();
  if (typeof conversation !== 'object' || conversation === null || !('id' in conversation))
    throw new Error('No conversation.');
  const phrase = `release plan ${randomUUID().slice(0, 8)}`;
  const sent = await request.post(
    `${API}/v1/orgs/${orgId}/conversations/${String(conversation.id)}/messages`,
    { headers: ines, data: { clientMessageId: randomUUID(), text: `Here is the ${phrase}.` } },
  );
  expect(sent.status()).toBe(201);

  await signInOnKeycloak(page, t, 'mehmet@acme.test');
  await page
    .getByRole('navigation')
    .getByRole('link', { name: t('shell.search') })
    .click();
  await page.keyboard.type(`"${phrase}" from:@ines after:2026-11-01`);
  await page.keyboard.press('Enter');
  const hits = page.getByRole('region', { name: t('search.results') }).getByRole('listitem');
  // SRC-06: searchable within 5 s. The same search again asks the server again.
  await expect(async () => {
    await page.getByRole('button', { name: t('search.submit') }).click();
    await expect(hits).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ intervals: [1_000], timeout: 10_000 });
  await expect(hits.locator('mark').first()).toBeVisible(); // BC-05: the parts mark the words
  expect((await hits.locator('mark').allTextContents()).join(' ')).toContain('plan');
  await expectNoA11yViolations(page);
  await hits.getByRole('link').click();
  await expect(page.locator('li[aria-current=true]')).toContainText(phrase);

  // SRC-01 and ORG-07: Mehmet is a Member, so he finds Ines but not her address.
  await page.getByRole('combobox', { name: t('members.find.label') }).fill('ine');
  const option = page.getByRole('option', { name: /@ines/ });
  await expect(option).toBeVisible();
  await expect(option).not.toContainText('acme.test');
});
```

**How to check it yourself.** With the local stack (`make up`, `make run`, `make seed`): `npm run test:integration --
search.spec.ts`. Today it says "1 skipped". After backend milestone 17 it must say "1 passed".

**Common mistakes.** Reading "skipped" as "passed". Running it in a loop: each run adds one message and uses the search
limit.

**Review checklist.** The test checks that the found words are marked, that the hit opens at its row, and that a Member
sees no email.

#### Step 5.2 — The real contract replaces our copy

**Why.** When backend milestone 17 is merged, the provisional file must go. **Do this step only then**; if that is
before you start, do it right after Step 0.2. If it is not merged when the rest is done, close the milestone with this
step open ([Q13](#q13--f8-and-backend-milestone-17-process)).

**Concepts.** K9.

**Files.** `contracts/**` and the generated types (by the scripts only);
`src/shared/api/{search-paths.ts,search-paths.test.ts}` (deleted); `src/shared/api/{client,models}.ts`;
`e2e/support/fake-search.ts` when something differs.

**Key code.** I ran these points in a scratch copy, with the `openapi.json` of `m17/agent` from 23 December:

1. `grep -c '/search/' ../lalo-backend/api/openapi.json` prints a number above 0, and the backend is on `main`.
   Otherwise stop: too early.
2. `npm run contracts:sync && npm run api:generate && npm run typecheck`. It fails at `search-paths.test.ts`. That is
   the alarm.
3. Delete `search-paths.ts` and its test. In `client.ts`, remove its import and `ApiPaths`, and use `paths`.
4. In `models.ts`, remove the import from `search-paths.ts`, drop its name from the comment, and name the generated
   schemas instead. In the trial, this was all:

   ```text
   export type TextPart = Readonly<Strict<Schemas['TextPartResponse']>>;
   export type MemberHit = Readonly<Strict<Omit<Schemas['MemberHitResponse'], 'highlights'>, 'email'>>;
   export type MessageHit = Readonly<Strict<Omit<Schemas['MessageHitResponse'], 'snippet'>>> & {
     readonly snippet: readonly TextPart[];
   };
   export interface MessageSearchPage extends CursorPage<MessageHit> {
     readonly people: readonly Strict<Schemas['SearchPersonResponse']>[];
   }
   ```

5. `npm run typecheck` is quiet when the contract is what the plan said. Otherwise it lists every parameter and field
   with another name or type. In the trial I renamed `match` and the sort values, and it named both.
6. Compare by eye what types cannot say: is `after` inclusive and `before` exclusive; is `email` missing for Members;
   can `q` be left out; what does the description of `snippet` say.
7. Change `fake-search.ts` where the real contract differs, then `npm run verify` and `npm run test:integration --
   search.spec.ts` (it must not skip).

**Tests.** All of F8 again.

**How to check it yourself.** `git grep -n "search-paths" src` finds nothing. In the browser, with the real backend:
search for `"release plan"`; the seeded group "Release team" has that sentence.

**Common mistakes.** Syncing from the branch `m17/agent`: `contracts:sync` copies whatever is checked out in
`../lalo-backend`. Changing the models until the compiler is quiet and leaving the fake as it was: the mocked tests then
prove the old contract.

**Review checklist.** `contracts/` changed only through the script; other contract changes in the same sync are looked
at too.

#### Step 5.3 — Close the milestone

**Why.** The milestone is done when every row of section 7 passes, the TRD and the changelog reflect the answers, and
the guide says so.

**Concepts.** None new.

**Files.** `docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md` ("At a glance", the F8 section: a "Decisions"
paragraph and the agent prompt link, as F5 to F7 have; the learning path: K1–K9), `docs/TRD.md` 1.3, this plan (status
line, section 9).

**Key code.** No code.

**Tests.** `npm run verify`; `npm run test:integration`.

**How to check it yourself.** Section 7, row by row.

**Common mistakes.** Writing "Done" while Step 5.2 is open: write "**Done against mocks**, waits for backend 17 (Step
5.2)".

**Review checklist.** Status lines match the result.

---

## 7. Deliverable → test

Commands: unit and component `npx vitest run <file>`; mocked e2e `npm run build && npx playwright test <spec>
--project=chromium`; integration `npm run test:integration -- search.spec.ts`.

| # | Deliverable | File | Test name (start) |
| --- | --- | --- | --- |
| 1 | "mar" finds Maria and `maria.k`; earlier requests cancelled | `e2e/search/people.spec.ts`; `src/features/members/ui/MemberCombobox.test.tsx` | `SRC-01: typing "mar" finds…`; `SRC-01: one request 250 ms after the last key…` |
| 2 | Debounce | `src/shared/ui/use-debounced-value.test.ts` | `SRC-01: three quick changes give one settled value…` |
| 3 | Old rows only while refining | `src/features/members/ui/MemberCombobox.test.tsx`; `…/model/member-search.test.ts` | `SRC-01: the old rows stay while the person refines…`; `SRC-01: old rows stay only…` |
| 4 | Email only when the API returns it | `src/features/members/ui/MemberCombobox.test.tsx`; `e2e/search/people.spec.ts` | `ORG-07: the email shows only…`; `ORG-07: an Owner finds a person by email…` |
| 5 | Names by TRD 8.11, right to left; keyboard | `e2e/search/people.spec.ts`; `src/features/members/ui/MemberCombobox.test.tsx` | `SRC-01: ↓ and Enter open the direct message…`; `TRD 8.8: ↓ and Enter choose…` |
| 6 | Group picker beyond the loaded pages | `src/features/groups/ui/PeoplePicker.test.tsx`; `e2e/search/people.spec.ts` | `SRC-01: typed text also finds people…`; `SRC-01: the group picker finds…` |
| 7 | Filters and sort → query parameters | `e2e/search/messages.spec.ts`; `src/features/search/model/search-state.test.ts`; `src/features/search/ui/MessageSearch.test.tsx` | `SRC-03: every filter and the sort…`; `sends IDs, the days as instants…`; `SRC-03: the place…` |
| 8 | Days in the profile time zone | `src/shared/lib/calendar-date.test.ts` | `TRD 7.11: the start of a day…` (9 cases) |
| 9 | Search state in the URL, Back, reload | `src/features/search/model/search-state.test.ts`; `…/ui/MessageSearch.test.tsx`; `e2e/search/messages.spec.ts` | `SRC-03: the address bar holds the whole search`; `TRD 7.1: Back shows…`; `SRC-09: "release plan"…` |
| 10 | Query words (flow F6) | `src/features/search/model/query-words.test.ts`; `e2e/search/messages.spec.ts` | `SRC-09: the query of PRD flow F6…`; `SRC-09: "release plan" from:@sara…` |
| 11 | Pages | `src/features/search/ui/MessageSearch.test.tsx`; `e2e/search/messages.spec.ts` | `SRC-05: sort and pages…`; `SRC-05: results come in pages…` |
| 12 | A result opens at the right row | `e2e/search/messages.spec.ts` | `SRC-05: results come in pages; opening one jumps to its row…` (1,234 of 5,000) |
| 13 | Cleanup after `conversation.left` | `e2e/search/limits.spec.ts`; `src/shared/api/message-hits.test.ts`; `src/features/search/api/queries.test.ts`; `src/app/conversation-exit.test.ts` | `SRC-07: conversation.left takes the hits…`; `SRC-07: lost access…`; `SRC-07: an answer from before the exit…`; `SRC-07: a conversation that is gone…` |
| 14 | … also for a placeholder | `src/features/search/ui/MessageSearch.test.tsx` | `SRC-07: the hits of a lost conversation leave the screen…` |
| 15 | Cleanup after `membership.removed` | `e2e/search/limits.spec.ts` | `SRC-07: membership.removed removes every cached search…` |
| 16 | Snippets create only `<mark>` (XSS corpus) | `src/features/search/ui/Snippet.test.tsx`; `e2e/search/messages.spec.ts` | `TRD 10.6: a snippet never creates an element other than <mark>` (20 texts); `TRD 10.6: HTML in a found message…` |
| 17 | Filters without words; a page without hits | `src/features/search/ui/MessageSearch.test.tsx`; `e2e/search/messages.spec.ts` | `SRC-03: filters alone are a search…`; `SRC-05: a page without hits but with a cursor…`; `SRC-03: every filter and the sort…` |
| 18 | Persian snippet, joined letters | `e2e/search/messages.spec.ts` | `TRD 8.4: a Persian snippet…` |
| 19 | Rate limit | `src/shared/api/search-gate.test.ts`; `e2e/search/limits.spec.ts`; both component tests | `TRD 7.3: a 429 closes the gate…`; `TRD 7.9: after a 429 the page says how long it waits…` |
| 20 | Search engine down | `e2e/search/limits.spec.ts` | `TRD 7.3: SEARCH_UNAVAILABLE shows its text…` |
| 21 | Phone layout | `e2e/search/messages.spec.ts` | `TRD 8.2: on a phone the filters wait behind a button…` |
| 22 | Accessibility of every new state | the e2e specs above | `expectNoA11yViolations(page)`: popup, empty popup, empty page, results, waiting, error, phone filters |
| 23 | Bundle budget | `npm run check:bundle` | entry ≤ 170 KiB, total ≤ 450 KiB |
| 24 | The provisional contract ends by itself | `src/shared/api/search-paths.test.ts` | `F8: the search contract is provisional…` (a type check) |
| 25 | PRD flow F6 on the real backend (after backend 17) | `e2e-integration/search.spec.ts` | `SRC-02 (integration): flow F6…` |

---

## 8. Open questions

Please answer each question under it (**Answer:** A, B, … or your own text). "OK" is enough for Q2, Q14 and Q15 when you
agree with every line. Labels: **Contract not confirmed** (the backend chose a default; you have not answered yet),
**TRD unclear** (silent, or two readings), **Suggestion** (a design that differs from the TRD), **Product**, **Scope**,
**Process**. The code in section 6 implements option **A** of each question.

**Answer Q1, Q2 and Q5 first.** They touch backend milestone 17, whose agent is working now. Everything else can wait
until F8 starts.

### Q1 — The highlight format (BC-05; Contract not confirmed)

The server knows which words matched. How does it tell the app? Our BC-05 is open. The backend's question M17-Q2 has no
answer from you either, and its agent applied "parts".

- **A (recommended; the backend's default):** a list of parts: `"snippet": [{ "text": "the ", "match": false }, {
  "text": "release plan", "match": true }]`. No HTML, no positions, and no question of how to count an emoji. It is the
  simplest and safest format for every client.
- **B:** plain text and ranges, `{ "text": "…", "highlights": [{ "start": 17, "end": 24 }] }`. Slightly smaller answers,
  but all clients must count in the same unit (K5), and the app must repair wrong ranges.
- **C:** HTML with `<em>`. I advise against it: it needs a second HTML sink (TRD 10.6, FE-ADR-005).

**Effect:** A — as written; both milestones fit together. B — `Highlights` changes in the backend; here a
`splitSnippet()` with tests (+130 lines). C — Step 2.3 uses DOMPurify with only `em` allowed, a new sink in ESLint and
TRD 10.6, and the corpus test changes. For B and C, the backend must change before milestone 17 is merged.

**Answer:**

Applied: A by default (D-02). TRD 8.4, 10.6, 11 (BC-05), 12.2 (FQ-09).

### Q2 — The other backend defaults that F8 builds on (Contract not confirmed)

These are also "A by default" in `m17_prs.md`. I read them as a client, and I would accept all of them. Answer "OK", or
name the lines you want to change; each change also goes into `m17_prs.md`.

| # | Default | Backend question | What F8 does with it |
| --- | --- | --- | --- |
| C1 | A hit has `messageId`, `conversationId`, `seq`, `senderId`, `createdAt`, `editedAt`, `snippet`; the page has `people` | M17-Q1 | shows sender, place, time, snippet. **Without `people` the app could not name a sender** it has not met: no endpoint returns one member |
| C2 | A member hit has the email at the top level (Owners and Admins only), `highlights`, and the list has a cursor | M17-Q3 | shows the email when it is there; ignores `highlights` and the cursor (10 rows are enough) |
| C3 | `from` and `with` are user IDs | M17-Q4 | "From" sends an ID. A name typed as `from:@ines` becomes an ID when the app knows it (Q4) |
| C4 | Several words are joined with AND; no `*` and `~`; at most 200 characters (100 for people) | M17-Q6 | the app refuses a longer message search before it sends it |
| C5 | No words, only filters: allowed, sorted by date | M17-Q6 | the page allows it and hides "Sort by" (Q8) |
| C6 | A cursor fits only its own query and sort | M17-Q7 | always true here: the cursor lives inside the query's cache entry |
| C7 | Deleted messages and people who left are taken out of the page; it can be short or empty | M17-Q8, Q9 | "Show more" stays while there is a cursor |
| C8 | `503` with `Retry-After`; a slow search fails alone | M17-Q11 | waits, tries three more times, then "Search is not available right now." |

**Effect:** C1, C2 — `search-paths.ts`, `fake-search.ts` and the places the compiler names. C5 — see Q8. The others — a
line or nothing.

**Answer:**

Applied: A by default (D-03). TRD 11 (BC-16).

### Q3 — Which day is "after:2026-11-01"? (TRDs differ, Product)

Both sides agree that "On or after 1 November" **includes** 1 November and "Before 1 December" excludes 1 December. They
differ on midnight. The backend reads the *words* `after:` and `before:` as UTC days (M17-Q5). Our TRD 7.11 shows every
date in the profile time zone. The app moves the words into its date fields and sends instants, so the app's rule
decides here.

- **A (recommended):** the **profile time zone** (USR-01), for the fields and for the words. "On or after 1 November"
  starts in Tehran at 20:30 UTC on 31 October, and the first message in the list really shows "November 1". The same
  words sent by another client without this step mean UTC days; that is a difference between clients, not inside this
  app.
- **B:** UTC days everywhere. One rule for all clients and less code. But a person in Tehran searches "on or after 1
  November" and does not find a message that the app itself shows as written on 1 November at 01:00.
- **C:** A, and the backend also reads its words in the profile time zone (M17-Q5, option B). The same result in every
  client, for one more read per search in the backend.

**Effect:** A — as written. B — `startOfDay()` becomes `${day}T00:00:00Z` (−35 lines), and TRD 7.11 gets an exception. C
— nothing here; a change in milestone 17.

**Answer:**

Applied: A by default (D-04). TRD 7.11.

### Q4 — Who reads the query words? (TRDs differ)

Backend TRD §8.9: the server parses `from:`, `before:`, `after:`. The guide for F8: a helper in the app fills the
filters.

- **A (recommended):** both. When you press Enter, the app moves the words it understands into the filters, so you see
  what was understood. A word it cannot read stays in the text, for example a username that this browser has not met
  yet, and the server reads it.
- **B:** only the server. The app sends the text as typed. Less code (−100 lines), but the filter fields stay empty
  although a filter works, and days are UTC days (Q3).
- **C:** only the app. For an unknown username it asks the member search first: one more of the 30 searches.

**Effect:** A — as written. B — Step 2.2 goes. C — `submit()` waits for a member search (+25 lines) and shows "Nobody
has this username" as a new field error.

**Answer:**

Applied: A by default (D-05). TRD 8.1.

### Q5 — The name of the conversation of a result (Suggestion)

A hit has a `conversationId`. "in Release team" needs a name. The sidebar knows the 50 newest conversations. The
backend's default is "no conversation names: apps already have the conversation list" (M17-Q1), which is not true for
older conversations.

- **A (recommended):** the app takes the name from the sidebar list and reads `GET /conversations/{id}` once for a
  conversation that is not there. It needs nothing new from the backend. Two side effects: the conversation then also
  appears in the sidebar at its place, and up to 20 small requests for a page of old hits.
- **B:** the page brings the names (M17-Q1, option C). One request, and no names that appear late. The backend's plan
  asks for a privacy review and a new Chat API for it, so it delays milestone 17.

**Effect:** A — as written. B — `useConversationPlace()` reads the hit (−15 lines); `search-paths.ts` and the fake get
the fields; the backend changes first.

**Answer:**

Applied: A by default (D-06). TRD 7.4.

### Q6 — Where the people search lives (TRD unclear)

- **A (recommended):** in the sidebar, on every page; choosing a person opens the direct message (as in the prototype).
- **B:** on the Members page, as a filter of the list. Good for admins; for a message it is one page away.
- **C:** both.

**Effect:** A — as written. B — Step 1.4 goes; `MemberList` shows search results while there is a text (+40 lines). C —
both.

**Answer:**

Applied: A by default (D-07). TRD 8.1.

### Q7 — The group picker uses member search (Scope)

F6 Q4 recorded: "F8 replaces the source with member search and keeps the component". The F8 section of the guide does
not list it.

- **A (recommended):** do it now (Step 1.5, about 30 lines and a test).
- **B:** leave the picker as it is.

**Effect:** A — as written. B — Step 1.5 and one test in `people.spec.ts` go.

**Answer:**

Applied: A by default (D-08). TRD 8.8.

### Q8 — When a search goes out (TRD unclear)

Member and message search share 30 requests a minute.

- **A (recommended):** people: from 2 characters, 250 ms after the last key. Messages: only on Enter or "Search"; a new
  sort order runs at once. Words **or** at least one filter are needed, as the server allows ("everything from Ines in
  November").
- **B:** messages also while typing (250 ms). It feels faster, but four or five searches for one sentence use the limit
  quickly.
- **C:** as A, but words are always required.

**Effect:** A — as written. B — the draft goes to the URL after a debounce, with `replace` instead of a new history
entry (+15 lines, two tests change). C — one condition in `isSearch()`, and two tests go.

**Answer:**

Applied: A by default (D-09). TRD 7.3, 8.1.

### Q9 — After a `429` (TRD unclear)

TRD 7.3 says that reads wait for `Retry-After` and try again. TRD 7.9 says that a user action shows "Too many requests.
Wait and try again." A search is both.

- **A (recommended):** say it **and** wait: "Too many searches in a short time. Lalo searches again when the wait is
  over. 12 s". Nothing is sent meanwhile, from both boxes. Then the newest search runs by itself.
- **B:** show the error and a "Try again" button; the person decides. No gate, no countdown.

**Effect:** A — as written. B — `search-gate.ts` and `use-search-pause.ts` go (−110 lines), and `retry` of both queries
excludes 429.

**Answer:**

Applied: A by default (D-10). TRD 7.3, 7.9.

### Q10 — How long results stay fresh (Suggestion; TRD 7.4 says 0)

With `staleTime: 0`, every "Back" from a result asks the server again, once for **each** loaded page. Opening five
results from page 3 costs 15 of 30 searches.

- **A (recommended):** 30 seconds, like the member search. "Search" pressed again always asks the server.
- **B:** 0, as the TRD says.

**Effect:** one number in `queries.ts`, and TRD 7.4.

**Answer:**

Applied: A by default (D-11). TRD 7.4.

### Q11 — Results and live changes (TRD unclear)

Somebody edits or deletes a message while its snippet is on your screen.

- **A (recommended):** the results are a snapshot. Opening the hit shows the truth: the edited text, or "This message
  was deleted." The next search does not find a deleted message at all (M17-Q8). Only lost access changes the results
  (SRC-07).
- **B:** `message.deleted` also removes the hit at once. Stricter for privacy.

**Effect:** A — as written. B — about 15 lines in `dispatch.ts` and `message-hits.ts` (both may use `shared/api`), and
one e2e test.

**Answer:**

Applied: A by default (D-12). TRD 7.8.6.

### Q12 — Markdown in snippets (TRD unclear)

A snippet is a piece of the stored text, so it can show `The **release plan** is ready.`

- **A (recommended):** show it as it is, like the sidebar previews (F7 Q14).
- **B:** remove the markers. A piece of 120 characters can start inside a bold word or a code block, so the result is a
  guess, and the marks must move with the text.

**Effect:** A — nothing. B — a mapping of positions through `parseMessage()` (+80 lines); the 51 KiB Markdown chunk
loads on this page.

**Answer:**

Applied: A by default (D-13). TRD 8.4.

### Q13 — F8 and backend milestone 17 (Process)

Milestone 17 is in progress on `m17/agent`. F8 does not need it to start, only to finish.

- **A (recommended):** start F8 when you like. As soon as milestone 17 is on the backend's `main`, do Step 5.2 (it can
  come first). If F8 is finished earlier, merge it with the status "Done against mocks"; the integration test skips
  itself until then. No user has the app yet.
- **B:** the same, behind a flag `features.search` in `config.json` that hides the box and the link until the backend is
  ready.
- **C:** wait until milestone 17 is merged, then start F8 with the real contract.

**Effect:** A — as written. B — a flag in the config schema and two conditions (+15 lines). C — Step 5.2 comes right
after Step 0.2; nothing else changes.

**Answer:**

Applied: A by default (D-14). TRD 1.3.

### Q14 — Small defaults (Suggestion; answer "OK" or change a line)

1. No shortcut such as Ctrl/Cmd+K, and no "Search in this conversation" button in a conversation.
2. No total number of results: the API has none. The page says "20 messages shown."
3. Back from a result shows the same results from the cache, scrolled to the top.
4. An empty search page puts the caret into the text box; with results the focus goes to the heading (TRD 8.8 says
   always the heading).
5. "From" offers active members only, me included. Messages of people who left are found by text and show "Removed
   member".
6. "In" offers the conversations that the sidebar has loaded, groups first. A conversation from the address stays
   visible even when it is not among them.
7. The people popup shows `@username` next to a nickname, because the username may be the reason for the match.
8. Enter in the people box without an active option does nothing.
9. Date fields are the browser's own; they show the date in the format of the browser.
10. Under 640 px the filters are behind a button.
11. The search text is in the address bar and so in the browser history (TRD 8.1).
12. The people popup does not mark the matching letters, although the API sends `highlights`: they cover whole words, so
    they add little.

**Effect:** each line is a few lines of code in section 6.

**Answer:**

Applied: A by default (D-15). TRD 8.1, 8.2, 8.8.

### Q15 — Document drift (Process; answer "OK")

Doc fixes in Step 0.1: TRD 1.3 says that backend milestones 16 and 17 are not started (16 is merged, `e215c83`; 17 is in
progress); TRD 6.2 has no import row for search; TRD 7.4 lists the search keys without who writes them; TRD 11 gets
BC-16; the guide's F8 section says "F0 to F6 are done" (F7 too), and its learning path has no F8 row.

**Effect:** documents only.

**Answer:**

Applied: A by default (D-16). TRD 1.3, 6.2, 7.4, 11.

---

## 9. Reports

An agent can implement F8 in one **unattended** run with the prompt
[`prompts/milestone_f8.md`](prompts/milestone_f8.md): four work packages ([section
5.1](#51-work-packages-for-one-agent)) on the branch `mf8/agent`, one commit each. Nobody answers questions during the
run. Where the plan, the TRD, the contracts, the code or a tool do not fit together, the agent decides, records the
decision in 9.2 with its effects on later steps, tests and documents, and carries those effects through. The owner reads
9.1 first, then the decisions marked **review: high**.

A person who implements PR by PR adds one report per PR to 9.3 instead, and leaves 9.1 and 9.2 empty.

### 9.1 Milestone summary

The agent writes this last. Form: **Status** · **Read first** (every "review: high" decision, most important first) ·
**Answers** · **Open items** · **Contract** (which backend commit; were the real search paths there; what differed from
section 4.7) · **Deliverable → test** (the rows of section 7 with the result) · **Documents** · **Integration** (what
was found, started and stopped; passed or skipped) · **Commits** · **Backend requests**.

**Status.** Done on `mf8/agent`, 2026-12-25. Case C: the real contract. Local commits only, not merged, not pushed.

**Read first.** 23 decisions, 20 marked high for review.

1. **All 15 answers in section 8 were empty.** Option A was applied to each (D-02 to D-16). Look at Q3 (the day starts in
   the profile time zone), Q9 (wait and search again after a `429`), Q10 (results stay fresh for 30 seconds) and Q11 (an
   edited or deleted message stays in the results until the next search) first: they shape what a person sees.
2. **D-17, D-22 (lost access, SRC-07).** The plan did not cover a group that I lose while the socket is down. Each
   `session.ready` now checks searches again. This costs up to one search per loaded page for each connection on the
   search page.
3. **D-18.** Losing the group of the “In” filter gave a second, wrong notice. The exit now remembers what is gone.
4. **D-23.** The “sign in again” screen passed search text to whoever signs in next. It now passes only the path.
5. **D-20.** The real contract replaced our copy without any change of logic.

**Answers.** None were recorded. Assumed: Q1 to Q15 = A (or “OK”).

**Open items.**

- While the socket stays down, nothing tells the app that I lost a group: its hits stay until the reconnect or the next
  search (D-22). After the reconnect they stay until the server answers, at most about a minute after a `429` (D-17).
- A group that I join again and that is not among the loaded sidebar rows has no name in results until the next page load
  (D-18).
- `e2e/realtime/events.spec.ts` › `ID-11: membership.removed leaves…` failed once in 255 tests under load, with an
  unexpected console error. It then passed 100 of 100. The cause is not proven (D-21).

**Contract.** Backend `main` at `f22a67e` (milestone 17 merged with `acccc57`). Both search paths are there and synced.
Differences from section 4.7: `nextCursor` and `SearchPersonResponse.username` are typed as plain strings.

**Deliverable → test.** Rows 1 to 23 and 25 pass; no `fixme`, no skip. Row 24 ended by itself, as planned: the check
failed after the sync and went away with the provisional file. The rows that the owner named (1, 7, 12, 13 to 15, 16) pass.
More tests than planned for row 13: a lost event, a first answer and a “Show more” on their way, a failed check.

**Documents.** TRD 0.9.0 (answers) and 0.9.1 (D-17, D-18, D-22, D-23), changelog, `AGENTS.md`, guide, README.

**Integration.** Found: all containers running, the backend stopped. Started: the backend (`make run`), twice; both
stopped again. `make seed` had nothing to do. The containers run as before. The whole suite passed (19 of 19, the new
search test included) before the fixes of D-22 and D-23; after them the search, sign-in and organization specs passed
again (11 of 11). The search test needed two better waits: the page loads on demand, so typing has to wait for the caret,
and the marks are read again until the last click has its answer. Each run left one message from Ines to Mehmet, and the
full run one group and one invited account, in the local data.

**Commits.** WP1 `c783047`, WP2 `867d9f8`, WP3 `8f4ace4`, WP4: the commit that contains this summary.

**Backend requests.** `SearchPersonResponse.username` should be `string | null` in OpenAPI, as in `PersonResponse`: a sender
who left has no username (D-20). Optional: names of conversations in the search page (Q5, option B) would save up to 20
small requests for a page of old hits.

### 9.2 Decision log

One entry per decision, added while the work happens (not at the end), above the marker at the end of this section.
Small fixes that keep the planned behavior and the planned names (a compile error in the plan's code, a missing import,
a lint fix, a selector that needed `exact: true`) are not decisions; the WP report lists them in one line each.

Kinds:

| Kind | When |
| --- | --- |
| `interface` | A name, type, export, file path, command, constant or `en.json` key that other steps use differs from the plan. |
| `behavior` | Something the person sees, or the network receives, differs from the plan's key code. |
| `contract` | The real search contract is there and differs from section 4.7, or the code needs something that section 4.7 does not say. |
| `test` | A test that the plan names gets another expectation, another file or another name, or an existing test changes. |
| `design change` | The code no longer matches the TRD (0.9.0 after Step 0.1), so the TRD and its changelog change in the same commit. |
| `answer deviation` | A recorded answer of section 8 cannot work as written; the closest behavior was built. |
| `assumed answer` | A question of section 8 had no answer when the run started; the agent applied option A. |
| `deferred` | A part is left unfinished (a `fixme` test, a missing step or an unchecked deliverable). |
| `environment` | A tool, the baseline, the local stack or the machine forced a choice. |

**review: high** for `contract`, `design change`, `answer deviation`, `assumed answer`, `deferred`, anything that
touches the security rules (HTML sink, snippets, logs, storage, message text, names, emails), anything about lost access
(SRC-07), and any `behavior` or `test` entry that changes what a section 7 test checks. Otherwise **review: normal**.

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

- **Context.** The run must know whether the real search contract exists (prompt 2.2). `contracts/openapi.json` has no search path. `../lalo-backend/api/openapi.json` has both, on branch `main` at `f22a67e` (24 December 2026), with a clean work tree. Milestone 17 was merged there with `acccc57`.
- **Options.** Case M (mocks only) or Case C (build as planned, sync in Step 5.2).
- **Choice and reason.** **Case C.** I compared both paths and their schemas with section 4.7: the parameters, the field names, the parts `{text, match}`, the sort values, the instants, `people`, the optional `q` and the 429 and 503 answers are the same. Nothing changes the logic, so WP1 to WP3 use the plan’s code unchanged.
- **Downstream.** Step 5.2 (sync, delete `search-paths.ts`), Step 5.1 (the integration test must pass, not skip), section 7 row 25.
- **Accounted for.** done in WP4 (Step 5.2, Step 5.1, row 25).
- **Undo.** Nothing to undo; this records what was found.

#### D-02 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q1 (the highlight format) had an empty **Answer** line when the run started.
- **Options.** Parts, ranges (B) or HTML (C).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. Parts `{text, match}`. The merged backend sends exactly this, so B and C are no longer possible without a backend change.
- **Downstream.** Step 2.3 `Snippet.tsx`; `fake-search.ts`; TRD 8.4, 10.6, 11 (BC-05), 12.2 (FQ-09).
- **Accounted for.** done (TRD rows, `fake-search.ts` in Step 1.6); done in WP2 (`Snippet.tsx`).
- **Undo.** Needs a backend change first, then `Snippet.tsx` and TRD 10.6.

#### D-03 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q2 (the other backend defaults C1–C8) had an empty **Answer** line when the run started.
- **Options.** Accept all lines or change some.
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. All eight lines as written. The merged contract has them.
- **Downstream.** `search-paths.ts`, `fake-search.ts`, `search-state.ts`, `MessageSearch.tsx`; TRD 11 (BC-16).
- **Accounted for.** done (BC-16, `search-paths.ts`, `fake-search.ts`); done in WP2 (`search-state.ts`); done in WP3 (`MessageSearch.tsx`).
- **Undo.** Change the line in the backend first, then sync the contract.

#### D-04 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q3 (which day “after:2026-11-01” is) had an empty **Answer** line when the run started.
- **Options.** Profile time zone (A), UTC days (B), A plus a backend change (C).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. The profile time zone, for the date fields and for the words. The app shows dates in that zone (TRD 7.11).
- **Downstream.** Step 2.1 `calendar-date.ts`, `search-state.ts`; TRD 7.11.
- **Accounted for.** done (TRD 7.11); done in WP2 (`calendar-date.ts`).
- **Undo.** `startOfDay()` returns `${day}T00:00:00Z`; TRD 7.11 gets an exception.

#### D-05 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q4 (who reads the query words) had an empty **Answer** line when the run started.
- **Options.** Both (A), only the server (B), only the app (C).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. Both. The app moves the words it understands into the filters; the server reads the rest.
- **Downstream.** Step 2.2 `query-words.ts`, Step 3.3 `SearchForm.tsx`; TRD 8.1.
- **Accounted for.** done (TRD 8.1); done in WP2 (`query-words.ts`); done in WP3 (`SearchForm.tsx`).
- **Undo.** Remove `query-words.ts` and its call in the form.

#### D-06 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q5 (the name of the conversation of a result) had an empty **Answer** line when the run started.
- **Options.** The app looks it up (A) or the page brings it (B).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. The sidebar list first, then `GET /conversations/{id}` once. The merged contract has no names in the page, so B is not possible today.
- **Downstream.** Step 3.2 `use-conversation-place.ts`; TRD 7.4.
- **Accounted for.** done (TRD 7.4); done in WP3 (`use-conversation-place.ts`).
- **Undo.** Needs names in the backend page; then `useConversationPlace()` reads the hit.

#### D-07 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q6 (where the people search lives) had an empty **Answer** line when the run started.
- **Options.** Sidebar (A), Members page (B), both (C).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. In the sidebar, on every page of an organization.
- **Downstream.** Step 1.4 `FindPeople.tsx`, `OrgLayout.tsx`; TRD 8.1.
- **Accounted for.** done (`FindPeople.tsx`, TRD 8.1).
- **Undo.** Remove `<FindPeople>` from `OrgLayout.tsx`.

#### D-08 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q7 (the group picker uses member search) had an empty **Answer** line when the run started.
- **Options.** Now (A) or leave the picker (B).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. Now. F6 Q4 already recorded it.
- **Downstream.** Step 1.5 `PeoplePicker.tsx`; one test in `people.spec.ts`; TRD 8.8.
- **Accounted for.** done (`PeoplePicker.tsx`, its test, TRD 8.8).
- **Undo.** Revert the change of Step 1.5 in `PeoplePicker.tsx` and its two tests.

#### D-09 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q8 (when a search goes out) had an empty **Answer** line when the run started.
- **Options.** A, messages also while typing (B), words always required (C).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. People: from 2 characters, 250 ms after the last key. Messages: on Enter or Search. Words or one filter are enough.
- **Downstream.** Step 1.2 `use-member-search.ts`, Step 2.1 `isSearch()`, Step 3.3 `SearchForm.tsx`; TRD 7.3, 8.1.
- **Accounted for.** done (`use-member-search.ts`, TRD 7.3 and 8.1); done in WP2 (`search-state.ts`); done in WP3 (`SearchForm.tsx`).
- **Undo.** See the Effect line of Q8.

#### D-10 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q9 (after a 429) had an empty **Answer** line when the run started.
- **Options.** Say it and wait (A) or an error with a button (B).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. Say it, wait, then run the newest search. One gate serves both searches, because they share 30 requests a minute.
- **Downstream.** Step 1.1 `search-gate.ts`, `use-search-pause.ts`; Step 3.2 `SearchResults.tsx`; TRD 7.3, 7.9.
- **Accounted for.** done (`search-gate.ts`, `use-search-pause.ts`, TRD 7.3 and 7.9); done in WP3 (`SearchResults.tsx`).
- **Undo.** Remove the gate and exclude 429 from the retry of both queries.

#### D-11 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q10 (how long results stay fresh) had an empty **Answer** line when the run started.
- **Options.** 30 seconds (A) or 0 as TRD 7.4 said (B).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. 30 seconds. Going back from a result then sends nothing. Pressing Search again always asks the server.
- **Downstream.** Step 3.1 `queries.ts`; TRD 7.4.
- **Accounted for.** done (TRD 7.4); done in WP2 (`queries.ts`).
- **Undo.** One number in `queries.ts`, and TRD 7.4.

#### D-12 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q11 (results and live changes) had an empty **Answer** line when the run started.
- **Options.** A snapshot (A) or remove deleted messages at once (B).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. A snapshot. Only lost access changes results on the screen (SRC-07).
- **Downstream.** TRD 7.8.6; no code.
- **Accounted for.** done (TRD 7.8.6).
- **Undo.** About 15 lines in `dispatch.ts` and `message-hits.ts`.

#### D-13 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q12 (Markdown in snippets) had an empty **Answer** line when the run started.
- **Options.** Show the markers (A) or remove them (B).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. Show the text as it is, like the sidebar previews.
- **Downstream.** Step 2.3 `Snippet.tsx`; TRD 8.4.
- **Accounted for.** done (TRD 8.4); done in WP2 (`Snippet.tsx`).
- **Undo.** See the Effect line of Q12.

#### D-14 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q13 (F8 and backend milestone 17) had an empty **Answer** line when the run started.
- **Options.** Start now (A), behind a flag (B), wait (C).
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. A. The backend is merged already (D-01), so Step 5.2 belongs to this run and no flag is needed.
- **Downstream.** Step 5.2; the status lines.
- **Accounted for.** done in WP4 (Step 5.2, status lines).
- **Undo.** Nothing to undo.

#### D-15 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q14 (twelve small defaults) had an empty **Answer** line when the run started.
- **Options.** Accept all lines or change some.
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. All twelve lines as written.
- **Downstream.** Step 1.3 `MemberCombobox.tsx`, Step 3.3 `SearchForm.tsx`, Step 3.4 `use-route-focus.ts`; TRD 8.1, 8.2, 8.8.
- **Accounted for.** done (`MemberCombobox.tsx`, TRD 8.1, 8.2, 8.8); done in WP3 (`SearchForm.tsx`, `use-route-focus.ts`).
- **Undo.** Each line is a few lines of code in the step that holds it.

#### D-16 · WP1 · Step 0.1 · assumed answer · review: high

- **Context.** Q15 (document drift) had an empty **Answer** line when the run started.
- **Options.** Fix it or leave it.
- **Choice and reason.** Option A, as prompt 2.3 says for a question without an answer. Fixed. Milestone 17 is now merged too, so TRD 1.3 says that instead of “in progress”.
- **Downstream.** TRD 1.3, 6.2, 7.4, 11 (BC-16); the guide (F8 section, learning path).
- **Accounted for.** done (TRD); done in WP4 (the guide’s F8 decisions, status and learning path).
- **Undo.** Documents only.

#### D-17 · WP2 · Step 3.1 · design change · review: high

- **Context.** The plan forgets hits on `conversation.left` and on a `404`. Both can be missing: when I am removed from a
  group while the socket is down, the event is lost, and the reconciliation on `session.ready` (TRD 7.8.5) refreshed
  only conversation lists and timelines. Hits of that group stayed on the search page and in the cache. Prompt section 1
  forbids that.
- **Options.** (1) The plan’s text: leave it. (2) Compare the refreshed sidebar with the hits: not possible, because the
  sidebar holds only the first pages. (3) On every `session.ready`, remove searches that no screen shows and refetch the
  one on screen.
- **Choice and reason.** Option 3. It shows less of what a person may no longer see (3.1, first preference). It costs one
  search per loaded page for each reconnect, only while the search page is open. Nothing waits for it, so a closed gate
  does not delay live events. Until the new answer arrives (up to a minute after a `429`), the old hits stay visible:
  nobody but the server knows that they must go.
- **Downstream.** `message-hits.ts` and `query-keys.ts` (new `recheckMessageSearches()`, `isMessageSearchKey()`),
  `reconcile.ts` and its test, TRD 7.8.5 and changelog 0.9.1, Step 4.2 (an e2e test), section 7 row 13.
- **Accounted for.** done (`message-hits.ts`, `reconcile.ts`, `reconcile.test.ts`, TRD 0.9.1); done in WP3
  (`limits.spec.ts`: a group lost while disconnected; `messages.spec.ts`: D-19).
- **Undo.** Remove the call in `reconcile.ts`, the two helpers, both tests and the TRD lines.

#### D-18 · WP3 · Step 3.2 · behavior · review: high

- **Context.** `useConversationPlace()` reads the detail of a conversation that the sidebar does not have (Q5). The
  conversation exit removes both the list item and the detail. So when I lost the group of the “In” filter, the filter
  read it again, got a `404`, and the exit ran a second time: after “You were removed from Release team.” came “We could
  not find this conversation.” An unknown ID in the address was asked for again on later renders, because the exit also
  removes the cached `404`. A new e2e test showed both.
- **Options.** (1) The plan’s text. (2) A key of its own for the lookup: then a `404` for the place of a hit no longer
  removes its hits, which is bad for SRC-07. (3) The exit notes that the conversation is gone, and the lookup does not
  ask for it.
- **Choice and reason.** Option 3: the first signal still removes the hits, and one signal gives one notice. The note is
  in memory, beside the departures of F6, and holds only IDs.
- **Downstream.** `departures.ts` (`markGone()`, `isGone()`), `conversations/index.ts`, `use-conversation-place.ts`,
  `conversation-exit.ts` (code of WP2), TRD 7.9, two new tests in `limits.spec.ts`.
- **Accounted for.** done (all files above, TRD 7.9 and changelog 0.9.1).
- **Undo.** Remove the two functions, the call in `leaveConversation()` and the condition in the hook. A known limit: a
  group that I join again and that is not among the loaded sidebar rows has no name in results until the next page load.

#### D-19 · WP3 · Step 4.1 · test · review: normal

- **Context.** With D-17 the first `session.ready` of a page also checks the search again. `SRC-03: every filter and the
  sort…` counted searches from the first moment and failed in 2 of 5 runs.
- **Options.** (1) Skip the check on the first connection. (2) Start counting after `session.ready` was handled.
- **Choice and reason.** Option 2. An exit between the answer and the first connection would be lost with option 1, and
  prompt 3.1 puts “shows less” before “sends fewer searches”. The cost is at most one more search per page load.
- **Downstream.** `SRC-03: every filter…` and `SRC-05: results come in pages…` in `messages.spec.ts`.
- **Accounted for.** done (`openSearchLive()`; every assertion about parameters and counts is unchanged, and the first
  search is now compared as a whole object instead of as a count).
- **Undo.** Use `openAcmeAs()` again in both tests, together with undoing D-17.

#### D-20 · WP4 · Step 5.2 · contract · review: high

- **Context.** `npm run contracts:sync && npm run api:generate` from backend `main` (`f22a67e`) brought exactly the two
  search paths and their schemas (442 added lines in `openapi.json`, nothing removed). The type check then failed at
  `search-paths.test.ts`, as planned.
- **Options.** Keep the provisional file beside the contract, or follow the seven points of Step 5.2.
- **Choice and reason.** Step 5.2. `search-paths.ts` and its test are deleted, `client.ts` uses `paths`, `models.ts` names
  the generated schemas, and nothing else had to change. Compared by eye with section 4.7: `after` is inclusive and
  `before` exclusive, `q` can be left out for messages, `email` is “Only for Owners and Admins”, the snippet is
  “about 120 characters”. Differences: `nextCursor` and `SearchPersonResponse.username` are plain strings in the contract
  but can be null or missing. The app handles both.
- **Downstream.** `client.ts`, `models.ts`, the comment in `fake-search.ts`, section 7 row 24, TRD 11 (BC-05, BC-16),
  `AGENTS.md`, the integration test.
- **Accounted for.** done (all of these). Row 24 has ended by itself: `git grep "search-paths" src` finds nothing.
- **Undo.** Revert the WP4 commit. **Backend request:** `SearchPersonResponse.username` should be `string | null`, as in
  `PersonResponse`.

#### D-21 · WP4 · Step 5.1 · environment · review: normal

- **Context.** (1) The containers ran, the backend did not. `make run` found no Java, because SDKMAN is loaded only by a
  login shell. (2) `ID-11: membership.removed leaves…` logged an unexpected console error once in WP3, in a run of 255
  tests under load.
- **Options.** (1) Skip the integration run, or set `JAVA_HOME` for one process. (2) Change the test, or measure.
- **Choice and reason.** (1) `JAVA_HOME` for my process only; no file or setting changed. (2) Measured: 60 of 60 passed
  alone, 40 of 40 under heavier load, 8 of 8 on `main`. The trace of the one failure was overwritten, so the cause is
  not proven. The test removes the membership as soon as the socket opens, so a request of the page load can still get
  a `403`; F8 adds no request to that page. The test is unchanged.
- **Downstream.** The integration results in 9.1. `e2e/realtime/events.spec.ts`: nothing.
- **Accounted for.** done (integration run); open (watch the `ID-11` test, see 9.1).
- **Undo.** Nothing to undo.

#### D-22 · WP4 · Step 5.3 · behavior · review: high

- **Context.** A fresh review of the whole branch (prompt section 6, point 6) found places where the code of the plan or
  of D-17 did not do enough. (1) A reconnect did not abort a search that had no answer yet, so an answer checked before
  my removal could still arrive. (2) When asking again failed, the old hits stayed beside the error. (3) A date field
  accepts the year 26 as `0026-11-01`; the address dropped it, and the page showed unfiltered results under a visible
  filter. (4) The people box said “Lalo searches again when the wait is over” also when no search was waiting. (5) The
  group picker said “nobody matches” when the search had failed.
- **Options.** Log them as open, or fix them.
- **Choice and reason.** Fixed; each is a few lines. (1) “No page yet” as in the exit. (2) Hits hide after a failed
  refetch and come back with “Try again”; a failed “Show more” keeps them. (3) `INVALID_FORMAT` at the field. (4) and
  (5) follow the state of the search.
- **Downstream.** `message-hits.ts` (WP2), `SearchResults.tsx`, `search-state.ts`, `MemberCombobox.tsx`,
  `PeoplePicker.tsx` (WP1); the 429 test of `MemberCombobox.test.tsx` first expects the error and then, for the next
  text, the wait; TRD 7.3, 7.4 and 7.8.5.
- **Accounted for.** done (code; tests in `queries.test.ts`, `MessageSearch.test.tsx`, `search-state.test.ts`,
  `MemberCombobox.test.tsx`, `PeoplePicker.test.tsx`, `messages.spec.ts`; TRD 0.9.1). open (while the socket stays down,
  nothing tells the app about a lost group: old hits stay until the reconnect or the next search, see 9.1).
- **Undo.** Each point is one condition in the named file.

#### D-23 · WP4 · Step 5.3 · design change · review: high

- **Context.** Since F8 the address can hold search text. When a session ends, the “sign in again” screen passed the whole
  address to the sign-in. The re-sign-in record is for the same person only, but this second copy was not: another person
  who signs in there would open the search of the person before.
- **Options.** (1) Leave it. (2) Never keep the query of a search page. (3) Pass only the path from this screen; the
  record still brings the whole address back for the same person within 10 minutes.
- **Choice and reason.** Option 3: nothing is lost for the same person, and search text does not reach another one.
- **Downstream.** `SessionEndedScreen.tsx` (F1), `RootLayout.test.tsx`, TRD 10.7.
- **Accounted for.** done (all of these).
- **Undo.** Add `location.search` again in `SessionEndedScreen.tsx`.

<!-- Next decision goes above this line. -->

### 9.3 Work package reports

The agent appends one report per work package, in order, at the end of the file.

```markdown
#### WP<n> — <title> · done | done with open items | partly done · <date> · commit "F8 WP<n>: <title>"

**What changed.** The behavior and the main files, in a few bullets. Plan steps covered.

**How it was done.** The order of work and the approach where it was not obvious. Small fixes to the plan's code in one
line each. Decisions by ID only (D-<nn>).

**Downstream check.** Decisions from earlier work packages that this one applied, and code from earlier commits that
this one changed (with the decision that caused it).

**Verification.** Targeted commands and results; new test files and the number of tests; the summary table of the last
`npm run verify`.

**Open points.** Known limits and follow-ups, each with its step. Anything the owner must do is also in 9.1.
```

**Milestone done when:** every row of section 7 except row 25 passes (no `fixme`); `npm run verify` passes on the last
commit; the TRD and the changelog reflect the answers and every `design change` decision. With the real contract: Step
5.2 is complete, row 25 passes (not skipped), and the guide's "At a glance" row for F8 says **Done**. Without it: the
row says **Done against mocks**, and Step 5.2 is the one open item.

<!-- Work package reports start below this line. -->

#### WP1 — Foundations and people search · done · 2026-12-25 · commit "F8 WP1: Foundations and people search"

**What changed.** Steps 0.1, 0.2, 0.3, 1.1 to 1.6.

- The TRD is 0.9.0, with the changelog, `AGENTS.md` and the guide's FQ-09 row. All 15 answers were empty, so option A
  was applied to each (D-02 to D-16). The backend contract is merged: Case C (D-01).
- `search-paths.ts` is the provisional contract; `en.json` has all F8 strings.
- `search-gate.ts` and `use-search-pause.ts`: one gate for both searches after a `429`.
- `MemberCombobox` and `useMemberSearch` in `features/members`; "Find people" in the sidebar opens a direct message.
- The group picker finds people beyond its loaded pages.
- `FakeSearch` for the mocked e2e tests, and `e2e/search/people.spec.ts`.

**How it was done.** The decisions and documents first, then the code blocks of the plan, extracted by script in step
order. Every diff applied to `a81ca36` without a change. No fix to the plan's code was needed. The second
`role="status"` and the new combobox in the sidebar did not disturb an older spec.

**Downstream check.** Nothing was pending from earlier packages.

**Verification.** 805 Vitest tests (782 before) and 184 Playwright tests (180 before) pass. All JavaScript: 409.3 KiB of
450 KiB. New test files: `search-paths.test.ts`, `search-gate.test.ts`, `use-debounced-value.test.ts`,
`member-search.test.ts`, `MemberCombobox.test.tsx`, `people.spec.ts`.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 2.7 |
| typecheck | passed | 3.4 |
| lint | passed | 11.9 |
| rtl-classes | passed | 0.1 |
| api-types | passed | 0.3 |
| licenses | passed | 0.5 |
| unit-tests | passed | 12.6 |
| build | passed | 1.6 |
| bundle-size | passed | 0.0 |
| e2e | passed | 42.0 |

**Open points.** The questions of section 8 need the owner's review (9.1).

#### WP2 — Message search: logic and cache · done · 2026-12-25 · commit "F8 WP2: Message search: logic and cache"

**What changed.** Steps 2.1, 2.2, 2.3, 3.1.

- `search-state.ts` and `calendar-date.ts`: one search as a value for the address bar, the form and the API; a day starts
  in the profile time zone.
- `query-words.ts`: `from:`, `after:` and `before:` become filters; what the app cannot read stays in the text.
- `Snippet.tsx`: parts become text nodes and `<mark>`. The attack list moved to `attacks.test-data.ts`; all ten texts run
  against the timeline and against snippets.
- `queries.ts` and `message-hits.ts`: cursor pages, and the cleanup of hits in the conversation exit.
- New beside the plan (D-17): every `session.ready` checks message searches again.

**How it was done.** The plan's blocks by script, without a fix; `npm run verify` passed on them alone. Then I read the
installed TanStack source for the ways an old hit can come back. An abort cannot bring it back, because a manual cache
write also replaces the state that an abort returns to (`query.ts`). A lost `conversation.left` could, so D-17 followed.

**Downstream check.** The WP2 items of D-02, D-03, D-04, D-05, D-09, D-11 and D-13 are done. The parameter name in the
TRD 8.1 route row of WP1 was wrong (`in`); it is `conversationId`.

**Verification.** 875 Vitest tests (874 in the plan, one more for D-17) and 184 Playwright tests pass. New test files:
`search-state.test.ts`, `calendar-date.test.ts`, `query-words.test.ts`, `Snippet.test.tsx`, `queries.test.ts`,
`results.test.ts`, `message-hits.test.ts`. No search chunk is named in `dist/index.html`.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 2.4 |
| typecheck | passed | 3.3 |
| lint | passed | 11.7 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.4 |
| unit-tests | passed | 12.3 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 40.3 |

**Open points.** The e2e test for D-17 follows in WP3.

#### WP3 — The search page and its specs · done · 2026-12-25 · commit "F8 WP3: The search page and its specs"

**What changed.** Steps 3.2, 3.3, 3.4, 4.1, 4.2.

- The page `/o/:orgId/search`: `MessageSearch`, `SearchForm`, `SearchResults`, `SearchResult`, and "Search messages" in
  the navigation. The address bar is the only place that holds the running search.
- `useConversationPlace()` and `useConversationChoices()` in conversations: names for results and for the "In" filter.
- An empty search page puts the caret into its text box.
- `messages.spec.ts` and `limits.spec.ts`.
- New beside the plan: the conversation exit remembers what is gone (D-18), and three e2e tests: a group lost while the
  socket was down, the lost group of the "In" filter, an unknown conversation in the address.

**How it was done.** The plan's blocks by script; all 14 search specs passed at once. Then I wrote the test for D-17 and
a test for a case the plan does not name: losing the group that the "In" filter holds. The second one failed and showed
the defect of D-18. The wait condition of two specs changed because of D-17 (D-19).

**Downstream check.** D-17: the e2e test is there. D-18 changed `conversation-exit.ts` of WP2. The WP3 items of D-03,
D-05, D-06, D-09, D-10, D-15 and D-17 are done.

**Verification.** 885 Vitest tests and 197 Playwright tests pass (plan: 884 and 194; the difference is one test for D-17
and three e2e tests). The search, groups and realtime specs also ran five times each under load. All search specs passed; `ID-11: membership.removed leaves…` logged a console
error once in those five runs and passed 60 of 60 alone. The search page
is its own lazy chunk and is not named in `dist/index.html`.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 2.4 |
| typecheck | passed | 3.4 |
| lint | passed | 11.5 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.4 |
| unit-tests | passed | 11.8 |
| build | passed | 0.6 |
| bundle-size | passed | 0.1 |
| e2e | passed | 42.9 |

**Open points.** WP4 compares that `ID-11` run with `main` under the same load.

#### WP4 — Integration, contract check and close · done · 2026-12-25 · commit "F8 WP4: Integration, contract check and close"

**What changed.** Steps 5.1, 5.2, 5.3.

- `e2e-integration/search.spec.ts` (PRD flow F6 on the real backend) and the README section.
- The real contract is synced; `search-paths.ts` and its test are deleted (D-20).
- Fixes after a fresh review of the whole branch (D-22, D-23), each with a test.
- The guide, the TRD and the status lines.

**How it was done.** Sync and swap first, then the integration tests, then a review by an agent that had not seen the
work. It reported one important and four minor findings and three nits. Seven are fixed. One is documented instead: a
request that is already past the gate can still go out (TRD 7.3). Its last nit is fixed in part: “Show more” during an
exit has a test now, a rejoin has none. Small fixes to the plan’s spec without a decision: two waits, and text
comparisons became counts and booleans, so a failure prints no text of a real backend.

**Downstream check.** D-01, D-14 and D-16 are done. D-22 changed code of WP1 (`MemberCombobox.tsx`, `PeoplePicker.tsx`),
WP2 (`message-hits.ts`, `search-state.ts`) and WP3 (`SearchResults.tsx`). No `pending in` item is left.

**Verification.** 889 Vitest tests and 198 Playwright tests pass. Search and auth specs passed five times each. Entry
chunk 158.3 KiB of 170, all JavaScript 415.4 KiB of 450. Integration: 19 of 19, then 11 of 11 (search, sign-in, organizations) on the final code.

| Step | Result | Seconds |
| --- | --- | --- |
| format | passed | 2.4 |
| typecheck | passed | 3.2 |
| lint | passed | 11.1 |
| rtl-classes | passed | 0.0 |
| api-types | passed | 0.3 |
| licenses | passed | 0.3 |
| unit-tests | passed | 11.2 |
| build | passed | 0.5 |
| bundle-size | passed | 0.0 |
| e2e | passed | 41.1 |

**Open points.** See 9.1.
