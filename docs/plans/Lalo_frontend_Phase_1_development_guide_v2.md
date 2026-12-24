# Lalo web app: Phase 1 development guide (v2)

Dec 16, 2026 · @Siavash · Updated Dec 21, 2026 for the F4 answers: [frontend TRD 0.5.0](../TRD.md) (F3 answers:
20 December 2026, backend PRD 0.4.1, backend TRD 0.3.28)

## What this guide is

- The web app is built in **milestones F0–F10** (Part A, proven on your computer) and **W1–W3** (Part W,
  hosting and release, after the backend platform phase). The structure follows the backend
  [development guide v2](../../lalo-backend/docs/Lalo_backend_Phase_1_development_guide_v2.md).
- **F0 is done:** the initial project structure is the foundation milestone. Review it first (prompt below).
- Every milestone has a **planning prompt** for a coding agent (Codex or Claude Code). The agent writes a
  plan to `docs/plans/f<N>_prs.md`, you answer its questions, then you implement the plan step by step,
  mostly yourself, with the agent as a pair programmer.
- You are an experienced backend engineer but not a front-end specialist. The prompts therefore require
  plans that **teach**: every step explains the front-end concepts it uses, gives a backend analogy where
  it helps, and tells you how to check the result yourself in the browser. The section
  [Plan file structure](#plan-file-structure) defines this, and every prompt points to it.
- Google AI Studio is for UI prototyping beside this plan, not for this repository's code. See
  [Where Google AI Studio fits](#where-google-ai-studio-fits).
- **19 December 2026:** the UI is English only, with a left-to-right layout. User content (messages, names,
  group and organization names) keeps full right-to-left and left-to-right support (backend PRD Q12, F2 plan
  Q1). F2 PR 00 removes the Persian UI that F0 and F1 built. Members also get a username and an optional
  nickname in each organization (backend PRD ORG-17–ORG-19, backend change order 1); from F3 the app names
  people inside an organization only by these (TRD 8.11).

## How to use this guide

1. Pick the next milestone whose dependencies are merged (see **At a glance**). Check the backend column:
   some milestones start with mocks and finish when the backend milestone lands.
2. Open a coding agent session in the root of `lalo-web-app`. The agent reads `AGENTS.md` (Claude Code
   through `CLAUDE.md`), the code and the documents.
3. Copy the milestone's **planning prompt**, replace the text in `<angle brackets>`, and send it. The agent
   writes `docs/plans/f<N>_prs.md` in the [plan file structure](#plan-file-structure) and stops.
4. Read the plan. Start with its **Concepts primer**. Ask the agent to explain anything unclear with the
   [explain prompt](#explain-prompt). Answer the open questions **in the plan file**. When an answer
   changes the design, update `docs/TRD.md` (version, date) and `docs/TRD-changelog.md` in the same PR.
5. Implement step by step with the [step prompt](#step-prompt). Prefer to type the code yourself and use
   the agent to explain, review and write tests; let the agent write the larger mechanical parts. After
   each step: `npm run verify:fast`.
6. Before each pull request: `npm run verify`, then the [review prompt](#review-prompt) in a **fresh**
   agent session (a reviewer that did not write the code). Add the PR report to the plan file.
7. When the deliverable passes, mark the milestone done in the plan file and in **At a glance**.

When the plan and the TRD disagree, the TRD wins, unless you agree on a change and record it.

## At a glance

| # | Milestone | Depends on (web) | Backend needed | Status |
| --- | --- | --- | --- | --- |
| F0 | Project foundation | — | — (contracts copied) | **Done** (initial structure, 16 Dec 2026) |
| F1 | Sign-in and session | F0 | 6 (done) + BC-01 | **Done** (19 Dec 2026) |
| F2 | App shell, organizations and profile | F1 | 6–8 (done) | **Done** (20 Dec 2026) |
| F3 | Members and invitations | F2 | 8–10 (done) + change order 1 (done). Change order 2 only documents codes that F3 already handles; F3 does not wait for it | **Done** (20 Dec 2026) |
| F4 | Direct messages over REST | F3 | 11–12 (done) | **Done** (branch `mf4/agent`, 2026-12-21) |
| F5 | Real-time | F4 | 13 (done) + BC-02 (merged) | **Done** (branch `mf5/agent`, 2026-12-21) |
| F6 | Groups | F5 | 14, 15 (done, contract synced in F3) | **Done** (branch `mf6/agent`, 2026-12-22) |
| F7 | Rich composer and message polish | F4 | — | **Done** (branch `mf7/agent`, 2026-12-22) |
| F8 | Search | F4, F6 | 16–17 + BC-05 (done, contract synced) | **Done** (branch `mf8/agent`, 2026-12-25) |
| F9 | Account lifecycle and admin screens; the username on "Create organization" (F3 Q18) | F3 | 7 (done), 20; CO1 (done) for the username | |
| F10 | Hardening and web product-ready gate | F1–F9 | 21 for the final run | |
| W1 | Container image and hosting configuration | F10 | — | |
| W2 | Dev and staging environments | W1 | P2, P3 + BC-03, BC-07 | |
| W3 | Observability, beta and production | W2 | P4, P6 | |

```mermaid
flowchart LR
    subgraph A["Part A: web app, proven locally"]
        F0["F0 Foundation (done)"] --> F1["F1 Sign-in"]
        F1 --> F2["F2 Shell, orgs, profile"]
        F2 --> F3["F3 Members, invitations"]
        F3 --> F4["F4 DMs over REST"]
        F4 --> F5["F5 Real-time"]
        F4 --> F7["F7 Rich composer"]
        F5 --> F6["F6 Groups"]
        F4 --> F8["F8 Search"]
        F6 --> F8
        F3 --> F9["F9 Lifecycle, admin"]
        F5 --> F10["F10 Hardening gate"]
        F6 --> F10
        F7 --> F10
        F8 --> F10
        F9 --> F10
    end
    subgraph W["Part W: hosting and release"]
        W1["W1 Image"] --> W2["W2 Dev, staging"] --> W3["W3 Observability, beta"]
    end
    F10 --> W1
    BCO1(["backend CO1"]) -.-> F3
    B13(["backend 13"]) -.-> F5
    B15(["backend 14, 15"]) -.-> F6
    B17(["backend 16, 17"]) -.-> F8
    B20(["backend 20"]) -.-> F9
```

**Order for one developer:** F1 → F2 → F3 → F4 → F5 → F6 → F7 → F8 → F9 → F10. F7 depends only on F4. F5 and F6 were completed first. Expect 2–3 weeks for F1, F4 and F5 each
while you learn; 1–2 weeks for the others.

## Rules for every milestone

A milestone is done when all of these are true. Check them on the last pull request of the milestone.

| Area | Rule |
| --- | --- |
| Deliverable | Every deliverable point has a passing test. `npm run verify` passes, and the last PR report shows its table. Where the milestone uses the backend, `npm run test:integration` (from F1) passes against a clean local stack (`make reset && make up && make run && make seed` in `lalo-backend`). |
| Requirements | Every PRD requirement in scope has at least one test whose name starts with the ID, for example `CHT-07: a retry reuses the clientMessageId`. F10 builds a traceability report from these names. |
| Contract | No invented endpoints, fields or events. Missing contract → open question and a mock that follows the backend TRD text exactly. `npm run api:check` passes. |
| State | Server data only in TanStack Query, keys from the factory; real-time changes only through tested reducers (TRD 7). |
| UI | Every string in `en.json` (English only, simple English); logical CSS only; `dir="auto"` on user content; e2e checks right-to-left and left-to-right content inside the English UI; inside an organization people appear by nickname or `@username`, never by profile names (TRD 8.11, from F3); axe has zero violations on every new screen and state (TRD 8). |
| Security | One HTML sink; no tokens, message text, names or emails in logs, URLs or new storage keys; no new origins; licenses pass (TRD 10). |
| Performance | Bundle budget passes. The timeline is virtualized (TRD 8.6). Read-mostly lists (members, invitations) load pages with "Show more" and are not virtualized until F10 measures a need (TRD 8.7, F3 Q10). New rows are memoized (TRD 8.7). |
| Explanation | The plan file has the Concepts primer, and every step has "How to check it yourself" (see [Plan file structure](#plan-file-structure)). |
| Process | One branch per PR (`mf<N>/pr<NN>`), small PRs (about 400 changed lines or fewer without generated files), plan and reports in `docs/plans/f<N>_prs.md`. A design change is a TRD edit with a changelog entry in the same PR. Agents follow the Git rule in `AGENTS.md`. |

## Plan file structure

Every planning prompt asks for this structure. Copy it into a prompt when you ask for a plan of anything
else.

```markdown
# Milestone F<N> — <title>: PR plan

Status: planning | in progress | done · Sources read: <files and sections>

## 1. Deliverable
Bullets from the development guide, each with the test that will prove it.

## 2. Baseline
What exists now (files, versions, helpers to reuse) and what the backend offers today
(exact contract paths and fields from contracts/openapi.json). What is missing.

## 3. Concepts primer (for the owner)
For EACH front-end concept this milestone uses:
- What it is, in 2–5 plain sentences, for a backend engineer.
- A backend analogy when one fits (for example: "a query key is like a cache key in Redis;
  invalidation is like deleting the key so the next read goes to the database").
- Where it appears in this plan (step numbers).
- One link to the official documentation.

## 4. Design
Diagrams (Mermaid sequence or state diagrams) for the main flows. The cache keys that are read
and written. The files per module, and how they respect AGENTS.md boundaries.

## 5. PR order
Table: PR number, title, main files, estimated changed lines, depends on.

## 6. Steps
For each PR, numbered steps "Step <PR>.<n> — <title>". Each step has:
- Why: the problem in 2–3 sentences.
- Concepts: which primer entries it uses, plus anything specific to this step.
- Files: paths to create or change.
- Key code: the important code with comments. No "..." for logic.
- Tests: test names (with requirement IDs) and what each one asserts.
- How to check it yourself: the commands to run, and what to look at in the browser
  (DevTools Network / Application / Console, React DevTools, TanStack Query Devtools),
  with the expected result.
- Common mistakes: what usually goes wrong and how it shows up.
- Review checklist: what to look at in the diff.

## 7. Deliverable → test
Table: deliverable point → test file and test name → command.

## 8. Open questions
Numbered Q1, Q2 … For each: the question, options, your recommendation, and what changes in the
plan for each answer. Mark "TRD unclear", "Contract missing" or "Suggestion" where it applies.

## 9. Reports
Filled after each PR: what changed, the `npm run verify` table, follow-ups.
```

## Prompt templates

Use these with any milestone. Replace the `<angle brackets>`.

### Step prompt

```text
Read AGENTS.md and docs/plans/f<N>_prs.md, including my answers to the open questions.
Implement only Step <PR>.<n> of the plan. Before you change code, tell me in 5–10 plain lines what you
will change and why. Then implement it with its tests, run `npm run verify:fast`, and show the output.
Finish with: (1) the changed files with one line each, (2) the front-end concepts in this step that I
should understand, each explained in 2–4 sentences for a backend engineer, (3) how I check it myself in
the browser, (4) anything you were unsure about. Do not start the next step. Do not commit.
```

### Explain prompt

```text
I am a backend engineer learning front-end. Explain <file, function, step or concept> in plain words:
what happens at runtime and in which order, what React / TanStack Query / the browser do under the hood,
what would break if we removed <line or part>, and how I can observe it in DevTools. Use a backend
analogy if one fits. Keep it under 40 lines and do not change any code.
```

### Review prompt

```text
You are reviewing a pull request in lalo-web-app. Read AGENTS.md, docs/TRD.md sections <list> and
docs/plans/f<N>_prs.md. Then review the diff of the current branch against main (`git diff main...`).
Check: correctness against the TRD and the contracts, tests for every behavior (right-to-left and
left-to-right content where the UI shows user text), module boundaries, security rules (HTML sink, logs,
storage, tokens), accessibility, English strings in en.json, names inside an organization (TRD 8.11),
re-render risks, bundle impact, and simple English. List findings by severity with file and line. Do not
change code.
```

### TRD change prompt

```text
We decided <decision> (plan docs/plans/f<N>_prs.md, Q<k>). Update docs/TRD.md: change sections <list>,
add or update the FE-ADR if a decision changed, raise the TRD version and date, and add an entry to
docs/TRD-changelog.md with the reason and the effect on existing code. Show me the diff. Do not commit.
```

## Where Google AI Studio fits

[`google-ui-studio-prompt.md`](google-ui-studio-prompt.md) sets up a separate **UI prototype** in Google
AI Studio: the same stack, an in-memory fake API with Lalo's real types, all screens in English with English and
Persian sample content. Use it from F1 on, beside this plan:

- Prototype the screens of the next one or two milestones before you plan them. Show them to product and
  design people. Decide the look there, not in this repository.
- When a milestone plan builds a screen, give the agent the prototype component as input (the port
  prompt in the AI Studio guide). The agent ports it into `src/features/*/ui` and adapts it to
  `AGENTS.md`: real hooks instead of the fake API, i18n keys, tests.
- Never copy prototype code into this repository without the port prompt and `npm run verify`.

---

## Done: F0 — Project foundation

Delivered by the initial project structure (16 December 2026). `npm run verify` passes: 76 unit tests,
32 end-to-end tests (LTR and RTL), build, budgets, licenses.

| Area | What exists | Where |
| --- | --- | --- |
| Tooling | Vite 8, React 19.3, TypeScript 5.9 strict, Tailwind v4, ESLint 9 with guardrails, Prettier, Vitest 5, Playwright 1.66 + axe | root configs |
| Verification | `npm run verify` / `verify:fast`, RTL class check, license check, bundle budget, API type drift check | `scripts/` |
| Agent rules | `AGENTS.md`, `CLAUDE.md`, plan folder | root, `docs/plans/` |
| Contracts | OpenAPI and AsyncAPI copies, generated REST types, strict models | `contracts/`, `src/shared/api/` |
| Runtime config | `/config.json` schema and loader with production checks | `src/shared/config/` |
| Invitation fragment | Capture and removal before any other code; unit and e2e tests | `src/app/boot/` |
| Content security | markdown-it + DOMPurify, `SafeHtml` sink, XSS corpus test | `src/shared/content/` |
| i18n and RTL | English and Persian, `<html dir>`, locale key test, `dir="auto"` rules (the Persian UI goes in F2 PR 00; the content rules stay) | `src/shared/i18n/` |
| Building blocks | API client + `ApiError`, retry policy, backoff, close-code policy, UUIDv7 IDs, seq guard, storage wrapper, date formatters | `src/shared/`, `src/features/realtime/model/` |
| UI proof | Virtualized timeline (dynamic heights, end anchoring), Lexical composer (Enter/Shift+Enter, IME-safe), design preview with 2,000 messages | `src/features/timeline`, `src/features/composer`, `/dev/preview` |
| Security headers | CSP and headers in `vite preview`; every e2e test fails on a CSP violation | `config/security-headers.ts`, `e2e/support/` |
| CI | Workflow file ready (GitHub Actions; Forgejo-compatible) | `.github/workflows/verify.yml` |

**F0 walkthrough prompt.** Run this first. It turns the foundation into a learning document for you.

```text
I work on the Lalo web app (repository lalo-web-app). Read AGENTS.md, docs/TRD.md and every file in src/,
e2e/, scripts/ and the root configs. I am a backend engineer and new to modern front-end development.
Write docs/plans/f0_walkthrough.md that walks me through the foundation in the order the app runs:
index.html → main.tsx (boot sequence) → providers → router → pages → features → shared code. For each
file: what it does, why it exists (link the TRD section), the front-end concepts it uses explained in
plain words with a backend analogy where it helps, and one small exercise I can do to see it working
(for example "change X in the browser and watch Y in DevTools"). Then explain each verification step in
`npm run verify` and which guardrail in eslint.config.js protects which TRD rule. End with a list of the
10 concepts I must understand before milestone F1, with one official documentation link each. Do not
change any code.
```

---

# Part A: web app (F1–F10)

### F1: Sign-in and session

**Goal:** a person signs in or signs up through Keycloak, the app keeps the session alive with 5-minute
tokens across several tabs, and handles the end of a session cleanly.

**Depends on:** F0. Backend milestone 6 (done). **BC-01** (Keycloak web origins and post-logout
redirect, local setup guide Step 7). Security sign-off for FE-ADR-002 (FQ-06) can come during the
milestone; the design keeps the BFF option open.

**Scope:** TRD 7.1, 7.2, 7.3 (auth middleware), 7.9 (EMAIL_NOT_VERIFIED, PROFILE_EMAIL_CONFLICT), 10.7.
PRD ID-01…ID-05, ID-07, ID-08, ID-12 (client side), F1 steps 1–6.

- Add `oidc-client-ts` (exact version, license check). `features/auth`: `AuthSession` in plain TypeScript
  (outside React) with `getAccessToken()`, `signIn(returnTo)`, `signUp(returnTo)` (`prompt=create`),
  `signOut()`, `subscribe()` for React (`useSyncExternalStore`).
- Token set in `localStorage` (`lalo.auth.v1`) through the storage wrapper; `storage` event sync; in-tab
  single flight; cross-tab single flight with the Web Locks API and re-read inside the lock; refresh at
  ≤ 60 s left plus 0–10 s jitter; checks on `visibilitychange` and `online`.
- Session end flow (TRD 7.2.5) with `lalo.reauth.v1` (return path and draft, 10 minutes).
- Routes `/callback` and `/signed-out`; auth gate in `RootLayout`; start page with working Sign in / Create
  account buttons.
- API client middleware: bearer token (never on the invitation preview), one forced refresh and one retry
  on 401.
- Bootstrap `GET /v1/me` after sign-in; screens for `EMAIL_NOT_VERIFIED` and `PROFILE_EMAIL_CONFLICT`.
- `npm run test:integration`: a Playwright config and folder `e2e-integration/` that signs in through the
  real Keycloak page as a seeded user against the local stack.

**Deliverable**

- Unit (fake timers, fake lock, fake storage): ten concurrent `getAccessToken()` calls → one refresh; two
  `AuthSession` instances sharing storage and lock → one Keycloak call; refresh scheduled 60–70 s before
  expiry (230–240 s after issue, F1 plan Q1); `invalid_grant` → session-ended event; a `storage` event that
  removes the token set → the other instance signs out.
- E2E mocked (Keycloak endpoints with `page.route`, time with `page.clock`): sign-in redirect and callback
  (the code and state never stay in the URL); **two pages in one browser context** (they share
  `localStorage` and Web Locks) advance 4 minutes → exactly one token request; `invalid_grant` → "Your
  session ended. Sign in again." in both pages; sign-out in page A → page B is signed out.
- E2E integration: sign in as `mehmet@acme.test` on the real Keycloak page → the app shows Mehmet's display
  name from `GET /v1/me`.
- No token, code or state in any request URL to the API, in the console, or in the address bar after the
  callback.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, Vite 8, React Router 8 (data mode), TanStack Query 5, Tailwind CSS v4, zod/mini, Vitest 5,
Playwright 1.66. Read AGENTS.md first, then docs/TRD.md sections 4.3, 7.1, 7.2, 7.3, 7.9, 9.5, 10.2, 10.5,
10.7, FE-ADR-002, and the backend documents ../lalo-backend/docs/TRD-v3.md sections 8.1, 12.1, 12.2, 14.7,
14.8 and ../lalo-backend/docs/PRD-v3.md ID-01 to ID-12 and flow F1. Check
../lalo-backend/dev/keycloak/import/lalo-realm.json (client lalo-web) and the current code before you plan,
and reuse what exists (storage wrapper, API client, runtime config, error screens). F0 is done.

Milestone F1: sign-in and session.
- Add oidc-client-ts (exact version; run npm run check:licenses). Build features/auth with an AuthSession
  in plain TypeScript outside React: getAccessToken(), signIn(returnTo), signUp(returnTo) with
  prompt=create, signOut(), subscribe() for useSyncExternalStore. Turn off the library's own timers.
- Keycloak rotates refresh tokens (refreshTokenMaxReuse 0), so all tabs must share one token set and only
  one tab may refresh at a time: token set in localStorage key lalo.auth.v1 through
  src/shared/lib/storage.ts, the storage event for sync, an in-tab single flight, and a cross-tab single
  flight with navigator.locks.request('lalo:auth:refresh') that re-reads the token set inside the lock.
  Refresh at <= 60 s left plus 0-10 s jitter; check again on visibilitychange and online.
- The session end flow of TRD 7.2.5, including lalo.reauth.v1 for the return path and the draft.
- Routes /callback and /signed-out, the auth gate in RootLayout, a working start page.
- The API client middleware: bearer token (never on GET /v1/invitations/{token}), and one forced refresh
  plus one retry on 401.
- After sign-in call GET /v1/me; screens for EMAIL_NOT_VERIFIED and PROFILE_EMAIL_CONFLICT.
- npm run test:integration with a separate Playwright config and folder e2e-integration/ that signs in on
  the real Keycloak page as a seeded user (password Local-dev-pass-1) against the local stack.

Deliverable: the unit, mocked end-to-end and integration tests listed in the F1 section of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md, including two pages in one browser context that make
exactly one token request after 4 minutes (page.clock), and no token or code in any URL or log.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f1_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: the OIDC authorization code
flow with PKCE in a browser, why refresh-token rotation forces a cross-tab lock, the Web Locks API, the
storage event, useSyncExternalStore, React Router's data mode and error elements, and how Playwright's
page.clock and page.route make time and the network deterministic. Explain each in plain words with a
backend analogy where one fits and an official documentation link. Mark every point where the TRD, the
realm file or the contracts are unclear, or where you suggest another design, and ask me instead of
assuming. Stop after the plan and wait for my answers.
```

### F2: App shell, organizations and profile

**Goal:** a signed-in user sees the real app shell in English, switches between organizations, creates an
organization, and edits the organization and their own profile. The Persian UI of F0 and F1 is removed;
user content keeps its own direction.

**Depends on:** F1. Backend milestones 6–8 (done). No backend change order is needed: F2 reads no username or
nickname (F3 does, after backend change order 1).

**Scope:** TRD 7.4 (query key factory, cache rules), 7.9 (access loss), 8.1, 8.2, 8.4, 8.8, 8.9, 8.10. PRD
USR-01…USR-05, ORG-01, ORG-02, ID-11 (client side), F1 step 7. Backend PRD Q12 (English-only UI).

- **English-only UI first (PR 00):** remove `fa.json`, the language picker (`features/preferences`),
  `lalo.ui.locale` (removed once at start), `ui_locales` on sign-in, the runtime `<html lang dir>` switch
  (`index.html` keeps `lang="en" dir="ltr"`), Persian digits and the `chromium-rtl` Playwright project. Keep
  `dir="auto"`, per-line direction, `<bdi>`, logical CSS and `check:rtl`, and move the right-to-left content
  checks into the one English project (TRD 8.4, 9.6).
- `src/shared/api/query-keys.ts` (the factory of TRD 7.4) and `queryOptions()` helpers per feature.
- App shell layout from `/dev/preview`, now with real data: sidebar (organization header and switcher),
  main area, responsive single-pane below 768 px with a back button, connection-status slot (empty until
  F5). Feature error boundaries.
- `/o/:orgId` routing; remember the last organization (`localStorage`, new storage key, TRD 10.7 row);
  `/` redirects there.
- Organization list (`GET /v1/orgs`, cursor pages), create (`POST /v1/orgs` with `Idempotency-Key` created
  once per action; slug suggestion from the name; client checks that mirror backend TRD 9.2; `SLUG_TAKEN`),
  settings page (name, description; slug only for Owners). Organization names and descriptions are user
  content (`dir="auto"`).
- Profile page `/settings/profile`: full name, display name and time zone (`Intl.supportedValuesOf('timeZone')`
  plus `UTC`), saved with `PATCH /v1/me`. No language field: the profile `locale` stays unused.
- Access loss handling (TRD 7.9) in one place: `NOT_A_MEMBER`, `ORGANIZATION_NOT_FOUND` →
  `removeQueries(['org', orgId])`, notice, organization picker.
- Error code → English message map (`errors.<CODE>` keys in `en.json` for every backend code), notification
  area (toasts with `role="status"`).
- ESLint rule: no `react` imports in `src/features/*/model/**`.

**Deliverable**

- English-only UI: `<html>` is `lang="en" dir="ltr"` on every page, no language picker exists, a stored
  `lalo.ui.locale` is removed at start, and the sign-in redirect has no `ui_locales`. A Persian paragraph and
  an English paragraph in the design preview still have their own direction (`:dir(rtl)`, `:dir(ltr)`).
- `ORG-01`: create an organization in e2e; a failed first attempt (network abort) and the retry send the
  **same** `Idempotency-Key` header; the new organization opens.
- `ORG-02`: rename as Admin; the slug field is read-only for an Admin and editable for an Owner.
- `USR-02`: edit the names and the time zone; the save sends `PATCH /v1/me` with exactly those fields, and a
  Persian display name keeps its own direction in the form.
- `ID-11` (client): a `403 NOT_A_MEMBER` on any organization request removes the organization's cached data
  (assert with the test hook) and shows the picker with a notice.
- Responsive: at 390 × 844 the app shows one pane with a working back button.
- axe passes on every new screen and dialog state. Integration: Olivia sees Acme Design; Gus sees only
  Globex (tenant isolation visible in the UI).

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, Vite 8, React Router 8 (data mode), TanStack Query 5, Tailwind CSS v4, Vitest 5, Playwright 1.66.
Read AGENTS.md first, then docs/TRD.md sections 6, 7.3, 7.4, 7.9, 8.1, 8.2, 8.3, 8.4, 8.8, 8.9, 8.10, 9.6,
10.7, contracts/openapi.json (paths /v1/me, /v1/orgs, /v1/orgs/{orgId}), the backend TRD
(../lalo-backend/docs/TRD-v3.md) sections 9.1 (idempotency), 9.2 (profile and organizations), 9.4, 9.5,
and the backend PRD USR-01 to USR-05, ORG-01, ORG-02, ID-11, section 8 (roles) and Q12. Check the current
code, docs/plans/f1_prs.md and the design preview (src/app/routes/ShellPreviewPage.tsx) before you plan,
and reuse what exists. F0 and F1 are done.

Milestone F2: app shell, organizations and profile.
- First remove the Persian UI that F0 and F1 built (backend PRD Q12): fa.json, the language picker,
  lalo.ui.locale (remove a stored value once at start), ui_locales, the runtime <html lang dir> switch,
  Persian digits and the chromium-rtl Playwright project. Keep dir="auto", per-line direction, <bdi>,
  logical CSS and check:rtl, and move the right-to-left content checks into the English project.
- The query key factory of TRD 7.4 in src/shared/api/query-keys.ts and queryOptions() helpers per
  feature; every organization key starts with ['org', orgId].
- The app shell with real data, based on the preview: sidebar with organization header and switcher,
  main area, single pane below 768 px with a back button, a slot for the connection status, and feature
  error boundaries.
- /o/:orgId routing, the last organization remembered (add the storage key to StorageKeys and TRD 10.7),
  and / redirecting there.
- Organizations: list (cursor pages), create with an Idempotency-Key created once per user action and
  reused on retries, slug suggestion and client checks that mirror backend TRD 9.2, SLUG_TAKEN; settings
  page (name, description, slug for Owners only).
- Profile page: names and time zone, saved with PATCH /v1/me. No language field.
- Access loss (TRD 7.9) handled in one place for NOT_A_MEMBER and ORGANIZATION_NOT_FOUND.
- An English error-code map (errors.<CODE> keys in en.json) and a notification area.
- An ESLint rule that forbids react imports in src/features/*/model/**.

Deliverable: the tests listed in the F2 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md,
including the English-only checks with right-to-left content, the same Idempotency-Key on a retried
create, the profile save with PATCH /v1/me, the access loss cleanup, the single-pane layout at 390 x 844,
and axe on every new screen.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f2_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: TanStack Query keys,
staleTime and gcTime, invalidation versus removal, queryOptions(), mutations and why the idempotency key
lives in the mutation variables, nested routes and layouts in React Router, controlled forms and field
errors from Problem Details, error boundaries, responsive layout with Tailwind breakpoints and logical
properties, content direction in an English UI, and focus management on route changes. Explain each in
plain words with a backend analogy where one fits and an official documentation link. Mark every point
where the TRD or the contracts are unclear, or where you suggest another design, and ask me instead of
assuming. Stop after the plan and wait for my answers.
```

### F3: Members and invitations

**Goal:** Owners and Admins manage members and invitations; an invitee opens the link, signs in or
signs up, and joins (PRD flow F2).

**Depends on:** F2. Backend milestones 8–10 (done) and backend change order 1 (usernames and nicknames, done).
Backend change order 2 documents four codes and the nickname rule in the contract (BC-09–BC-12); F3 follows the backend
TRD text and does not wait for it.

**Decisions:** the owner answered the F3 plan's Q1–Q19 on 20 December 2026 ([F3 plan, section 8](f3_prs.md#8-open-questions),
frontend TRD 0.4.0).

**Scope:** TRD 7.3 (retry rules), 7.4, 8.11, 10.5 (steps 4–7). PRD ORG-03…ORG-10, ORG-17…ORG-19, ID-11,
section 8, flow F2.

- Start with `npm run contracts:sync && npm run api:generate` after backend change order 1 is merged. The
  sync also brings the group paths of backend milestones 14–15 (F2 plan Q15).
- Names inside an organization (TRD 8.11): `memberLabel()` (nickname, else `@username`, never profile names)
  and the `['org', orgId, 'people']` entry that every response with names updates. The sidebar user area
  switches from the profile display name to the caller's own label in the open organization.
- "Your names in this organization" dialog: `PATCH /v1/orgs/{orgId}/members/me` with `username` (client
  checks of backend TRD 12.7: 3–32 characters, `^[a-z0-9]+([._-][a-z0-9]+)*$`, A–Z folded to lowercase) and
  `nickname` (2–100 code points, at least 2 visible characters, `dir="auto"`, an empty value clears it);
  `USERNAME_TAKEN` on the field.
- `can(role, action)`: a pure function with the PRD section 8 matrix, used only to hide or disable
  controls. The server still decides; every 403 is handled.
- Member list `/o/:orgId/members` (`useInfiniteQuery`, cursor pages; each row shows the nickname or
  `@username`; `details` only for Owner/Admin; status filter for Owner/Admin, starting on Active; Show more, no
  virtualization), role change (Owner, on other members' rows only), remove member (confirmation dialog; the Admin
  rules of PRD 8; `CANNOT_REMOVE_SELF`, `MEMBER_NOT_FOUND`), leave organization in Settings (`LAST_OWNER`).
- Invitations `/o/:orgId/invitations`: invite dialog (paste many addresses; client checks of backend TRD
  12.7; at most 50; role MEMBER or ADMIN with ADMIN only for Owners; per-address results INVITED,
  ALREADY_MEMBER, ALREADY_INVITED), list with status filter, resend (429 cooldown with `Retry-After`,
  `INVITATION_SEND_LIMIT`), revoke. `Idempotency-Key` per action for invite and resend.
- `/invite`: public preview (`GET /v1/invitations/{token}` without `Authorization`, `cache: 'no-store'`,
  key `['invitation-preview']`, `gcTime: 0`), sign in or create account with `returnTo=/invite`, a Join
  button with an optional username (empty lets the server choose; `USERNAME_TAKEN` keeps the invitation open),
  all results of TRD 10.5, clear the token on every final result. The pending token moves to local storage (30
  minutes), so a verification link opened in a new tab still finds it.
- Not in F3: the optional username on "Create organization" (F9).
- A native `<dialog>`-based `Dialog` primitive in `shared/ui` (focus trap, `Esc`, return focus).

**Deliverable**

- `ORG-03`/`ORG-04`: invite three addresses (one existing member, one pending, one new) → three correct
  result rows; resend shows the cooldown from `Retry-After`; revoke removes the pending row.
- `ORG-05`/`ORG-06`: e2e mocked: preview → sign in → accept → the organization opens; the token never
  appears in a request URL except the two token routes, never in the address bar, and is gone from
  local storage afterwards. Every error code shows its message.
- `ORG-07`…`ORG-10`: role change (never one's own), remove and leave, including `LAST_OWNER`; a Member never
  sees email addresses or status filters.
- `ORG-17`: accept with a chosen username; a taken one shows `USERNAME_TAKEN` on the field; change your own
  username in the dialog; the client checks match backend TRD 12.7.
- `ORG-18`: set a Persian nickname (it shows with `dir="auto"` and inside `<bdi>` in sentences) and clear it; a
  nickname with fewer than two visible characters is refused before sending.
- `ORG-19`: the member list and the sidebar user area show the nickname, else `@username`; the profile
  display name never appears on an organization screen; an edited nickname replaces the old label as soon as
  a later response carries it.
- Integration (PRD F2): Olivia invites a new address; the test reads the invitation link from the Mailpit
  API, opens it in a fresh browser context, registers through the Keycloak page, verifies the email
  through the Mailpit link in a new tab of that context, joins, and sees Acme Design.
- `Dialog` passes axe and keyboard tests (Tab stays inside, `Esc` closes, focus returns).

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, Vite 8, React Router 8, TanStack Query 5, Tailwind CSS v4, Vitest 5, Playwright 1.66. Read
AGENTS.md first, then docs/TRD.md sections 7.3, 7.4, 7.9, 8.4, 8.8, 8.11, 10.5, contracts/openapi.json
(members, own names, leave, invitations and the two /v1/invitations/{token} routes) after
npm run contracts:sync, the backend TRD (../lalo-backend/docs/TRD-v3.md) sections 8.2, 9.1 (idempotency),
9.2 (members, own names in an organization and invitations), 9.5 (organization and invitation errors),
9.6 (invitation and member-names limits), 12.7 (email, username and nickname checks), and the backend PRD
ORG-03 to ORG-10, ORG-17 to ORG-19, ID-11, section 8 and flow F2. Check the current code (src/app/boot/ for the captured
invitation token, the Dialog needs) and docs/plans/f2_prs.md before you plan. F0 to F2 are done.

Milestone F3: members and invitations.
- First sync the contract (npm run contracts:sync && npm run api:generate); backend change order 1 is merged.
- Names inside an organization (TRD 8.11): memberLabel() (nickname, else @username, never profile names)
  and the ['org', orgId, 'people'] cache entry; the sidebar user area shows the caller's own label.
- A "Your names in this organization" dialog with PATCH /v1/orgs/{orgId}/members/me, the username and
  nickname client checks of backend TRD 12.7, and USERNAME_TAKEN.
- A pure can(role, action) function with the PRD section 8 matrix, only to hide or disable controls.
- The member list with cursor pages, role-dependent details and filters; role change; remove member with
  a confirmation dialog; leave organization (LAST_OWNER, CANNOT_REMOVE_SELF).
- Invitations: invite dialog for up to 50 pasted addresses with the client checks of backend TRD 12.7,
  per-address results, list with status filter, resend (Retry-After cooldown, INVITATION_SEND_LIMIT),
  revoke. One Idempotency-Key per user action for invite and resend.
- The /invite flow: public preview without Authorization and with the key ['invitation-preview'] (never
  the token), sign in or create account with returnTo, accept with an optional username, every error code
  of TRD 10.5, and the token cleared on every final result.
- A Dialog primitive in src/shared/ui built on the native <dialog> element.

Deliverable: the tests listed in the F3 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md,
including the mocked invitation flow that proves the token never leaks, the ORG-17 to ORG-19 name rules,
and the integration test of PRD flow F2 that reads the links from the Mailpit API (http://localhost:8025/api) and registers a new user
through the real Keycloak pages.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f3_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: useInfiniteQuery and cursor
pages, optimistic updates versus invalidation after a mutation, filling one cache entry from many
responses (the people entry of TRD 8.11), the native dialog element and focus traps, parsing and validating many inputs in a form, why the UI permission check is only a hint, and how
an end-to-end test can read email through the Mailpit API. Explain each in plain words with a backend
analogy where one fits and an official documentation link. Mark every point where the TRD or the
contracts are unclear, or where you suggest another design, and ask me instead of assuming. Stop after
the plan and wait for my answers.
```

### F4: Direct messages over REST

**Goal:** members open DMs, read history, send, edit and delete messages, and see unread counts — all
correct without real-time (refresh brings new messages; F5 adds push).

**Depends on:** F3 (member list as the people picker until search in F8). Backend milestones 11–12 (done).

**Decisions:** the owner chose the recommended option for the F4 plan's Q1–Q25 on 21 December 2026
([F4 plan, section 8](f4_prs.md#8-open-questions), frontend TRD 0.5.0). The main ones: the list entry holds both kinds
and the sidebar shows DMs until F6 (Q1); a cached timeline catches up once per open (Q3); a confirmed send after a gap
fills the gap first (Q4); sends retry `429` (Q7); timelines leave the cache only through the 20-entry LRU (Q8); the
"New messages" marker is frozen at open (Q12); editing uses a dialog and row actions a disclosure (Q14, Q15); reads
that write into the window run as mutations, which an effect may start (Q16); `CONVERSATION_NOT_FOUND` goes through a
global conversation exit (Q17); the Profiler test uses a test-only `RenderProbe` (Q18).

**Scope:** TRD 7.4–7.7, 7.9, 7.10, 8.1, 8.4–8.8. PRD CHT-01…CHT-15, flow F3 (without push).

- `features/conversations`: conversation list state and reducers (TRD 7.5) with unit tests; sidebar list
  (DMs; unread badges; last message preview with "edited" and "deleted"; peers named by nickname or
  `@username` from the people entry, TRD 8.11; "Removed member" for a removed peer); start a DM from the people picker (`POST /direct`, 200 or 201).
  The list entry also holds groups; the sidebar shows them from F6 (Q1).
- `/o/:orgId/c/:conversationId` with `?seq=` support (the parameter stays until "Jump to latest", Q13); `/o/:orgId`
  never opens a conversation by itself (Q2); `Alt+↑/↓` between conversations (TRD 8.8).
- `features/timeline`: timeline window state and reducers (TRD 7.6) with unit tests (open, older, newer,
  jump to seq, trim at 600, gap fill function ready for F5); the row selector (day dividers in the profile
  time zone, sender grouping, unread marker, pending and failed rows); loading older and newer from the
  scroll position; the "new messages" pill; LRU eviction of timelines (at most 20).
- Send pipeline (TRD 7.7): `clientMessageId` created once; `useMutation` with
  `scope: { id: 'send:' + conversationId }`; retries with the same ID; offline pause; failed row with
  Retry and Delete; `PARTICIPANT_NOT_ACTIVE`; `CONVERSATION_NOT_FOUND`; `beforeunload` warning.
- Edit and delete own messages (a "More actions" disclosure in the row, an edit dialog, a delete confirmation;
  optimistic with a version-aware rollback; `MESSAGE_DELETED`).
- Mark as read (visible, focused, at the live end, newest row on screen = within 48 px of the end; debounced 1 s;
  maximum merge).
- A `React.Profiler` test: a new message in conversation A re-renders no row of conversation B and only the
  new row plus the list item.

**Deliverable**

- `CHT-07`: the first send attempt is aborted, the retry succeeds: both request bodies carry the **same**
  `clientMessageId`, and the timeline shows **one** row. A manual Retry after five failures uses the same ID.
- `CHT-06`/`CHT-08`/`CHT-09`: history pages in `seq` order; jump to `seq` 1,234 of 5,000 shows that row
  highlighted; gap fill function unit-tested.
- `CHT-10`/`CHT-11`: unread counts; reading marks read only when the tab is visible and at the end
  (`page.evaluate` or `addInitScript` redefine `visibilityState`; no test hook); one `PUT /read` per burst.
- `CHT-12`, `CHT-14`, `CHT-15`: inactive peer, edit, delete (tombstone row stays).
- `FQA-04`: 10,000 mocked messages: fewer than 80 rows in the DOM; no overlap after scrolling up 50
  screens; prepend keeps the reading position (the top visible message stays within 2 px).
- `FQA-08`: messages from two sources (send response and refetch) never duplicate.
- Integration: Mehmet sends to Ines in one context; Ines sees it in a second context after a reload; read
  state stays private.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, Vite 8, React Router 8, TanStack Query 5 and TanStack Virtual 3.15, Tailwind CSS v4, Lexical 0.54
(extension API), markdown-it + DOMPurify, Vitest 5, Playwright 1.66. Read AGENTS.md first, then
docs/TRD.md sections 7.4, 7.5, 7.6, 7.7, 7.9, 7.10, 7.11, 8.4, 8.5, 8.6, 8.7, FE-ADR-003 and FE-ADR-010,
contracts/openapi.json (all /conversations paths and the Conversation, Message and MessagePage schemas),
the backend TRD (../lalo-backend/docs/TRD-v3.md) sections 8.3, 8.4, 9.1 (retries), 9.2 (conversations,
history, read state, response fields), 9.5 (conversation errors), 9.6 (message-send limits), 12.7
(message text), and the backend PRD CHT-01 to CHT-15 and flow F3. Check the current timeline, composer and
preview code and docs/plans/f3_prs.md before you plan, and reuse what exists. F0 to F3 are done.

Milestone F4: direct messages over REST (real-time push comes in F5).
- features/conversations: the conversation list state and pure reducers of TRD 7.5 with unit tests; the
  sidebar list with unread badges, previews, names by TRD 8.11 and "Removed member"; start a DM from the
  member list.
- The /o/:orgId/c/:conversationId route with ?seq= support.
- features/timeline: the timeline window and pure reducers of TRD 7.6 with unit tests (open, older,
  newer, jump to seq, trim at 600, a gap-fill function ready for F5); the row selector (day dividers in
  the profile time zone, sender grouping, unread marker, pending and failed rows); loading by scroll
  position; the "new messages" pill; at most 20 cached timelines (LRU).
- The send pipeline of TRD 7.7: clientMessageId created once before the first attempt, useMutation with
  scope 'send:' + conversationId, automatic retries with the same ID, offline pause, failed rows with
  Retry and Delete, PARTICIPANT_NOT_ACTIVE, CONVERSATION_NOT_FOUND, a beforeunload warning.
- Edit and delete own messages, optimistic with rollback.
- Mark as read only when visible, focused and at the live end; debounced; merged by maximum.
- A React.Profiler test that proves a message in one conversation does not re-render rows of another.

Deliverable: the tests listed in the F4 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md,
including the aborted-then-retried send with the same clientMessageId and exactly one row, 10,000
messages with fewer than 80 DOM rows and a stable reading position on prepend, and the two-context
integration test.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f4_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: setQueryData with immutable
updates and why reducers must not mutate, selectors with select and structural sharing, React.memo and
stable props, TanStack Virtual (virtual items, measureElement, getItemKey, anchorTo 'end',
followOnAppend, scrollToIndex), mutation scope and retry with a fixed client ID, the Page Visibility API,
optimistic updates with rollback, and how React.Profiler counts renders in a test. Explain each in plain
words with a backend analogy where one fits and an official documentation link. Mark every point where
the TRD or the contracts are unclear, or where you suggest another design, and ask me instead of
assuming. Stop after the plan and wait for my answers.
```

**Agent prompt:** [`prompts/milestone_f4.md`](prompts/milestone_f4.md) implements the whole milestone with one agent in
six work packages (not the plan's 14 PRs), unattended: it decides where the documents do not fit, logs each decision
with its effects in `f4_prs.md` section 9.2, and writes a summary for the owner in section 9.1.

### F5: Real-time

**Decisions.** [F5 answers](f5_prs.md#8-open-questions) Q1–Q21 A, Q22–23 OK. Load real time on demand, use REST to confirm access and repair gaps, keep the reader’s place and handle group events now. Show status above both panes and announce the sender only. See TRD 7.8 for timing and recovery.

**Agent prompt.** [Six work packages](prompts/milestone_f5.md).


**Goal:** messages, edits, deletes and read changes appear without a reload, and the app recovers
correctly from network loss, sleep, rolling deploys and server-side closes.

**Depends on:** F4. Backend milestone 13 (done locally, 16 December 2026) — build and test against
`context.routeWebSocket` mocks that follow `contracts/realtime/` exactly, then integrate with the local backend.
**BC-02** for the integration test.

**Scope:** TRD 7.8 (all), 7.9, 7.10, 8.6 (live region), 8.7, FE-ADR-004, FE-ADR-015. PRD CHT-05, CHT-09,
CHT-11, ID-11, ID-12 (client side), NFR-02 (client part, FQA-06/07).

- Builds on F4: the list and window reducers, `refreshNewest`, `fillGap` and `applyGapFill` (a gap of more than five
  pages keeps the reader's place, F4 Q5), the conversation exit (F4 Q17) and `RenderProbe` for the re-render test
  (F4 Q18).
- `features/realtime/transport/`: the connection state machine of TRD 7.8.2 in plain TypeScript with an
  injectable `WebSocket` factory, clock and random source; ticket flow (`POST /v1/realtime/tickets`
  through the API client, never reused, `Retry-After` on 429 and 503, no request while offline); the close
  policy from F0; `server.shutdown` + 1012; `session.ready` timeout; liveness (offline/online, timer drift
  after sleep, `visibilitychange`, `freeze`/`resume`).
- Event schemas with `zod/mini` for all twelve types in `contracts/realtime/schemas/`; `toSeq()` checks; contract tests that run
  the same sample frames through Ajv (test-only dependency) against the JSON Schemas and through the
  zod/mini parsers.
- Intake pipeline: parse, validate, dedupe (`eventId` LRU of 2,000), buffer during reconciliation, dispatch
  to the F4 reducers (TRD 7.8.6).
- Reconciliation on every `session.ready` (TRD 7.8.5), fallback polling after 30 s without `live`.
- UI: the connection banner (`role="status"`, states and countdown), a polite live region for incoming
  messages in the open conversation, the 4003 banner, `membership.removed` and `session.revoked` handling.
- `RealtimeProvider` that starts after `GET /v1/me` and stops on sign-out.

**Deliverable**

- Unit: the state machine with fake timers for every row of the close-code table; backoff bounds; the
  ticket rate limit honored; no ticket while offline; sleep detection.
- Contract: every sample frame is valid for Ajv and for zod/mini; invalid frames are rejected by both.
- E2E mocked (the test is the WebSocket server): `FQA-07` 1012 with `server.shutdown` (TRD 9.5 example);
  duplicate event shows one row; `message.updated` before `message.created` ends with the newest version;
  gap (N + 1, then N + 4) triggers one gap-fill request and shows the missing messages in order; `conversation.read` from
  another device clears the badge; `membership.removed` leaves the organization (ID-11); close 4001 shows
  "Your session ended"; 429 on tickets waits `Retry-After` (`page.clock`).
- `FQA-06`: a pushed message is in the DOM within 100 ms of the frame (measured in the page with `performance.now()`).
- Re-render test: one event re-renders only the affected row and list item.
- Integration (after backend 13 and BC-02): two contexts, Mehmet sends, Ines sees it live in under 1 s; the
  integration test restarts nothing on the backend.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, Vite 8, TanStack Query 5, zod/mini, Vitest 5, Playwright 1.66. Read AGENTS.md first, then
docs/TRD.md sections 7.1, 7.4, 7.5, 7.6, 7.8 (all), 7.9, 7.10, 8.6, 8.7, 9.5, FE-ADR-004 and FE-ADR-015,
contracts/realtime/asyncapi.yaml and every file in contracts/realtime/schemas/, the backend TRD
(../lalo-backend/docs/TRD-v3.md) sections 8.4, 10.1 to 10.5 and 9.5 (realtime errors), and the backend
PRD CHT-05, CHT-09, CHT-11, ID-11, ID-12 and NFR-02. Also read ../lalo-backend/docs/m13_prs.md (design
decisions). Backend milestone 13 is done locally: build against Playwright WebSocket mocks that follow
the contract exactly, then integrate with the local backend, and list every point where the backend plan and
our TRD differ. Check the
current code, especially src/features/realtime/model/close-policy.ts, src/shared/lib/backoff.ts and the F4
reducers, and docs/plans/f4_prs.md. F0 to F4 are done.

Milestone F5: real-time.
- src/features/realtime/transport/: the connection state machine of TRD 7.8.2 in plain TypeScript with an
  injectable WebSocket factory, clock and random source; the ticket flow (never reuse a ticket; honor
  Retry-After on 429 and 503; no request while offline); the close policy; server.shutdown and 1012;
  the session.ready timeout; liveness checks (offline/online, timer drift after sleep, visibilitychange,
  freeze/resume).
- zod/mini schemas for every event type, toSeq() checks, and contract tests that run the same sample
  frames through Ajv (test-only dependency, check its license) and through the zod/mini parsers.
- The intake pipeline: parse, validate, dedupe by eventId (LRU of 2,000), buffer during reconciliation,
  dispatch to the F4 reducers (TRD 7.8.6).
- Reconciliation on every session.ready (TRD 7.8.5) and fallback polling after 30 s without a live
  connection.
- UI: the connection banner, a polite live region for new messages, the 4003 banner, membership.removed
  and session.revoked handling. A RealtimeProvider that starts after GET /v1/me and stops on sign-out.

Deliverable: the tests listed in the F5 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md,
including the 1012 test of TRD 9.5, duplicate, reordered and gap events, the ticket rate limit with
page.clock, FQA-06 within 100 ms, a re-render test, and the two-context integration test once backend
milestone 13 is merged.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f5_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: the browser WebSocket API and
why JavaScript cannot see ping frames, a state machine with injected time for testing, exponential
backoff with full jitter, the Page Lifecycle and Network Information events, useSyncExternalStore for
an external store, why REST stays the source of truth (at-most-once push), how buffering during
reconciliation prevents lost updates, and how context.routeWebSocket lets a test act as the server. Explain
each in plain words with a backend analogy where one fits and an official documentation link. Show how
to watch the socket in Chrome DevTools (Network > WS > Messages). Mark every point where the TRD, the
contracts or the backend milestone 13 plan are unclear or differ, and ask me instead of assuming. Stop
after the plan and wait for my answers.
```

### F6: Groups

**Decisions.** [F6 answers](f6_prs.md#8-open-questions) Q1–Q23 A, Q24–Q25 OK. Show groups above direct messages.
Use one details dialog at every width. Anyone in the group can add people after confirming that they can read
the full history. Only the creator can remove people, add someone back after removal or rename the group.
Read names from the organization and isolate each one in system sentences. See TRD 7.3–7.5, 7.8.6, 7.9 and 8.

**Agent prompt.** [Six work packages](prompts/milestone_f6.md).

**Goal:** members create private groups, add people (with the history warning), leave, and the group
creator removes people and renames the group; group changes appear as system messages and in real time.

**Depends on:** F5 (real-time) and F4. Backend milestones 14 (groups core) and 15 (group events) are done
locally (19 December 2026); F3 synced their contract. Sync again first if the backend changed since then.

**Scope:** TRD 7.5, 7.6, 7.8.6 (group events), 8.4 (`<bdi>` in system messages). PRD GRP-01…GRP-19, flows
F4 and F5.

- Sidebar: a Groups section from the list entry, which already holds groups (F4 Q1). Group system messages replace
  F4's neutral line "The group changed.". `conversation.left` calls the F4 conversation exit (F4 Q17).
- Create group dialog: name 1–80 code points (`dir="auto"`), people picker (1–99 others), a history
  note on create and a separate GRP-06 warning before each add, `Idempotency-Key` per action; `GROUP_FULL`, `NOT_ACTIVE_MEMBERS` (422).
- Group header (name, member count) and details dialog at every width (members, creator badge).
- Add people (≤ 50, warning, `alreadyMembers` shown, `REMOVED_BY_CREATOR` with the listed IDs), remove
  (creator only, confirmation, `CANNOT_REMOVE_SELF`), leave (note when the creator leaves: the role moves to
  the longest member, GRP-10), rename (creator, GRP-19).
- System message rows for `groupCreated`, `membersAdded`, `memberRemoved`, `memberLeft`,
  `memberLeftOrganization`, `creatorChanged`, `groupRenamed`: English templates with `<bdi>` around every
  name; names (nickname, else `@username`) from the people entry (TRD 8.11); a generic row for unknown types.
- Group events from backend 15: `conversation.created` (GROUP), `conversation.joined`, `conversation.left`
  (remove the group, leave the screen with a notice), `conversation.updated`, SYSTEM `message.created`.

**Deliverable**

- `GRP-01`…`GRP-05`, `GRP-07`, `GRP-09`, `GRP-11`, `GRP-15`, `GRP-19` in mocked e2e, including the history
  warning before every add (GRP-06) and `REMOVED_BY_CREATOR`.
- `GRP-08`/`GRP-13`: `conversation.left` removes the group from the list and closes the open view;
  `conversation.joined` adds it.
- `GRP-12`: every system type renders in English with names isolated (`<bdi>`); a Persian nickname in an
  English sentence keeps the sentence order (assert the text order with `innerText`).
- Integration after backend 14/15: PRD flows F4 and F5 with Sara, Mehmet and Ines in three contexts.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, TanStack Query 5, Tailwind CSS v4, Vitest 5, Playwright 1.66. Read AGENTS.md first, then
docs/TRD.md sections 7.4 to 7.9, 8.4, 8.8, 8.10 and 8.11, the backend TRD (../lalo-backend/docs/TRD-v3.md)
sections 8.5 to 8.8, 9.2 (group endpoints in the table), 9.3 (group examples and system types), 9.5
(group errors), 9.6 (group limits) and 10.2 (group events from milestone 15), ADR-019, and the backend PRD
GRP-01 to GRP-19 and flows F4 and F5. Check contracts/openapi.json: if the group endpoints are not there
yet (backend milestones 14 and 15), build against Playwright mocks that follow the backend TRD text
exactly and list every guess as an open question. Check the current code and docs/plans/f5_prs.md before
you plan. F0 to F5 are done.

Milestone F6: groups.
- The create-group dialog with name rules, a people picker, the GRP-06 history warning and an
  Idempotency-Key per action; GROUP_FULL and NOT_ACTIVE_MEMBERS.
- The group header and details panel with the creator badge.
- Add people (with the warning, alreadyMembers, REMOVED_BY_CREATOR), remove (creator only), leave
  (creator hand-over note), rename (creator).
- System message rows for every system type in backend TRD 9.3, in English, with <bdi> around names
  (nickname, else @username), and a generic row for unknown types.
- The group events of backend milestone 15 wired into the F5 dispatcher and the F4 reducers.

Deliverable: the tests listed in the F6 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md,
including the history warning before every add, conversation.left closing an open group, system messages
with Persian nicknames in correct text order, and the three-context integration test after backend 14/15.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f6_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: building a multi-select
people picker that is accessible (combobox pattern), i18n templates with interpolated components
(react-i18next Trans) and <bdi>, the Unicode bidirectional algorithm in practice, and how to keep mocks
honest until the backend contract exists. Explain each in plain words with a backend analogy where one
fits and an official documentation link. Mark every guess about the group contract and every point where
the TRD is unclear, and ask me instead of assuming. Stop after the plan and wait for my answers.
```

### F7: Rich composer and message polish

**Decisions.** [F7 plan, sections 8–9](f7_prs.md#8-open-questions) records all 17 assumed defaults.
F5 and F6 ran first. Read and write with the shared Markdown grammar, preserve spaces, edit in the composer,
use one visible toolbar and clear drafts on access loss. Keep sidebar Markdown, system fonts and bundle limits.

**Agent prompt.** [Unattended F7 run](prompts/milestone_f7.md)

**Goal:** the composer supports the Markdown subset of CHT-04 with shortcuts and a small toolbar, editing
uses the same editor, and input works well with IMEs, touch devices and both text directions.

**Depends on:** F4. No backend milestone. Can run while you wait for backend milestones 14–17.

**Scope:** TRD 8.4, 8.5, 8.8. PRD CHT-03, CHT-04, CHT-14. FQ-05 (font) and FQ-11 (drafts). F4 edits in a dialog with a
plain text field (F4 Q14); F7 moves editing to the Lexical editor.

- Lexical level 2: `RichTextExtension` with Markdown shortcuts and a **restricted** transformer list (bold,
  italic, strikethrough, inline code, code block, link); serialize to Markdown on send; load Markdown back
  for editing; keyboard shortcuts (Ctrl/Cmd+B, I, E for code, K for link) and a toolbar with accessible
  toggle buttons.
- Paste as plain text only; typed link syntax or pasting an address over a selection makes a link.
- Counter from 9,000 code points; Send disabled above 10,000.
- Edit the last own message with ↑ in an empty composer; `Esc` cancels.
- Touch devices (`(pointer: coarse)`): Enter = new line, Send button sends.
- Drafts per conversation in memory (only forced sign-in saves the open draft).
- Visual polish of message bodies: code blocks, links with full URL in `title`, long words wrap.

**Deliverable**

- Round trip: for a corpus of Markdown strings (including Persian, mixed lines and code), editor → Markdown
  → render → text equals the original text (property-style unit test).
- Pasting HTML (`<b>`, `<img onerror>`, a styled table) inserts only text.
- IME: in Chromium, composition with the DevTools Protocol (`Input.imeSetComposition`) and Enter during
  composition does not send.
- Content direction: a Persian paragraph and an English paragraph in one message keep their own direction
  in the editor and in the rendered message, inside the English UI.
- Bundle: the composer chunk stays within the budget.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app): React 19.3, TypeScript 5.9 strict, Lexical 0.54
with the extension API (LexicalExtensionComposer, defineExtension), markdown-it + DOMPurify, Tailwind
CSS v4, Vitest 5, Playwright 1.66. Read AGENTS.md first, then docs/TRD.md sections 8.4, 8.5, 8.7, 8.8,
10.6, FE-ADR-005 and FE-ADR-006, the backend TRD (../lalo-backend/docs/TRD-v3.md) section 12.7 (message
text rules) and the backend PRD CHT-03, CHT-04 and CHT-14. Read the installed Lexical sources in
node_modules/@lexical/ (react, rich-text, markdown) for the 0.54 APIs instead of relying on older
examples. Check src/features/composer and src/shared/content and docs/plans/f4_prs.md. F0 to F4 are done.

Milestone F7: rich composer and message polish.
- Lexical level 2: rich text with Markdown shortcuts and a restricted transformer list (bold, italic,
  strikethrough, inline code, code block, link); Markdown on send; Markdown loaded back for editing;
  keyboard shortcuts and a small accessible toolbar.
- Plain-text paste only; the 9,000 code point counter; Send disabled above 10,000.
- Edit the last own message with the Up arrow; Esc cancels.
- Enter inserts a new line on touch devices without a hardware keyboard.
- Drafts per conversation in memory.
- Visual polish of message bodies.

Deliverable: the tests listed in the F7 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md,
including the Markdown round-trip corpus, HTML paste, IME composition through the Chrome DevTools
Protocol, right-to-left paragraphs in the English UI, and the bundle budget.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f7_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: Lexical's editor state,
nodes, commands, transforms and extensions; contenteditable and why editors do not use textarea; Markdown
transformers; IME composition events; clipboard data types; and the toolbar button pattern (aria-pressed).
Explain each in plain words with a backend analogy where one fits and an official documentation link.
Mark every point where the TRD is unclear or where you suggest another design, and ask me instead of
assuming. Stop after the plan and wait for my answers.
```

### F8: Search

**Decisions.** [F8 plan, sections 8–9](f8_prs.md#8-open-questions) records 15 assumed defaults (owner review pending) and
the decisions of the run. People search is in the sidebar and in the group picker. The address bar holds a message
search. Both searches share one gate after a `429`. Snippets are text parts, never HTML. Lost access removes hits, also
after a reconnect.

**Agent prompt.** [Unattended F8 run](prompts/milestone_f8.md)

**Goal:** members find colleagues and messages, filter results, and open a result at the right place in
its conversation.

**Depends on:** F4 and F6. Backend milestones 16–17 and BC-05 (snippet format).

**Scope:** TRD 7.4 (search keys), 7.6 (jump to seq), 8.1 (`/o/:orgId/search`), 10.6. PRD SRC-01…SRC-09,
flow F6.

- Member search: typeahead with a 250 ms debounce and request cancellation (the `signal` that TanStack
  Query passes to `queryFn`); results named by nickname or `@username` (TRD 8.11); email shown only when
  the API returns it (ORG-07).
- Message search page: query, filters (sender, DM partner, conversation, before, after), sort (relevance,
  date), cursor pages; the query words `from:@username`, `before:`, `after:` and quotes as a helper that fills
  the filters (SRC-09 is a backend Should — follow what the backend supports).
- Snippets with highlights rendered **without HTML**: ranges → `<mark>` elements built by React (BC-05).
- Open a result → `/o/:orgId/c/:conversationId?seq=<n>` → jump and highlight (F4 jump to seq).
- `429` (30 searches per minute) handling.

**Deliverable**

- `SRC-01`: typing "mar" finds the nickname "Maria" and the username `maria.k` after the debounce; earlier requests are cancelled (assert aborted
  requests in Playwright).
- `SRC-02`…`SRC-05`: filters and sort map to the right query parameters; results page; a result opens the
  conversation at the right row.
- `SRC-07` (client view): after `membership.removed` or `conversation.left`, cached search results of that
  organization or conversation are gone.
- Snippets never create HTML elements other than `<mark>` (XSS corpus in the snippet text).
- Integration after backend 17: PRD flow F6.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, React Router 8, TanStack Query 5, Tailwind CSS v4, Vitest 5, Playwright 1.66. Read AGENTS.md
first, then docs/TRD.md sections 7.4, 7.6, 7.9, 8.1, 8.4, 10.6 and BC-05, contracts/openapi.json (search
paths, if present), the backend TRD (../lalo-backend/docs/TRD-v3.md) sections 8.9, 9.2 (search
endpoints), 9.6 (search limit), 11 (search design) and ADR-020, and the backend PRD SRC-01 to SRC-09 and
flow F6. If the search endpoints are not in the contract yet, plan against mocks and list every guess,
especially the highlight format, as an open question. Check the current code and docs/plans/f6_prs.md.
F0 to F7 are done.

Milestone F8: search.
- Member search typeahead with debounce and request cancellation; results named by TRD 8.11; email only
  when the API returns it.
- The message search page with filters, sort and cursor pages; the query-word helper.
- Highlighted snippets rendered as React <mark> elements from ranges, never as HTML.
- Opening a result jumps to the message (the F4 jump to seq).
- Rate-limit handling.

Deliverable: the tests listed in the F8 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md,
including cancelled requests, filters to query parameters, opening a result at the right row, cache
cleanup after access loss, and the snippet XSS corpus.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f8_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: debouncing, AbortController
and the query signal, keeping search state in the URL (useSearchParams), keepPreviousData-style
placeholders in TanStack Query v5, and safe highlighting without HTML. Explain each in plain words with a
backend analogy where one fits and an official documentation link. Mark every point where the TRD or the
contracts are unclear, and ask me instead of assuming. Stop after the plan and wait for my answers.
```

### F9: Account lifecycle and admin screens

**Goal:** Owners and Admins read the security audit log; users export their data and delete their
account; Owners delete an organization (with the 30-day grace period); "Deleted user" labels appear.

**Depends on:** F3. Backend milestone 7 (audit log, done) and 20 (USR-06, USR-07, GRP-24, ORG-13). Backend
change order 1 (done) for the username on create.

**Scope:** PRD ID-13, USR-06, USR-07, ORG-13 (Should), ID-14…ID-16 (links to the Keycloak account
console), Q11; ORG-01 and ORG-17 for the username on create (PRD flow F1 step 7, moved from F3 by its Q18).

- "Create organization" gets an optional "Your username" field (`dir="ltr"`): `normalizeUsername()` and
  `checkUsername()` from `shared/lib/username.ts` (F3 Step 4.2), `CreateOrgBody.username` sent only when not empty,
  `USERNAME_TAKEN` mapped to the field. About 60 lines.

- Audit log page (`AUDIT_READ`, cursor pages, `action` and `targetType` with translated known values and a
  fallback for unknown values, IDs resolved to nickname or `@username` through the people entry, TRD 8.11).
- Data export: start (`POST /v1/me/exports`), show progress, download when ready (contract from backend 20).
- Delete account: explanation, confirmation by typing a phrase, the last-Owner rule (Q11), then sign out.
- Organization delete and cancel within 30 days (Should; when the backend has it).
- "Deleted user" and "Removed member" labels everywhere a sender or member appears.
- Links to the Keycloak account console for password, MFA (TOTP, passkeys) and sessions.

**Deliverable:** mocked e2e for each screen and error; integration for the audit log now and for USR-06
and USR-07 after backend 20. `ORG-17: create an organization with a chosen username` (the request body holds it;
the sidebar of the new organization shows `@<it>`); `ORG-17: an empty username sends no username field`.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend): React 19.3, TypeScript 5.9
strict, React Router 8, TanStack Query 5, Tailwind CSS v4, Vitest 5, Playwright 1.66. Read AGENTS.md
first, then docs/TRD.md sections 7.4, 7.9, 8.1, 8.8, 10.7 and 10.8, contracts/openapi.json (audit log and
/v1/me paths), the backend TRD (../lalo-backend/docs/TRD-v3.md) sections 7.6, 9.2 (audit log), 12.8 and
the milestone 20 section of ../lalo-backend/docs/Lalo_backend_Phase_1_development_guide_v2.md, and the
backend PRD ID-13 to ID-16, USR-06, USR-07, ORG-13 and Q11. If the export or deletion endpoints are not in
the contract yet, plan against mocks and list every guess as an open question. Check the current code and
docs/plans/f3_prs.md. F0 to F3 are done (later milestones may be in progress).

Milestone F9: account lifecycle and admin screens.
- An optional "Your username" field on "Create organization" (ORG-01, ORG-17; F3 Q18), with the username rule of
  src/shared/lib/username.ts.
- The audit log page with cursor pages and translated actions with a fallback.
- Data export: start, progress, download.
- Account deletion with a typed confirmation and the last-Owner rule, then sign-out.
- Organization deletion with the 30-day grace period and cancel (Should).
- "Deleted user" and "Removed member" labels everywhere.
- Links to the Keycloak account console for password, MFA and sessions.

Deliverable: the tests listed in the F9 section of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md.

I am an experienced backend engineer but not a front-end specialist, and I will implement most steps
myself. Write the plan to docs/plans/f9_prs.md in the "Plan file structure" of
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md. The Concepts primer and the "How to check it
yourself" part of every step are required. In the primer, explain at least: polling with refetchInterval
until a job is done, downloading a file from an authenticated API in a browser, destructive-action UX
(confirmation patterns), and how to render unknown enum values safely. Explain each in plain words with a
backend analogy where one fits and an official documentation link. Mark every point where the TRD or the
contracts are unclear, and ask me instead of assuming. Stop after the plan and wait for my answers.
```

### F10: Hardening and the web product-ready gate

**Goal:** prove the quality targets of TRD section 3 on the finished web app, and leave a codebase that a
front-end team can take over.

**Depends on:** F1–F9 (the chosen scope). Backend milestone 21 for the final integration run.

**Scope:** TRD 3 (all FQA), 8.6 (`directDomUpdates`), 8.7 (React Compiler), 8.8, 10.4 (Trusted Types),
10.8, 10.9, 10.11.

- Performance lab with Playwright and the Chrome DevTools Protocol: CPU throttling 4×, "Fast 4G", 10,000
  messages, 2,000 pushed messages over a simulated hour (`page.clock`), long tasks
  (`PerformanceObserver`), JS heap, INP and LCP (the `web-vitals` library, self-hosted, if its license
  passes). Evaluate TanStack Virtual `directDomUpdates` and the React Compiler with numbers. Measure the member list
  with 2,000 loaded rows; virtualize it only if the numbers ask for it (TRD 8.7, F3 Q10).
- Cross-browser matrix green (Chromium, Firefox, WebKit, mobile viewport).
- Accessibility: keyboard-only flows for sign-in, send, groups and invitations; VoiceOver and NVDA smoke
  checklists in `docs/a11y-checklist.md` with your results.
- Security: Trusted Types in report-only mode, CSP review, `npm audit`, license report, a review of every
  `eslint-disable` and storage key.
- Integration suite for PRD flows F1–F7 against a clean local stack.
- `scripts/traceability.mjs`: PRD IDs → test names report (`docs/traceability.md`); every Must requirement
  in web scope has a test.
- `docs/handover.md`: architecture tour, how to add a feature, how to update contracts, the review
  checklist, known limitations (pending sends not persisted, one socket per tab), and the open questions.

**Deliverable:** a table in the F10 plan with every FQA target, its measured value and the evidence (test
or report); the traceability report; the handover document; `npm run verify` and `npm run test:e2e:all`
green.

**Planning prompt**

```text
I work on the Lalo web app (repository lalo-web-app, next to ../lalo-backend). Milestones F1 to F9 are
done (or list which are not: <list>). Read AGENTS.md first, then docs/TRD.md completely, all files in
docs/plans/, config/bundle-budget.json, config/license-policy.json and the current code and tests.

Milestone F10: hardening and the web product-ready gate.
- A performance lab with Playwright and the Chrome DevTools Protocol for every FQA target in TRD section 3
  (CPU throttling, network profile, 10,000 messages, a simulated hour of pushed messages with page.clock,
  long tasks, heap, INP and LCP). Evaluate TanStack Virtual directDomUpdates and the React Compiler with
  measurements, and recommend yes or no.
- The cross-browser matrix (npm run test:e2e:all) green.
- Keyboard-only flows and screen reader checklists (VoiceOver, NVDA) in docs/a11y-checklist.md.
- Security: Trusted Types in report-only mode, CSP review, npm audit, license report, review of every
  eslint-disable and every storage key.
- The integration suite for PRD flows F1 to F7 against a clean local stack.
- scripts/traceability.mjs that maps PRD requirement IDs to test names and writes docs/traceability.md.
- docs/handover.md for the future front-end team.

Deliverable: a table with every FQA target, the measured value and the evidence; the traceability report;
the handover document; npm run verify and npm run test:e2e:all green.

I am an experienced backend engineer but not a front-end specialist. Write the plan to
docs/plans/f10_prs.md in the "Plan file structure" of docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md.
The Concepts primer and the "How to check it yourself" part of every step are required. In the primer,
explain at least: Core Web Vitals (LCP, INP, CLS), the Chrome performance panel and flame charts, long
tasks, heap snapshots, the React Profiler, the React Compiler, Trusted Types, and how screen readers read
a chat timeline. Explain each in plain words with a backend analogy where one fits and an official
documentation link. Mark every target that you cannot measure reliably on a laptop and propose how to
measure it. Stop after the plan and wait for my answers.
```

---

# Part W: hosting and release (W1–W3)

Part W follows the backend platform phase (backend development guide v2, Part B). Use this template for
each W milestone.

| # | Milestone | Content | Backend platform needed |
| --- | --- | --- | --- |
| W1 | Container image and hosting configuration | Multi-stage `Dockerfile` (Node build → `nginx-unprivileged`); `nginx.conf` generated from `config/security-headers.ts`; SPA fallback; cache headers (TRD 10.3); `config.json` mounted per environment; health path; image scan and SBOM; e2e against the running image | — |
| W2 | Dev and staging environments | `lalo-web` redirect URIs and web origins per environment (BC-07); same-origin `/v1` routing (BC-03, FE-ADR-009); `config.json` per environment; CI on the chosen Git server; Renovate; staging smoke e2e with a public smoke client and Mailpit, as backend P3 does | P2, P3 |
| W3 | Observability, beta and production | Client error reporting and web vitals to the self-hosted collector (FQ-07); production `config.json`; release and rollback (keep the previous image and assets for 24 hours); beta checklist | P4, P6 |

**Prompt template for W milestones**

```text
I work on the Lalo web app (repository lalo-web-app) and the platform phase of Lalo. The web app passed
the web product-ready gate (F10). Read AGENTS.md, docs/TRD.md sections 10 and 11,
docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md (Part W, milestone <W-number>), and
../lalo-backend/docs/platform-handoff.md. Our infrastructure today: <clusters, Git server and CI,
registry, edge, what already runs>.

Milestone <W-number>: <title>.
<paste the content row of the milestone, with your changes>

Write the plan to docs/plans/<w-number>_prs.md in the "Plan file structure" of the development guide:
deliverable, baseline, concepts primer, design, PR order, steps (files or resources, key configuration,
how to test it, how to check it yourself), deliverable → test, open questions. I am a backend engineer;
explain web-hosting concepts (cache headers, SPA fallback, CSP at the edge, asset versioning) in plain
words. Mark every point where the TRD is unclear and ask me instead of assuming. Stop after the plan and
wait for me.
```

---

## Learning path for the owner

Read the concept before the milestone that needs it. Each link is official documentation.

| Before | Concepts | Where to read |
| --- | --- | --- |
| F0 review | Components, JSX, props, state, effects | <https://react.dev/learn> |
| F0 review | TypeScript with React | <https://react.dev/learn/typescript> |
| F0 review | Tailwind CSS v4 basics and theme variables | <https://tailwindcss.com/docs/theme> |
| F0 review | Logical properties, `dir`, `<bdi>` | <https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_logical_properties_and_values>, <https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/dir> |
| F0 review | Playwright basics, locators, UI mode | <https://playwright.dev/docs/intro> |
| F1 | OAuth for browser apps, PKCE | <https://datatracker.ietf.org/doc/draft-ietf-oauth-browser-based-apps/>, RFC 7636 |
| F1 | Web Locks API, storage event | <https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API>, <https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event> |
| F1 | Playwright clock and network mocking | <https://playwright.dev/docs/clock>, <https://playwright.dev/docs/mock> |
| F2 | TanStack Query: queries, keys, mutations, invalidation | <https://tanstack.com/query/latest/docs/framework/react/overview> |
| F2 | React Router data mode | <https://reactrouter.com/start/modes> |
| F3 | The `dialog` element, accessible forms | <https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog> |
| F4 | TanStack Virtual | <https://tanstack.com/virtual/latest> |
| F4 | Memoization and rendering | <https://react.dev/reference/react/memo> |
| F4 | Page Visibility API, `<Profiler>` | <https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API>, <https://react.dev/reference/react/Profiler> |
| F5 | WebSocket API, Page Lifecycle | <https://developer.mozilla.org/en-US/docs/Web/API/WebSocket>, <https://developer.chrome.com/docs/web-platform/page-lifecycle-api> |
| F5 | `useSyncExternalStore` | <https://react.dev/reference/react/useSyncExternalStore> |
| F5 | Playwright WebSocket routing | <https://playwright.dev/docs/api/class-websocketroute> |
| F6 | ARIA combobox pattern | <https://www.w3.org/WAI/ARIA/apg/patterns/combobox/> |
| F7 | Lexical concepts and extensions | <https://lexical.dev/docs/intro> |
| F8 | Debounce, cancellation, search state in the URL, placeholders, safe highlighting | [F8 plan, primer K1–K9](f8_prs.md#3-concepts-primer-for-the-owner), <https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation> |
| F10 | Web Vitals, performance panel | <https://web.dev/articles/vitals>, <https://developer.chrome.com/docs/devtools/performance> |

---

## Open questions to settle

The first column is the latest milestone that can start without the answer. Details are in
[TRD section 12.2](../TRD.md#122-open-questions).

| Needed by | Question | Owner |
| --- | --- | --- |
| F1 | FQ-06: security sign-off for FE-ADR-002 (public client, shared token storage, Web Locks) | Security |
| F1 | FQ-02 / BC-01: change the local realm client `lalo-web` (web origins, post-logout redirect) | Tech lead |
| W1 | FQ-03 / BC-04: required properties in the OpenAPI contract (F4 Q25: strict models by hand until then) | Backend |
| F5 | FQ-02 / BC-02: local `allowed-origins` for the WebSocket | Tech lead |
| F6 | FQ-10 answered in F6 Q2 (TRD 8.4 and `en.json`) | Product, design |
| F7 | FQ-05: Vazirmatn font (OFL-1.1) remains outside F7. FQ-11 resolved for Phase 1 (memory only with forced re-sign-in recovery) | Legal |
| F8 | FQ-09 / BC-05 answered by backend milestone 17: parts `{text, match}` (F8 Q1) | Backend |
| F10 | FQ-08: browser support matrix | Product |
| W2 | FQ-01 / BC-03: same-origin `/v1`; FQ-12: production domains | Platform |
| W3 | FQ-07: client error reporting and product events endpoint | Platform, product |
| — (not planned) | FQ-13: list my pending invitations by verified address (backend PRD Q14, F3 Q5 follow-up) | Product, backend |
