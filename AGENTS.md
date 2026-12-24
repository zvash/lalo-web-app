# Lalo web app — rules for coding agents

**Git rule for coding agents.** You may run `git status`, `git diff`, `git add`, `git commit`,
`git checkout` and `git branch`. Do not run `git push`, `git pull`, `git rebase` or `git reset --hard`.
Do not edit `.gitignore`.

Lalo is a self-hosted team messaging service (like Slack). This repository is the **web client**:
a React single-page app. The backend (`../lalo-backend`) is a separate Spring Modulith project.
Use **simple English** for all user-facing text (PRD NFR-15).

Read these before you plan anything:

| Document                                                                                                               | What it gives you                                                                     |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`docs/TRD.md`](docs/TRD.md)                                                                                           | The frontend design. **It wins** when it disagrees with your habits.                  |
| [`docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md`](docs/plans/Lalo_frontend_Phase_1_development_guide_v2.md) | Milestones and how to write a plan                                                    |
| `../lalo-backend/docs/PRD-v3.md`                                                                                       | Product requirements and their IDs (`CHT-07`, `ORG-05`, ...)                          |
| `../lalo-backend/docs/TRD-v3.md` §8–10, §12                                                                            | Backend flows, API rules, real-time protocol, security                                |
| [`contracts/`](contracts/README.md)                                                                                    | The API contracts. Never guess an endpoint or a field: read `contracts/openapi.json`. |

The owner of this repository is an experienced backend engineer, **not a front-end specialist**.
Every plan and every pull request report must explain front-end concepts in plain words (see
"Plans and pull requests" below).

## Commands

| Command                                          | Use                                                                                                                                                                   |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                    | Dev server on http://127.0.0.1:3000 (proxies `/v1` to the backend on 127.0.0.1:8080)                                                                                  |
| `npm run verify`                                 | **The merge gate.** Format, types, lint, logical-CSS check, API types, licenses, unit tests, build, bundle budget, end-to-end tests with right-to-left content checks |
| `npm run verify:fast`                            | Same without build and end-to-end tests. Run it after every step.                                                                                                     |
| `npm test` / `npm run test:watch`                | Vitest unit and component tests                                                                                                                                       |
| `npm run test:e2e`                               | Build, then Playwright (Chromium, one English project; F2 PR 00 removes the Persian RTL project)                                                                      |
| `npm run contracts:sync && npm run api:generate` | Update the API contracts and the generated types                                                                                                                      |

A step is done only when `npm run verify:fast` passes. A pull request is ready only when
`npm run verify` passes. Paste the summary table of the last run into the PR report.

## Versions: do not write outdated code

These libraries changed a lot. Training data often shows old APIs. Check `package.json` and the
code that already exists.

| Library          | Version           | Use                                                                                                                                   | Do not use                                                                               |
| ---------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| React            | 19.3              | function components, `use()`, `<Context value>`                                                                                       | class components (except error boundaries), `defaultProps`, `forwardRef` for new code    |
| React Router     | 8.5 (data mode)   | `import { ... } from 'react-router'`, `RouterProvider` from `'react-router/dom'`, `createBrowserRouter`, `lazy` routes                | `react-router-dom`, v5/v6 APIs such as `<Switch>` or `useHistory`                        |
| Tailwind CSS     | 4.3, CSS-first    | `@theme` tokens in `src/styles/app.css`, `bg-accent/50`                                                                               | `tailwind.config.js`, `@tailwind base`, `bg-opacity-*`, `text-opacity-*`                 |
| TanStack Query   | 5                 | object syntax `useQuery({ queryKey, queryFn })`, `gcTime`, query key factories, `queryClient.query()` (5.108 deprecates `fetchQuery`) | v4 `cacheTime`, positional arguments, `onSuccess` on `useQuery`                          |
| TanStack Virtual | 3.15              | `useVirtualizer` with `measureElement`, `getItemKey`, `anchorTo: 'end'`, `followOnAppend`                                             | fixed row heights for messages, index keys                                               |
| Lexical          | 0.54              | `LexicalExtensionComposer` + `defineExtension` + `RichTextExtension`, plain-text paste through `ClipboardImportExtension`             | `LexicalComposer` (deprecated), `$convertToMarkdownString`, `$convertFromMarkdownString` |
| zod              | 4, **`zod/mini`** | `z.string().check(z.minLength(1))`                                                                                                    | `import { z } from 'zod'` (too big for the bundle)                                       |
| TypeScript       | 5.9 strict        | `noUncheckedIndexedAccess`, `erasableSyntaxOnly` (no `enum`, no parameter properties)                                                 | `any`, `as` casts to silence errors, `// @ts-ignore`                                     |
| ESLint           | 9 flat config     | `eslint.config.js`                                                                                                                    | `.eslintrc*`                                                                             |

## Folder structure and module boundaries (TRD §6)

```text
src/
  main.tsx            boot sequence. The invite fragment guard MUST stay the first import.
  app/                router, providers, route pages, error boundaries, boot code
  features/<name>/    one folder per feature: index.ts (public API), model/, api/, ui/, transport/
  shared/             code that knows nothing about features: api client, config, content
                      (Markdown + SafeHtml), i18n, lib (ids, seq, backoff, storage), ui primitives
  mocks/              sample data for /dev/preview and tests. Never imported by features.
  styles/app.css      Tailwind v4 entry and design tokens
e2e/                  Playwright tests and fixtures
contracts/            copies of the backend contracts (generated types come from here)
```

ESLint enforces these rules. Do not disable a guardrail rule to make code pass; ask instead.

- Import a feature only through its `index.ts`: `import { Timeline } from '@/features/timeline'`.
- Feature imports go one way (TRD 6.2): `members` and `invitations` → `organizations`; chat features
  `groups → timeline → conversations → members → organizations`, `composer → timeline → conversations → members → organizations` and `realtime → timeline → conversations → members → organizations`. Groups, composer and realtime never import each other. Pass a callback instead of importing backwards.
  Search imports `search → conversations → members → organizations`; only app imports search. People search lives in `members`.
- `src/shared` never imports `src/features`, `src/app` or `src/mocks`.
- Use the `@/` alias for anything outside the current folder group (no `../../`).
- `model/` files are pure TypeScript (no React, no DOM, no fetch). Put logic there and unit-test it. ESLint blocks React imports and browser globals in models and their tests.
- Only `src/features/realtime/transport/` may create a `WebSocket`.
- Only `src/shared/api/` (and the runtime config loader) may call `fetch`.
- Only `src/shared/lib/storage.ts` may touch `localStorage` or `sessionStorage`. Add new keys to its
  `StorageKeys` list and to TRD §10.7. Library keys such as `oidc.*` use a `StoragePrefixes` entry
  and a prefix store in the same file.

## Data and state rules (TRD §7)

- **Server data lives only in TanStack Query.** No copies in `useState`, context or global stores.
  Never fetch in `useEffect`. An effect may only **start** a TanStack mutation that reads REST and writes the cache
  through a reducer (F4: the jump to `?seq=`, loading at the timeline edges; TRD 7.4).
- Reducers in `model/` return their input when nothing changed and copy only the path to a change. A function that
  merges into a cached entry reads it after its last `await` (TRD 7.4).
- Build every query key with the factory in `src/shared/api/query-keys.ts` (milestone F2). Every
  organization key starts with `['org', orgId]`, so one call can remove an organization's data.
- Use `unwrap()` from `@/shared/api` in every `queryFn` and `mutationFn`. Errors are always
  `ApiError` with `status` and `code`. Decide by `code`, never by `title` or `detail`.
- **Sending a message:** create the `clientMessageId` with `newClientMessageId()` **once**, before the
  first attempt, and reuse it on every retry. Never create IDs inside a retry function (PRD CHT-07).
- **Routes with `Idempotency-Key`** (group create, add members, create organization, invite, resend):
  create the key once per user action with `newIdempotencyKey()` and reuse it on retries. After a success the next
  action gets a new key.
- **Writes:** every mutation takes its retry rule from TRD 7.3 (never retry leave). Organization admin writes have no
  optimistic updates: store the server's answer or invalidate (TRD 7.4).
- **Search:** send every search through `throughSearchGate()` with the query’s `signal`. `src/shared/api/search-paths.ts` is a
  provisional contract until the sync: add no second one without an open question.
- **Permissions:** `can(role, action)` only hides or disables controls. The server decides; handle every
  `403 FORBIDDEN` (TRD 7.9).
- The REST API is the source of truth. Real-time events only update or invalidate the cache through
  the pure reducers in `features/*/model/`. Ignore unknown event types. Deduplicate by `eventId`.
  Apply only newer `version`s. Merge read positions with `maxSeq()`.
- Sequence numbers are JavaScript numbers checked with `toSeq()` at the boundary (FE-ADR-010).
- Read state is private: never show or send another person's read position.

## Security rules (TRD §10)

- Write Markdown only with `writeMessage()`. Read it with `parseMessage()` from `@/shared/content`. Make links only from `toSafeHref()`.

- Render HTML **only** through `<SafeHtml>` / `<MessageText>` from `@/shared/content`. Never use
  `dangerouslySetInnerHTML`, `innerHTML` or `insertAdjacentHTML` anywhere else.
- Show a search snippet only with `<Snippet>` (text nodes and `<mark>`), never with `SafeHtml`.
- Never log, trace or put into an error message: search text, message text, snippets, names, group names, email addresses,
  tokens, tickets, invitation tokens, or URLs that contain them. Log only error names, codes, fixed area identifiers
  and API trace IDs (TRD 10.8). Never log error messages or stack traces.
- Tokens: only the auth feature reads or writes them. Never put a token in a URL, except the
  WebSocket ticket that the protocol requires.
- The invitation token is captured and removed from the URL in `src/app/boot/`. Do not move that
  import from the top of `main.tsx`. From F3 it waits in local storage (`lalo.invite.pending`, at most 30 minutes,
  TRD 10.5). It may appear only in the path of the two token requests: never in another URL, a query key, mutation
  variables or a log.
- No new third-party origins, CDNs, fonts, analytics or scripts. The CSP (`config/security-headers.ts`)
  allows only `'self'` and the identity provider. No inline scripts or styles, no `eval`.
- **Dependencies:** add a package only when the plan names it and explains why. Pin the exact version.
  `npm run check:licenses` must pass (MIT, Apache-2.0, BSD, ISC, MPL-2.0 ... no GPL, AGPL, BUSL, SSPL).

## UI rules (TRD §8)

- **Direction.** The UI is English and left to right: `<html lang="en" dir="ltr">`, never changed at runtime
  (backend PRD Q12). Content direction comes from the text: put `dir="auto"` on every element that shows user
  content (messages, nicknames, group and organization names, previews, inputs). Each line of a message gets
  its own direction. Wrap user content inside a UI sentence with `<bdi>`. Give each name its own `<bdi>`. Use `PeopleList` for lists of names.
- **Logical CSS only:** `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `border-s`,
  `rounded-e-*`. `npm run check:rtl` fails on `ml-*`, `pr-*`, `left-*`, `text-left` and similar. Do not
  use `rtl:` or `ltr:` variants: the UI never mirrors.
- **Text:** every UI string goes through i18n (`t('...')`) and lives in `en.json`, the only catalog. Write
  simple English. There is no language picker and no Persian catalog.
- **Names inside an organization (TRD 8.11, from F3):** show the nickname when it has at least two visible
  characters, else `@username`, through `memberLabel()`. Never show the profile full name or display name on an
  organization screen. Profile names belong only on `/settings/profile` and the invitation page.
- **Dialogs (from F3):** use the `Dialog` and `ConfirmDialog` primitives in `shared/ui` (native `<dialog>`, TRD 8.8).
  Do not build modals from `div` elements.
- **Accessibility (WCAG 2.2 AA):** use real elements (`button`, `a`, `label`), accessible names, visible
  focus, keyboard support. Tests find elements by role and name. axe must report zero violations.
- **Performance:** the timeline uses `@tanstack/react-virtual` (TRD 8.6). Read-mostly lists (members, invitations)
  load pages with "Show more" and are not virtualized unless F10 measures a need (TRD 8.7). Rows are `memo` components
  with stable props. Do not pass new objects or inline callbacks to rows. Keep the bundle budgets
  (`config/bundle-budget.json`): load big features with `lazy` routes.
- Use the design tokens (`bg-surface`, `text-ink`, `text-ink-muted`, `bg-accent`, `border-line`, ...).
  Do not add raw hex colors in components.

## Tests (TRD §9)

- Every behavior change has a test **in the same PR**. Pure logic: Vitest unit test next to the file
  (`*.test.ts`). Components: Vitest + Testing Library (`*.test.tsx`). Flows: Playwright in `e2e/`.
- Test names start with the requirement ID when there is one: `it('CHT-07: a retry reuses the clientMessageId', ...)`.
- End-to-end tests run in one English project (`chromium`). Check user content direction with
  `:dir(rtl)` and `:dir(ltr)` on Persian and English text. Use the `t()` fixture for UI strings, never
  hard-coded English strings. Call `expectNoA11yViolations(page)` on every new screen and state.
- Render-count tests use `React.Profiler` through `RenderProbe` (`@/shared/ui`) **inside** memo rows (TRD 8.7). To hide
  a page in e2e, redefine `document.visibilityState` in `page.evaluate()` or `addInitScript` (no test hook).
- Mock HTTP with `page.route()` and WebSockets with `context.routeWebSocket()` (FakeRealtime). Control time with
  `page.clock` (Playwright) or `vi.useFakeTimers()` (Vitest). **Never** use `waitForTimeout` or
  `sleep`; wait for a visible result or use `expect.poll`.
- Screenshots are for humans in reports, never the only assertion. Assert DOM, ARIA, URLs, requests,
  storage and cache state.

## Plans and pull requests

1. For a milestone, write the plan to `docs/plans/f<N>_prs.md` (structure: see the development guide).
   Stop after the plan and wait for the owner's answers.
2. In the plan, every step has: **Why** (the problem, in plain words), **Concepts** (each front-end idea
   the step uses, explained in 2–5 sentences with a link to official docs), **Files**, **Key code**,
   **Tests**, **How to check it yourself** (commands and what you should see in the browser or
   DevTools), and **Common mistakes**.
3. Work in small pull requests (about 400 changed lines or fewer, generated files excluded). One
   branch per PR: `mf<N>/pr<NN>`.
4. After each PR add a short report to the plan file: what changed, the `npm run verify` table, and
   anything left open. From F4 on, a milestone prompt in `docs/plans/prompts/` may replace the PR loop with work
   packages for one agent; then follow its branch, commit and report rules (the reports go at the end of the plan).
   A prompt that says it runs unattended also turns every "ask" and "stop" in this file into "decide and log": the
   agent records each decision, with its effects on later steps, tests and documents, in the plan's decision log and
   carries those effects through. The Git rule, the security rules, the contract rule and the guardrail rules still
   hold.
5. A design change needs a TRD edit: update the TRD version and date and add an entry to
   `docs/TRD-changelog.md` in the same PR. When the backend contract must change, write the request
   in the plan's open questions; do not work around the contract.

## Definition of done (every PR)

- [ ] `npm run verify` passes; the PR report shows the summary table.
- [ ] New behavior has unit, component or end-to-end tests, with right-to-left and left-to-right content where the UI shows user text.
- [ ] No new ESLint disables without a reason in the comment.
- [ ] New UI strings exist in `en.json`; organization screens name people by TRD 8.11.
- [ ] No user data or secrets in logs, errors, URLs or storage (outside the documented keys).
- [ ] The plan file has the PR report; the TRD and changelog are updated if the design changed.
