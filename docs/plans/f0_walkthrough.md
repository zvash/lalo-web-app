# F0 walkthrough: the Lalo web app foundation, in the order it runs

> **Note, 19 December 2026:** the UI is now English only with a left-to-right layout (frontend TRD 0.3.0,
> backend PRD Q12). F2 PR 00 removes the Persian catalog, the language picker and the RTL test project that
> this walkthrough describes. The content direction rules (`dir="auto"`, `<bdi>`, logical CSS) stay.

Status: reference for the owner · Written 16 December 2026 for TRD 0.1.0 · No code was changed.

Sources read: [`AGENTS.md`](../../AGENTS.md), [`docs/TRD.md`](../TRD.md) (all sections), every file in
`src/`, `e2e/`, `scripts/`, `config/` and `public/`, [`contracts/README.md`](../../contracts/README.md),
and the root configs (`package.json`, `index.html`, `vite.config.ts`, `vitest.config.ts`,
`playwright.config.ts`, `tsconfig*.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`,
`.editorconfig`, `.npmrc`, `.nvmrc`, `.gitignore`, `.vscode/`, `.github/workflows/verify.yml`).

This document explains milestone F0 (the project foundation) to an experienced backend engineer who is
new to modern front-end work. It follows one page load from the first byte to the screen:
`index.html` → `main.tsx` → providers → router → pages → features → shared code. Every file gets four
parts:

- **What it does**: the job of the file.
- **Why it exists**: the problem it solves, with a link to the TRD section.
- **Concepts**: the front-end ideas it uses, in plain words, with a backend analogy where one helps.
- **Try it**: one small exercise that shows the file at work in the browser, DevTools or the terminal.

After the walkthrough: each step of `npm run verify` (part 10), the ESLint guardrails and the TRD rules
they protect (part 11), and the ten concepts to learn before milestone F1 (part 12).

## Contents

- [0. How to use this walkthrough](#0-how-to-use-this-walkthrough)
- [1. The big picture](#1-the-big-picture)
- [2. Before the browser: the toolchain](#2-before-the-browser-the-toolchain)
- [3. index.html](#3-indexhtml)
- [4. main.tsx and the boot modules](#4-maintsx-and-the-boot-modules)
- [5. Providers](#5-providers)
- [6. Router](#6-router)
- [7. Pages](#7-pages)
- [8. Features](#8-features)
- [9. Shared code](#9-shared-code)
- [10. npm run verify, step by step](#10-npm-run-verify-step-by-step)
- [11. Guardrails: which ESLint rule protects which TRD rule](#11-guardrails-which-eslint-rule-protects-which-trd-rule)
- [12. Ten concepts to understand before F1](#12-ten-concepts-to-understand-before-f1)
- [Appendix: things I noticed while reading](#appendix-things-i-noticed-while-reading)

---

## 0. How to use this walkthrough

**Set up once**

```bash
npm ci
npx playwright install chromium     # browsers for the end-to-end tests
npm run dev                         # dev server on http://127.0.0.1:3000
```

Some exercises need the production build instead of the dev server:

```bash
npm run build && npm run preview    # production build on http://127.0.0.1:4173
```

**Tools**

- Chrome DevTools: `Cmd+Option+I` on macOS. The panels used here are **Elements**, **Console**,
  **Sources**, **Network**, **Application** and **Performance**.
- The **React Developer Tools** browser extension. It adds two DevTools tabs: **Components** (the tree of
  React components with their props) and **Profiler** (which components rendered, and why).
- **TanStack Query Devtools**: built into the app in dev mode only. It is the small flower button in the
  bottom-left corner.

**Labels on exercises**

- **(dev)**: run `npm run dev` and use http://127.0.0.1:3000.
- **(preview)**: run `npm run build && npm run preview` and use http://127.0.0.1:4173.
- **(edit)**: you change a file for a minute. Undo with `git restore <file>` (or delete a scratch file).
  Run `git status` at the end: it must be clean.

**The console trick (dev only).** The dev server serves every source file as a JavaScript module. So you
can load a module and call its functions from the DevTools Console, like a REPL:

```js
const m = await import('/src/shared/lib/backoff.ts');
m.backoffDelay(3, m.RECONNECT_BACKOFF); // a random number between 250 and 7999
```

This works only on the dev server (port 3000), not on the production build.

---

## 1. The big picture

### 1.1 The layers, in backend words

The web app is a program that the browser downloads and runs. The server only hands out static files.

| Layer | Folder | What lives there | Backend analogy |
| --- | --- | --- | --- |
| Boot | `index.html`, `src/main.tsx`, `src/app/boot/` | Start-up code that runs once per page load | `public static void main` plus the application class |
| App | `src/app/` | Router, providers, pages, error screens | Controllers, the DI wiring and the global exception handler |
| Features | `src/features/<name>/` | One folder per product area; `index.ts` is its public API | Spring Modulith modules. `index.ts` is the named interface; ESLint plays the role of the Modulith verification test |
| Shared | `src/shared/` | API client, config, content, i18n, small libraries, UI primitives | A common library jar that knows nothing about the modules |
| Mocks | `src/mocks/` | Sample data for the design preview and tests | Test fixtures |

The arrows only point down: app → features → shared ([TRD 4.1](../TRD.md#41-style),
[TRD 6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)).

### 1.2 Words you will meet

| Front-end word | Meaning | Backend analogy |
| --- | --- | --- |
| DOM | The browser's live tree of elements. What you see on screen is drawn from it | The in-memory model that a view is rendered from |
| Component | A function that takes inputs (**props**) and returns a description of UI (JSX) | A view template and its small controller in one function |
| Render | React calls the component function, compares the result with the last one, and changes only the DOM parts that differ | Re-running a pure function and applying the diff, like a schema migration tool applying only the changes |
| State | A value that a component remembers between renders. Setting it causes a new render | A field whose setter re-runs the view |
| Hook | A function named `use...` that a component calls to use React features (state, effects, context) | A framework API you may call only from inside a managed method |
| Effect | Code that runs after a render to connect to something outside React (a timer, a listener). It returns a cleanup function | A `@PostConstruct` and `@PreDestroy` pair that runs again when its inputs change |
| Context / provider | A value that every component below a provider can read | A DI container scoped to a subtree |
| Ref | A mutable box that survives renders and does **not** cause a render when it changes | A plain instance field |
| Module | One file with `import` and `export`. It runs once; every importer shares its exports | A class that is loaded and initialized once |
| Bundle / chunk | The JavaScript files the build produces. Lazy chunks load only when needed | A fat jar, and jars that are loaded on demand |

### 1.3 The boot sequence at a glance

This is the order of [TRD 4.3](../TRD.md#43-boot-sequence). F0 has steps 1–3 and 5; F1 adds the auth
session (step 4), and F5 adds the real-time client (step 6).

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Web server (Vite)
    participant G as invite-fragment-guard.ts
    participant M as main.tsx start()
    participant R as React
    B->>S: GET /invite#token (the #token part never leaves the browser)
    S-->>B: index.html
    B->>S: GET the JavaScript entry and its imports
    Note over B,G: ES modules run in import order, so the guard runs first
    G->>B: history.replaceState(): the URL is now /invite
    M->>M: initI18n(): pick the language, set html lang and dir
    M->>S: GET /config.json (no cache)
    S-->>M: runtime configuration
    M->>M: validate it with zod/mini. Invalid: show Lalo cannot start
    M->>R: render the component tree
    R->>B: DOM for the page that matches the URL
```

The component tree that `main.tsx` renders:

```text
<StrictMode>                          development-only extra checks
  <RootErrorBoundary>                 last safety net for crashes (class component)
    <AppProviders>
      <RuntimeConfigProvider>         the validated config.json, for every component
        <QueryClientProvider>         the server-data cache (empty in F0)
          <RouterProvider>            chooses the page from the URL
            <RootLayout>              route "/", errorElement = <RouteErrorPage>
              <Outlet/>  →  HomePage | InvitePage | ShellPreviewPage (lazy) | NotFoundPage
          <ReactQueryDevtools/>       development builds only
```

### 1.4 Three ways the app runs

| | Dev (`npm run dev`) | Preview (`npm run preview`) | Production (W1–W3) |
| --- | --- | --- | --- |
| Port | 3000 | 4173 | 443 behind Traefik |
| Files | Source files, transformed one by one on request | `dist/` (the built, hashed files) | `dist/` in a container image |
| Hot reload | Yes | No | No |
| Security headers (CSP) | **No** | Yes, from `config/security-headers.ts` | Yes, the same values at the edge |
| `/v1` | Proxied to the backend on 127.0.0.1:8080 | Mocked by Playwright in e2e tests | Same origin, routed to the backend |
| Used by | You, while coding | The e2e tests | Users |

---

## 2. Before the browser: the toolchain

### 2.1 `package.json`

**What it does.** Names the project, pins every dependency to an exact version, and defines the npm
scripts (`dev`, `build`, `verify`, ...). `"type": "module"` makes `.js` files ES modules.
`"engines"` requires Node 22.22 or later; with `engine-strict=true` in `.npmrc`, npm refuses an older
Node.

**Why it exists.** The TRD fixes the versions of the stack ([TRD 5](../TRD.md#5-technology-stack)) and
requires exact versions ([TRD 10.9](../TRD.md#109-dependencies-and-licenses)).

**Concepts.**

- *dependencies vs devDependencies.* `dependencies` can end up in the browser bundle (React, React Router,
  TanStack, Lexical, DOMPurify, zod ...). `devDependencies` are tools (Vite, TypeScript, ESLint, Vitest,
  Playwright). The license check uses this split: browser code has a stricter list. *Backend analogy:*
  Maven `compile` scope vs `test`/`provided` scope.
- *Exact versions and the lock file.* No `^` ranges. `package-lock.json` records the whole resolved tree.
  `npm ci` installs exactly that tree. *Backend analogy:* pinned Maven versions plus Gradle dependency
  locking.
- *npm scripts and `npx`.* A script is a named command. `npx vitest` runs the `vitest` binary from
  `node_modules/.bin`. *Backend analogy:* Gradle tasks or Makefile targets.

**Try it.** Run `npm ls react` (one version: 19.3.1) and `npm run` (lists all scripts). Then open
`node_modules/.bin` and find `vite`, `tsc`, `eslint` and `playwright`: those are what the scripts call.

### 2.2 `vite.config.ts`

**What it does.** Configures Vite, the dev server and build tool:

- Plugins: `@vitejs/plugin-react` (turns JSX into JavaScript and adds hot reload for React) and
  `@tailwindcss/vite` (builds the CSS).
- The alias `@` → `src/`, so code writes `@/shared/api` instead of `../../shared/api`.
- Dev server: `127.0.0.1:3000`, `strictPort` (fail instead of picking another port). It proxies `/v1`
  (REST and WebSocket, `ws: true`) to the backend on `127.0.0.1:8080`. `changeOrigin: false` keeps the
  browser's `Origin` header, because the backend checks it on the WebSocket upgrade.
  `LALO_BACKEND_URL` overrides the target.
- Preview server: `127.0.0.1:4173` with the production security headers.
- Build: `sourcemap: true` (map minified code back to source in DevTools); `assetsInlineLimit: 0`
  (never turn small files into inline `data:` URLs, which the CSP would partly block).

**Why it exists.** The local ports are fixed by the backend's Keycloak client and invitation links
([TRD 10.1](../TRD.md#101-environments)). The proxy gives the browser one origin for the app and the API,
so no CORS is needed ([FE-ADR-009](../TRD.md#fe-adr-009-same-origin-deployment-of-the-web-app-and-v1)).
Preview sends the CSP so tests run under production rules
([TRD 10.4](../TRD.md#104-security-headers-and-csp)).

**Concepts.**

- *Dev server vs build.* In dev, Vite does not bundle. The browser asks for each module, and Vite
  transforms TypeScript and JSX on the fly. That makes start-up instant. `vite build` bundles, minifies and
  hashes everything into `dist/`. *Backend analogy:* `spring-boot:run` with DevTools restart vs
  `mvn package`.
- *Hot Module Replacement (HMR).* When you save a component file, Vite sends only that module to the
  browser, and React swaps the component without losing state. *Backend analogy:* a JVM hotswap that keeps
  the heap.
- *Reverse proxy.* `/v1` requests go to the dev server, which forwards them to the backend. The browser
  sees one origin. *Backend analogy:* an nginx `location /v1 { proxy_pass ... }` block.
- *Origin.* Scheme + host + port. `http://127.0.0.1:3000` and `http://localhost:3000` are **different**
  origins. Most browser security rules (CORS, storage, CSP `'self'`) are per origin.

**Try it (dev, then preview).** In dev, open the Network panel, reload, click the first request (`/`),
and look at **Response Headers**: there is no `Content-Security-Policy`. Do the same on the preview server
(4173): the CSP is there. The dev server cannot use the strict CSP because it injects a small inline script
for hot reload. That is why CSP problems show up only in preview and in the e2e tests. For HMR, open
`/dev/preview`, send a message with the composer, then change `gap-3` to `gap-6` in
`src/features/timeline/ui/MessageRow.tsx` **(edit)** and save: the rows change at once, and your sent
message is still there (no reload, state kept). Undo the edit.

### 2.3 `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `src/vite-env.d.ts`

**What it does.** `tsconfig.json` only points to two projects: `tsconfig.app.json` (browser code in
`src/`) and `tsconfig.node.json` (configs, `config/`, `e2e/`, which run in Node). `tsc -b` checks both.
`noEmit: true`: TypeScript only **checks** types; Vite strips the types when it builds.
`src/vite-env.d.ts` loads Vite's type declarations, for example for `import.meta.env.DEV` and CSS
imports.

The important strict options:

| Option | Effect | Where you see it |
| --- | --- | --- |
| `strict` | Null checks and the usual strict family | Everywhere |
| `noUncheckedIndexedAccess` | `array[i]` has type `T \| undefined` | `rows[index]?.key ?? index` in `Timeline.tsx` |
| `erasableSyntaxOnly` | No `enum`, no constructor parameter properties (syntax that is more than type annotations) | `ErrorCodes` and `StorageKeys` are `as const` objects |
| `verbatimModuleSyntax` | Type-only imports must say `type` | `import { type RuntimeConfig } from ...` |
| `noUncheckedSideEffectImports` | `import './x.css'` must resolve | The CSS import in `main.tsx` |
| `paths` `@/*` | The `@` alias for the type checker | Every `@/...` import |

**Why it exists.** Strict types catch contract drift and many bugs before review
([FE-ADR-001](../TRD.md#fe-adr-001-react-spa-with-vite-and-strict-typescript),
[TRD 9.2](../TRD.md#92-guardrails-as-code)).

**Concepts.**

- *Types exist only at compile time.* After the build, all types are gone. Nothing checks at runtime
  that a JSON response matches its type. That is why the app validates the two inputs it does not trust
  (config and WebSocket events) with `zod/mini`. *Backend analogy:* Java generics after erasure, but for
  every type.
- *Structural typing.* Two types with the same shape are the same type, whatever their names. *Backend
  analogy:* the opposite of Java's nominal typing. Part 9.15 shows how the app gets nominal-like types
  with a "brand".

**Try it (edit).** In any file under `src/`, add `const list = ['a']; const first: string = list[0];`.
VS Code underlines it: `Type 'string | undefined' is not assignable to type 'string'`. Run
`npm run typecheck` to see the same error. Then try `enum Color { Red }`: `erasableSyntaxOnly` rejects it.
Undo the edit.

### 2.4 `config/security-headers.ts`

**What it does.** Builds the HTTP security headers in one place: the Content Security Policy (CSP),
`Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy` and
`Cross-Origin-Resource-Policy: same-origin`, and a `Permissions-Policy` that turns off camera,
microphone, location, payment and USB. `localCspOrigins` holds the local values: Keycloak on
`http://localhost:8180`, and WebSocket origins for ports 3000 and 4173.

**Why it exists.** Defined once so that `vite preview` (and so every e2e test) and production send the
same values ([TRD 10.4](../TRD.md#104-security-headers-and-csp)). The CSP is the main defense against
XSS, which matters because tokens will live in `localStorage` from F1
([FE-ADR-002](../TRD.md#fe-adr-002-public-oidc-client-with-shared-token-storage-and-cross-tab-single-flight-refresh),
risk FR-01 in [TRD 12.1](../TRD.md#121-risks)).

**Concepts.**

- *Content Security Policy.* A response header that tells the browser what the page may load and run.
  `script-src 'self'`: only script files from our origin; no inline `<script>`, no `eval`.
  `connect-src`: where `fetch` and WebSockets may go. `frame-ancestors 'none'`: no other site may put Lalo
  in a frame (clickjacking). *Backend analogy:* an egress firewall allowlist, enforced inside the browser
  for this one page.
- *Referrer policy.* Normally a browser sends the current URL in the `Referer` header to the next site.
  `no-referrer` stops that, so no Lalo URL leaks to a linked site.

**Try it (preview).** Open the Console on http://127.0.0.1:4173 and run
`fetch('https://example.com')`. The browser refuses: "Refused to connect ... because it violates the
following Content Security Policy directive: connect-src ...". The same line on the dev server sends the
request (and fails on CORS instead), because the dev server sends no CSP.

### 2.5 Small root files

| File | What it does | Why |
| --- | --- | --- |
| `.npmrc` | `save-exact=true` (npm writes exact versions), `engine-strict=true`, `fund=false` | Exact versions ([TRD 10.9](../TRD.md#109-dependencies-and-licenses)) |
| `.nvmrc` | `24`: the Node version for `nvm use` and for CI | Same Node everywhere |
| `.editorconfig` | UTF-8, LF, 2 spaces, final newline | Editor-neutral basics |
| `.prettierrc.json` | Prettier: 100 columns, single quotes, trailing commas, and the Tailwind plugin that sorts class names using `src/styles/app.css` | One format, no style debates |
| `.prettierignore` | Skips `dist`, reports, the lock file, `contracts`, generated types and `docs` | Generated or external files are not formatted |
| `.gitignore` | Ignores `node_modules`, `dist`, test output, local config overrides, and three local documents in `docs/` | — |
| `.vscode/` | Recommended extensions (ESLint, Prettier, Tailwind, Vitest, Playwright), format on save, ESLint fixes on save | The editor shows the same errors as `verify` |
| `.github/workflows/verify.yml` | CI: `npm ci`, install Chromium, `npm run verify`; a nightly cross-browser run | [TRD 10.10](../TRD.md#1010-ci) (part 10.12 below) |
| `AGENTS.md`, `CLAUDE.md` | Rules for coding agents; `CLAUDE.md` only imports `AGENTS.md` | [TRD 9.1](../TRD.md#91-repository-layout-for-agents) |
| `contracts/` | Copies of the backend OpenAPI and AsyncAPI files; never edited by hand | [TRD 7.3](../TRD.md#73-api-client) (part 9.6) |

---

## 3. `index.html`

**What it does.** The only HTML page of the app. It contains:

- `<html lang="en" dir="ltr">`: start values. The i18n code changes them during boot.
- `<meta name="viewport" ... viewport-fit=cover>`: use the full screen width on phones.
- `<meta name="referrer" content="no-referrer">`: the referrer rule again, in case a server forgets the
  header.
- `<meta name="color-scheme" content="light">`: no dark theme in Phase 1.
- `<div id="root"></div>`: the empty box that React fills.
- `<noscript>`: a message for browsers with JavaScript turned off.
- `<script type="module" src="/src/main.tsx">`: the entry point. There is **no inline script**.

**Why it exists.** A single-page app needs one HTML shell. It has no inline scripts because the CSP
forbids them ([TRD 6.1](../TRD.md#61-folders), [TRD 10.4](../TRD.md#104-security-headers-and-csp)). In
production the web server returns this same file for every app path (the "SPA fallback",
[TRD 10.3](../TRD.md#103-hosting-and-caching-w1)).

**Concepts.**

- *Single-page application.* The server sends one almost-empty page. JavaScript then draws every screen
  and changes the URL without loading a new page. *Backend analogy:* a front controller (like Spring's
  `DispatcherServlet`), but it runs in the browser: one entry point receives every path and picks the
  handler.
- *Module scripts.* `type="module"` loads `main.tsx` as an ES module. Module scripts wait until the HTML is
  parsed, so `#root` exists when the code runs.
- *Dev vs build.* In dev, `/src/main.tsx` is served and transformed on request. The build replaces the tag
  with `/assets/index-<hash>.js` and a CSS `<link>`. The hash changes when the content changes, so these
  files can be cached forever ([TRD 10.3](../TRD.md#103-hosting-and-caching-w1)).

**Try it (dev and preview).** Use **View Page Source** (`Cmd+Option+U`) on both servers. In dev you see
`/src/main.tsx` plus scripts that Vite adds for hot reload. In preview you see one hashed script and one
stylesheet, and no inline code. Then open the Elements panel: the live DOM inside `#root` is full of
elements that the source does not have. Last, open the DevTools Command Menu (`Cmd+Shift+P`), run
"Disable JavaScript" and reload: you see the `<noscript>` text. Run "Enable JavaScript" afterwards.

---

## 4. `main.tsx` and the boot modules

### 4.1 `src/main.tsx`

**What it does.** The boot sequence:

1. Line 3 imports `@/app/boot/invite-fragment-guard` **first**, for its side effect: it removes an
   invitation token from the URL (4.2).
2. Imports the global CSS (`@/styles/app.css`).
3. `start()`: finds `#root` and creates a React root (`createRoot`).
4. `initI18n(initialUiLocale())`: chooses the UI language and sets `<html lang dir>` (9.3).
5. `await loadRuntimeConfig()`: loads and validates `/config.json` (9.4, 9.5). On failure it logs only
   the error **name** and renders `ConfigErrorScreen`, then stops.
6. Creates the router (it needs the config) and the query client, once.
7. Renders `StrictMode` → `RootErrorBoundary` → `AppProviders` → `RouterProvider`.

`void start()` calls the async function on purpose without waiting. The linter requires `void` so that a
forgotten `await` is always visible.

**Why it exists.** [TRD 4.3](../TRD.md#43-boot-sequence) defines the order. i18n starts **before** the
config load so that even the configuration error screen is translated. F1 adds "restore the auth
session" before the render, and F5 starts the real-time client after `GET /v1/me`.

**Concepts.**

- *ES module evaluation order.* The browser first downloads the whole import graph. Then it runs modules
  depth-first, in the order of the `import` lines. Each module runs once. That is how the guard is
  guaranteed to run before any other app code. *Backend analogy:* static initializers, but with an order
  you control by the order of imports.
- *`createRoot` and `render`.* React takes control of one DOM node and keeps it in sync with the component
  tree. *Backend analogy:* mounting an application at a context path.
- *`StrictMode`.* In development only, React renders each component twice and runs each effect
  setup → cleanup → setup, to expose impure code and missing cleanup. Production is not affected.
  *Backend analogy:* running tests in random order to find hidden shared state.
- *Wrapping components.* Each outer component wraps the inner ones and gives them something (error
  handling, config, cache, routing). *Backend analogy:* a servlet filter chain.
- *Objects created outside React.* The router and the `QueryClient` are created once, before `render`. If
  they were created inside a component, every render would create a new one and lose its state.
  *Backend analogy:* singletons created at start-up, not per request.

**Try it (dev).** First pick **فارسی** in the language selector on the home page. Then in the Network
panel right-click `config.json` → **Block request URL**, and reload. You see "Lalo cannot start" in
Persian: i18n started before the config load. The Console shows only `Configuration error
RuntimeConfigError`: the name of the error, not its details. Remove the block (Network panel → the
**Network request blocking** drawer) and switch back to English.

### 4.2 `src/app/boot/invite-fragment-guard.ts`

**What it does.** A tiny side-effect module. When it is imported, it calls `captureInviteFragment()` with
the real `window.location`, `window.history`, session storage and clock, and exports the result as
`initialInviteCapture` (`none`, `captured` or `invalid`). Its imports are kept minimal on purpose.

**Why it exists.** An invitation link looks like `https://app.lalo.example/invite#<token>`. The token
must leave the address bar before any other code runs, so no other code can log it, send it or keep it in
history ([TRD 10.5](../TRD.md#105-invitation-fragment-handling-org-05-org-06), PRD ORG-05, ORG-06).

**Concepts.**

- *Side-effect import.* `import '@/app/boot/invite-fragment-guard'` imports nothing by name. It only runs
  the module. Removing or moving that line silently breaks a security rule, which is why `main.tsx` and
  `AGENTS.md` both warn about it.
- *Module state is shared.* `InvitePage` imports `initialInviteCapture` later. It gets the value computed
  at boot; the module does not run a second time. *Backend analogy:* a value computed in a static
  initializer.

**Try it (dev).** Open the Sources panel, press `Cmd+P`, open `capture-invite-fragment.ts`, and set a
breakpoint on the line with `history.replaceState`. Then open
`http://127.0.0.1:3000/invite#AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde` in that tab. When it stops,
type `location.href` in the Console: the token is still there. Step over one line (`F10`) and type
`location.href` again: the token is gone. Remove the breakpoint.

### 4.3 `src/app/boot/capture-invite-fragment.ts`

**What it does.** The logic behind the guard, written as pure functions that get their environment as a
parameter:

- `captureInviteFragment(env)`: does nothing unless the path is `/invite` and there is a fragment. It
  removes the fragment **first** (even an invalid one), then checks the token against
  `^[A-Za-z0-9_-]{43}$`. A valid token goes to session storage under `lalo.invite.pending` with the time.
- `readPendingInvite(env)`: returns the token if it is younger than 30 minutes, and deletes old or broken
  values.
- `clearPendingInvite(env)`: deletes it (F3 calls it after accept or a final error).

**Why it exists.** [TRD 10.5](../TRD.md#105-invitation-fragment-handling-org-05-org-06) steps 1–3. The
storage key is in the inventory ([TRD 10.7](../TRD.md#107-browser-storage-inventory)).

**Concepts.**

- *The URL fragment.* The part after `#` is never sent to a server. It does not appear in server logs or
  in a `Referer` header. That is why the backend puts the secret there.
- *History API.* `history.replaceState()` changes the current URL **without** a page load and without a
  new entry in the back-button history. (`pushState` would add an entry.)
- *sessionStorage.* A small key-value store per tab and origin. It survives a reload in the same tab, but
  a new tab starts empty. That keeps the token in the one tab that opened the link.
- *Dependency injection by parameter.* `location`, `history`, `store` and `now` are parameters, so the
  unit test can control them. *Backend analogy:* passing a `java.time.Clock` instead of calling
  `Instant.now()`.

**Tests.** `capture-invite-fragment.test.ts` (Vitest, in a fake DOM) and `e2e/invite-fragment.spec.ts`
(real browser: no request URL and no history entry contains the token).

**Try it (dev).** Open the invitation URL from 4.2. Then open **Application → Session storage →
http://127.0.0.1:3000** and find `lalo.invite.pending` with `token` and `capturedAt`. Open a **new** tab
with `http://127.0.0.1:3000/invite`: "No invitation found", because session storage belongs to one tab.
(Chrome's "Duplicate tab" copies session storage, so use a new tab.) Last, try `/invite#short`: "This
invitation link is not valid", and the fragment is gone too.

### 4.4 `src/styles/app.css`

**What it does.** The Tailwind CSS v4 entry file:

- `@import 'tailwindcss' source('..')`: load Tailwind and scan only `src/` for class names.
- `@theme { ... }`: the design tokens: fonts and semantic colors such as `--color-surface`,
  `--color-ink`, `--color-accent`, `--color-sidebar`. Each token becomes utility classes (`bg-surface`,
  `text-ink`, `border-line`) and a CSS variable (`var(--color-line)`).
- `@layer base`: `color-scheme: light` and the body colors.
- `@layer components`: `.message-body` (message text) and `.composer-paragraph`. Message paragraphs use
  `white-space: pre-wrap` (keep line breaks), `unicode-bidi: plaintext` (each line gets its own
  direction) and `text-align: start`. Spacing uses logical properties such as `margin-block-start` and
  `padding-inline`.

**Why it exists.** [TRD 8.3](../TRD.md#83-tailwind-css-v4-rules-fe-adr-007) (Tailwind v4, tokens, logical
utilities only), [TRD 8.4](../TRD.md#84-direction-model) (direction rules for message text),
[FE-ADR-007](../TRD.md#fe-adr-007-tailwind-css-v4-css-first-logical-properties-only). There is no
`tailwind.config.js` in v4.

**Concepts.**

- *Utility-first CSS.* Instead of writing a CSS class per component, you combine small single-purpose
  classes in the markup: `rounded-lg bg-accent px-4 py-2`. The build scans the source and generates CSS
  only for classes that appear. *Backend analogy:* dead-code elimination, applied to CSS.
- *Design tokens.* Named values (`accent`, `ink`, `surface`) instead of raw colors. A theme change is an
  edit in one file. *Backend analogy:* configuration properties instead of magic numbers.
- *Logical properties.* `start` and `end` instead of `left` and `right`. "Start" is left in English and
  right in Persian, so one stylesheet serves both directions. `ms-4` (margin-inline-start) replaces
  `ml-4`.
- *Cascade layers.* `@layer base` and `@layer components` order the CSS so utilities can still override
  component styles.

**Try it (dev).** In the Elements panel select `<html>`. In the Styles pane find `--color-accent` (Tailwind
puts the theme variables on `:root`). Click its value and change it to `#b91c1c`: the "Open the design
preview" link turns red at once, because every accent color reads that one variable. Reload to undo.

### 4.5 `public/config.json`

**What it does.** The runtime configuration for local development: environment `local`, API base `/`
(same origin), real-time URL `null` (derive it from the page), the Keycloak settings for F1, and
`features.devPreview: true`. Vite serves files in `public/` unchanged at the site root, and the build
copies them to `dist/`.

**Why it exists.** One build runs in every environment; each environment serves its own `/config.json`
([TRD 10.2](../TRD.md#102-runtime-configuration-fe-adr-008),
[FE-ADR-008](../TRD.md#fe-adr-008-runtime-configuration-file)). The file is public, so it never holds a
secret.

**Concepts.**

- *Runtime config vs build-time config.* Values baked into the JavaScript at build time would need one
  build per environment. A file fetched at start-up lets the same image go to dev, staging and
  production. *Backend analogy:* an `application.yaml` mounted from a ConfigMap instead of constants in the
  jar.

**Try it (dev).** Open http://127.0.0.1:3000/config.json to see what the app loads. Then, in the Network
panel, right-click `config.json` → **Override content**, choose a folder for overrides when Chrome asks,
and change `"devPreview": true` to `false`. Reload: the "Open the design preview" link is gone, and
`/dev/preview` shows "We could not find this page", because the route does not exist any more (6.1). Now
set `"environment": "production"` in the override and reload: "Lalo cannot start", because production
needs HTTPS URLs and no preview (9.4). Delete the override afterwards (Sources → Overrides).

---

## 5. Providers

### 5.1 `src/app/providers/AppProviders.tsx`

**What it does.** Wraps the app in two providers: `RuntimeConfigProvider` (5.2) and
`QueryClientProvider` (the TanStack Query cache). In development builds it also loads the TanStack Query
Devtools with `lazy()` inside `<Suspense fallback={null}>`.

**Why it exists.** Every component must be able to read the config and the server-data cache without
passing them through every level ([TRD 4.2](../TRD.md#42-runtime-building-blocks),
[TRD 7.1](../TRD.md#71-who-owns-which-state)). The devtools help during development and must not reach
users.

**Concepts.**

- *Providers.* A provider makes a value available to every component below it. *Backend analogy:* a DI
  container that is scoped to a subtree of components.
- *`lazy()` and `Suspense`.* `lazy(() => import(...))` loads a component's code only when it is first
  rendered. While the code loads, `Suspense` shows its `fallback`. *Backend analogy:* lazy class loading
  of a big optional module.
- *`import.meta.env.DEV`.* Vite replaces it with `true` or `false` at build time. In the production build
  the condition is `false`, so the bundler drops the devtools code completely. *Backend analogy:* a Maven
  profile that leaves a module out of the release jar.

**Try it (dev, then preview).** In dev, click the flower button in the bottom-left corner: the Query
Devtools open and show no queries (F0 has none; F2 adds `['me']`). In preview there is no button. In the
terminal, run `grep -c "react-query-devtools" dist/assets/*.js`: every file reports `0`.

### 5.2 `src/shared/config/RuntimeConfigContext.tsx`

**What it does.** Creates a React context for the `RuntimeConfig`. `RuntimeConfigProvider` uses the
React 19 form `<RuntimeConfigContext value={config}>`. `useRuntimeConfig()` reads it with React 19's
`use()` and throws a clear error if a component is rendered without the provider.

**Why it exists.** Pages need config values, for example `features.devPreview` in `HomePage`
([TRD 10.2](../TRD.md#102-runtime-configuration-fe-adr-008)). The file lives in `shared/` (it knows
nothing about features); it is described here because it runs as a provider.

**Concepts.**

- *Context.* A value that any component below the provider reads directly. *Backend analogy:* injecting a
  bean instead of passing it through every constructor.
- *Fail fast.* A missing provider is a programming error, so the hook throws at once. *Backend analogy:*
  a missing bean stops the application at start-up.
- *The `eslint-disable` line.* The `react-refresh` lint rule wants files that export components to export
  only components, so hot reload works. The disable comment gives the reason: the hook belongs next to its
  provider. Every disable in this repository has a written reason (`AGENTS.md`).

**Try it (dev).** In React DevTools → **Components**, search for `RuntimeConfigProvider` and select it. The
right pane shows its `config` prop: the parsed `config.json`, with defaults filled in.

### 5.3 `src/app/query-client.ts`

**What it does.** Creates the single `QueryClient` with app-wide defaults:

| Option | Value | Meaning |
| --- | --- | --- |
| `staleTime` | 30 s | Data younger than this counts as fresh; no refetch |
| `gcTime` | 5 min | Data that no screen uses is removed after this time (memory bound) |
| `refetchOnWindowFocus` | `false` | Do not refetch everything when the user comes back to the tab |
| `retry` / `retryDelay` | `shouldRetryQuery` / `queryRetryDelay` | Retry rules for reads (9.10) |
| mutations `retry` | `false` | Each write declares its own retry rule |

**Why it exists.** TanStack Query is the only store for server data
([FE-ADR-003](../TRD.md#fe-adr-003-tanstack-query-is-the-only-server-state-store-real-time-collections-are-reducer-managed-entries),
[TRD 7.4](../TRD.md#74-query-keys-and-cache-rules)). Freshness will come from real-time events and the
reconciliation after `session.ready` ([TRD 7.8.5](../TRD.md#785-intake-pipeline-and-reconciliation)), so
refetch-on-focus would only cause request storms. Writes such as "send message" need special retry rules
with the same `clientMessageId` ([TRD 7.7](../TRD.md#77-sending-a-message-cht-03-cht-07-cht-13)).

**Concepts.**

- *Server-state cache.* Components ask for data by a **query key** (an array such as
  `['org', orgId, 'members']`). The cache returns what it has, fetches when needed, removes duplicates of
  the same request, and retries. *Backend analogy:* a Caffeine cache in front of a REST client:
  `staleTime` is like `refreshAfterWrite`, `gcTime` like `expireAfterAccess`, and invalidation is like
  evicting a key.
- *Queries vs mutations.* A query reads and can be repeated freely. A mutation writes, so a retry needs
  care (idempotency). *Backend analogy:* GET vs POST.

**Try it (edit).** Create a scratch test file `src/app/query-client.scratch.test.ts`:

```ts
import { expect, it } from 'vitest';
import { createQueryClient } from './query-client';

it('shows the defaults', () => {
  const client = createQueryClient();
  console.warn(client.getDefaultOptions());
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});
```

Run `npx vitest run src/app/query-client.scratch.test.ts` and read the printed defaults. Delete the file.

---

## 6. Router

### 6.1 `src/app/router.tsx`

**What it does.** `createAppRouter(config)` builds the route table with React Router 8 in data mode:

- `/` renders `RootLayout`, with `errorElement: <RouteErrorPage />`.
- Child routes: the index route (`HomePage`), `invite` (`InvitePage`), `dev/preview` (only when
  `config.features.devPreview` is true, loaded lazily), and `*` (`NotFoundPage`).
- A comment lists the routes that later milestones add.

**Why it exists.** [TRD 8.1](../TRD.md#81-screens-and-routes) (routes; URLs use IDs, not slugs),
[FE-ADR-011](../TRD.md#fe-adr-011-react-router-8-in-data-mode) (data mode, lazy routes, error elements).
When `devPreview` is false, the preview route does not exist at all: it cannot leak into staging or
production.

**Concepts.**

- *Client-side routing.* A click on a router `<Link>` changes the URL with the History API and renders a
  new page **without** asking the server. Only a reload or a typed URL sends a request, and the server
  answers every app path with `index.html`. *Backend analogy:* the handler mapping of a front controller,
  but in the browser.
- *Nested routes and `<Outlet/>`.* A parent route renders a layout; `<Outlet/>` is the slot where the
  matching child page appears. *Backend analogy:* a layout template with a content block.
- *Index and splat routes.* `index: true` is the child for the parent's exact path. `*` matches anything
  else (the 404 page).
- *Lazy routes.* `lazy: async () => ...` loads a route's code only when the user goes there. The build
  puts it in its own file (a "chunk"). This keeps the first download small
  ([TRD 3](../TRD.md#3-quality-attribute-targets), FQA-01).
- *`errorElement`.* What to render when a page under this route throws. *Backend analogy:*
  `@ControllerAdvice` for one route subtree.

**Try it (preview).** Open http://127.0.0.1:4173, open the Network panel and choose the **JS** filter. Click
"Open the design preview". One new file arrives: `ShellPreviewPage-<hash>.js`. Switch the filter to
**Doc**: there was no new document request, because the router changed the page in the browser. Now press
reload on `/dev/preview`: this time there is a document request, and the server answers it with
`index.html`.

### 6.2 `src/app/errors/ErrorScreens.tsx`

**What it does.** The error screens:

- `ErrorPanel`: "Something went wrong", a Reload button, and the `traceId` of an API error when there is
  one.
- `RouteErrorPage`: the router's `errorElement`. A 404 response shows the not-found text; anything else is
  reported and shows `ErrorPanel`.
- `RootErrorBoundary`: a **class** component around the whole app, the last safety net.
- `ConfigErrorScreen`: "Lalo cannot start" (4.1).
- `reportError()`: logs only the error **name** and whether a component stack exists. Never the message,
  because messages can contain user data.

**Why it exists.** [TRD 8.9](../TRD.md#89-error-boundaries) defines the levels of error boundaries;
[TRD 10.8](../TRD.md#108-privacy-and-telemetry) forbids user data in logs. Real error reporting waits for
FQ-07 ([TRD 12.2](../TRD.md#122-open-questions)).

**Concepts.**

- *Error boundary.* A component that catches errors thrown while rendering the components below it, and
  shows a fallback instead of a blank page. *Backend analogy:* a global exception handler. Important
  limit: boundaries do **not** catch errors in event handlers or in async code (a rejected promise). Those
  need normal `try/catch` or the query library's error state.
- *Why a class.* React has no hook for error boundaries yet. `getDerivedStateFromError` switches to the
  fallback; `componentDidCatch` reports. It is the one allowed class component (`AGENTS.md`).
- *`useRouteError` and `isRouteErrorResponse`.* Hooks from the router that give the caught error and tell
  a thrown HTTP-style response (such as 404) from a crash.

**Try it (edit, dev).** At the start of the `HomePage` function, add
`if (window.location.search === '?boom') throw new Error('boom');`. Open
http://127.0.0.1:3000/?boom: you see "Something went wrong" with a Reload button. In the Console find
`Unhandled UI error {name: 'Error', hasComponentStack: false}`: the name, not "boom". In development you
also see React's and React Router's own messages, and the line can appear twice (StrictMode renders twice).
Undo the edit.

---

## 7. Pages

### 7.1 `src/app/routes/RootLayout.tsx`

**What it does.** Renders only `<Outlet/>`, the slot for the child page.

**Why it exists.** It is the place for things every page shares. F1 adds the auth gate here: signed-out
users see the start page, signed-in users get the app shell
([TRD 8.1](../TRD.md#81-screens-and-routes), [TRD 7.2.4](../TRD.md#724-flows)).

**Concepts.** *Layout route.* A route component that wraps its children. *Backend analogy:* a filter that
runs for every request under a path, before the handler.

**Try it (dev).** In React DevTools → **Components**, find `RootLayout` under `RouterProvider`. On `/` its
child is `HomePage`. Click "Open the design preview": `RootLayout` stays, and its child becomes
`ShellPreviewPage`.

### 7.2 `src/app/routes/HomePage.tsx`

**What it does.** The start page: the language selector, a title and text, a **disabled** "Sign in"
button with a note ("Sign-in comes in milestone F1."), and a link to `/dev/preview` when the config
allows it.

**Why it exists.** Route `/` is the signed-out start page ([TRD 8.1](../TRD.md#81-screens-and-routes)).
F1 turns the button into a real sign-in.

**Concepts.**

- *Hooks in a component.* `useTranslation()` gives `t()` for UI text (9.3); `useRuntimeConfig()` gives the
  config (5.2). Hooks must be called at the top level of the component, in the same order on every render.
  React identifies them by call order. *Backend analogy:* a framework that tracks your calls by position,
  so you may not call them inside `if` or loops.
- *`<Link>` vs `<a>`.* `<Link to="/dev/preview">` renders an `<a>` but lets the router handle the click
  without a page load.
- *Accessible description.* `aria-describedby="sign-in-later"` links the button to the note, so a screen
  reader reads "Sign in, dimmed, Sign-in comes in milestone F1."
- *Reading Tailwind classes.* `mx-auto max-w-md` = centered column with a maximum width; `min-h-dvh` =
  at least the full dynamic viewport height; `flex justify-end` = push the content to the end of the row.
  "End" follows the direction, so the language selector is on the right in English and on the left in
  Persian, without any extra CSS.

**Try it (dev).** In the Elements panel, select the "Sign in" button and open the **Accessibility** pane:
the name is "Sign in" and the description is the note. Then switch the language to فارسی and watch the
language selector move to the other side.

### 7.3 `src/app/routes/InvitePage.tsx`

**What it does.** Shows one of three states: `found` (a valid token waits in session storage), `invalid`
(the boot guard saw a malformed token), or `missing`. It decides once, with a lazy `useState`
initializer.

**Why it exists.** [TRD 10.5](../TRD.md#105-invitation-fragment-handling-org-05-org-06) steps 3–4. F3
adds the preview (`GET /v1/invitations/{token}`), sign-in or sign-up, and accept.

**Concepts.**

- *Lazy state initializer.* `useState(() => compute())` runs `compute` only on the first render. Later
  renders reuse the value. *Backend analogy:* a lazily computed `final` field.
- *Lookup objects instead of `switch`.* `{ found: ..., invalid: ..., missing: ... }[state]`. TypeScript
  checks that every state has an entry.
- *Two-phase design.* The guard runs before React exists and only stores the token. The page runs later
  and only reads it. Neither needs the other's timing.

**Try it (dev).** Open the invitation URL from 4.2, then **reload** the page. It still says "We found your
invitation": the fragment is gone, so the guard does nothing on reload, but the page finds the token in
session storage, which survives a reload in the same tab.

### 7.4 `src/app/routes/NotFoundPage.tsx`

**What it does.** "We could not find this page" with a link to the start page. The router renders it for
the `*` route.

**Why it exists.** Unknown URLs need a clear page ([TRD 8.1](../TRD.md#81-screens-and-routes),
[TRD 8.9](../TRD.md#89-error-boundaries)).

**Concepts.** *Who decides 404.* The server answers every app path with `index.html` and status 200. The
browser-side router decides that the page does not exist. *Backend analogy:* the front controller
returns a "not found" view; the web server in front of it does not know.

**Try it (dev).** Open http://127.0.0.1:3000/no/such/page with the Network panel open. The page says "not
found", but the document request has status **200**.

### 7.5 `src/app/routes/ShellPreviewPage.tsx`

**What it does.** The design preview at `/dev/preview`, with sample data and no backend:

- A "Skip to main content" link (hidden until it gets keyboard focus).
- A sidebar (`<nav>`) with sample groups and direct messages, and unread counts. It is hidden below
  768 px (`hidden md:flex`).
- A header with the conversation name in `<bdi>` and the language selector.
- The `Timeline` with 2,000 sample rows, plus the messages you send.
- The `Composer`. Sending adds a row to local state only.

`formatTime` and `formatDay` are created once per language with `useMemo`; `rows` is memoized;
`handleSend` is wrapped in `useCallback` so its identity stays the same between renders.

**Why it exists.** It proves that layout, RTL and LTR, the virtualized timeline and the composer work
together before any backend milestone ([TRD 8.1](../TRD.md#81-screens-and-routes),
[TRD 8.2](../TRD.md#82-layout), [TRD 8.6](../TRD.md#86-timeline-virtualization-fe-adr-003),
[TRD 10.1](../TRD.md#101-environments)). It is also day 1 of onboarding
([TRD 10.11](../TRD.md#1011-handover-to-the-front-end-team)). It is the only app file that imports
`@/mocks`.

**Concepts.**

- *`useMemo` and `useCallback`.* They keep a computed value (or a function) between renders and compute it
  again only when a listed dependency changes. Stable values matter because memoized children compare
  props by reference (8.6). *Backend analogy:* `@Cacheable` with the dependency list as the cache key.
- *Landmarks and the skip link.* `<nav>`, `<main>`, `<header>` and a labelled `<section>` let
  screen-reader and keyboard users jump between areas ([TRD 8.8](../TRD.md#88-accessibility-wcag-22-aa)).
  `sr-only` hides content visually but keeps it for screen readers.
- *Responsive prefixes.* `md:flex` means "from 768 px wide". Without a prefix, a class applies to every
  width (mobile first).
- *`<bdi>`.* Isolates user text (a name) so that its direction cannot reorder the text around it
  ([TRD 8.4](../TRD.md#84-direction-model)).
- *`data-testid`.* A stable hook for tests where no role or name fits (the sidebar and main boxes for the
  layout test).

**Try it (dev).** Open `/dev/preview`, reload, and press `Tab` once without clicking anything: "Skip to
main content" appears at the start corner (left in English, right in Persian). Then make the window narrower than 768
px: the sidebar disappears. Last, in the Console, run
`document.querySelectorAll('[data-testid="timeline"] li').length`: a few dozen, not 2,000 (8.5).

---

## 8. Features

### 8.0 Anatomy of a feature, and the `index.ts` files

Each feature folder has the same shape ([TRD 6.3](../TRD.md#63-anatomy-of-a-feature)):

```text
features/<name>/
  index.ts      public API: the only file other code may import
  model/        pure TypeScript: types, rules, reducers. Unit-tested. No React, no DOM, no fetch
  ui/           React components
  api/          (from F2) TanStack Query options and mutations
  transport/    (realtime only, F5) the WebSocket owner
```

The four `index.ts` files in F0:

| File | Exports |
| --- | --- |
| `features/preferences/index.ts` | `LanguageSelect` |
| `features/composer/index.ts` | `Composer`, `prepareMessageText`, the limits |
| `features/timeline/index.ts` | `Timeline`, the row types, `estimateRowHeight` |
| `features/realtime/index.ts` | `decideAfterClose`, `SLOW_RETRY_MS`, the action types |

**Why.** A small public API lets a feature change its internals without breaking other code
([TRD 6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)). *Backend analogy:* Spring
Modulith's named interfaces; the ESLint rule is the `ApplicationModules.verify()` test.

**Try it (edit).** In `HomePage.tsx`, change the import to
`import { LanguageSelect } from '@/features/preferences/ui/LanguageSelect';` and run `npm run lint`:
"Import a feature only through its public index, for example "@/features/timeline". (TRD 6.2)". Undo the
edit.

### 8.1 `src/features/preferences/ui/LanguageSelect.tsx`

**What it does.** A labelled `<select>` with the supported languages (each `<option>` has its own `lang`).
Its value is the current i18n language; a change calls `changeUiLocale()` (9.3).

**Why it exists.** Users choose the UI language; the choice changes direction at once without a reload
([TRD 8.10](../TRD.md#810-internationalization-fe-adr-014)). From F2 the choice is also saved in the
profile.

**Concepts.**

- *Controlled input.* The `<select>` always shows a value from the app (`value={i18n.language}`), and a
  change goes through the handler. The DOM never holds its own truth. *Backend analogy:* a form bound to a
  model object.
- *`useId`.* Generates a unique, stable ID to connect `<label htmlFor>` with the `<select id>`. Clicking
  the label focuses the select, and a screen reader reads the label.
- *`void` before a promise.* `changeUiLocale` is async. `void` says "start it, do not wait"; the linter
  rejects a promise that is silently ignored.

**Try it (dev).** Choose فارسی, then open **Application → Local storage → http://127.0.0.1:3000**:
`lalo.ui.locale` is `fa`. Reload: still Persian. Delete the key and reload: the app falls back to your
browser's language list (`navigator.languages`), which is usually English.

### 8.2 `src/features/composer/model/message-text.ts`

**What it does.** `prepareMessageText(raw)` mirrors the server's rules for message text, for early
feedback only:

- Line endings: CRLF and CR become LF (the only change to the text sent).
- Length: counts **code points** after removing control characters and NFC normalization, as the server
  does. The limit is 10,000; the counter threshold is 9,000.
- Blank check: like Java's `String.isBlank()`, so a no-break space does **not** count as blank.

**Why it exists.** The composer disables Send for text the server would reject
([TRD 8.5](../TRD.md#85-rich-text-lexical-in-markdown-on-the-wire-dompurify-out-fe-adr-005-fe-adr-006),
backend TRD 12.7). The server stays the authority.

**Concepts.**

- *JavaScript strings are UTF-16.* `'😀'.length` is 2. `Array.from(text)` splits by code point. *Backend
  analogy:* the same as Java: `String.length()` vs `codePointCount()`.
- *Client validation is UX, not security.* The server must check again; this only avoids a useless
  request.
- *Pure model code.* No React and no DOM in `model/`, so a fast unit test covers it
  (`message-text.test.ts`).

**Try it (dev).** In the Console run `'😀'.length` and `Array.from('😀').length`. Then
`const t = await import('/src/features/composer/model/message-text.ts'); t.prepareMessageText('😀')`. In
the preview composer, type only spaces: Send stays disabled. On a Mac, type `Option+Space` (a no-break
space): Send turns on, as the Java server rule says.

### 8.3 `src/features/composer/ui/Composer.tsx`

**What it does.** The message input, built on Lexical 0.54:

- `composerExtension` (module scope) combines `PlainTextExtension`, `HistoryExtension` (undo/redo) and
  `ClearEditorExtension`, sets the paragraph CSS class, and logs only the error name on editor errors.
- `LexicalExtensionComposer` creates the editor. `ContentEditable` is the editable element, with
  `aria-label`, `aria-describedby` (the keyboard hint) and a placeholder.
- Three small "plugin" components that render nothing and connect to the editor in effects:
  `EnterToSendPlugin` (Enter sends; Shift+Enter and IME composition do not), `EditablePlugin` (the
  `disabled` prop), and `SendButton` (listens to every editor update to enable or disable Send).
- `submit()` reads the text, checks it with `prepareMessageText`, calls `onSend`, and clears the editor.
- The send arrow has `rtl:-scale-x-100`: it mirrors in RTL because it points in the reading direction.

**Why it exists.** [TRD 8.5](../TRD.md#85-rich-text-lexical-in-markdown-on-the-wire-dompurify-out-fe-adr-005-fe-adr-006)
level 1 and [FE-ADR-006](../TRD.md#fe-adr-006-lexical-composer-with-the-extension-api-markdown-on-the-wire):
reliable input on phones and with IMEs, `dir="auto"` per paragraph
([TRD 8.4](../TRD.md#84-direction-model)). F7 adds Markdown shortcuts; the wire format stays Markdown text.

**Concepts.**

- *contenteditable editors.* A browser element the user can type into. Lexical keeps its own document
  model, applies each change to it, and then updates the DOM itself. React does not re-render on each
  key press. *Backend analogy:* an aggregate with its own state that publishes changes; the view
  subscribes.
- *Commands and priorities.* Lexical handles keys as commands. `registerCommand(KEY_ENTER_COMMAND, ...,
  COMMAND_PRIORITY_HIGH)` runs before the plain-text extension's own Enter handler; returning `true`
  stops the command there. *Backend analogy:* an ordered handler chain (`@Order` on event listeners).
- *Effect cleanup.* `registerCommand` and `registerUpdateListener` return an "unregister" function. The
  effect returns it, so React removes the listener when the component goes away or its dependencies
  change. Forgetting this leaks listeners. *Backend analogy:* `@PreDestroy`.
- *Stable objects at module scope.* The extension is defined outside the component. If it were created in
  the component, every render would create a new editor and lose the text.
- *IME composition.* For languages such as Japanese, a key press can confirm a candidate word.
  `event.isComposing` is true then, and Enter must not send.

**Try it (dev).** In React DevTools → Components, open the settings (gear) and turn on **Highlight updates
when components render**. Type in the preview composer: almost nothing flashes, because Lexical changes
the DOM itself. Only the Send button flashes when it turns on or off. Then type Persian text and inspect
the editor in the Elements panel: the paragraph is `<p dir="auto" class="composer-paragraph">`, and its
text is right-aligned.

### 8.4 `src/features/timeline/model/timeline-row.ts`

**What it does.** Defines what one timeline row shows: `TimelineMessageRow` (key, sender, text or
`null` when deleted, time, edited, own, status, `continuesGroup`) or `TimelineDayRow` (a day divider).
`estimateRowHeight(row)` guesses a row's height from the text length and line count.

**Why it exists.** The UI never reads API objects directly. F4 adds a selector that turns the cached
timeline window into rows ([TRD 7.6](../TRD.md#76-timeline-window-model),
[TRD 8.6](../TRD.md#86-timeline-virtualization-fe-adr-003)). The virtualizer needs a first guess of each
height before it can measure.

**Concepts.**

- *Discriminated union.* `TimelineRow = TimelineMessageRow | TimelineDayRow`, told apart by `kind`. After
  `if (row.kind === 'day')`, TypeScript knows which fields exist. *Backend analogy:* a sealed interface
  with records and pattern matching (Java 21).
- *View model.* A shape made for the screen, not for the wire. *Backend analogy:* mapping entities to DTOs.
- *`readonly`.* Fields cannot be reassigned. Updates create new objects, which is how React notices
  changes.

**Try it (dev).** In the Console:
`const r = await import('/src/features/timeline/model/timeline-row.ts'); r.estimateRowHeight({ kind: 'message', text: 'a\nb\nc', continuesGroup: false })`
returns `108` (12 + 24 for the header + 3 lines × 24). Notice that you passed an incomplete object and
nothing complained: types do not exist at runtime (2.3).

### 8.5 `src/features/timeline/ui/Timeline.tsx`

**What it does.** The virtualized message list:

- `useVirtualizer` from TanStack Virtual with `count`, the scroll element, `estimateSize`,
  `getItemKey` (the row key, never the index), `overscan: 8`, `anchorTo: 'end'` and
  `followOnAppend: true`.
- A `useLayoutEffect` scrolls to the end when the conversation changes.
- A `ResizeObserver` keeps the view at the bottom when the scroll area shrinks (the composer grows, the
  phone keyboard opens) and the reader was at the bottom. A ref (`pinnedToEnd`) remembers that, updated
  by a passive scroll listener; the effect removes both on cleanup.
- When the newest row is the user's own new message, it scrolls to the end.
- Rendering: an outer `<section>` (scrollable, labelled, focusable with `tabIndex={0}`), an inner `<div>`
  as tall as all rows together, and an `<ol>` moved down with `translateY` to where the first visible row
  starts. Each `<li>` has `data-index`, `ref={virtualizer.measureElement}`, `aria-setsize` and
  `aria-posinset`.

**Why it exists.** [TRD 8.6](../TRD.md#86-timeline-virtualization-fe-adr-003) and FQA-04 in
[TRD 3](../TRD.md#3-quality-attribute-targets): 10,000 messages must scroll smoothly with at most 80 rows in
the DOM, rows of different heights must never overlap, and loading older messages must not move what the
reader looks at.

**Concepts.**

- *Virtualization.* Only the rows on screen (plus a few extra, the "overscan") exist in the DOM. The
  spacer `<div>` gives the scrollbar the right size. *Backend analogy:* paging with `LIMIT/OFFSET`, but
  over DOM elements (the TRD glossary says "paging the DOM").
- *Measuring.* The real height of a row is known only after the browser lays it out. `measureElement`
  measures each rendered row and corrects the estimate.
- *Keys.* React and the virtualizer identify rows by key. With index keys, inserting older messages at the
  top would make every row look "changed". *Backend analogy:* primary keys vs row numbers.
- *Refs.* `useRef` holds a value (`pinnedToEnd`, the scroll element) that survives renders without causing
  one. *Backend analogy:* a plain field vs an observable property.
- *`useLayoutEffect` vs `useEffect`.* `useLayoutEffect` runs after React changes the DOM but **before** the
  browser paints, so the scroll jump is never visible. `useEffect` runs after the paint.
- *Inline `style` and the CSP.* `style={{ height }}` is allowed under `style-src 'self'` because React sets
  styles through the DOM API, not as an inline `style` attribute in HTML
  ([TRD 10.4](../TRD.md#104-security-headers-and-csp)).
- *The two `eslint-disable` lines.* One allows `tabIndex={0}` on a non-interactive element (a scrollable
  region must be reachable by keyboard, WCAG 2.1.1). The other tells the React Compiler lint that this
  library API is used as documented.

**Try it (dev).** On `/dev/preview`, expand `section[data-testid="timeline"] > div > ol` in the Elements
panel. Scroll the timeline: the `<li>` elements are replaced, their `data-index` values change, and the
`<ol>`'s `transform: translateY(...)` changes, but the number of `<li>` stays small. Then press `Cmd+F` and
search for "Kick-off": the browser finds only matches in rendered rows, and the count changes as you
scroll. (A future in-app search, F8, must therefore use the API, not the browser's find.)

### 8.6 `src/features/timeline/ui/MessageRow.tsx`

**What it does.** One message row, wrapped in `memo`: an avatar and a header (name in `<bdi>`, time in
`<time dateTime>`) unless the row continues a group, the text through `MessageText` (or "This message was
deleted."), and "(edited)". `data-status` drives styling (`data-[status=pending]:opacity-70`).

**Why it exists.** Rows must re-render only when their own data changes
([TRD 8.7](../TRD.md#87-re-render-discipline-on-low-end-devices)); names must not reorder the text next
to them ([TRD 8.4](../TRD.md#84-direction-model)).

**Concepts.**

- *`memo`.* React skips a component's render when every prop is equal (`Object.is`) to the last render.
  Equal means **the same reference** for objects and functions, not the same content. *Backend analogy:*
  `@Cacheable` keyed by object identity.
- *`<time dateTime>`.* Shows the local time to people and keeps the machine-readable UTC value in the
  attribute.
- *Data attributes for state styles.* `data-status="pending"` plus `data-[status=pending]:` keeps styling
  in CSS instead of string concatenation in code.

**Try it (dev).** In React DevTools → **Profiler**, click record, send a message in the preview, and stop.
Select a commit and look at the flame chart: the visible `MessageRow`s rendered, but `MessageText` and
`Avatar` show "Did not render". Why: the preview builds new sample row objects on every send (its `rows`
`useMemo` depends on `sent`), so each row gets a new `row` object and `memo` cannot skip it. But the text
string and the avatar's `name` and `id` strings are equal, so those memoized children are skipped. In F4
the rows come from the query cache, which keeps unchanged objects the same (structural sharing), so the
rows themselves will be skipped too.

### 8.7 `src/features/realtime/model/close-policy.ts`

**What it does.** `decideAfterClose(code, ctx)` turns a WebSocket close code into an action:

| Close code | Action |
| --- | --- |
| 1012 `SERVICE_RESTART` (rolling deploy) | Reconnect after the server's `reconnectAfterMs`, or a random 0–5 s |
| 4001 `SESSION_REVOKED` | Stop; the user must sign in again |
| 4003 `TOO_MANY_SESSIONS` | Retry slowly (60 s) |
| 1003, 1009 (the client sent data: a bug) | Retry slowly (60 s) |
| 1011, 1013, 4004, 4005, 1000, 1001, 1006, unknown | Reconnect with jittered backoff (9.11) |

It returns data; the F5 state machine will schedule the timer.

**Why it exists.** [TRD 7.8.3](../TRD.md#783-close-codes-and-delays). Written and tested in F0 because it
is pure logic that F5 builds on.

**Concepts.**

- *WebSocket close codes.* A closed connection reports a number. Browsers answer the server's pings by
  themselves, so the app learns about trouble only from close codes, errors, `offline` events and timer
  drift ([TRD 7.8.4](../TRD.md#784-liveness-without-application-pings)).
- *Functional core, imperative shell.* Decide in a pure function; do the side effects (timers, sockets)
  in a thin outer layer. The decision is then trivial to test. *Backend analogy:* a domain service that
  returns a command, and an adapter that executes it.
- *Thundering herd.* After a deploy closes thousands of sockets, clients must not reconnect at the same
  moment. The server spreads them with `reconnectAfterMs`; random jitter does the rest.

**Try it (dev).** In the Console:
`const p = await import('/src/features/realtime/model/close-policy.ts')`, then
`p.decideAfterClose(1012, { attempt: 0, shutdownDelayMs: 1500 })`,
`p.decideAfterClose(4001, { attempt: 0, shutdownDelayMs: null })`, and
`p.decideAfterClose(1006, { attempt: 5, shutdownDelayMs: null })` a few times (a different delay each
time, at most 30,000 ms).

---

## 9. Shared code

The order follows the first use at runtime: storage runs inside the boot guard, then i18n, then config,
and so on.

### 9.1 `src/shared/lib/storage.ts`

**What it does.** The only module that touches Web Storage. `StorageKeys` lists every key (today
`lalo.ui.locale` and `lalo.invite.pending`). `localStore` and `sessionStore` implement a small
`KeyValueStore` interface (`get`, `set`, `remove`) and swallow storage errors.

**Why it exists.** The storage inventory must stay complete
([TRD 10.7](../TRD.md#107-browser-storage-inventory),
[TRD 6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)). Storage can throw (private
mode, quota, disabled cookies), and that must never break the app.

**Concepts.**

- *localStorage vs sessionStorage.* Both are string key-value stores per origin. `localStorage` is shared
  by all tabs and survives a browser restart; `sessionStorage` belongs to one tab. Every script on the
  page can read both, which is why the key list is controlled.
- *A narrow interface.* Code depends on `KeyValueStore`, not on the browser API, so tests can pass a fake.
  *Backend analogy:* a repository interface in front of a datasource.

**Try it (dev).** Open **Application → Local storage** and **Session storage** for
`http://127.0.0.1:3000`. At most the two documented keys appear. Then in the Console type
`localStorage.getItem('lalo.ui.locale')`: the Console may do that, but the same line in a source file fails
`npm run lint` (part 11).

### 9.2 `src/shared/i18n/direction.ts`

**What it does.** `SUPPORTED_LOCALES` (`en`, `fa`), `directionOf(locale)` (right-to-left for Persian,
Arabic, Hebrew, Urdu and others), `isSupportedLocale()` (a type guard), and `resolveUiLocale(candidates)`
(the first supported language from a list such as `[stored choice, ...navigator.languages]`; `fa-IR`
matches `fa`).

**Why it exists.** UI direction comes from the UI language; content direction comes from the text itself
([TRD 8.4](../TRD.md#84-direction-model)). These two must never be mixed.

**Concepts.**

- *Type guard.* `value is UiLocale` as the return type tells TypeScript that after `if
  (isSupportedLocale(x))`, `x` has the narrower type.
- *`as const` arrays.* `['en', 'fa'] as const` keeps the literal values, so `UiLocale` becomes the type
  `'en' | 'fa'`.

**Try it (dev).** In the Console:
`const d = await import('/src/shared/i18n/direction.ts'); d.directionOf('ar-EG'); d.resolveUiLocale([null, ...navigator.languages]);`

### 9.3 `src/shared/i18n/i18n.ts`, `locales/en.json`, `locales/fa.json`

**What it does.**

- `resources`: the two bundled translation files.
- `declare module 'i18next' { interface CustomTypeOptions ... }`: makes translation keys typed, so a wrong
  key is a compile error.
- `initialUiLocale()`: the stored choice, then the browser's languages, then English.
- `initI18n(locale)`: starts i18next synchronously (`initAsync: false`, the resources are bundled), turns
  off HTML escaping (React escapes text itself), and calls `applyDocumentLocale`.
- `applyDocumentLocale(locale)`: sets `<html lang>` and `<html dir>`.
- `changeUiLocale(locale)`: stores the choice, switches i18next, updates `<html>`.
- The JSON files hold the UI strings. Keys like `unread_one` and `unread_other` are plural forms.

**Why it exists.** [TRD 8.10](../TRD.md#810-internationalization-fe-adr-014),
[FE-ADR-014](../TRD.md#fe-adr-014-i18next-with-english-and-persian-in-phase-1). Persian ships from day one
to prove RTL. All UI text is simple English (PRD NFR-15).

**Concepts.**

- *Message keys.* Code uses keys; files hold the text per language. *Backend analogy:* Spring
  `MessageSource` with `messages_fa.properties`.
- *Declaration merging.* `declare module` adds fields to a library's interface from your code. Here it
  teaches i18next your exact keys.
- *`<html lang dir>`.* `lang` drives fonts, hyphenation and screen-reader voice. `dir="rtl"` flips the
  whole layout: flexbox, grid and logical properties follow it.
- *Plurals.* `t('shell.unread', { count })` picks `_one` or `_other` with the language's plural rules.

**Tests.** `locales.test.ts` fails when `en.json` and `fa.json` have different keys or different
`{{variables}}`. `direction.test.ts` covers the direction rules.

**Try it (edit).** In `HomePage.tsx` change `t('home.title')` to `t('home.titel')`. VS Code underlines it,
and `npm run typecheck` fails. Undo. Then add `"extra": "x"` inside `"home"` in `en.json` only and run
`npx vitest run src/shared/i18n`: `locales.test.ts` fails. Undo.

### 9.4 `src/shared/config/runtime-config.ts`

**What it does.**

- `runtimeConfigSchema`: a `zod/mini` schema for `config.json`: the environment name, `apiBaseUrl` (`/`
  or an http(s) URL), `realtimeUrl` (`null` or ws(s)), the OIDC fields, and `features.devPreview`
  (default `false`).
- A `superRefine` check for `staging` and `production`: HTTPS for the identity provider and the API, WSS
  for real-time, and `devPreview` must be off.
- `RuntimeConfig = z.infer<typeof runtimeConfigSchema>`: the TypeScript type comes **from** the schema.
- `parseRuntimeConfig(raw)`: returns typed config or throws `RuntimeConfigError` with a list of issues.
- `realtimeEndpoint(config, pageUrl)`: `ws(s)://<page host>/v1/realtime` when `realtimeUrl` is `null`.

**Why it exists.** [TRD 10.2](../TRD.md#102-runtime-configuration-fe-adr-008) and
[FE-ADR-015](../TRD.md#fe-adr-015-zodmini-for-runtime-validation-at-trust-boundaries): validate data
that comes from outside the code. `zod/mini` is used because it is much smaller than classic zod.

**Concepts.**

- *Runtime validation at a trust boundary.* TypeScript types vanish at runtime (2.3), so input from
  outside is checked by code. *Backend analogy:* Bean Validation on a `@ConfigurationProperties` class,
  failing at start-up.
- *Schema as the single source of truth.* The type is derived from the validator, so they cannot drift.
- *The `zod/mini` style.* Functions instead of methods: `z.string().check(z.minLength(1))` instead of
  `z.string().min(1)` (`AGENTS.md` version table).

**Try it (dev).** In the Console:

```js
const c = await import('/src/shared/config/runtime-config.ts');
const raw = await (await fetch('/config.json')).json();
try { c.parseRuntimeConfig({ ...raw, environment: 'production' }); } catch (e) { console.log(e.issues); }
```

You see `oidc.authority: Use HTTPS.` and `features.devPreview: Turn off.`

### 9.5 `src/shared/config/load-runtime-config.ts` and `src/shared/config/index.ts`

**What it does.** `loadRuntimeConfig()` fetches `/config.json` with `cache: 'no-store'` and
`credentials: 'omit'`, turns network and HTTP errors into `RuntimeConfigError`, and parses the result.
`index.ts` is the public surface of `shared/config`.

**Why it exists.** Each deploy can change the file, so it is never cached
([TRD 10.2](../TRD.md#102-runtime-configuration-fe-adr-008)). This is one of only two places allowed to
call `fetch` (the other is `shared/api`); ESLint has an exception for this file (part 11).

**Concepts.** *`fetch` options.* `cache: 'no-store'` skips the HTTP cache in both directions.
`credentials: 'omit'` sends no cookies. *Backend analogy:* a `RestClient` call with caching off and no
auth.

**Try it (dev).** In the Network panel, show the **Initiator** column and reload. `config.json` is
initiated by `load-runtime-config.ts`; the other requests are module loads.

### 9.6 `src/shared/api/generated/lalo-api.d.ts`

**What it does.** About 1,800 lines of types generated by `openapi-typescript` from
`contracts/openapi.json`: `paths` (every endpoint with its methods, parameters, bodies and responses),
`components` (the schemas) and `operations`. It has no runtime code.

**Why it exists.** The web app never guesses an endpoint or field
([TRD 7.3](../TRD.md#73-api-client),
[FE-ADR-012](../TRD.md#fe-adr-012-typed-rest-client-generated-from-the-committed-contract)). `npm run
api:check` (part 10.5) fails if the file does not match the contract.

**Concepts.** *Generated types.* *Backend analogy:* OpenAPI Generator output, but types only. The runtime
client stays tiny (`openapi-fetch`). Never edit it by hand: run `npm run contracts:sync && npm run
api:generate` instead.

**Try it.** Open the file and search for `"/v1/me"` and `MeResponse`. Then run `npm run api:check`:
"API types match contracts/openapi.json."

### 9.7 `src/shared/api/client.ts`

**What it does.**

- `createApiClient(options)`: one `openapi-fetch` client typed with `paths`. It resolves `baseUrl` (`/`
  becomes the page origin), adds a 20 s timeout to every request, takes an injectable `fetch` for tests,
  and installs the bearer-token middleware when a token source is given.
- The middleware never sends a token to the public invitation preview `GET /v1/invitations/{token}`.
- `unwrap(call)`: returns the data, or throws `ApiError` (a network failure becomes status 0). Every
  `queryFn` and `mutationFn` uses it.

**Why it exists.** One client for all REST calls, with one place for auth, timeouts and errors
([TRD 7.3](../TRD.md#73-api-client)). F1 adds the 401 → refresh → retry-once middleware. F0 does not call
the API yet; only tests use the client.

**Concepts.**

- *Typed paths.* `client.GET('/v1/me')` is checked against the contract: a wrong path, method, parameter
  or body is a compile error.
- *Middleware.* `onRequest` can change every request before it is sent. *Backend analogy:* an OkHttp
  interceptor or a Spring `ClientHttpRequestInterceptor`.
- *AbortSignal.* A cancellation token. `AbortSignal.timeout(ms)` cancels after a time;
  `AbortSignal.any([...])` cancels when any of several signals fires. *Backend analogy:* a
  `CompletableFuture` with `orTimeout`, plus manual cancel.
- *Promises and `async/await`.* A promise is a future value; `await` waits without blocking the single
  browser thread. *Backend analogy:* `CompletableFuture`, with `await` as a non-blocking `join()`.

**Try it (edit).** In `src/shared/api/client.test.ts`, change `'/v1/me'` on line 24 to `'/v1/mee'`. VS Code
shows an error at once, and `npm run typecheck` fails. Undo.

### 9.8 `src/shared/api/models.ts`

**What it does.** The backend's OpenAPI file has no `required` lists yet, so every generated response
field is optional. `Strict<T, OptionalKeys>` makes all fields required except the ones named. It defines
domain types such as `Me`, `Organization`, `Member` (with optional `details`), `Conversation`, `Message`,
`Invitation`, and `CursorPage<T>`.

**Why it exists.** [TRD 7.3](../TRD.md#73-api-client) ("strict models"). Remove it when the backend fixes
FQ-03 / BC-04 ([TRD 11](../TRD.md#11-backend-and-platform-changes-needed-bc),
[TRD 12.2](../TRD.md#122-open-questions)).

**Concepts.** *Mapped types.* `Required`, `Partial`, `Pick` and `Omit` build new types from old ones at
compile time. *Backend analogy:* like adding `@NonNull` to generated DTOs, but with no runtime check.
REST responses are trusted, not validated
([FE-ADR-015](../TRD.md#fe-adr-015-zodmini-for-runtime-validation-at-trust-boundaries)).

**Try it.** In VS Code, hover over `displayName` on line 25 of `client.test.ts` (`me.displayName`): its
type is `string | undefined`, because it comes from the generated type. The `Me` type in `models.ts`
makes the same field `string`.

### 9.9 `src/shared/api/problem.ts`

**What it does.**

- `ProblemBody`: the RFC 9457 Problem Details shape the backend sends.
- `ErrorCodes`: the codes the app reacts to, as an `as const` object, and the `KnownErrorCode` union type.
- `ApiError`: status, code, `traceId`, field errors and `retryAfterMs`; `isNetworkError` (status 0) and
  `is(code)`.
- `apiErrorFromResponse()` (works even for a non-JSON body: code `HTTP_502`), `networkError()`, and the
  type guard `isApiError()`.

**Why it exists.** UI code decides by `code`, never by `title` or `detail`, and shows translated text
([TRD 7.3](../TRD.md#73-api-client), [TRD 7.9](../TRD.md#79-access-loss-and-error-codes)). New codes can
appear at any time, so every switch needs a default branch.

**Concepts.**

- *`as const` objects instead of enums.* `erasableSyntaxOnly` forbids `enum`. An `as const` object plus
  `(typeof X)[keyof typeof X]` gives the same safety.
- *Error subclasses.* `class ApiError extends Error` with `this.name = 'ApiError'`, so logs can print
  only the name. *Backend analogy:* a custom exception with an error code, mapped from Problem Details by
  a client error handler.

**Try it (dev).** In the Console:

```js
const p = await import('/src/shared/api/problem.ts');
const e = p.apiErrorFromResponse(new Response(null, { status: 429, headers: { 'Retry-After': '3' } }), { code: 'RATE_LIMITED' });
[e.status, e.code, e.retryAfterMs, e.is('RATE_LIMITED')];
```

### 9.10 `src/shared/api/retry-policy.ts` and `src/shared/api/index.ts`

**What it does.** `shouldRetryQuery(failureCount, error)`: retry only `ApiError`s with status 0, 408,
429, 500, 502, 503 or 504, at most 3 times. `queryRetryDelay(attempt, error)`: jittered backoff (base
500 ms, cap 10 s, minimum 250 ms), and never shorter than `Retry-After`. `index.ts` re-exports the public
pieces of `shared/api` (`export type *` re-exports only types).

**Why it exists.** The GET row of the retry table in [TRD 7.3](../TRD.md#73-api-client). Other 4xx errors
are never retried: the answer will not change.

**Concepts.** *Policy as data.* TanStack Query accepts functions for `retry` and `retryDelay`; the rule
lives here, tested alone. *Backend analogy:* a Resilience4j `RetryConfig` with `retryOnException` and an
`IntervalFunction`.

**Try it (edit).** Run `npm run test:watch -- retry-policy`. Change `MAX_QUERY_RETRIES` to `2` and save: a
test fails in the watcher at once ("retries network errors ..."). Undo and watch it pass. Press `q` to
quit.

### 9.11 `src/shared/lib/backoff.ts`

**What it does.** `backoffDelay(attempt, options)` = random(0, min(cap, base × 2^attempt)), never below
the minimum ("full jitter"). `RECONNECT_BACKOFF` is base 1 s, cap 30 s, minimum 250 ms.
`retryAfterMs(header)` turns a `Retry-After` value in seconds into milliseconds, or `null`.

**Why it exists.** Used by the read retry policy (9.10) and the WebSocket close policy (8.7)
([TRD 7.3](../TRD.md#73-api-client), [TRD 7.8.3](../TRD.md#783-close-codes-and-delays)).

**Concepts.** *Full jitter.* Each client picks a random delay in the whole window, which spreads load best
after a mass disconnect. The `random` option is injectable so tests are exact.

**Try it (dev).** In the Console:
`const b = await import('/src/shared/lib/backoff.ts'); [0,1,2,3,4,5,6].map((a) => b.backoffDelay(a, b.RECONNECT_BACKOFF));`
Run it a few times: the values grow, jump around, and never exceed 30,000.

### 9.12 `src/shared/lib/ids.ts`

**What it does.** `newClientMessageId()` and `newIdempotencyKey()` create UUIDv7 values with "brand"
types, so the two cannot be mixed up. `isUuid()` checks the format. Nothing at runtime uses them yet;
F2 (create organization), F3 (invitations) and F4 (messages) will.

**Why it exists.** A message gets its `clientMessageId` **once**, before the first send attempt, and
every retry reuses it, so the backend stores it once (PRD CHT-07,
[TRD 7.7](../TRD.md#77-sending-a-message-cht-03-cht-07-cht-13)). The same holds for `Idempotency-Key`.

**Concepts.** *UUIDv7.* The first 48 bits are a millisecond timestamp, so IDs sort by creation time.
*Idempotent retries.* *Backend analogy:* exactly what an `Idempotency-Key` header does on your own APIs;
here the client side keeps the key stable.

**Try it (dev).** In the Console:
`const ids = await import('/src/shared/lib/ids.ts'); [ids.newClientMessageId(), ids.newClientMessageId(), ids.newClientMessageId()]`.
The three IDs share their first characters (the time), and the third group starts with `7`.

### 9.13 `src/shared/lib/seq.ts`

**What it does.** `isSeq()` accepts only safe, non-negative integers; `toSeq()` throws
`UnsafeSequenceError` otherwise; `maxSeq()` merges read positions (they only move forward).

**Why it exists.** Sequence numbers are 64-bit on the server but JavaScript numbers are exact only up to
2^53 − 1 ([TRD 7.10](../TRD.md#710-ids-sequence-numbers-and-time-fe-adr-010),
[FE-ADR-010](../TRD.md#fe-adr-010-sequence-numbers-as-safe-javascript-integers)). Checking at the
boundary is cheaper than using `bigint` everywhere.

**Concepts.** *JavaScript numbers are doubles.* There is no `long`. *Backend analogy:* parsing a JSON
`long` into a `double`: large values silently lose precision.

**Try it (dev).** In the Console: `2 ** 53 + 1 === 2 ** 53` (true!) and `Number.isSafeInteger(2 ** 53)`
(false).

### 9.14 `src/shared/lib/datetime.ts`

**What it does.** `createTimeFormatter(locale, timeZone)` and `createDayFormatter(locale, timeZone)` build
an `Intl.DateTimeFormat` once and return a function that formats an ISO time string.

**Why it exists.** The API sends UTC; the UI shows the profile time zone and UI language
([TRD 7.11](../TRD.md#711-dates-and-time-zones)). Formatters are expensive to create, so they are made once
per language and time zone, not per row.

**Concepts.** *`Intl`.* The browser's built-in internationalization API: dates, numbers, plurals,
segmentation. Persian digits come for free. *Backend analogy:* `java.time.format.DateTimeFormatter` with a
`Locale` and `ZoneId`, created once and reused.

**Try it (dev).** In the Console:
`new Intl.DateTimeFormat('fa', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tehran' }).format(new Date())`.
Then try `'en-GB'` and `'America/New_York'`.

### 9.15 `src/shared/content/markdown.ts`

**What it does.** Turns message text into safe HTML:

1. `markdown-it` with the `'zero'` preset and only the subset rules enabled (emphasis, strikethrough,
   backticks, code fences, links, linkify). `html: false` shows raw HTML as text. `breaks: false` keeps
   `\n` in the text; CSS shows the line breaks.
2. A private `DOMPurify` instance with an allowlist: tags `p br strong em s code pre a`, attributes
   `href title dir target rel`, URLs only `http:`, `https:` and `mailto:`. No `class` or `style`, so a
   message cannot borrow the app's styles to draw a fake dialog. A hook adds `target="_blank"` and
   `rel="noopener noreferrer nofollow"` to links and `dir="auto"` to `<p>` and `<pre>`.
3. The result has the brand type `SanitizedHtml`.
4. `renderMessageMarkdown()` caches up to 1,000 results (an LRU built on a `Map`).

**Why it exists.** [TRD 8.5](../TRD.md#85-rich-text-lexical-in-markdown-on-the-wire-dompurify-out-fe-adr-005-fe-adr-006),
[TRD 10.6](../TRD.md#106-xss-and-content-security),
[FE-ADR-005](../TRD.md#fe-adr-005-markdown-with-markdown-it-and-dompurify-into-one-safehtml-sink): two
independent safety layers and one audited sink.

**Concepts.**

- *XSS (cross-site scripting).* If user text becomes HTML, it can run script in other users' browsers and
  steal their tokens. *Backend analogy:* SQL injection, with HTML instead of SQL; the sanitizer plays the
  role of parameterized queries.
- *Defense in depth.* Even if one layer has a bug, the other (and the CSP) still blocks the attack.
- *Branded types.* `string & { __brand: 'SanitizedHtml' }` is still a string at runtime, but TypeScript
  accepts it only where that brand is required. Only this file creates one (with a cast).
  *Backend analogy:* a value class `SanitizedHtml(String)` whose constructor only the sanitizer calls.
- *LRU with a `Map`.* A `Map` remembers insertion order: delete and re-insert on a hit, remove the first
  key when full.

**Tests.** `markdown.test.ts` has the formatting cases and an XSS corpus (script, `img onerror`,
`javascript:`, `data:` and `vbscript:` links, svg, iframe, a style overlay).

**Try it (dev).** In the preview composer send `<img src=x onerror=alert(1)>`: it shows as text, and no
alert appears. Then send ``**bold** `code` https://lalo.example``: in the Elements panel you see
`<strong>`, `<code>`, and an `<a>` with `target="_blank"` and `rel="noopener noreferrer nofollow"`. The
composer is plain text, but Markdown is the wire format, so formatting already shows.

### 9.16 `src/shared/content/SafeHtml.tsx`, `MessageText.tsx` and `index.ts`

**What it does.** `SafeHtml` is the **only** component that uses `dangerouslySetInnerHTML`, and its `html`
prop accepts only `SanitizedHtml`. It also sets `dir="auto"`. `MessageText` (memoized) renders message
Markdown through it with the `message-body` styles. `index.ts` exports these and the two functions.

**Why it exists.** One HTML sink is easy to audit
([TRD 10.6](../TRD.md#106-xss-and-content-security), [TRD 6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)).
ESLint blocks every other way to write HTML.

**Concepts.** *Why the name says "dangerously".* React escapes all text by default; this prop turns that
off. The type and the lint rule together make the safe path the only path.

**Try it (edit).** In `HomePage.tsx` add `<div dangerouslySetInnerHTML={{ __html: '<b>x</b>' }} />` and run
`npm run lint`: "Render HTML only through <SafeHtml> from "@/shared/content". (TRD 8.5, 10.6)". Undo.

### 9.17 `src/shared/ui/Avatar.tsx` and `src/shared/ui/index.ts`

**What it does.** An initials avatar. The initial is the first **grapheme** of the name
(`Intl.Segmenter`), so emoji and combined letters stay whole. The color comes from a hash of the user ID,
so a person keeps one color everywhere. It is `aria-hidden` (the name is next to it) and memoized.

**Why it exists.** Phase 1 has no profile pictures. The avatar palette is the one place where raw colors
are allowed ([TRD 8.3](../TRD.md#83-tailwind-css-v4-rules-fe-adr-007)); all colors meet contrast rules
with white text ([TRD 8.8](../TRD.md#88-accessibility-wcag-22-aa)).

**Concepts.**

- *Tailwind needs complete class names.* The build scans source text for class names, so `COLORS` lists
  `'bg-indigo-700'` in full. Building `` `bg-${color}-700` `` would produce a class that has no CSS.
- *Decorative elements.* `aria-hidden="true"` removes an element from the accessibility tree.

**Try it (dev).** In the preview, select an avatar in the Elements panel and open the **Accessibility**
pane: the element is ignored. Its class list contains one full color class such as `bg-teal-700`.

### 9.18 `src/mocks/sample-data.ts`

**What it does.** Deterministic sample data: `SAMPLE_ME`, five people (one with a Persian name),
`SAMPLE_TEXTS` (English, Persian, mixed lines, Markdown, a code block, a long text, emoji, and an HTML
attack), `sampleTimelineRows(count, formatDay, seed)` built with a small seeded random generator
(mulberry32), and `SAMPLE_CONVERSATIONS`.

**Why it exists.** The preview and tests need data that is the same on every run and that exercises
RTL, code blocks and long text ([TRD 9.1](../TRD.md#91-repository-layout-for-agents),
[TRD 8.4](../TRD.md#84-direction-model)). Never real personal data.

**Concepts.** *Seeded randomness.* The same seed gives the same sequence. *Backend analogy:* a fixed seed
in property-based tests, so failures repeat.

**Try it (dev).** Reload `/dev/preview` twice and compare the newest messages at the bottom: identical.

### 9.19 `src/test/setup.ts` and the unit test files

**What it does.** Runs before every Vitest file: it adds the `jest-dom` matchers (such as
`toBeInTheDocument`), starts i18n in English, and cleans up rendered components after each test.

**Why it exists.** Component tests need the same setup every time
([TRD 9.5](../TRD.md#95-test-strategy-verify-behavior-not-pixels)). Test files sit next to the code they
test (`*.test.ts`), and their names start with the requirement ID when there is one (`CHT-07: ...`,
`ORG-05: ...`).

**Concepts.** *jsdom.* A browser DOM written in JavaScript, running in Node. Fast, but not a real browser
(no layout, no real scrolling). *Backend analogy:* an in-memory database in unit tests; the real browser
comes in the e2e tests, like Testcontainers.

**Try it.** Run `npm run test:watch`, press `p` and type `markdown` to run only the Markdown tests, then
`a` to run all, and `q` to quit.

---

## 10. `npm run verify`, step by step

### 10.0 How the runner works

`scripts/verify.mjs` runs the steps one after another with `spawnSync`, prints each step's output, stops
at the **first** failure, and prints a summary table (step, passed or FAILED, seconds). `AGENTS.md` asks
for that table in every PR report.

- `npm run verify:fast`: steps 1–7 (about 30 s). Run it after every step of your work.
- `npm run verify`: all 10 steps (about 1–2 minutes today; the target is 5 minutes or less, FQA-13). Run
  it before every pull request. It is the merge gate.

The TRD sections: [TRD 9.2](../TRD.md#92-guardrails-as-code), [TRD 9.4](../TRD.md#94-verification-commands).
*Backend analogy:* `./mvnw verify` with Spotless, Checkstyle, ArchUnit, a license plugin, JUnit,
packaging and integration tests.

The F0 baseline, from the development guide: 76 unit tests and 32 end-to-end runs (16 tests × 2
languages).

| # | Step | Command | Protects | Typical failure → fix |
| --- | --- | --- | --- | --- |
| 1 | format | `prettier --check .` | One code style; sorted Tailwind classes | "Code style issues found" → `npm run format` |
| 2 | typecheck | `tsc -b` | Strict types; contract drift after `api:generate` | A type error with file and line → fix the code |
| 3 | lint | `eslint --max-warnings=0 .` | Module boundaries, security sinks, hooks rules, accessibility | A rule message with the TRD section → follow it |
| 4 | rtl-classes | `node scripts/check-rtl-classes.mjs` | Logical CSS only | `class "ml-4" -> use the logical utility` → `ms-4` |
| 5 | api-types | `node scripts/check-api-types.mjs` | Generated types match the contract | "API types are out of date" → `npm run api:generate` |
| 6 | licenses | `node scripts/check-licenses.mjs` | License policy | A table of packages → remove, replace, or get a reviewed exception |
| 7 | unit-tests | `vitest run` | Logic, components, locale files, scripts | A failing test → fix the code or the test |
| 8 | build | `vite build` | The app builds | A build error |
| 9 | bundle-size | `node scripts/check-bundle-size.mjs` | Download size budgets | "Bundle budget exceeded" → lazy-load, or a TRD change |
| 10 | e2e (LTR + RTL) | `playwright test --project=chromium-ltr --project=chromium-rtl` | Real flows, CSP, console errors, axe, RTL layout | A failed test with a trace → open the trace |

### 10.1 format (Prettier)

Checks every file that `.prettierignore` does not exclude. The Tailwind plugin also sorts the classes in
each `className` in a fixed order, so diffs stay small. `npm run format` fixes everything.
([TRD 9.2](../TRD.md#92-guardrails-as-code), last row.) *Analogy:* `spotless:check`.

### 10.2 typecheck (`tsc -b`)

Checks both TypeScript projects (2.3): the app (`src/`) and the Node side (configs, `config/`, `e2e/`).
After a contract update, this is where the compiler shows every place that must change
([FE-ADR-012](../TRD.md#fe-adr-012-typed-rest-client-generated-from-the-committed-contract)). *Analogy:*
`javac` with strict null checks.

### 10.3 lint (ESLint)

Runs the flat config with type information (`projectService: true`). `--max-warnings=0` makes every
warning fail. Part 11 maps each guardrail to its TRD rule. *Analogy:* ErrorProne plus ArchUnit.

### 10.4 rtl-classes (`scripts/check-rtl-classes.mjs`)

Scans `.ts`, `.tsx` and `.css` files in `src/` (not tests, not generated code):

- In TypeScript: every string literal is split into class tokens. A token such as `ml-4`, `pr-2`,
  `left-0`, `text-right`, `border-l` or `rounded-tr-lg` fails, unless it has an `rtl:` or `ltr:` variant
  (true mirroring, like the send arrow).
- In CSS: `margin-left`, `padding-right`, `left:`, `text-align: right`, `float: left` and similar fail.
- A line with the comment `rtl-check-ignore` is skipped; explain why in the comment.

([TRD 8.3](../TRD.md#83-tailwind-css-v4-rules-fe-adr-007), risk FR-07 in [TRD 12.1](../TRD.md#121-risks).)
*Analogy:* a custom static-analysis rule.

### 10.5 api-types (`scripts/check-api-types.mjs`)

Generates the types again from `contracts/openapi.json` into a temporary folder and compares them with
the committed `lalo-api.d.ts`. Any difference fails. ([TRD 7.3](../TRD.md#73-api-client).) *Analogy:* a CI
check that generated sources are committed and current. Related: `scripts/sync-contracts.mjs` (10.11).

### 10.6 licenses (`scripts/check-licenses.mjs`, `scripts/lib/spdx.mjs`)

Lists every installed package with `npm query '*'`. Each package's license (an SPDX expression such as
`(MPL-2.0 OR Apache-2.0)`) is evaluated by the small parser in `spdx.mjs`: `OR` needs one allowed side,
`AND` needs both. Packages that can reach the browser must match `production.allowed` in
`config/license-policy.json`; development tools may also use `development.allowed`. `exceptions` holds
reviewed exceptions. `spdx.test.mjs` tests the parser.
([TRD 10.9](../TRD.md#109-dependencies-and-licenses).) *Analogy:* `license-maven-plugin`.

### 10.7 unit-tests (Vitest)

`vitest.config.ts` merges `vite.config.ts` (same alias and plugins) and adds: the `jsdom` environment,
`src/test/setup.ts`, test files `src/**/*.test.{ts,tsx}` and `scripts/**/*.test.mjs`, and automatic reset
of mocks and stubbed globals between tests.
([TRD 9.5](../TRD.md#95-test-strategy-verify-behavior-not-pixels),
[FE-ADR-013](../TRD.md#fe-adr-013-testing-with-vitest-and-playwright-network-level-mocks-axe-in-every-e2e-test).)
*Analogy:* JUnit 5 with Mockito.

### 10.8 build (`vite build`)

Writes `dist/`: `index.html`, `config.json`, the favicon, and `assets/` with hashed JS, CSS and source
maps. In the current build the entry is `index-<hash>.js` (React, React Router, TanStack Query,
i18next, zod and the app shell) and the lazy chunk is `ShellPreviewPage-<hash>.js` (Lexical, TanStack
Virtual, markdown-it, DOMPurify, the timeline and the composer).
([TRD 10.3](../TRD.md#103-hosting-and-caching-w1).) *Analogy:* `mvn package`.

### 10.9 bundle-size (`scripts/check-bundle-size.mjs`)

Gzips each JS and CSS file in `dist/assets`. The entry file (found in the `<script src>` of
`dist/index.html`) must stay at or below 170 KiB, each lazy chunk at or below 170 KiB, all JavaScript
together at or below 450 KiB, and each CSS file at or below 30 KiB (`config/bundle-budget.json`). On the
build in your `dist/` folder today: entry about 131 KiB, preview chunk about 141 KiB, total JavaScript
about 272 KiB, CSS about 4.5 KiB. ([TRD 3](../TRD.md#3-quality-attribute-targets), FQA-01.) A budget
changes only with a TRD change. *Why it matters:* a low-end phone pays for every kilobyte twice: to
download it and to parse it.

### 10.10 e2e (Playwright), with `playwright.config.ts` and `e2e/`

**Configuration.** `playwright.config.ts` starts `npx vite preview` (port 4173, production build,
production headers) as the `webServer`, and defines projects. `verify` runs two of them:
`chromium-ltr` (`locale: en-US`) and `chromium-rtl` (`locale: fa-IR`), so every test runs in English and
in Persian. `test:e2e:all` adds Firefox, WebKit and a phone viewport. In CI: one retry, two workers,
`forbidOnly` (a forgotten `test.only` fails), and an HTML report. Locally, an already running server on
4173 is reused. A trace is kept for failed tests.

**`e2e/support/fixtures.ts`.** Extends Playwright's `test` with:

- `t(key, values)`: the UI string in the project's language, read from the same JSON files as the app. So
  one test checks both languages. (It does not resolve plural keys; pass the full key, for example
  `shell.unread_other`.)
- `isRtl`: true for the Persian project.
- `expectNoA11yViolations(page)`: runs axe with the WCAG 2.0, 2.1 and 2.2 A/AA tags and expects zero
  violations.
- A wrapped `page`: it records CSP violations (with an init script that listens to
  `securitypolicyviolation`), uncaught page errors and console errors. **Every test fails** if any of
  these happened.

**`e2e/smoke.spec.ts`.** The start page shows in the browser language with the right `lang` and `dir`;
the language switch changes direction without a reload and survives a reload; the server sends the CSP
without `unsafe-inline` or `unsafe-eval` and `Referrer-Policy: no-referrer`; unknown routes show the
not-found page.

**`e2e/invite-fragment.spec.ts`.** The token leaves the URL before the page renders, and no request URL or
`Referer` contains it; the token is not in browser history (back, then forward); a malformed token is
rejected and removed.

**`e2e/preview-shell.spec.ts`.** The sidebar is on the left in LTR and on the right in RTL (bounding boxes;
skipped on narrow screens); fewer than 80 rows in the DOM for 2,000 messages; the view starts at the
newest message and no rows overlap after scrolling 6,000 px up (`expect.poll` waits for the measurement);
Persian and English paragraphs each get their own direction (`:dir(rtl)`, `:dir(ltr)`); Enter sends,
Shift+Enter adds a line, and the view follows; blank text cannot be sent; a Persian composer paragraph is
RTL; message HTML shows as text; axe has no violations.

([TRD 9.5](../TRD.md#95-test-strategy-verify-behavior-not-pixels),
[TRD 9.6](../TRD.md#96-rtl-and-accessibility-verification-recipe),
[TRD 10.4](../TRD.md#104-security-headers-and-csp), FQA-09 and FQA-10.)

**Concepts.**

- *Locators by role and name.* `page.getByRole('button', { name: t('composer.send') })` finds elements
  the way a screen reader does. If the test cannot find it, an assistive technology user probably cannot
  either.
- *Web-first assertions.* `await expect(locator).toBeVisible()` retries until it passes or times out
  (5 s). No sleeps are needed or allowed. `expect.poll(fn)` does the same for any value.
- *Fixtures.* Named, reusable setup that Playwright injects into each test by parameter name. *Backend
  analogy:* JUnit 5 extensions with parameter resolution.
- *Projects.* The same tests with different settings. *Backend analogy:* a parameterized test matrix.

**Try it.** Run `npm run build`, then `npm run test:e2e:ui`. In Playwright's UI mode, pick
`preview-shell.spec.ts`, run it in both projects, and click through the steps: each step shows the page
at that moment, in English and in Persian.

### 10.11 Not part of verify: `scripts/sync-contracts.mjs` and CI

`npm run contracts:sync` copies `api/openapi.json` and `api/realtime/` from `../lalo-backend` (or
`--from <folder>`, or `LALO_BACKEND_DIR`) into `contracts/`, and says whether `openapi.json` changed.
Then run `npm run api:generate` and `npm run typecheck`, and commit `contracts/` and the generated file in
the same PR ([contracts/README.md](../../contracts/README.md)).

`.github/workflows/verify.yml` runs `npm ci`, installs Chromium and runs `npm run verify` on every pull
request and push to `main`; a nightly schedule runs `test:e2e:all`. On failure it uploads the Playwright
report. Until the platform phase, your local `verify` table in the PR report is the merge gate
([TRD 10.10](../TRD.md#1010-ci)).

### 10.12 Break it on purpose

The fastest way to trust a guardrail is to see it fail once. Each line is an **(edit)**: undo it with
`git restore` afterwards.

| Step | Make it fail | What you should see |
| --- | --- | --- |
| format | Add four extra spaces before a line in `HomePage.tsx` | `npm run format:check` lists the file |
| typecheck | `const n: number = 'a';` in any `src` file | `TS2322` with file and line |
| lint | `localStorage.getItem('x');` in `HomePage.tsx` | `Use "@/shared/lib/storage". (TRD 10.7)` |
| rtl-classes | Change `focus:start-2` to `focus:left-2` in `ShellPreviewPage.tsx` | `class "focus:left-2" -> use the logical utility (TRD 8.3)` |
| api-types | Add an empty line at the end of `lalo-api.d.ts` | "API types are out of date" |
| licenses | Remove `"MIT"` from `production.allowed` in `config/license-policy.json` | A long table of MIT packages |
| unit-tests | Add a key to `en.json` only | `locales.test.ts` fails |
| bundle-size | Set `entryJsGzipKiB` to `100` in `config/bundle-budget.json`, then `npm run build && npm run check:bundle` | `Bundle budget exceeded` |
| e2e | Add `<script>console.log(1)</script>` to `<head>` in `index.html`, then `npm run test:e2e` | Most tests fail with `csp: script-src-elem ...` and a console error: the CSP blocked the inline script, and the fixture noticed |

---

## 11. Guardrails: which ESLint rule protects which TRD rule

### 11.1 How `eslint.config.js` is built

It is an ESLint 9 "flat config": an array of blocks. Each block applies to the files matched by its
`files` globs. When several blocks set the same rule for a file, the **later** block wins. So the file has
this shape:

1. Global ignores: `dist`, coverage and reports, `docs`, `contracts`, generated API types.
2. All TypeScript: recommended JavaScript rules plus typescript-eslint's strict and stylistic **type-aware**
   rule sets, and a few extra rules.
3. `src/**`: React hooks, accessibility (`jsx-a11y` strict), react-refresh, and the **Lalo guardrails**.
4. `src/shared/**`: stricter import rules.
5. A short list of **exceptions** for the few files that may use a restricted API.
6. Test files: some guardrails relaxed.
7. Node files (configs, `config/`, `e2e/`, scripts): Node globals.

### 11.2 The Lalo guardrails

| # | ESLint rule and pattern | What it blocks | TRD rule it protects | Allowed only in |
| --- | --- | --- | --- | --- |
| G1 | `no-restricted-imports`: `@/features/*/*` | Importing a feature's internals | A feature is imported only through its `index.ts` ([6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)) | Nowhere |
| G2 | `no-restricted-imports`: `../../*` | Imports that climb two or more folders | Paths show the layer; use `@/...` ([6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)) | Test files (for example to read `public/config.json`) |
| G3 | `no-restricted-imports`: `react-router-dom` | The old React Router package | React Router 8 ([5](../TRD.md#5-technology-stack), [FE-ADR-011](../TRD.md#fe-adr-011-react-router-8-in-data-mode)); risk FR-05: AI tools write outdated APIs ([12.1](../TRD.md#121-risks)) | Nowhere |
| G4 | `no-restricted-imports` in `src/shared/**`: `@/features`, `@/app`, `@/mocks` | Shared code that depends on upper layers | `shared/` never imports `features/`, `app/` or `mocks/` ([4.1](../TRD.md#41-style), [6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)) | — |
| G5 | `no-restricted-syntax`: JSX attribute `dangerouslySetInnerHTML` | Raw HTML in JSX | One HTML sink ([6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run), [8.5](../TRD.md#85-rich-text-lexical-in-markdown-on-the-wire-dompurify-out-fe-adr-005-fe-adr-006), [10.6](../TRD.md#106-xss-and-content-security)); FQA-10 | `src/shared/content/SafeHtml.tsx`, tests |
| G6 | `no-restricted-syntax`: `.innerHTML`, `.outerHTML` | Writing HTML strings into the DOM | Same ([10.6](../TRD.md#106-xss-and-content-security)) | Tests |
| G7 | `no-restricted-syntax`: `insertAdjacentHTML()` | Same | Same ([10.6](../TRD.md#106-xss-and-content-security)) | Tests |
| G8 | `no-restricted-syntax`: `new WebSocket(...)` | Sockets outside the transport | One owner for the connection ([6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run), [7.8](../TRD.md#78-real-time-client-backend-trd-10-asyncapi-in-contractsrealtime), [FE-ADR-004](../TRD.md#fe-adr-004-one-websocket-per-tab-rest-is-the-source-of-truth-reconcile-after-every-sessionready)) | `src/features/realtime/transport/**` (created in F5), tests |
| G9 | `no-restricted-syntax`: `eval()`, `new Function()` | Running strings as code | The CSP has no `unsafe-eval` ([10.4](../TRD.md#104-security-headers-and-csp), [10.6](../TRD.md#106-xss-and-content-security)) | Tests |
| G10 | `no-restricted-globals` and `no-restricted-properties`: `localStorage`, `sessionStorage` (also as `window.localStorage` ...) | Web Storage outside the wrapper | Complete storage inventory ([6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run), [10.7](../TRD.md#107-browser-storage-inventory)) | `src/shared/lib/storage.ts`, tests |
| G11 | `no-restricted-globals` and `no-restricted-properties`: `fetch` (also `window.fetch`, `globalThis.fetch`) | Network calls that skip the API client | One place for auth, retries and errors ([6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run), [7.3](../TRD.md#73-api-client)) | `src/shared/api/**`, `src/shared/config/load-runtime-config.ts`, tests |

Every guardrail message names its TRD section, so an error explains itself. The comment at the top of
`eslint.config.js` says the rule: never turn a guardrail off to make a change pass; ask in the PR.

### 11.3 The general rule sets, and what they protect

| Setting | What it does | Why (TRD) |
| --- | --- | --- |
| `tseslint.configs.strictTypeChecked` + `stylisticTypeChecked` | Type-aware rules: no `any`, no floating promises (hence `void start()`), no unsafe use of untyped values, no non-null `!` assertions (allowed in tests and e2e), no unnecessary conditions | Strict types ([9.2](../TRD.md#92-guardrails-as-code)); `AGENTS.md`: no `any` |
| `@typescript-eslint/consistent-type-imports` | Type-only imports use `import type` / `{ type X }` | Works with `verbatimModuleSyntax` (2.3) |
| `@typescript-eslint/no-unused-vars` (`_` prefix allowed) | No dead variables | Clean code |
| `@typescript-eslint/restrict-template-expressions` (numbers allowed) | No objects or `undefined` silently turned into text | Correct strings, no "[object Object]" |
| `eqeqeq` | `===` only | No surprising type coercion |
| `no-console` (only `warn` and `error`) | No stray debug logs | Privacy: logs carry names and codes only ([10.8](../TRD.md#108-privacy-and-telemetry)). The allowed calls still need review |
| `eslint-plugin-react-hooks` `recommended-latest` | Hooks only at the top level; complete effect dependencies; React Compiler checks | Correct rendering ([8.7](../TRD.md#87-re-render-discipline-on-low-end-devices)) |
| `eslint-plugin-jsx-a11y` strict | Real elements, labels, alt text, valid ARIA, no focus traps | WCAG 2.2 AA, static part ([8.8](../TRD.md#88-accessibility-wcag-22-aa), FQA-09). axe in e2e is the dynamic part |
| `eslint-plugin-react-refresh` (vite) | Component files export only components | Hot reload keeps state (developer experience; no TRD rule) |
| `--max-warnings=0` (in the script) | A warning fails like an error | No warning debt |

The code has four `eslint-disable` comments, each with a reason: `no-control-regex` in
`message-text.ts`, `react-hooks/incompatible-library` and `jsx-a11y/no-noninteractive-tabindex` in
`Timeline.tsx`, and `react-refresh/only-export-components` in `RuntimeConfigContext.tsx`.

### 11.4 TRD rules that ESLint does not enforce (and what does)

| Rule | Enforced by |
| --- | --- |
| `model/` is pure TypeScript ([6.2](../TRD.md#62-dependency-rules-checked-by-eslint-on-every-run)) | Review and convention today; the TRD plans a lint rule in F2 |
| Features never import `src/mocks` (`AGENTS.md`) | Review only: G4 protects `shared/`, but no rule covers `features/` |
| Logical CSS only ([8.3](../TRD.md#83-tailwind-css-v4-rules-fe-adr-007)) | `check:rtl` (10.4) |
| Every UI string in `en.json` and `fa.json` ([8.10](../TRD.md#810-internationalization-fe-adr-014)) | `locales.test.ts`; typed keys in `tsc` |
| No `enum`, no parameter properties (`AGENTS.md`) | `tsc` with `erasableSyntaxOnly` |
| No raw hex colors in components ([8.3](../TRD.md#83-tailwind-css-v4-rules-fe-adr-007)) | Review |
| `dir="auto"` on user content, `<bdi>` around names ([8.4](../TRD.md#84-direction-model)) | e2e (`:dir()` checks) and review |
| Exact versions and allowed licenses ([10.9](../TRD.md#109-dependencies-and-licenses)) | `.npmrc save-exact`, `check:licenses` |
| Bundle budgets (FQA-01) | `check:bundle` |
| CSP holds, no console errors, zero axe violations (FQA-09, FQA-10) | The e2e fixture |
| No tokens or user data in logs, URLs or errors ([10.8](../TRD.md#108-privacy-and-telemetry)) | Review; the error helpers log names only; e2e checks request URLs for the invitation token |
| Query keys from one factory ([7.4](../TRD.md#74-query-keys-and-cache-rules)) | Nothing yet: the factory (`src/shared/api/query-keys.ts`) arrives in F2 |

---

## 12. Ten concepts to understand before F1

F1 adds sign-in with Keycloak, a session shared by all tabs, the `/callback` route, the auth gate in
`RootLayout` and the token middleware ([TRD 7.2](../TRD.md#72-authentication-keycloak-oidc-with-pkce)).
These ten concepts carry that work. Each has one official link.

1. **Rendering: components, props, state.** React calls your component function again when its state or
   its parent's state changes, compares the result, and updates only what differs. Everything else
   (memo, effects, stores) builds on this. In F1 the signed-in user changes what `RootLayout` renders.
   *Analogy:* a pure view function re-run on every model change.
   <https://react.dev/learn/render-and-commit>

2. **Effects and their cleanup.** An effect connects a component to the outside world (a listener, a
   timer) and returns a cleanup function. StrictMode runs setup → cleanup → setup in development to prove
   the cleanup works. In F1 you will listen to `storage`, `visibilitychange` and `online` events.
   *Analogy:* `@PostConstruct` and `@PreDestroy` that re-run when inputs change.
   <https://react.dev/learn/synchronizing-with-effects>

3. **Context and providers.** A provider gives a value to every component below it, as
   `RuntimeConfigProvider` does today. F1 will likely provide the `AuthSession` instance the same way.
   *Analogy:* subtree-scoped dependency injection.
   <https://react.dev/learn/passing-data-deeply-with-context>

4. **External stores and `useSyncExternalStore`.** `AuthSession` lives outside React, in plain TypeScript.
   `useSyncExternalStore(subscribe, getSnapshot)` lets components read its current state and re-render
   when it changes. *Analogy:* an observer subscribed to a domain service.
   <https://react.dev/reference/react/useSyncExternalStore>

5. **React Router data mode.** Route objects, nested layouts with `<Outlet/>`, index and splat routes,
   lazy routes and `errorElement`. F1 adds `/callback` and `/signed-out` and the auth gate in the layout.
   *Analogy:* a front controller's handler mapping, running in the browser.
   <https://reactrouter.com/start/data/routing>

6. **TanStack Query basics.** Query keys, `staleTime` vs `gcTime`, retries, and the difference between
   queries and mutations. F1's first real call, `GET /v1/me`, goes through it, and sign-out must clear
   the cache. *Analogy:* a Caffeine cache in front of a REST client.
   <https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults>

7. **Web Storage and the `storage` event.** `localStorage` is shared by all tabs of an origin;
   `sessionStorage` belongs to one tab. When one tab changes `localStorage`, the other tabs get a
   `storage` event. F1 keeps the token set in `lalo.auth.v1` and signs every tab out through that event.
   *Analogy:* a shared table with change notifications.
   <https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API>

8. **OAuth 2.0 authorization code flow with PKCE in a browser.** The browser is a public client with no
   secret. It sends the user to Keycloak with a one-time challenge, gets a code back on `/callback`, and
   exchanges the code plus the verifier for tokens. Refresh tokens rotate on every use. The IETF best
   practice for browser apps was published as RFC 10017 (BCP 212) in August 2026; the development guide
   still links the earlier draft. *Analogy:* you know the server side; this is the client half.
   <https://www.rfc-editor.org/info/rfc10017>

9. **The Web Locks API.** `navigator.locks.request(name, callback)` is a mutex shared by all tabs of an
   origin. Because Keycloak rejects a reused refresh token, only one tab may refresh at a time, and it
   must re-read the token set inside the lock
   ([TRD 7.2.2](../TRD.md#722-the-multi-tab-problem)). *Analogy:* a distributed lock, but across tabs of
   one browser.
   <https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API>

10. **Playwright network mocking (and the fake clock).** `page.route()` answers HTTP requests from the
    test, `page.routeWebSocket()` plays the WebSocket server, and `page.clock` moves time forward. F1's
    key test opens two pages, advances 4 minutes and expects exactly one token request. *Analogy:*
    WireMock plus a controllable `Clock`. `page.clock` has its own page in the same Playwright docs.
    <https://playwright.dev/docs/mock>

You already know CORS from the backend side. It matters in F1 because the browser calls Keycloak's token
endpoint from another origin (BC-01 in [TRD 11](../TRD.md#11-backend-and-platform-changes-needed-bc)).

---

## Appendix: things I noticed while reading

No code was changed. These are notes for you to decide on; none of them blocks F1.

1. **The preview re-creates all sample rows on every send.** `ShellPreviewPage`'s `rows` `useMemo` depends
   on `sent`, so each send builds 2,000 new row objects and every visible `MessageRow` re-renders (8.6).
   This is fine for a preview. In F4, keep row objects stable through the query cache, as
   [TRD 8.7](../TRD.md#87-re-render-discipline-on-low-end-devices) requires, and check it with the
   Profiler.
2. **`features/` → `mocks/` imports are not linted.** `AGENTS.md` says mocks are never imported by
   features, but only `shared/` has that rule (G4). A one-line pattern for `src/features/**` would close
   it; per `AGENTS.md` that is your decision, not an agent's.
3. **The `fetch` exception is wider than `fetch`.** For `src/shared/api/**` and
   `load-runtime-config.ts`, `no-restricted-properties` is turned off completely, so
   `window.localStorage` would pass lint there (a bare `localStorage` still fails). Filtering only the
   `fetch` entries, as the `no-restricted-globals` line in the same block does, would be tighter.
4. **The dev server has no CSP.** Only preview and e2e run under the production CSP (2.2). Check anything
   CSP-sensitive with `npm run preview` or the e2e tests, not only in dev.
5. **Some linked documents are not committed.** `.gitignore` excludes the development guide, the local
   setup guide and the AI Studio prompt, but `AGENTS.md` and the TRD header link to them. Someone who
   clones the repository gets broken links. The TRD says the docs are handover material
   ([TRD 9.1](../TRD.md#91-repository-layout-for-agents)), so this may be worth a decision.
6. **The OAuth reference is now an RFC.** The development guide's learning path links the browser-apps
   draft; it is RFC 10017 since August 2026.
