# Milestone F1 — Sign-in and session: PR plan

> **Note, 19 December 2026:** the UI is now English only with a left-to-right layout (frontend TRD 0.3.0,
> backend PRD Q12). F2 PR 00 removes the Persian screens, `ui_locales` and the RTL test projects that this
> plan built. The rest of this record is unchanged.

Status: **ready to implement** (the owner answered all fifteen questions in [section 8](#8-open-questions) on
18 December 2026: option A for each) · Written 16 December 2026 for frontend TRD 0.1.0

Sources read: `AGENTS.md`, `CLAUDE.md`, `README.md`; `docs/TRD.md` sections 1.3, 2, 4.2, 4.3, 5, 6, 7.1, 7.2,
7.3, 7.4, 7.9, 8.1, 8.9, 8.10, 9.1–9.8, 10.1–10.11, 11, 12, FE-ADR-002/008/009/011/013/015 and Appendix A;
`docs/TRD-changelog.md`; `docs/Lalo_frontend_Phase_1_development_guide_v2.md` (F0, F1, plan file structure,
prompts); `docs/Lalo_frontend_local_development_environment_setup.md` steps 7–8 and troubleshooting;
`docs/plans/f0_walkthrough.md` (appendix); `contracts/openapi.json` (`/v1/me`, `/v1/invitations/**`,
security schemes, `Problem`, `MeResponse`); all of `src/` that F1 touches (`main.tsx`, `app/**`,
`shared/api/**`, `shared/config/**`, `shared/lib/storage.ts`, `shared/lib/backoff.ts`, `shared/i18n/**`,
`features/preferences/**`); `e2e/**`; `playwright.config.ts`, `vite.config.ts`, `vitest.config.ts`,
`eslint.config.js`, `tsconfig*.json`, `config/security-headers.ts`, `config/bundle-budget.json`,
`public/config.json`, `scripts/verify.mjs`, `scripts/check-bundle-size.mjs`, `package.json`.
Backend: `../lalo-backend/docs/TRD-v3.md` 8.1, 9.2 (own profile), 9.5 (error table), 12.1, 12.2, 14.2, 14.7,
14.8, 14.9, 14.14 and TR-13; `../lalo-backend/docs/PRD-v3.md` ID-01…ID-19, USR-01…USR-05, NFR-11…NFR-15 and
flow F1; `../lalo-backend/dev/keycloak/import/lalo-realm.json` (realm settings, clients `lalo-web` and
`lalo-dev-cli`, users); `git status`/`git diff` of the backend working tree; `oidc-client-ts` 3.5.0 source
(`dist/esm`, `dist/types`) and a measured tree-shaken bundle.

**How to read this plan.** Start with the [Concepts primer](#3-concepts-primer-for-the-owner). Then read
[Design](#4-design) and the [open questions](#8-open-questions): fifteen points where the TRD, the realm file
or the contract is unclear, or where I suggest another design. The owner chose the
recommended option (A) for all fifteen; the answers are under each question, and the steps implement them.

---

## 1. Deliverable

From the F1 section of the development guide. Every point has a test that proves it. Test names start with
the PRD requirement ID (TRD 6.4). Section 7 maps each point to its file and command.

**Unit (Vitest; fake timers, fake lock, fake storage)**

- Ten concurrent `getAccessToken()` calls make one refresh.
  → `ID-03: ten concurrent getAccessToken() calls make one refresh`
- Two `AuthSession` instances that share storage and the lock make one Keycloak call.
  → `ID-03: two sessions that share storage and the lock make one Keycloak call`
- The planned refresh fires in the jitter window before expiry: 60–70 s before expiry, that is 230–240 s
  after issue for a 300 s token (**Q1**).
  → `ID-03: plans the refresh 60 to 70 seconds before expiry`
- `invalid_grant` ends the session (the "session ended" state and event).
  → `ID-12: invalid_grant ends the session and clears the shared token set`
- A `storage` event that removes the token set ends the session in the other instance.
  → `ID-04: a storage event that removes the token set ends the session in the other tab`

**End-to-end, mocked** (Keycloak with `context.route`, time with `context.clock`, production build, LTR and RTL)

- Sign-in redirect and callback; the code and the state never stay in the URL.
  → `ID-03: signs in through Keycloak and comes back without code or state in the URL`
- Two pages in one browser context (they share `localStorage` and Web Locks): after 4 minutes, exactly one
  token request. → `ID-03: two tabs make exactly one token request after 4 minutes`
- `invalid_grant` → "Your session ended. Sign in again." in both pages.
  → `ID-12: a rejected refresh shows "Your session ended. Sign in again." in both tabs`
- Sign-out in page A → page B is signed out. → `ID-04: signing out in one tab signs out the other tab`

**End-to-end, integration** (real Keycloak page, real backend, `npm run test:integration`)

- Sign in as `mehmet@acme.test` (password `Local-dev-pass-1`) on the real Keycloak page → the app shows
  Mehmet's display name from `GET /v1/me`.
  → `ID-03: Mehmet signs in on the real Keycloak page and sees his display name`

**Privacy**

- No token, code or state in any request URL to the app or the API, in the console, or in the address bar
  after the callback. → `NFR-11: no token, code or state in app URLs, the console or the address bar`

**Also in scope** (TRD 1.1 lists ID-01…ID-05, ID-07, ID-08, ID-12 for F1; each gets one cheap test)

| ID | Client part | Test |
| --- | --- | --- |
| ID-01 | "Create account" opens Keycloak registration (`prompt=create`, Keycloak 26.1+) | mocked e2e + integration |
| ID-02 | A sign-in that finishes in another tab (the email-verification link) still completes | mocked e2e |
| ID-05, ID-07 | Keycloak's own pages; nothing in the app | integration checks the "Forgot password" link |
| ID-08 | The app never shows a password field | mocked e2e |
| ID-09 | Every API call carries the bearer token, except the invitation preview | unit (API client) |
| ID-12 | Disabled account: the next refresh fails or the API answers 401 twice → session ends | unit + mocked e2e |
| — | `403 EMAIL_NOT_VERIFIED` and `409 PROFILE_EMAIL_CONFLICT` screens (TRD 7.9) | mocked e2e with axe |

---

## 2. Baseline

### 2.1 What exists in the web app (F0)

| Area | What is there | F1 reuses it for |
| --- | --- | --- |
| `src/main.tsx` | Boot: invite guard (first import) → i18n → `loadRuntimeConfig()` → router. Comment "F1 adds: restore the auth session". | Boot wiring (Step 6.2) |
| `src/app/boot/` | `capture-invite-fragment.ts` + `invite-fragment-guard.ts`: read a secret from the URL, `replaceState` at once, keep it in memory/session storage | The same pattern for the OIDC callback (Step 6.1) |
| `src/app/router.tsx` | `createBrowserRouter`, root route with `RootLayout` and `errorElement: <RouteErrorPage />`, lazy dev route | New routes and handles (Step 6.3) |
| `src/app/routes/RootLayout.tsx` | `<Outlet />` only; comment "F1 adds the auth gate here" | Auth gate (Step 6.4) |
| `src/app/routes/HomePage.tsx` | Start page; Sign in button **disabled** with "Sign-in comes in milestone F1." | Becomes the signed-in home; the start page moves to `features/auth/ui` |
| `src/app/errors/ErrorScreens.tsx` | `RootErrorBoundary`, `RouteErrorPage` (404 + generic with `traceId`), `ConfigErrorScreen`, safe `reportError` | Unexpected callback and bootstrap errors |
| `src/shared/api/client.ts` | `createApiClient` (openapi-fetch, 20 s timeout), `AccessTokenSource { getAccessToken() }`, bearer middleware that skips `/v1/invitations/{token}`, `unwrap()` → `ApiError` | Extend with forced refresh, one retry, `onUnauthorized` (Step 5.1) |
| `src/shared/api/problem.ts` | `ApiError` (`status`, `code`, `traceId`, `retryAfterMs`, `is()`), `ErrorCodes` incl. `EMAIL_NOT_VERIFIED`, `PROFILE_EMAIL_CONFLICT`, `UNAUTHENTICATED` | Screens decide by `code` |
| `src/shared/api/models.ts` | Strict `Me`, `MyMembership`, … (`Strict<>` over generated types, FQ-03) | `GET /v1/me` result type (Step 5.2) |
| `src/shared/api/retry-policy.ts` | Query retry: network, 408, 429, 5xx; never other 4xx | `['me']` query |
| `src/app/query-client.ts` | One `QueryClient`, `refetchOnWindowFocus: false`, `gcTime` 5 min | Cleared on session end |
| `src/shared/config/` | `/config.json` schema (zod/mini) with `oidc.authority`, `clientId`, `redirectPath`, `postLogoutRedirectPath`, `scope`; `useRuntimeConfig()` | OIDC settings |
| `src/shared/lib/storage.ts` | `StorageKeys` (`lalo.ui.locale`, `lalo.invite.pending`), `localStore`, `sessionStore` that never throw | New keys, a `watch()` for the `storage` event, a prefix store (Step 1.3) |
| `src/shared/lib/backoff.ts` | `backoffDelay()` (full jitter), `retryAfterMs()` | Retry after a failed refresh |
| `src/shared/i18n/` | i18next with `en`/`fa`, `<html lang dir>`, a test that both files have the same keys | New strings |
| `e2e/support/fixtures.ts` | `t()`, `isRtl`, `expectNoA11yViolations`, and a `page` fixture that fails on console errors, page errors and CSP violations | Extended for a second page and for expected HTTP errors (Step 6.5) |
| `config/security-headers.ts` | CSP with `connect-src 'self' <IdP>` and `form-action 'self' <IdP>`; local IdP `http://localhost:8180` | Token calls and the sign-out POST are already allowed |
| `vite.config.ts` | Dev on `127.0.0.1:3000` with `/v1` proxy; preview on `127.0.0.1:4173` with production headers | Integration server (Q9) |
| Bundle | Entry `index-*.js` 131 KiB gzip of the 170 KiB budget (measured on the current `dist/`) | `OidcClient` adds about 10.4 KiB gzip (measured: esbuild, minified, tree-shaken); `UserManager` would add 17.1 KiB |

What is **missing**: everything in `features/auth`; storage keys `lalo.auth.v1` and `lalo.reauth.v1`; a way to
watch storage changes from other tabs; the 401 refresh-and-retry; routes `/callback` and `/signed-out`;
`src/shared/api/query-keys.ts`; a React context for the API client; the integration test setup; an e2e
fixture for a second page and for expected HTTP error statuses.

### 2.2 What the backend offers today

**Contract** (`contracts/openapi.json`, unchanged since F0):

- Global security: `bearerAuth` (HTTP bearer, JWT). `GET /v1/invitations/{token}` overrides it with
  `security: []` (public). `POST /v1/invitations/{token}/accept` needs the bearer token.
- `GET /v1/me` → `200 MeResponse` with `userId` (uuid), `email`, `fullName`, `displayName`, `timeZone`,
  `locale`, `memberships[]` (`orgId`, `name`, `slug`, `role`). All properties are optional in the schema
  (FQ-03); backend TRD 9.2 says all are always sent (`memberships` is `[]` when empty).
- Errors on `GET /v1/me` (all `application/problem+json`, `Problem` with required `code`, `status`, `title`,
  `traceId`, `type`): `400 VALIDATION_FAILED`, `401 UNAUTHENTICATED`, `403 EMAIL_NOT_VERIFIED`,
  `404 NOT_FOUND` (not documented; F1 treats it as an unexpected error, **Q11**),
  `409 PROFILE_EMAIL_CONFLICT`, `500 INTERNAL_ERROR`.

**Backend behavior that F1 depends on** (backend TRD 8.1, 12.2, 9.5):

- The first `GET /v1/me` creates the profile (`AccountProvisioned`). A profile email collision gives
  `409 PROFILE_EMAIL_CONFLICT` ("We could not set up your profile. Contact support.").
- Every bearer route checks the token, then `email_verified = true` (else `403 EMAIL_NOT_VERIFIED`, "Verify
  your email address first."). The check uses the **token**, so after the person verifies the address, the
  app needs a **new token** (a refresh), not just a retry.
- `401 UNAUTHENTICATED` also comes for a disabled account (ID-12) and for an email change with an older or
  equal `iat` ("Require a newer token"). One forced refresh plus one retry handles the second case; the
  first ends in a second 401 or `invalid_grant`, which ends the session.
- Access tokens are RS256, 5 minutes, audience `lalo-api`, 30 s clock skew on the server.

**Keycloak realm** (`dev/keycloak/import/lalo-realm.json`, Keycloak 26.8):

| Setting | Value | Effect on F1 |
| --- | --- | --- |
| `accessTokenLifespan` | 300 | Refresh about every 4 minutes |
| `revokeRefreshToken` / `refreshTokenMaxReuse` | `true` / `0` | Rotation: the cross-tab lock is required (C3) |
| `ssoSessionIdleTimeout` / `ssoSessionMaxLifespan` | 604800 (7 d) / 2592000 (30 d) | Refresh fails with `invalid_grant` after that (ID-03) |
| `rememberMe` | `false` | — |
| `registrationAllowed`, `registrationEmailAsUsername`, `verifyEmail` | `true` | Sign-up page; the Keycloak field is labelled "Email" |
| `supportedLocales` | `["en"]` | The Keycloak pages are English only. The app sends `ui_locales` anyway; `fa` is follow-up BC-08 (Q13) |
| Client `lalo-web` | public, standard flow, PKCE `S256`, no direct grants, no implicit; redirect `http://127.0.0.1:3000/callback`; `webOrigins: ["http://127.0.0.1:3000"]`; `post.logout.redirect.uris: http://127.0.0.1:3000/signed-out`; `lalo-api` audience mapper (access token only); default scopes `basic profile email roles web-origins acr` | Matches TRD 7.2.1 and BC-01 |
| Client `lalo-dev-cli` | public, password grant, local only (backend TRD 14.8) | Integration tests read the expected profile with it |
| Users | Olivia, Ahmed, Sara, **Mehmet** (`00000000-0000-4000-8000-100000000004`), Ines, Gus: fixed IDs, verified emails | A recreated Keycloak keeps the same `sub`, so no `PROFILE_EMAIL_CONFLICT` (TR-13) |

**BC-01 status.** On 16 December the `webOrigins` and `post.logout.redirect.uris` lines (BC-01) and
`lalo.realtime.allowed-origins` (BC-02) were uncommitted changes on `main` in the backend. **Update 18 December
2026:** both are committed on branch `web/local-client` (commit `2c3946f`), and `docs/platform-handoff.md` has
"local only" rows for them plus the BC-07 platform task (local setup guide Step 7.3). Before PR 09 the branch
must be merged (or checked out) and the Keycloak container recreated; the integration global setup checks
it (**Q10**, Step 9.1).

**Keycloak `prompt=create`.** Keycloak supports the OpenID "Initiating User Registration" parameter since
26.1; it replaces the deprecated `/registrations` endpoint. The local stack runs 26.8, so TRD 7.2.4's
"verify in F1" becomes an integration test (Step 9.2).

### 2.3 The library: `oidc-client-ts`

TRD 10.9 asks for purpose, license, size, maintenance and alternatives before a package is added.

| Item | Value |
| --- | --- |
| Purpose | OIDC protocol for a browser public client: discovery, PKCE S256, state, code exchange, refresh grant, end-session URL |
| Version | **3.5.0** (latest, released 13 March 2026); pin exactly |
| License | Apache-2.0 (allowed). Runtime dependency `jwt-decode` 4.0.0, MIT |
| Size | `OidcClient` only: 10.4 KiB gzip; with `UserManager`: 17.1 KiB gzip (measured) |
| Maintenance | Active project of the `authts` organization (successor of `oidc-client-js`). I could not read the GitHub issue count from this session; check it before you merge PR 01 |
| Logging | Silent by default (a no-op logger). Never call `Log.setLogger(console)`: debug logs contain token responses |
| Timers | `UserManager` starts `setInterval` timers (every ≤ 5 s) for its "token expiring" events whenever it loads a user, **even with `automaticSilentRenew: false`**. `OidcClient` has no timers (only a per-request timeout). See **Q2** |
| Alternatives | `keycloak-js` (no cross-tab coordination; iframe session checks break with third-party cookie blocking — FE-ADR-002); `oauth4webapi` (MIT, small, lower level: we would write state and PKCE storage ourselves); a hand-written PKCE flow (more security-sensitive code to own) |

---

## 3. Concepts primer (for the owner)

Read this first. Each entry: what it is, a backend analogy, where the plan uses it, one official link.
Steps refer to these entries as **C1 … C17**.

### C1. OIDC authorization code flow with PKCE, in a browser

**What it is.** The person never types a password into Lalo. The app sends the browser to Keycloak's
*authorize* URL with `client_id`, `redirect_uri`, a random `state`, and a `code_challenge`: the SHA-256 hash
of a random secret, the `code_verifier`, which the app keeps in storage. After the password, Keycloak sends
the browser back to `/callback` with a one-time `code` and the same `state`. The app checks that it started
this sign-in (the `state` matches a stored entry), then POSTs `code` + `code_verifier` to the *token* endpoint
and gets the tokens. A browser app is a **public client**: it cannot keep a client secret, because anyone can
read its JavaScript. PKCE replaces the secret: only the party that created the verifier can redeem the code,
so a code that leaks into a log is useless. Before all this, the library reads Keycloak's *discovery*
document (`/.well-known/openid-configuration`) to learn the endpoint URLs. Keycloak can return `code` and
`state` in the query string (`?code=…`, default) or in the fragment (`#code=…`, `response_mode=fragment`);
the browser never sends a fragment to a server (Q4).

**Backend analogy.** Spring Security's `oauth2Login()` does the same dance on a server, with a client secret.
PKCE is a per-login, one-time client secret that the browser creates itself.

**Where.** Steps 4.3, 4.4, 6.1, 6.3, 6.5, 9.2.
**Docs.** [RFC 7636 (PKCE)](https://www.rfc-editor.org/rfc/rfc7636) ·
[OpenID Connect Core, code flow](https://openid.net/specs/openid-connect-core-1_0.html#CodeFlowAuth) ·
[oidc-client-ts](https://authts.github.io/oidc-client-ts/)

### C2. Access token, refresh token, ID token

**What it is.** The **access token** (5 minutes) goes to the API as `Authorization: Bearer …`. The **refresh
token** goes only to Keycloak's token endpoint, to get a new access token without a password; it lives as
long as the Keycloak session (7 days idle, 30 days at most). The **ID token** says who signed in (`sub` = the
Keycloak user ID); the app uses it as `id_token_hint` at sign-out. The app computes the expiry as *arrival
time + `expires_in`* and never compares the JWT `exp` with the local clock, so a wrong computer clock does
not matter (TRD 7.2.3). The app never decodes the access token.

**Backend analogy.** A short-lived signed session ticket (access) plus a long-lived credential to renew it
(refresh). The backend validates the access token like any resource server.

**Where.** Steps 2.1, 3.2, 4.4. **Docs.** [RFC 6749 §1.4–1.5](https://www.rfc-editor.org/rfc/rfc6749#section-1.4)

### C3. Why refresh-token rotation forces a cross-tab lock

**What it is.** Keycloak gives a **new** refresh token with every refresh and invalidates the old one
(`revokeRefreshToken: true`, `refreshTokenMaxReuse: 0`). If tab A and tab B both hold refresh token RT1 and
both refresh, A gets RT2, and B's request with RT1 is a *replay*: Keycloak answers `invalid_grant`, and the
security guidance treats a replay as a stolen token. Two tabs also cannot keep two separate chains, because
Keycloak keeps one current refresh token per client session. So all tabs must (1) share **one** copy of the
token set (`localStorage`), (2) let only **one** tab refresh at a time (a lock across tabs), and (3) **read
the copy again inside the lock**, because the tab that waited may now find a fresh token from the tab before
it, and must not refresh at all.

**Backend analogy.** Optimistic locking with a version column, where writing with an old version does not
just fail but can lock the account. Or: a one-time password for the next token — use it twice and it is
burned.

**Where.** Steps 3.3, 8.1. **Docs.** [RFC 9700 §4.14.2](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2) ·
[Keycloak: revoke refresh token](https://www.keycloak.org/docs/latest/server_admin/#_timeouts)

### C4. The Web Locks API

**What it is.** `navigator.locks.request('lalo:auth:refresh', callback)` runs `callback` when no other tab,
window or worker of the same origin holds a lock with that name. Others wait in a queue, in order. The lock is
released when the promise that `callback` returns settles — or when the tab closes or crashes, so a dead tab
never leaves a stale lock. It works only inside one browser profile on one device (not across devices or
browsers), and only in a secure context (HTTPS, or `localhost`/`127.0.0.1`). It has no timeout of its own;
we pass an `AbortSignal` so that a tab does not wait for ever.

**Backend analogy.** `SELECT pg_advisory_lock(hashtext('lalo:auth:refresh'))`: a named lock that the
database releases when the session dies.

**Where.** Steps 3.3, 4.4, 8.1. **Docs.** [MDN: Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)

### C5. Web Storage and the `storage` event

**What it is.** `localStorage` is a key-value map per origin, shared by all tabs, kept after a restart.
`sessionStorage` is one map per tab. When a tab changes `localStorage`, every **other** tab of the origin gets
a `storage` event with `key`, `oldValue` and `newValue` (the tab that wrote gets nothing). `key === null` means
another tab called `clear()`. There are no transactions, and browsers do not promise that a write in one tab
is visible in another tab at the exact moment a lock moves to that tab. The design therefore re-reads inside
the lock **and** ends a session on `invalid_grant` only if the stored token set is still the one that failed
(compare-and-end, Q8).

**Backend analogy.** A shared key-value table with a `LISTEN/NOTIFY` trigger that notifies the *other*
connections — without transactions or read-your-writes across connections.

**Where.** Steps 1.3, 4.1, 4.2, 8.2. **Docs.** [MDN: storage event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) ·
[MDN: Web Storage API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API)

### C6. Single flight inside one tab

**What it is.** When ten requests need a token at the same moment, the first caller starts the refresh and
keeps its **promise** in a field. The other nine `await` the same promise. When it settles, the field is
cleared. One network call, ten answers.

**Backend analogy.** Go's `singleflight.Group`, or Caffeine's `AsyncLoadingCache` that merges concurrent
loads of one key.

**Where.** Steps 3.2, 5.1. **Docs.** [MDN: Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises)

### C7. Timers in background tabs; `visibilitychange` and `online`

**What it is.** Browsers slow down timers in hidden tabs (Chrome: at most once a minute after 5 minutes
hidden) and stop them in frozen or sleeping tabs. So the planned refresh may come late. Three safety nets:
`getAccessToken()` checks the expiry before **every** request; the `visibilitychange` event (tab visible
again) and the `online` event re-read storage and plan the refresh again; a token that is already in the
refresh window is refreshed at once.

**Backend analogy.** A cron job that the OS may delay; the read path still checks the TTL.

**Where.** Steps 3.4, 4.4. **Docs.** [Chrome: timer throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88) ·
[MDN: visibilitychange](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) ·
[Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)

### C8. `useSyncExternalStore`

**What it is.** React re-renders a component when its state changes. `AuthSession` lives outside React, so
React cannot see its changes. `useSyncExternalStore(subscribe, getSnapshot)` connects the two: React calls
`subscribe(listener)` once, the store calls `listener()` after every change, and React then calls
`getSnapshot()` and re-renders if the result is a **different object**. Two rules: `getSnapshot` must return
the **same object** while nothing changed (a new object every call means an endless render loop), and
`subscribe` must return an unsubscribe function. Pass stable function references (we use arrow-function
fields), or React re-subscribes on every render.

**Backend analogy.** A read-only view of a cache with a change listener, like an observable property: the
view keeps the last value and only refreshes when notified.

**Where.** Steps 4.1, 6.4. **Docs.** [react.dev: useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)

### C9. React Router data mode: route objects, loaders, `replace()`, `handle`, `HydrateFallback`

**What it is.** In data mode, `createBrowserRouter([...])` takes a tree of route objects. A route can have a
**loader**: a function that runs **before** the route renders, on the first page load and on each navigation
to it. A loader can return data (the page reads it with `useLoaderData()`), or a redirect: `redirect(path)`
adds a history entry, `replace(path)` replaces the current one. Loaders are not affected by React's
`StrictMode` double rendering, so they are a safe place for a one-time action like the code exchange.
`handle` is free metadata on a route; `useMatches()` returns the matched routes with their handles, so a
layout can ask "is this route public?". `HydrateFallback` is what the route shows while its loader runs on
the first page load.

**Backend analogy.** A routing table where each route has a controller method (the loader) that runs before
the view; `handle` is like an annotation (`@PermitAll`) that a filter reads.

**Where.** Steps 6.3, 6.4. **Docs.** [React Router: data mode routing](https://reactrouter.com/start/data/routing) ·
[Data loading](https://reactrouter.com/start/data/data-loading) · [`replace`](https://reactrouter.com/api/utils/replace)

### C10. Error elements (error boundaries)

**What it is.** If a loader throws, or a component throws while rendering, React Router shows the nearest
route's `errorElement` instead of that route's element. Routes above it keep working. F0 already has
`RouteErrorPage` on the root route; F1 throws unexpected `GET /v1/me` errors into it, and handles the known
codes (`EMAIL_NOT_VERIFIED`, `PROFILE_EMAIL_CONFLICT`) with their own screens instead.

**Backend analogy.** `@ExceptionHandler` / `@ControllerAdvice`: one place that turns an exception into an
error page, scoped to a part of the URL tree.

**Where.** Steps 6.3, 7.2. **Docs.** [React Router: error boundaries](https://reactrouter.com/how-to/error-boundary)

### C11. openapi-fetch middleware

**What it is.** The API client runs each middleware's `onRequest` before the request (add the bearer token)
and `onResponse` after it (on 401: refresh once, send a saved copy of the request once more). A request body
can be read only once, so the middleware keeps a `request.clone()` from before the first send.

**Backend analogy.** An OkHttp `Interceptor` or Spring's `ClientHttpRequestInterceptor` with a retry on 401.

**Where.** Step 5.1. **Docs.** [openapi-fetch: middleware and auth](https://openapi-ts.dev/openapi-fetch/middleware-auth)

### C12. TanStack Query for the first API call; clearing the cache

**What it is.** `GET /v1/me` is server data, so it lives only in TanStack Query under the key `['me']`
(TRD 7.4), read with `useQuery(meQuery(api))`. `queryOptions()` bundles the key, the fetch function and
`staleTime` in one object that components and tests share. When the session ends or another user signs in,
`queryClient.cancelQueries()` then `queryClient.clear()` remove every cached answer, so no data of the old
session stays in memory (TRD 7.2.5).

**Backend analogy.** A read-through cache; `clear()` is `FLUSHDB` for the signed-out user.

**Where.** Steps 6.2, 7.1, 7.2. **Docs.** [TanStack Query: query options](https://tanstack.com/query/v5/docs/framework/react/guides/query-options)

### C13. Playwright `page.route` / `context.route`

**What it is.** Playwright intercepts requests at the browser's network layer. A handler can let a request
through, abort it, or `fulfill` it with a fake response (status, headers, body, even a `302` redirect for a
page navigation). The production code runs unchanged; only the network is fake. `context.route` applies to
every page of the browser context, so both tabs in the multi-tab test see the same fake Keycloak. The browser
still applies CORS to a faked cross-origin response, so fakes of Keycloak must send
`Access-Control-Allow-Origin`.

**Backend analogy.** WireMock, but inside the browser: you assert on the requests the real client sent.

**Where.** Steps 6.5, 7.3, 8.x. **Docs.** [Playwright: mock APIs](https://playwright.dev/docs/mock) ·
[Network](https://playwright.dev/docs/network)

### C14. Playwright `page.clock`: deterministic time

**What it is.** `clock.install({ time })` replaces `Date`, `setTimeout`, `setInterval` and
`performance.now` in **all pages of the browser context** (one clock per context). `runFor('04:00')` advances
time and fires **every** timer on the way, in order. `fastForward('04:00')` **jumps** and fires each due timer
once — like a laptop that wakes up. The network and Web Locks stay real. This matters here: `oidc-client-ts`
uses a `setTimeout` for its 10-second request timeout. With `runFor`, the fake clock can pass that timeout
before the (real) network answer arrives and abort the token request. The 4-minute test therefore uses
`fastForward`.

**Backend analogy.** An injected `java.time.Clock` plus a scheduler you tick by hand — for the whole browser.

**Where.** Steps 8.1, 8.2, 9.3. **Docs.** [Playwright: Clock](https://playwright.dev/docs/clock)

### C15. Vitest fake timers

**What it is.** `vi.useFakeTimers({ now })` fakes `Date.now()` and timers in unit tests.
`await vi.advanceTimersByTimeAsync(ms)` advances time **and** lets pending promises run between timers, which
async code like the refresh needs. Always `vi.useRealTimers()` after the test.

**Backend analogy.** Same as C14, inside one JVM test.

**Where.** Steps 3.x, 4.x. **Docs.** [Vitest: vi.useFakeTimers](https://vitest.dev/api/vi.html#vi-usefaketimers)

### C16. CORS, CSP and the identity provider

**What it is.** The token endpoint is on another origin (`http://localhost:8180`). The browser sends
`Origin: http://127.0.0.1:3000`; Keycloak answers `Access-Control-Allow-Origin` only for origins in the
client's `webOrigins` (BC-01). Without it, the browser hides the response from our code (a CORS error in the
console). Separately, our CSP (`config/security-headers.ts`) must allow the IdP: `connect-src` for the token
and discovery calls, `form-action` for the sign-out POST (Q3). Page navigations to Keycloak need no CSP entry.

**Backend analogy.** CORS is an allow list on the server that the browser enforces; CSP is an egress firewall
for the page.

**Where.** Steps 4.4, 6.5, 9.1. **Docs.** [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS) ·
[MDN: CSP form-action](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/form-action)

### C17. Open redirects and the return path

**What it is.** After sign-in the app opens `returnTo`, the path where the person was. If an attacker could
set it to `//evil.example` or `https://evil.example`, a real Lalo sign-in would end on a fake site. So
`returnTo` is always parsed and accepted only as a same-origin path; everything else becomes `/`. It travels
inside the OIDC state that the library stores locally, never in a URL.

**Backend analogy.** Spring Security's saved request with an allow list of redirect targets.

**Where.** Steps 2.3, 4.3. **Docs.** [OWASP: unvalidated redirects](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html)

---

## 4. Design

The design follows TRD 7.2 (FE-ADR-002). Where it differs, section 8 records the owner's answer (option A
for every question) and Step 1.1 brings the TRD in line.

### 4.1 Files per module

```text
src/
  main.tsx                         + second boot import (callback guard); creates AuthSession and API client
  app/
    boot/
      capture-oidc-callback.ts     NEW pure function: read code/state from the URL, replaceState at once
      capture-oidc-callback.test.ts
      oidc-callback-guard.ts       NEW side-effect module, imported second in main.tsx
    providers/AppProviders.tsx     + AuthSessionProvider, ApiClientProvider
    router.tsx                     + /callback (loader), /signed-out, route handles
    routes/
      route-access.ts              NEW RouteHandle type ('signedIn' | 'public' | 'callback'), accessOf()
      callback-loader.ts           NEW loader: completeSignIn once, then replace(returnTo)
      CallbackPage.tsx             NEW CallbackPendingPage ("Signing you in…") and CallbackPage (failure)
      LoadingScreen.tsx            NEW aria-busy loading view
      RootLayout.tsx               auth gate (useSyncExternalStore + useMatches)
      SignedInGate.tsx             NEW GET /v1/me bootstrap and its error screens
      HomePage.tsx                 becomes the signed-in home (display name, Sign out)
  features/
    auth/                          NEW feature (TRD 6.1)
      index.ts                     public API
      model/                       pure TypeScript, unit-tested
        ports.ts                   interfaces to the outside (protocol, lock, token store, browser) + errors
        token-set.ts               schema of lalo.auth.v1 (zod/mini)
        refresh-schedule.ts        needsRefresh(), refreshDelayMs()
        return-to.ts               safeReturnTo()
        reauth.ts                  lalo.reauth.v1: save/take, 10 minutes, same user only
        auth-session.ts            AuthSession: tokens, single flights, lock, tab sync, session end
      transport/                   the only code that talks to Keycloak, Web Locks and window events
        oidc-protocol.ts           OidcClient adapter
        oidc-state-store.ts        oidc.* keys through the storage wrapper
        web-locks.ts               navigator.locks adapter (+ in-tab fallback)
        browser-port.ts            location, sign-out form POST, visibilitychange/online
        create-auth-session.ts     wires the real adapters
      ui/
        AuthSessionContext.tsx     provider, useAuthSession(), useAuthSnapshot()
        StartPage.tsx              Sign in / Create account
        SessionEndedScreen.tsx     "Your session ended. Sign in again."
        SignedOutPage.tsx          after sign-out
        EmailNotVerifiedScreen.tsx
        ProfileConflictScreen.tsx
    profile/                       NEW (F2 extends it)
      index.ts
      api/queries.ts               meQuery()
  shared/
    api/
      client.ts                    + forced refresh, one retry, onUnauthorized; unwrapModel()
      ApiClientContext.tsx         NEW ApiClientProvider, useApiClient()
      query-keys.ts                NEW factory with me() (F2 adds the org keys)
    config/oidc-paths.ts           NEW OIDC_CALLBACK_PATH, OIDC_SIGNED_OUT_PATH (tiny: the boot guard imports it)
    config/runtime-config.ts       + check that the OIDC paths are /callback and /signed-out (Q12)
    lib/storage.ts                 + lalo.auth.v1, lalo.reauth.v1, watch(), oidc.* prefix store
  test/fakes/                      NEW memory storage hub, fake locks, fake OIDC protocol
e2e/
  support/fixtures.ts              + guardPage() for extra pages, allowConsoleErrors()
  support/fake-keycloak.ts         NEW Keycloak fake with rotation
  support/fake-api.ts              NEW /v1/me fake
  support/auth-flow.ts             NEW signIn(page) helper
  auth/*.spec.ts                   NEW sign-in, bootstrap, multi-tab, privacy
e2e-integration/                   NEW real Keycloak + backend
playwright.integration.config.ts   NEW
```

**How this respects `AGENTS.md`:**

- Only `src/shared/lib/storage.ts` touches Web Storage. The auth feature gets three narrow ports from it: the
  `lalo.auth.v1` key with `watch()`, the `lalo.reauth.v1` key in session storage, and a prefix store for the
  library's `oidc.*` keys (Q2). The owner confirmed this extension of the `StorageKeys` rule; Step 1.1 writes
  it into `AGENTS.md`.
- Only `src/shared/api/` calls `fetch` in our code. `oidc-client-ts` calls `fetch` inside the library for
  Keycloak; ESLint checks only our files. That is the library FE-ADR-002 chose.
- `features/auth/model/` is pure TypeScript: no React, no DOM, no `window`. Timers (`setTimeout`) and
  `Date.now()` are fine; Vitest fakes them. Everything that touches the browser is in `transport/`.
- `shared/api` does not import `features/auth`: the client depends on the `AccessTokenSource` interface,
  and `main.tsx` passes the `AuthSession` in.
- Tokens: only `features/auth` reads or writes them. No token in a URL; the sign-out POST keeps the ID
  token out of the URL too (Q3).

### 4.2 Session states

```mermaid
stateDiagram-v2
    [*] --> signedOut: no token set in lalo.auth.v1
    [*] --> signedIn: token set found
    signedOut --> signedIn: /callback finished, or another tab signed in (storage event)
    signedIn --> signedIn: refresh (own or other tab), user switch clears the cache (Q7)
    signedIn --> ended: invalid_grant, second 401, WebSocket 4001 (F5), token set removed by another tab
    signedIn --> signedOut: Sign out in this tab
    ended --> signedIn: Sign in again, or another tab signed in
    ended --> signedOut: reload (the token set is gone)
```

The snapshot that React reads is `{ status, userId, endReason }`. `userId` is the Keycloak `sub`. It changes
only when one of these three values changes, never on a normal refresh, so a refresh does not re-render the
app.

### 4.3 Sign-in (and sign-up)

```mermaid
sequenceDiagram
    participant U as Person
    participant P as Start page
    participant A as AuthSession
    participant S as localStorage
    participant K as Keycloak
    participant G as Callback guard (boot)
    participant L as /callback loader
    U->>P: Sign in (or Create account)
    P->>A: signIn(returnTo) / signUp(returnTo)
    A->>K: GET discovery (once)
    A->>S: oidc.<id> = { code_verifier, state, returnTo }
    A->>U: location.assign(authorize URL with ui_locales, Q13 [+ prompt=create])
    U->>K: password (Keycloak page)
    K-->>U: 302 /callback#code=…&state=… (fragment, Q4)
    U->>G: page load: read URL, history.replaceState('/callback')
    G->>L: router starts, loader runs once
    L->>A: completeSignIn(captured URL)
    A->>S: read and delete oidc.<id>
    A->>K: POST token (code + code_verifier)
    K-->>A: access, refresh, ID token, expires_in
    A->>S: lalo.auth.v1 = token set (other tabs: storage event)
    L-->>U: replace(returnTo) → app, then GET /v1/me
```

### 4.4 Refresh across tabs (with compare-and-end)

```mermaid
sequenceDiagram
    participant A as Tab A
    participant B as Tab B
    participant L as Web Lock lalo:auth:refresh
    participant S as localStorage lalo.auth.v1
    participant K as Keycloak
    Note over A,B: timers fire 60–70 s before expiry (Q1); or getAccessToken() sees ≤ 60 s left
    A->>L: request
    B->>L: request (waits)
    L-->>A: granted
    A->>S: re-read: same token, ≤ 70 s left
    A->>K: refresh_token grant (RT1)
    K-->>A: AT2, RT2
    A->>S: write AT2/RT2 → storage event to B (B plans its next refresh)
    A->>L: release
    L-->>B: granted
    B->>S: re-read: AT2 is not the token B wanted to replace, 300 s left
    B->>L: release, no Keycloak call
    Note over B,K: If B still read RT1 and got invalid_grant, B reads again:<br/>the stored set changed → keep the session (compare-and-end, Q8)
```

### 4.5 An API call that gets 401

```mermaid
sequenceDiagram
    participant Q as useQuery(['me'])
    participant C as API client middleware
    participant A as AuthSession
    participant API as Backend /v1
    Q->>C: GET /v1/me
    C->>A: getAccessToken()
    A-->>C: AT1
    C->>API: Authorization: Bearer AT1 (copy of the request kept)
    API-->>C: 401 UNAUTHENTICATED
    C->>A: forceRefresh(AT1) (single flight: 10 parallel 401s → 1 refresh)
    A-->>C: AT2
    C->>API: same request again, Bearer AT2
    alt 200
        API-->>Q: data
    else 401 again
        C->>A: onUnauthorized() → session end (TRD 7.2.5)
        C-->>Q: ApiError 401
    end
```

### 4.6 Session end (TRD 7.2.5), in this order

1. Read the composer draft from the registered draft source (F4/F7 registers it; none in F1). It is read first
   because the next step clears state.
2. Run the teardown hooks in registration order: F5 adds "stop the RealtimeClient" **before** the F1 hook
   "cancel queries, clear the query cache".
3. Remove `lalo.auth.v1` (only when this tab ended the session; a tab that reacts to the storage event does
   not write).
4. Save `lalo.reauth.v1` in session storage: `{ userId, returnTo, draft, savedAt }`, 10 minutes (Q5).
5. Set the snapshot to `ended`. The UI shows "Your session ended. Sign in again." with a button. No automatic
   redirect.

Sign-out (ID-04) runs steps 2 and 3, removes `oidc.*` and `lalo.reauth.v1`, sets `signedOut`, then POSTs a
form to Keycloak's end-session endpoint (Q3), which redirects to `/signed-out`.

Other tabs see `lalo.auth.v1` disappear and show "Your session ended. Sign in again." (Q6); they do not write
and do not call Keycloak. A user switch in another tab (Q7) runs only step 2; then the new `userId` remounts
the signed-in tree and `GET /v1/me` runs for the new user. Nothing is saved in `lalo.reauth.v1` then.

### 4.7 Cache keys

| Key | Read by | Written by | Removed |
| --- | --- | --- | --- |
| `['me']` (`queryKeys.me()`) | `SignedInGate`, `HomePage` | `meQuery` (`GET /v1/me`), `staleTime` 60 s (TRD 7.4) | Session end, sign-out, user switch: `cancelQueries()` + `clear()` (all keys) |

### 4.8 Browser storage

| Key | Storage | Content | Written by | Lifetime |
| --- | --- | --- | --- | --- |
| `lalo.auth.v1` | local | `{ v, accessToken, refreshToken, idToken, expiresAt, scope, sessionState, claims: { iss, sub, aud, exp, iat } }` — no name, no email (the ID token itself contains them; TRD 10.7 already lists it) | `AuthSession` | until sign-out or session end |
| `oidc.<id>` | local | PKCE verifier, state id, `returnTo` (library format) | `oidc-client-ts` through the prefix store | until the callback, at most 15 min (`clearStaleState`) |
| `lalo.reauth.v1` | session | `{ v, savedAt, userId, returnTo, draft }` | `AuthSession` at session end | 10 min, same user only (Q5) |

`oidc.*` stays in **local** storage (TRD 10.7) on purpose: a sign-up ends with an email link, which often
opens in a **new tab** (ID-02). That tab must find the PKCE verifier and the state.

### 4.9 Boot sequence after F1 (TRD 4.3)

1. `invite-fragment-guard` (first import): unchanged.
2. `oidc-callback-guard` (second import): on `/callback` with a query or fragment, keep the URL in memory and
   `replaceState('/callback')`.
3. i18n; load `/config.json`.
4. `createBrowserAuthSession(config)`: reads `lalo.auth.v1` (no network); register the cache teardown;
   `auth.start()` (storage watch, wake events, refresh plan; an expired access token is refreshed at once,
   inside the lock).
5. `createApiClient({ tokens: auth })`, router with `{ auth, callback }`, render.
6. Signed in → `SignedInGate` → `GET /v1/me` → app. (F5: start the RealtimeClient after it.)

---

## 5. PR order

Each PR is one branch `f1/pr<NN>`, about 400 changed lines or fewer (generated files and docs excluded), and
ends with `npm run verify` green. PRs 05 and 02–04 can be done in parallel after PR 01.

| PR | Title | Main files | Est. lines | Depends on |
| --- | --- | --- | --- | --- |
| 01 | Decisions, dependency and storage keys | `docs/TRD.md`, `docs/TRD-changelog.md`, `AGENTS.md`, `package.json`, `shared/lib/storage.ts`, `shared/config/runtime-config.ts` | 250 + docs | — |
| 02 | Auth model: token set, refresh plan, return path, re-sign-in record | `features/auth/model/{token-set,refresh-schedule,return-to,reauth}.ts` + tests | 380 | 01 |
| 03 | `AuthSession` part 1: tokens, single flight, cross-tab lock, refresh plan | `features/auth/model/auth-session.ts`, `src/test/fakes/*` + tests | 420 | 02 |
| 04 | `AuthSession` part 2: tab sync, session end, sign-in/out; browser adapters | `auth-session.ts`, `features/auth/transport/*` + tests | 420 | 03 |
| 05 | API client: bearer, one forced refresh, one retry | `shared/api/client.ts`, `ApiClientContext.tsx` + tests | 230 | 01 |
| 06 | Boot, routes and screens: start, callback, signed out, session ended | `main.tsx`, `app/boot/*`, `app/router.tsx`, `app/routes/*`, `features/auth/ui/*`, locales, `e2e/support/*`, `e2e/auth/sign-in.spec.ts` | 450 | 04, 05 |
| 07 | `GET /v1/me` bootstrap and account screens | `shared/api/query-keys.ts`, `features/profile/*`, `SignedInGate.tsx`, `HomePage.tsx`, screens, `e2e/auth/bootstrap.spec.ts` | 380 | 06 |
| 08 | Multi-tab and privacy end-to-end tests | `e2e/auth/multi-tab.spec.ts`, `e2e/auth/privacy.spec.ts` | 300 | 07 |
| 09 | Integration tests against the local stack | `playwright.integration.config.ts`, `e2e-integration/*`, `package.json`, `tsconfig.node.json`, `eslint.config.js`, `README.md`, TRD 9.4 | 270 | 08; backend `web/local-client` merged, Keycloak recreated (Q10) |

---

## 6. Steps

Every step ends with `npm run verify:fast` green. Every PR ends with `npm run verify` green and a report in
section 9. Code below implements the owner's answers in section 8 (option A for every question); a step
names the question where an answer shapes the code.

### PR 01 — Decisions, dependency and storage keys (`f1/pr01`)

#### Step 1.1 — Record the answers in the TRD

**Why.** The answers in section 8 change TRD 7.2 (library class, refresh window, compare-and-end, sign-out
method, response mode, re-sign-in record, user switch) and a few rows elsewhere (7.9, 8.1, 10.2, 10.7, 11,
12.2, FE-ADR-002). `AGENTS.md` requires a TRD edit, a new TRD version and a changelog entry in the same PR as
the first code that depends on them. Answer Q2 also extends the storage rule in `AGENTS.md`.

**Concepts.** None new; this is the design record (TRD 9.3, FE-ADR process).

**Files.** `docs/TRD.md`, `docs/TRD-changelog.md`, `AGENTS.md`.

**Key code.** The edits, from the answers in section 8 (option A for all fifteen). Quoted text is the new
wording; keep the TRD's short sentences when you adapt it.

| Where | Change |
| --- | --- |
| Header | Version 0.2.0 and the date of the PR. Related documents: backend `TRD-v3.md` (0.3.20). |
| 4.3 Boot sequence | New step 1b: "Capture the OIDC callback on `/callback`: keep the URL in memory and call `replaceState` at once." |
| 7.1 table | "Drafts … except during a forced re-sign-in (7.2.6)" → "(7.2.5)" (wrong reference today). |
| 7.2.1 Facts | Two rows from the realm file (BC-01): web origin `http://127.0.0.1:3000`; post-logout redirect `http://127.0.0.1:3000/signed-out`. |
| 7.2.3 Design (Q2) | Library bullet: "`oidc-client-ts` `OidcClient` for the protocol only: discovery, authorize URL with PKCE `S256`, state store, code exchange, refresh grant, end-session endpoint. Not `UserManager`: it starts its own timers even with silent renew turned off. Request timeout 10 s." Shared token set bullet: "`AuthSession` owns the token set, the timers and the events. It reads and writes `lalo.auth.v1` through `shared/lib/storage`; the library's `oidc.*` state goes through the wrapper's prefix store." |
| 7.2.3 Design (Q1) | Schedule bullet: "Plan the refresh 60 s plus a random 0–10 s before expiry (230–240 s after issue for a 300 s token). Before every request, refresh when 60 s or less are left: timers in background tabs can fire late." |
| 7.2.3 Design (Q8) | Cross-tab bullet, new sentence: "If Keycloak answers `invalid_grant`, the tab reads the token set again and ends the session only if the stored refresh token is still the one that failed." Also: "A tab waits at most 30 s for the lock." |
| 7.2.4 Flows (Q4, Q13) | Sign in: "`response_mode=fragment` and `ui_locales` = the UI language. The boot guard keeps the callback URL in memory and calls `replaceState`; the `/callback` loader exchanges the code once and replaces the URL with `returnTo`." Sign up: "`prompt=create` (verified by the F1 integration test)." |
| 7.2.4 Flows (Q3, Q6) | Sign out: "Stop the RealtimeClient, clear the query cache, remove `lalo.auth.v1` and the `oidc.*` keys, then POST a hidden form to Keycloak's end-session endpoint with `id_token_hint`, `client_id` and `post_logout_redirect_uri = /signed-out`. No token in any URL. Other tabs see the key disappear and show 'Your session ended. Sign in again.'" |
| 7.2.5 Session end (Q5) | Step 4: "Save `lalo.reauth.v1` in `sessionStorage` for 10 minutes: the user ID (`sub`), `returnTo` and the draft `{ orgId, conversationId, text }` of the open conversation. Restore it only when the same user signs in; delete it otherwise." Add that the draft is read before step 1. |
| 7.2.5 Session end (Q7) | New sentence after the list: "If the `storage` event brings a token set of another user (`sub`), the tab runs the teardown hooks (steps 1–2), remounts the signed-in screens (`key={userId}`) and loads `GET /v1/me` as the new user." |
| 7.2.6 | The quote becomes history: backend TRD 0.3.19 §12.1 now points to FE-ADR-002 (BC-06 done). |
| 7.9 (Q11) | New row: "`404 NOT_FOUND` on `GET /v1/me` → route error page with the `traceId`, until the backend documents it (BC-09)." |
| 8.1 (Q14) | Row `/`: "Start page (signed out). Signed in: a minimal home with the display name and Sign out (F1); the redirect to the last organization (F2)." |
| 10.2 (Q12) | `redirectPath` / `postLogoutRedirectPath`: "must be `/callback` / `/signed-out` (checked at boot)"; `scope`: "never `offline_access` (checked at boot)". |
| 10.7 (Q2, Q5) | `lalo.reauth.v1`: "user ID, `returnTo` and the draft; same user only". `oidc.*`: "written through the storage wrapper's prefix store". |
| 11 BC table | BC-01, BC-02: "Done on `lalo-backend` branch `web/local-client` (`2c3946f`); merge before F1 PR 09." BC-06: "Done (backend TRD 0.3.19)." New **BC-08** (Q13): add `fa` to `supportedLocales` of realm `lalo`, with a Persian login and email theme · backend milestone 20 (Lalo theme), then P3 · W-phase · "`ui_locales=fa` then shows Keycloak in Persian". New **BC-09** (Q11): document in backend TRD 9.2/9.5 when `GET /v1/me` answers `404 NOT_FOUND`, or remove it from the contract · backend docs · F2 · "The app must know whether to end the session". |
| 12.2 | FQ-02: "Answered: the tech lead, on branch `web/local-client` (F1 Q10)." FQ-06: "Review package (F1 plan section 4, answers Q2, Q3, Q4, Q8) goes to security before F1 PR 09." |
| FE-ADR-002 | Decision: "`oidc-client-ts` `OidcClient` (protocol only) as a public client with PKCE `S256` and `response_mode=fragment`. `AuthSession` owns the token set in `localStorage` and the timers. Every refresh runs inside a Web Lock with a re-read, and `invalid_grant` ends the session only if the stored set is still the one that failed. Sign-out is a form POST. No BFF in Phase 1." Alternatives: add "(e) `UserManager`: starts its own timers and keeps its own copy of the user". Status stays "Proposed — needs security sign-off (FQ-06)". |
| `AGENTS.md` (Q2) | After "Add new keys to its `StorageKeys` list and to TRD §10.7.": "A key that a library names itself (the `oidc.*` keys of `oidc-client-ts`) goes through a `StoragePrefixes` entry and a prefix store in the same file." |
| Changelog | Entry 0.2.0: the sections above, the reason (F1 open questions Q1–Q15, all option A) and "No effect on existing code: F0 has no authentication code." |

The TRD 9.4 row for `npm run test:integration` (Q9, Q10) waits for Step 9.4, because it describes PR 09.

**Tests.** None (documentation).

**How to check it yourself.** `git diff docs/ AGENTS.md` shows only the rows above. Open `docs/TRD.md` in a
Markdown preview and check that the Mermaid diagram in 7.2.3 still renders.

**Common mistakes.** Editing the TRD without the changelog entry; changing the TRD version but not the date.
Mixing up the refresh window: 60–70 s **before expiry** is 230–240 s **after issue** (240–250 s after issue
would be the 50–60 s window that Q1 rejected).

**Review checklist.** Every answer in section 8 that changes behavior has a TRD line. Nothing in the TRD
contradicts the code that comes in this PR.

#### Step 1.2 — Add `oidc-client-ts` 3.5.0

**Why.** TRD 5 and FE-ADR-002 pick `oidc-client-ts` for the protocol. `AGENTS.md`: add a package only when the
plan names it, with an exact version and a passing license check.

**Concepts.** C1.

**Files.** `package.json`, `package-lock.json` (generated).

**Key code.**

```bash
npm install oidc-client-ts@3.5.0     # .npmrc has save-exact=true, so package.json gets "3.5.0"
npm run check:licenses               # oidc-client-ts Apache-2.0, jwt-decode MIT
npm run build && npm run check:bundle
```

**Tests.** `npm run check:licenses` and `npm run check:bundle` (part of `verify`).

**How to check it yourself.** `grep oidc-client-ts package.json` shows `"3.5.0"` without `^`. After PR 06 the
entry chunk grows by about 10 KiB gzip; `npm run check:bundle` prints the table. Before PR 06 nothing imports
the library, so the bundle does not change yet.

**Common mistakes.** `npm install oidc-client-ts` without the version (gets `^`); importing from
`oidc-client-ts/dist/...` (use the package root so tree shaking works).

**Review checklist.** Exact version; lock file updated; license table passes; no other new package.

#### Step 1.3 — Storage wrapper: auth keys, `watch()`, prefix store

**Why.** The token set must live in `localStorage` under `lalo.auth.v1`, the re-sign-in record in
`sessionStorage` under `lalo.reauth.v1`, and the library's PKCE state under `oidc.*`. Only `storage.ts` may
touch Web Storage, and it must also deliver the `storage` event to the auth feature.

**Concepts.** C5.

**Files.** `src/shared/lib/storage.ts`, `src/shared/lib/storage.test.ts` (new).

**Key code.**

```ts
export const StorageKeys = {
  uiLocale: 'lalo.ui.locale',
  pendingInvite: 'lalo.invite.pending',
  /** OIDC token set shared by all tabs (TRD 7.2.3, 10.7). Only features/auth reads or writes it. */
  authTokenSet: 'lalo.auth.v1',
  /** Return path and composer draft after a forced re-sign-in. Session storage, 10 minutes (TRD 7.2.5). */
  reauth: 'lalo.reauth.v1',
} as const;

/** Prefixes for keys that a library names itself (TRD 10.7). */
export const StoragePrefixes = {
  /** oidc-client-ts sign-in state: PKCE verifier and state id; removed after the callback. */
  oidcState: 'oidc.',
} as const;
export type StoragePrefix = (typeof StoragePrefixes)[keyof typeof StoragePrefixes];

/** A store that also reports changes that OTHER tabs make (the browser's `storage` event). */
export interface SharedKeyValueStore extends KeyValueStore {
  watch(key: StorageKey, listener: (newValue: string | null) => void): () => void;
}

/** Keys under one prefix, for a library that creates its own key names. */
export interface PrefixedStore {
  get(name: string): string | null;
  set(name: string, value: string): void;
  remove(name: string): void;
  names(): string[];
}

// The existing createStore() keeps its shape; it now wraps rawStore(), which takes any string key.
function rawStore(resolve: () => Storage | undefined) {
  const storage = (): Storage | undefined => {
    try {
      return resolve();
    } catch {
      return undefined; // private mode, disabled site data: never break the app
    }
  };
  return {
    storage,
    get(key: string): string | null {
      try {
        return storage()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key: string, value: string): void {
      try {
        storage()?.setItem(key, value);
      } catch {
        // Quota or disabled storage. The caller reads back and sees null.
      }
    },
    remove(key: string): void {
      try {
        storage()?.removeItem(key);
      } catch {
        // Ignore.
      }
    },
    keys(): string[] {
      const area = storage();
      if (area === undefined) return [];
      try {
        return Array.from({ length: area.length }, (_, i) => area.key(i)).filter(
          (key): key is string => key !== null,
        );
      } catch {
        return [];
      }
    },
  };
}

function watchOtherTabs(raw: ReturnType<typeof rawStore>) {
  return (key: StorageKey, listener: (newValue: string | null) => void): (() => void) => {
    const onStorage = (event: StorageEvent): void => {
      if (event.storageArea !== raw.storage()) return; // a sessionStorage event from an iframe
      if (event.key === null) listener(null); // another tab called clear(): every key is gone
      else if (event.key === key) listener(event.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  };
}

const local = rawStore(() => globalThis.localStorage);
const session = rawStore(() => globalThis.sessionStorage);

export const localStore: SharedKeyValueStore = { ...typed(local), watch: watchOtherTabs(local) };
export const sessionStore: KeyValueStore = typed(session);

/** oidc.* keys in localStorage: the sign-in can end in another tab (email link, PRD ID-02). */
export const oidcStateStore: PrefixedStore = prefixed(local, StoragePrefixes.oidcState);

function typed(raw: ReturnType<typeof rawStore>): KeyValueStore {
  return { get: (k) => raw.get(k), set: (k, v) => raw.set(k, v), remove: (k) => raw.remove(k) };
}

function prefixed(raw: ReturnType<typeof rawStore>, prefix: StoragePrefix): PrefixedStore {
  return {
    get: (name) => raw.get(prefix + name),
    set: (name, value) => raw.set(prefix + name, value),
    remove: (name) => raw.remove(prefix + name),
    names: () => raw.keys().filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length)),
  };
}
```

**Tests** (`storage.test.ts`, jsdom has `localStorage` and `StorageEvent`):

- `watch() reports a change of the watched key from another tab` — dispatch
  `new StorageEvent('storage', { key: 'lalo.auth.v1', newValue: 'x', storageArea: localStorage })`; the
  listener gets `'x'`.
- `watch() ignores other keys and sessionStorage events`.
- `watch() reports null when another tab clears the storage` (`key: null`).
- `the unsubscribe function stops the listener`.
- `the oidc prefix store lists and removes only oidc.* keys` (a `lalo.ui.locale` key stays).

**How to check it yourself.** `npx vitest run src/shared/lib/storage.test.ts`. In the browser (after PR 06),
open two tabs of `http://127.0.0.1:3000`, DevTools → Application → Local storage in tab A, edit any value of
`lalo.auth.v1`: tab B reacts (Step 4.1), tab A does not (the writer gets no event).

**Common mistakes.** Expecting the `storage` event in the same tab that wrote (it never fires there; unit
tests must dispatch it by hand). Forgetting `key === null`. Adding the new keys without the TRD 10.7 rows.

**Review checklist.** No `localStorage` outside `storage.ts`; every new key has a TRD 10.7 row; no `try`
block was removed (storage can throw).

#### Step 1.4 — Runtime config: fixed callback paths (Q12)

**Why.** The callback guard runs **before** `/config.json` is loaded, so it cannot read `redirectPath`. The
routes are fixed by TRD 8.1 anyway. A wrong value in a deployed `config.json` should fail at boot with the
existing config error screen, not as a broken sign-in.

**Concepts.** None new (zod/mini, FE-ADR-015).

**Files.** `src/shared/config/oidc-paths.ts` (new), `src/shared/config/runtime-config.ts`,
`runtime-config.test.ts`, `src/shared/config/index.ts` (export the constants).

**Key code.**

```ts
// oidc-paths.ts — no imports, so the boot guard (Step 6.1) can use it before anything else loads.
/** Fixed by the route table (TRD 8.1) and by the Keycloak client's redirect URIs (BC-01, BC-07). */
export const OIDC_CALLBACK_PATH = '/callback';
export const OIDC_SIGNED_OUT_PATH = '/signed-out';

// runtime-config.ts

oidc: z.object({
  authority: httpUrl,
  clientId: z.string().check(z.minLength(1)),
  redirectPath: z.literal(OIDC_CALLBACK_PATH),
  postLogoutRedirectPath: z.literal(OIDC_SIGNED_OUT_PATH),
  scope: z.string().check(z.minLength(1), z.refine((s) => !s.split(' ').includes('offline_access'))),
}),
```

**Tests.** `rejects a redirect path other than /callback`; `rejects offline_access in the scope` (TRD 10.2
says "never `offline_access`"; today nothing checks it).

**How to check it yourself.** Change `redirectPath` in `public/config.json` to `/cb`, run `npm run dev`, open
the app: "Lalo cannot start". Undo the change.

**Common mistakes.** Changing `public/config.json` in the commit by accident.

**Review checklist.** The existing test that parses `public/config.json` still passes.

### PR 02 — Auth model (`f1/pr02`)

All files in `src/features/auth/model/` are pure TypeScript. Create `src/features/auth/index.ts` with no
exports yet (or only types) so the folder is a feature.

#### Step 2.1 — The token set (`lalo.auth.v1`)

**Why.** Every tab reads the token set from storage at the moment of use (TRD 7.2.3). Another tab, an older
app version or a browser extension may have written that value, so it is untrusted input: parse and check
it, and treat anything strange as "no session".

**Concepts.** C2, C5.

**Files.** `src/features/auth/model/token-set.ts`, `token-set.test.ts`.

**Key code.**

```ts
import * as z from 'zod/mini';

/**
 * The token set that all tabs share in localStorage `lalo.auth.v1` (TRD 7.2.3, 10.7).
 * Only what the protocol needs. `claims` keeps five ID-token claims without personal data; the
 * refresh check of oidc-client-ts needs them when Keycloak sends no new ID token.
 */
const claimsSchema = z.object({
  iss: z.string(),
  sub: z.string().check(z.minLength(1)),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  iat: z.number(),
});

const tokenSetSchema = z.object({
  v: z.literal(1),
  accessToken: z.string().check(z.minLength(1)),
  refreshToken: z.string().check(z.minLength(1)),
  idToken: z.string().check(z.minLength(1)),
  /** Epoch ms = arrival time + expires_in (TRD 7.2.3). Never the JWT `exp` against the local clock. */
  expiresAt: z.number(),
  scope: z.string(),
  sessionState: z.nullable(z.string()),
  claims: claimsSchema,
});

export type TokenSet = z.infer<typeof tokenSetSchema>;

/** null for a missing, damaged or unknown value: the caller treats it as "no session". */
export function parseTokenSet(raw: string | null): TokenSet | null {
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = tokenSetSchema.safeParse(json);
  return result.success ? result.data : null;
}

export function serializeTokenSet(set: TokenSet): string {
  return JSON.stringify(set);
}
```

**Tests.** `parses a valid token set`; `returns null for invalid JSON, another version, or a missing refresh
token`; `serialize and parse round-trip`.

**How to check it yourself.** `npx vitest run src/features/auth/model/token-set.test.ts`.

**Common mistakes.** Using `JSON.parse(raw) as TokenSet` (a cast; `AGENTS.md` forbids casts to silence
errors). Storing `profile` from the ID token (it has name and email: not needed).

**Review checklist.** No personal data in the schema except what is inside the ID token string; `v: 1`.

#### Step 2.2 — The refresh plan

**Why.** All tabs must not refresh at the same moment, and a tab must refresh before the token expires.
The rule: plan the refresh 60 s + 0–10 s jitter before expiry (Q1); before any request, refresh when 60 s or
less are left.

**Concepts.** C2, C7, C15.

**Files.** `src/features/auth/model/refresh-schedule.ts`, `refresh-schedule.test.ts`.

**Key code.**

```ts
/** Refresh before a request when the access token has 60 s or less left (TRD 7.2.3). */
export const REFRESH_LEAD_MS = 60_000;
/** Extra random lead for the planned refresh, so tabs and devices do not refresh together. */
export const REFRESH_JITTER_MS = 10_000;

export function needsRefresh(expiresAt: number, now: number): boolean {
  return expiresAt - now <= REFRESH_LEAD_MS;
}

/**
 * Milliseconds until the planned refresh: 60–70 s before expiry (Q1, option A).
 * `random` returns a number in [0, 1) and is injected in tests.
 */
export function refreshDelayMs(expiresAt: number, now: number, random: () => number): number {
  const lifetime = expiresAt - now;
  const lead = REFRESH_LEAD_MS + Math.floor(random() * REFRESH_JITTER_MS);
  // A token that lives less than about two leads (a test realm with 60 s tokens) is refreshed at half
  // of its remaining life. Without this the delay would be 0 and the tab would refresh in a loop.
  const safeLead = Math.min(lead, Math.floor(lifetime / 2));
  return Math.max(0, lifetime - safeLead);
}
```

The planned refresh (60–70 s before expiry) and the check before every request (60 s left) are two rules
(Q1): the plan keeps tabs and devices apart, and the check catches a timer that fired late in a background
tab. With a 300 s token the plan fires 230–240 s after issue, so the 4-minute e2e tests see it.

**Tests.**

- `ID-03: with a 300 s token the refresh is planned 230 to 240 s after issue` (random 0 → 240 000;
  random 0.9999 → 230 001).
- `needsRefresh is true at 60 s left and false at 61 s`.
- `a 30 s token is refreshed after 15 s, not at once`.
- `an expired token is refreshed at once` (delay 0).

**How to check it yourself.** `npx vitest run src/features/auth/model/refresh-schedule.test.ts`.

**Common mistakes.** Mixing seconds (`expires_in`, `expires_at` in the library) and milliseconds (ours);
using `Math.random()` directly (tests become flaky).

**Review checklist.** Units are ms everywhere in our code; `random` is injected.

#### Step 2.3 — The return path

**Why.** After sign-in the app opens the page where the person was. The value comes from storage or the
OIDC state, so it must be checked: same origin, a path, not `/callback` or `/signed-out`, no fragment (a
fragment can hold a secret, like the invitation token).

**Concepts.** C17.

**Files.** `src/features/auth/model/return-to.ts`, `return-to.test.ts`.

**Key code.**

```ts
const BASE = 'http://lalo.invalid'; // a fixed origin to resolve against; never contacted
const NOT_A_TARGET = new Set(['/callback', '/signed-out']);

/** A same-origin path with its query, or `fallback`. Never an absolute or protocol-relative URL. */
export function safeReturnTo(candidate: unknown, fallback = '/'): string {
  if (typeof candidate !== 'string' || candidate.length > 2_048 || !candidate.startsWith('/')) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(candidate, BASE);
  } catch {
    return fallback;
  }
  // "//evil.example", "/\evil.example" and "/\t/evil.example" all resolve to another origin.
  if (url.origin !== BASE || NOT_A_TARGET.has(url.pathname)) return fallback;
  return `${url.pathname}${url.search}`; // the fragment is dropped on purpose
}
```

**Tests.** A table test `rejects open-redirect inputs`: `//evil.example`, `/\\evil.example`,
`/\t/evil.example`, `https://evil.example`, `javascript:alert(1)`, `''`, `'/callback'`, `'/signed-out?x=1'`;
`keeps a path with a query: /o/1/c/2?seq=40`; `drops the fragment: /invite#token → /invite`.

**How to check it yourself.** `npx vitest run src/features/auth/model/return-to.test.ts`.

**Common mistakes.** Checking with `startsWith('/')` only (`//evil.example` passes); keeping the fragment.

**Review checklist.** Every exit path returns either `fallback` or a value built from the parsed URL.

#### Step 2.4 — The re-sign-in record (`lalo.reauth.v1`)

**Why.** When a session ends, the person should come back to the same page with the unsent message after
signing in again (TRD 7.2.5). The record is in session storage (this tab only), lives 10 minutes, and is
restored only for the **same** user (Q5): otherwise a different person signing in on a shared computer would
see the old draft.

**Concepts.** C5.

**Files.** `src/features/auth/model/reauth.ts`, `reauth.test.ts`.

**Key code.**

```ts
import * as z from 'zod/mini';
import { StorageKeys, type KeyValueStore } from '@/shared/lib/storage';
import { safeReturnTo } from './return-to';

export const REAUTH_TTL_MS = 10 * 60_000;

const draftSchema = z.object({ orgId: z.string(), conversationId: z.string(), text: z.string() });
const recordSchema = z.object({
  v: z.literal(1),
  savedAt: z.number(),
  userId: z.string(),
  returnTo: z.string(),
  draft: z.nullable(draftSchema),
});

/** The unsent composer text of the open conversation (F4/F7 provide it; F1 has none). */
export type ReauthDraft = z.infer<typeof draftSchema>;
export interface ReauthRestore {
  readonly returnTo: string;
  readonly draft: ReauthDraft | null;
}

export function saveReauth(
  store: KeyValueStore,
  input: { now: number; userId: string; returnTo: string; draft: ReauthDraft | null },
): void {
  const record = { v: 1, savedAt: input.now, userId: input.userId, returnTo: safeReturnTo(input.returnTo), draft: input.draft };
  store.set(StorageKeys.reauth, JSON.stringify(record));
}

/** Read AND delete. Returns the record only for the same user and within 10 minutes. */
export function takeReauth(store: KeyValueStore, now: number, userId: string): ReauthRestore | null {
  const raw = store.get(StorageKeys.reauth);
  store.remove(StorageKeys.reauth);
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = recordSchema.safeParse(json);
  if (!parsed.success) return null;
  const { savedAt, userId: savedFor, returnTo, draft } = parsed.data;
  const fresh = now >= savedAt && now - savedAt <= REAUTH_TTL_MS;
  if (!fresh || savedFor !== userId) return null;
  return { returnTo: safeReturnTo(returnTo), draft };
}

export function clearReauth(store: KeyValueStore): void {
  store.remove(StorageKeys.reauth);
}
```

**Tests.** `restores the path and draft for the same user within 10 minutes`; `returns null and deletes the
record for another user`; `returns null after 10 minutes`; `a damaged record is deleted`; `the path is
checked again on restore`.

**How to check it yourself.** `npx vitest run src/features/auth/model/reauth.test.ts`. After PR 06: end a
session (Step 6.4 "How to check"), then DevTools → Application → Session storage shows `lalo.reauth.v1`
(and `userId`, no token).

**Common mistakes.** Restoring for any user; leaving the record after reading it (it would come back on every
sign-in for 10 minutes).

**Review checklist.** `takeReauth` always removes the key; the stored path went through `safeReturnTo`.

### PR 03 — `AuthSession` part 1: tokens, single flight, cross-tab lock, refresh plan (`f1/pr03`)

`AuthSession` is the heart of F1. It is plain TypeScript in `model/`: everything outside (Keycloak, Web
Locks, storage, window events) comes in through small interfaces ("ports"), so the unit tests can replace
them with fakes. This is the same idea as hexagonal architecture on the backend.

#### Step 3.1 — Ports, errors and test fakes

**Why.** The deliverable unit tests need a fake lock, fake shared storage for two "tabs", and a fake Keycloak
that rotates refresh tokens like the real one. If the fake did not reject a reused refresh token, a
double-refresh bug would pass the tests.

**Concepts.** C3, C4, C5, C15.

**Files.** `src/features/auth/model/ports.ts`, `src/features/auth/model/auth-session.ts` (class skeleton),
`src/test/fakes/memory-storage.ts`, `src/test/fakes/fake-locks.ts`, `src/test/fakes/fake-oidc-protocol.ts`.

**Key code.** `ports.ts`:

```ts
import type { TokenSet } from './token-set';

export type SignInMode = 'signIn' | 'signUp';

/** The OIDC protocol: transport/oidc-protocol.ts in the app, a fake in tests. */
export interface OidcProtocol {
  /** Save the PKCE verifier and the state (oidc.* keys) and return Keycloak's authorize URL. */
  createSignInUrl(options: { readonly mode: SignInMode; readonly returnTo: string }): Promise<string>;
  /** Check the state and exchange the code. `callbackUrl` is the URL captured at boot. */
  completeSignIn(callbackUrl: string): Promise<{ readonly tokenSet: TokenSet; readonly returnTo: string }>;
  /** refresh_token grant. Throws RefreshRejectedError (session over) or AuthUnavailableError (try later). */
  refresh(current: TokenSet): Promise<TokenSet>;
  /** Form fields for the end-session POST (Q3). */
  createSignOut(idTokenHint: string): Promise<SignOutRequest>;
  /** Remove every oidc.* key. */
  clearSignInState(): void;
}

export interface SignOutRequest {
  readonly action: string;
  readonly fields: Readonly<Record<string, string>>;
}

/** A named exclusive lock shared by all tabs: Web Locks in the app, a queue in tests. */
export interface LockPort {
  withLock<T>(name: string, task: () => Promise<T>): Promise<T>;
}

/** The lalo.auth.v1 key: the storage wrapper in the app, a memory hub in tests. */
export interface TokenStorePort {
  get(): string | null;
  set(value: string): void;
  remove(): void;
  /** Changes that OTHER tabs make (the storage event). */
  watch(listener: (value: string | null) => void): () => void;
}

/** Everything that needs window, document or location. */
export interface BrowserPort {
  currentPath(): string;
  navigate(url: string): void;
  submitSignOut(request: SignOutRequest): void;
  /** The tab became visible again, or the network came back. */
  onWake(listener: () => void): () => void;
  isOnline(): boolean;
}

/** Keycloak rejected the refresh token (invalid_grant): the session is over. */
export class RefreshRejectedError extends Error {
  constructor() {
    super('The identity provider rejected the refresh token.');
    this.name = 'RefreshRejectedError';
  }
}

/** Network error, timeout, server error or lock timeout: the session may be fine. Try again later. */
export class AuthUnavailableError extends Error {
  constructor() {
    super('The identity provider cannot be reached.');
    this.name = 'AuthUnavailableError';
  }
}
```

`auth-session.ts` (fields and constructor; the methods follow in the next steps):

```ts
export const REFRESH_LOCK = 'lalo:auth:refresh';

export type AuthStatus = 'signedOut' | 'signedIn' | 'ended';
export type SessionEndReason = 'refreshRejected' | 'unauthorized' | 'revoked' | 'otherTab';

/** What React reads (useSyncExternalStore). A new object only when one of the three values changes. */
export interface AuthSnapshot {
  readonly status: AuthStatus;
  readonly userId: string | null; // the Keycloak `sub`
  readonly endReason: SessionEndReason | null;
}

export interface AuthSessionDeps {
  readonly protocol: OidcProtocol;
  readonly locks: LockPort;
  readonly tokens: TokenStorePort;
  /** sessionStore in the app: lalo.reauth.v1 belongs to one tab. */
  readonly reauth: KeyValueStore;
  readonly browser: BrowserPort;
  readonly signedOutPath: string;
  /** Injected in tests; Math.random in the app. */
  readonly random?: () => number;
}

const SIGNED_OUT: AuthSnapshot = Object.freeze({ status: 'signedOut', userId: null, endReason: null });

function signedIn(userId: string): AuthSnapshot {
  return Object.freeze({ status: 'signedIn', userId, endReason: null });
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error; // never the message: it can hold data
}

export class AuthSession {
  readonly #deps: AuthSessionDeps;
  readonly #random: () => number;
  readonly #listeners = new Set<() => void>();
  readonly #teardowns: (() => void)[] = [];
  readonly #stops: (() => void)[] = [];
  #snapshot: AuthSnapshot;
  #inFlight: Promise<TokenSet | null> | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #failedRefreshes = 0;
  #completing: Promise<string> | null = null;
  #draftSource: (() => ReauthDraft | null) | null = null;
  #restoredDraft: ReauthDraft | null = null;

  constructor(deps: AuthSessionDeps) {
    this.#deps = deps;
    this.#random = deps.random ?? Math.random;
    // No network at construction: a stored token set means "signed in" until Keycloak says otherwise.
    const stored = parseTokenSet(deps.tokens.get());
    this.#snapshot = stored === null ? SIGNED_OUT : signedIn(stored.claims.sub);
  }
}
```

`#name` fields are real JavaScript private fields (allowed by `erasableSyntaxOnly`; parameter properties are
not). Fakes (`src/test/fakes/`):

```ts
// memory-storage.ts — one shared "localStorage" for several fake tabs.
export function createStorageHub() {
  const data = new Map<string, string>();
  const tabs = new Set<(value: string | null) => void>();
  return {
    raw: (): string | null => data.get(StorageKeys.authTokenSet) ?? null,
    seed: (set: TokenSet): void => {
      data.set(StorageKeys.authTokenSet, serializeTokenSet(set));
    },
    /** A TokenStorePort for one tab. Writes notify the OTHER tabs, like the storage event. */
    tab(): TokenStorePort {
      const listeners = new Set<(value: string | null) => void>();
      const receive = (value: string | null): void => {
        // Browsers deliver the event later, as a separate task; a microtask is close enough here.
        queueMicrotask(() => {
          for (const listener of listeners) listener(value);
        });
      };
      const notifyOthers = (value: string | null): void => {
        for (const other of tabs) if (other !== receive) other(value);
      };
      tabs.add(receive);
      return {
        get: () => data.get(StorageKeys.authTokenSet) ?? null,
        set: (value) => {
          data.set(StorageKeys.authTokenSet, value);
          notifyOthers(value);
        },
        remove: () => {
          data.delete(StorageKeys.authTokenSet);
          notifyOthers(null);
        },
        watch: (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
      };
    },
  };
}

// fake-locks.ts — FIFO per lock name, like navigator.locks in exclusive mode.
export class FakeLocks implements LockPort {
  readonly #tails = new Map<string, Promise<unknown>>();
  withLock<T>(name: string, task: () => Promise<T>): Promise<T> {
    const previous = this.#tails.get(name) ?? Promise.resolve();
    const run = previous.then(task);
    this.#tails.set(name, run.catch(() => undefined)); // a failed holder still releases the lock
    return run;
  }
}

// fake-oidc-protocol.ts — a Keycloak with rotation.
export class FakeOidcProtocol implements OidcProtocol {
  refreshCalls = 0;
  nextRefresh: 'ok' | 'reject' | 'unavailable' = 'ok';
  readonly signInUrls: { mode: SignInMode; returnTo: string }[] = [];
  #valid: string | null = null;
  #counter = 0;

  /** A token set as after a sign-in, with `expiresInMs` left. Makes it the only valid refresh token. */
  issue(expiresInMs = 300_000, sub = 'user-1'): TokenSet {
    this.#counter += 1;
    const n = String(this.#counter);
    const now = Date.now();
    this.#valid = `rt-${n}`;
    return {
      v: 1, accessToken: `at-${n}`, refreshToken: `rt-${n}`, idToken: `id-${n}`,
      expiresAt: now + expiresInMs, scope: 'openid profile email', sessionState: null,
      claims: { iss: 'fake', sub, aud: 'lalo-web', exp: Math.floor((now + expiresInMs) / 1_000), iat: Math.floor(now / 1_000) },
    };
  }

  async refresh(current: TokenSet): Promise<TokenSet> {
    this.refreshCalls += 1;
    await Promise.resolve(); // answer later, like the network
    if (this.nextRefresh === 'unavailable') throw new AuthUnavailableError();
    // Like Keycloak with refreshTokenMaxReuse 0: only the newest refresh token works.
    if (this.nextRefresh === 'reject' || current.refreshToken !== this.#valid) throw new RefreshRejectedError();
    return this.issue(300_000, current.claims.sub);
  }

  createSignInUrl(options: { mode: SignInMode; returnTo: string }): Promise<string> {
    this.signInUrls.push(options);
    return Promise.resolve(`https://keycloak.test/auth?mode=${options.mode}`);
  }
  completeSignIn(): Promise<{ tokenSet: TokenSet; returnTo: string }> {
    return Promise.resolve({ tokenSet: this.issue(), returnTo: '/' });
  }
  createSignOut(idTokenHint: string): Promise<SignOutRequest> {
    return Promise.resolve({ action: 'https://keycloak.test/logout', fields: { id_token_hint: idTokenHint } });
  }
  clearSignInState(): void {}
}
```

**Tests.** None yet (the fakes are tested through the next steps).

**How to check it yourself.** `npm run typecheck` passes; the fakes compile against the ports.

**Common mistakes.** A fake Keycloak that accepts any refresh token (hides double refreshes). A fake storage
that notifies the writer too (real browsers do not). Parameter properties (`constructor(private x)`): not
allowed (`erasableSyntaxOnly`).

**Review checklist.** `model/` imports no React, no `window`, no `document`; the fakes live in `src/test/`,
not in `src/mocks/` (which is for sample data).

#### Step 3.2 — `getAccessToken()` with an in-tab single flight

**Why.** Before every API request the client asks for a token. Usually the stored token is fine and no
network call is needed. When 60 s or less are left, the token is refreshed first — but ten parallel requests
must cause one refresh, not ten (C6). After a 401 the API client asks for a **forced** refresh of the token
the server rejected (Step 5.1).

**Concepts.** C2, C6.

**Files.** `src/features/auth/model/auth-session.ts`, `auth-session.test.ts`.

**Key code.**

```ts
  /**
   * A valid access token for the next request, or null when there is no session.
   * Refreshes first when 60 s or less are left. Throws AuthUnavailableError when Keycloak cannot be
   * reached and the token has already expired; the API client then reports a network error.
   */
  async getAccessToken(): Promise<string | null> {
    const current = this.#read();
    if (current === null) return null;
    if (!needsRefresh(current.expiresAt, Date.now())) return current.accessToken;
    try {
      return (await this.#replace(current.accessToken))?.accessToken ?? null;
    } catch (error) {
      // Keycloak is not reachable. A token that has not expired yet still works for this request.
      if (error instanceof AuthUnavailableError && current.expiresAt > Date.now()) return current.accessToken;
      throw error;
    }
  }

  /** The API rejected `rejectedToken` with 401: refresh once (shared) and return the new token. */
  async forceRefresh(rejectedToken: string): Promise<string | null> {
    return (await this.#replace(rejectedToken))?.accessToken ?? null;
  }

  /** The API answered 401 to a fresh token (TRD 7.2.3): the session is over. */
  onUnauthorized(): void {
    this.endSession('unauthorized');
  }

  /**
   * In-tab single flight (C6). Every caller that wants to replace a token awaits the same refresh.
   * A refresh that was already running may have started for an older token and may hand back `stale`
   * itself; then a second round starts a refresh for `stale`.
   */
  async #replace(stale: string): Promise<TokenSet | null> {
    for (let round = 0; round < 2; round += 1) {
      this.#inFlight ??= this.#refreshAcrossTabs(stale).finally(() => {
        this.#inFlight = null;
      });
      const result = await this.#inFlight;
      if (result === null || result.accessToken !== stale) return result;
    }
    throw new AuthUnavailableError();
  }
```

`#read()` and `#refreshAcrossTabs()` come in Step 3.3 and 4.1; for this step `#refreshAcrossTabs` can call
`protocol.refresh()` directly, without the lock.

**Tests** (`auth-session.test.ts`):

```ts
describe('AuthSession tokens', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-16T09:00:00Z'), toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ID-03: ten concurrent getAccessToken() calls make one refresh', async () => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    hub.seed(keycloak.issue(30_000)); // 30 s left: every caller needs a refresh first
    const session = createSession({ hub, keycloak });

    const tokens = await Promise.all(Array.from({ length: 10 }, () => session.getAccessToken()));

    expect(keycloak.refreshCalls).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(['at-2'])); // everyone got the new token
  });
});
```

(`createSession` is a small helper in the test file that builds `AuthSession` with the hub tab, `FakeLocks`,
a memory `reauth` store and a fake `BrowserPort`.) More tests: `returns the stored token without a network
call when more than 60 s are left`; `returns null when there is no token set`; `forceRefresh replaces the
rejected token even when it is not near expiry`; `keeps using a still valid token when Keycloak is not
reachable`; `throws AuthUnavailableError when the token expired and Keycloak is not reachable`.

**How to check it yourself.** `npx vitest run src/features/auth/model/auth-session.test.ts`. Then break the
single flight on purpose (remove `??=`, use `=`) and watch the first test fail with `refreshCalls` 10 — and
the fake Keycloak reject nine of them.

**Common mistakes.** Faking `queueMicrotask` or `nextTick` (promises then never settle; fake only
`setTimeout`, `clearTimeout` and `Date`). Forgetting `vi.useRealTimers()`. Resetting `#inFlight` before the
promise settles.

**Review checklist.** No `await` between reading `#inFlight` and assigning it; `finally` clears it on success
and failure.

#### Step 3.3 — The cross-tab lock, re-read inside the lock, compare-and-end

**Why.** The single flight protects one tab. Two tabs need the Web Lock (C3, C4). Inside the lock the tab
reads the token set again: if another tab refreshed while this tab waited, it uses that token and does **not**
call Keycloak. If Keycloak says `invalid_grant`, the tab ends the session only if the stored set is still the
one that failed (Q8).

**Concepts.** C3, C4, C5.

**Files.** `auth-session.ts`, `auth-session.test.ts`.

**Key code.**

```ts
  async #refreshAcrossTabs(stale: string): Promise<TokenSet | null> {
    return this.#deps.locks.withLock(REFRESH_LOCK, async () => {
      // Read again INSIDE the lock: the tab before us may have refreshed already (TRD 7.2.3).
      const stored = this.#read();
      if (stored === null) return null; // signed out meanwhile
      if (stored.accessToken !== stale && !needsRefresh(stored.expiresAt, Date.now())) {
        this.#adopt(stored);
        return stored; // another tab did the work: no Keycloak call
      }
      try {
        const next = await this.#deps.protocol.refresh(stored);
        this.#write(next); // the other tabs get a storage event
        return next;
      } catch (error) {
        if (!(error instanceof RefreshRejectedError)) throw error;
        // Compare-and-end (Q8): another tab may have rotated the set a moment ago, and this tab may
        // still have read the old copy. End the session only if the rejected set is still stored.
        const latest = this.#read();
        if (latest !== null && latest.refreshToken !== stored.refreshToken) {
          this.#adopt(latest);
          return latest;
        }
        this.endSession('refreshRejected');
        return null;
      }
    });
  }
```

**Tests.**

```ts
  it('ID-03: two sessions that share storage and the lock make one Keycloak call', async () => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    const locks = new FakeLocks();
    hub.seed(keycloak.issue(30_000));
    const tabA = createSession({ hub, keycloak, locks });
    const tabB = createSession({ hub, keycloak, locks });

    const [a, b] = await Promise.all([tabA.getAccessToken(), tabB.getAccessToken()]);

    expect(keycloak.refreshCalls).toBe(1);
    expect(a).toBe('at-2');
    expect(b).toBe('at-2'); // B waited for the lock, read again and used A's token
  });
```

Also: `ID-12: invalid_grant ends the session and clears the shared token set` (`keycloak.nextRefresh =
'reject'`; snapshot `{ status: 'ended', endReason: 'refreshRejected' }`; `hub.raw()` is null; a teardown spy
was called once); `an invalid_grant for an old copy does not end the session when another tab already
rotated the set` (seed set 1, tab B holds a stale read: call the private path through a protocol fake that
first swaps the stored set, then rejects; expect `signedIn` and the new token); `without the lock, two tabs
make two calls and the second is rejected` (a `LockPort` that runs tasks at once — documents why the lock
exists).

**How to check it yourself.** Run the tests. Replace `FakeLocks` with the "no lock" port in the first test:
`refreshCalls` becomes 2 and tab B ends the session — exactly the production bug (FR-02) that the lock
prevents.

**Common mistakes.** Deciding "refresh needed?" **before** taking the lock and not again inside it. Calling
`endSession` on any refresh error (a network error must not end a session). Keeping the error object: the
real `ErrorResponse` carries the refresh token in its `form` field (Step 4.4).

**Review checklist.** Exactly one `protocol.refresh` call site, inside `withLock`; the re-read is the first
statement in the lock.

#### Step 3.4 — The refresh plan, wake-up events, transient errors

**Why.** A tab refreshes in the background so that requests rarely wait (TRD 7.2.3). Timers in hidden tabs
come late, so wake-up events plan again (C7). When Keycloak is down for a moment, the tab tries again with
backoff instead of ending the session.

**Concepts.** C7, C15.

**Files.** `auth-session.ts`, `auth-session.test.ts`.

**Key code.**

```ts
  /** Watch other tabs and wake-up events, and plan the first refresh. Call once at boot. */
  start(): void {
    this.#stops.push(this.#deps.tokens.watch((raw) => {
      this.#onStored(raw);
    }));
    this.#stops.push(this.#deps.browser.onWake(() => {
      this.#onStored(this.#deps.tokens.get()); // a sleeping tab may have missed storage events
      this.#checkNow();
    }));
    this.#checkNow();
  }

  /** At boot and on wake-up: refresh now when the token is due (≤ 60 s left or expired), else plan. */
  #checkNow(): void {
    const current = this.#read();
    if (current !== null && needsRefresh(current.expiresAt, Date.now())) void this.#onTimer();
    else this.#plan();
  }

  stop(): void {
    for (const stop of this.#stops.splice(0)) stop();
    clearTimeout(this.#timer);
  }

  #plan(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    const current = this.#read();
    if (current === null || this.#snapshot.status !== 'signedIn') return;
    const delay = refreshDelayMs(current.expiresAt, Date.now(), this.#random);
    this.#timer = setTimeout(() => {
      void this.#onTimer();
    }, delay);
  }

  async #onTimer(): Promise<void> {
    this.#timer = undefined;
    const current = this.#read();
    if (current === null || !this.#deps.browser.isOnline()) return; // `online` plans again
    try {
      await this.#replace(current.accessToken);
      this.#failedRefreshes = 0;
      this.#plan();
    } catch (error) {
      console.warn('Token refresh failed; trying again', errorName(error));
      // Jittered backoff 1 s … 30 s (shared/lib/backoff). The session stays; requests still work
      // while the old token is valid (Step 3.2).
      const delay = backoffDelay(this.#failedRefreshes, { baseMs: 1_000, capMs: 30_000, minMs: 1_000, random: this.#random });
      this.#failedRefreshes += 1;
      this.#timer = setTimeout(() => {
        void this.#onTimer();
      }, delay);
    }
  }
```

**Tests.**

```ts
  it.each([
    [0, 240_000],
    [0.9999, 230_001],
  ])('ID-03: plans the refresh 60 to 70 seconds before expiry (random %f)', async (random, firesAfter) => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    hub.seed(keycloak.issue(300_000));
    const session = createSession({ hub, keycloak, random: () => random });
    session.start();

    await vi.advanceTimersByTimeAsync(firesAfter - 1);
    expect(keycloak.refreshCalls).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(keycloak.refreshCalls).toBe(1);
    session.stop();
  });
```

Also: `plans the next refresh from the new token`; `retries with backoff when Keycloak is not reachable and
keeps the session`; `does not refresh while offline and refreshes when the online event comes`; `start() refreshes a
due token at once` (seed a token with 20 s left); `a wake-up event refreshes a due token at once` (seed
45 s left with the fake browser offline, call `start()`, go online and fire the fake wake listener).

**How to check it yourself.** After PR 06, open the app signed in, DevTools → Network, filter `token`. Wait
about 4 minutes: one POST `…/openid-connect/token` with `grant_type=refresh_token` (Payload tab). Then
DevTools → Application → Local storage → `lalo.auth.v1`: `expiresAt` moved forward.

**Common mistakes.** `vi.advanceTimersByTime` without `Async` (the refresh promise never resolves inside the
test). A `setInterval` instead of one `setTimeout` per plan (drifts and survives sign-out). Not clearing the
old timer when a storage event brings a new token (two timers, two refreshes).

**Review checklist.** Every `setTimeout` has a matching `clearTimeout` path (`#plan`, `stop`, `#end`,
`signOut`); `console.warn` logs only an error name.

### PR 04 — `AuthSession` part 2 and the browser adapters (`f1/pr04`)

#### Step 4.1 — Snapshot for React, storage sync between tabs, user switch

**Why.** React must re-render when the session starts, ends or changes user, but not on every refresh
(C8). Other tabs report their changes through the `storage` event (C5). If a **different** person signs in
in another tab, this tab must drop all cached data of the first person (Q7).

**Concepts.** C5, C8.

**Files.** `auth-session.ts`, `auth-session.test.ts`.

**Key code.**

```ts
  // useSyncExternalStore (C8). Arrow-function fields: the same function objects for the whole life
  // of the session, so React subscribes once.
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  readonly getSnapshot = (): AuthSnapshot => this.#snapshot;

  #setSnapshot(next: AuthSnapshot): void {
    this.#snapshot = next;
    for (const listener of this.#listeners) listener();
  }

  /** Read lalo.auth.v1 now. Also notices a removal that this tab missed (it slept). */
  #read(): TokenSet | null {
    const set = parseTokenSet(this.#deps.tokens.get());
    if (set === null && this.#snapshot.status === 'signedIn') this.#end('otherTab', false);
    return set;
  }

  #write(next: TokenSet): void {
    this.#deps.tokens.set(serializeTokenSet(next)); // other tabs: storage event
    this.#adopt(next);
  }

  /** Take over a token set from this tab or from another tab. */
  #adopt(set: TokenSet): void {
    const userId = set.claims.sub;
    const before = this.#snapshot;
    // Another person signed in in another tab (Q7): no data of the first person may stay in memory.
    if (before.status === 'signedIn' && before.userId !== userId) this.#runTeardowns();
    if (before.status !== 'signedIn' || before.userId !== userId) this.#setSnapshot(signedIn(userId));
    this.#plan();
  }

  /** The storage event from another tab. */
  #onStored(raw: string | null): void {
    const set = parseTokenSet(raw);
    if (set !== null) this.#adopt(set);
    else if (this.#snapshot.status === 'signedIn') this.#end('otherTab', false);
  }
```

**Tests.** `getSnapshot returns the same object after a refresh` (identity check with `toBe`);
`notifies subscribers when the status changes, not on a refresh`; `ID-04: a storage event that removes the
token set ends the session in the other tab`:

```ts
  it('ID-04: a storage event that removes the token set ends the session in the other tab', async () => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    hub.seed(keycloak.issue());
    const tabA = createSession({ hub, keycloak });
    const tabB = createSession({ hub, keycloak });
    tabA.start();
    tabB.start();

    await tabA.signOut();
    await Promise.resolve(); // let the fake storage event arrive

    expect(tabB.getSnapshot()).toEqual({ status: 'ended', userId: null, endReason: 'otherTab' });
  });
```

Also: `a token set written by another tab signs this tab in`; `a token set of another user runs the
teardown hooks before switching` (Q7).

**How to check it yourself.** Run the tests. In the browser after PR 06: two tabs, both signed in; in tab A's
DevTools console run `localStorage.removeItem('lalo.auth.v1')`. Tab B shows "Your session ended. Sign in
again." at once; tab A notices on its next token use or when you switch back to it (wake-up re-read).

**Common mistakes.** Returning a new snapshot object from `getSnapshot()` on every call (React warns "The
result of getSnapshot should be cached" and loops). Putting `expiresAt` into the snapshot (re-render every 4
minutes for nothing).

**Review checklist.** `#setSnapshot` is the only place that changes `#snapshot`; snapshots are frozen.

#### Step 4.2 — Session end and teardown hooks

**Why.** TRD 7.2.5 lists the steps and their order. The query cache belongs to the app layer, so
`AuthSession` cannot clear it itself; the app registers a teardown hook (Step 6.2). F5 registers "stop the
RealtimeClient" before it.

**Concepts.** C12.

**Files.** `auth-session.ts`, `auth-session.test.ts`.

**Key code.**

```ts
  /** End the session (TRD 7.2.5). The RealtimeClient calls it on close code 4001 (F5). */
  endSession(reason: SessionEndReason): void {
    this.#end(reason, true);
  }

  /** Cleanup for session end, sign-out and user switch. Runs in registration order. */
  onTeardown(hook: () => void): () => void {
    this.#teardowns.push(hook);
    return () => {
      const index = this.#teardowns.indexOf(hook);
      if (index !== -1) this.#teardowns.splice(index, 1);
    };
  }

  /** F4/F7: the composer registers a function that returns the unsent text of the open conversation. */
  setDraftSource(source: (() => ReauthDraft | null) | null): void {
    this.#draftSource = source;
  }

  /** After a sign-in: the draft saved at the session end, once (F4/F7 read it). */
  takeRestoredDraft(): ReauthDraft | null {
    const draft = this.#restoredDraft;
    this.#restoredDraft = null;
    return draft;
  }

  #end(reason: SessionEndReason, clearStorage: boolean): void {
    const before = this.#snapshot;
    if (before.status !== 'signedIn' || before.userId === null) return; // only once
    const draft = this.#draftSource?.() ?? null; // 1. before anything is cleared
    clearTimeout(this.#timer);
    this.#runTeardowns(); // 2. real-time (F5), then the query cache
    if (clearStorage) this.#deps.tokens.remove(); // 3. every other tab follows
    saveReauth(this.#deps.reauth, {
      now: Date.now(),
      userId: before.userId,
      returnTo: this.#deps.browser.currentPath(),
      draft,
    }); // 4. this tab only, 10 minutes
    this.#setSnapshot(Object.freeze({ status: 'ended', userId: null, endReason: reason })); // 5. message
  }

  #runTeardowns(): void {
    for (const hook of this.#teardowns) {
      try {
        hook();
      } catch (error) {
        console.warn('Session cleanup failed', errorName(error));
      }
    }
  }
```

**Tests.** `runs teardown hooks in order, once, before the snapshot changes`; `saves the re-sign-in record
with the current path and the draft`; `a tab that reacts to the storage event does not remove the key
again`; `endSession on a signed-out session does nothing`.

**How to check it yourself.** Run the tests. After PR 07, in the browser: sign in, open TanStack Query
Devtools (flower icon, bottom left): `['me']` is there. Run `localStorage.removeItem('lalo.auth.v1')` in
**another** tab's console: in this tab the Devtools list becomes empty and the session-ended screen shows.

**Common mistakes.** Clearing the cache **after** showing the screen (a re-render could read old data).
Throwing from a hook and skipping the rest (each hook is wrapped).

**Review checklist.** The five steps are in TRD order; the draft is read before teardown.

#### Step 4.3 — Sign-in, sign-up, callback, sign-out

**Why.** These connect the start page, the `/callback` route and the Sign out button to the protocol. The
callback must run once even if React renders twice (StrictMode) or the loader runs again.

**Concepts.** C1, C17.

**Files.** `auth-session.ts`, `auth-session.test.ts`.

**Key code.**

```ts
  signIn(returnTo = '/'): Promise<void> {
    return this.#redirect('signIn', returnTo);
  }

  /** Keycloak opens its registration page (prompt=create, Keycloak 26.1+, PRD ID-01). */
  signUp(returnTo = '/'): Promise<void> {
    return this.#redirect('signUp', returnTo);
  }

  async #redirect(mode: SignInMode, returnTo: string): Promise<void> {
    const url = await this.#deps.protocol.createSignInUrl({ mode, returnTo: safeReturnTo(returnTo) });
    this.#deps.browser.navigate(url);
  }

  /** The /callback loader calls this. Runs once per page load; resolves to the path to open next. */
  completeSignIn(callbackUrl: string): Promise<string> {
    this.#completing ??= this.#complete(callbackUrl);
    return this.#completing;
  }

  async #complete(callbackUrl: string): Promise<string> {
    const { tokenSet, returnTo } = await this.#deps.protocol.completeSignIn(callbackUrl);
    this.#write(tokenSet); // other tabs sign in too (storage event)
    const restored = takeReauth(this.#deps.reauth, Date.now(), tokenSet.claims.sub);
    this.#restoredDraft = restored?.draft ?? null;
    return safeReturnTo(restored?.returnTo ?? returnTo);
  }

  /** Sign out on this device (ID-04). Other tabs follow through the storage event. */
  async signOut(): Promise<void> {
    const current = parseTokenSet(this.#deps.tokens.get());
    clearTimeout(this.#timer);
    this.#runTeardowns();
    this.#deps.tokens.remove();
    this.#deps.protocol.clearSignInState(); // oidc.* (TRD 10.7)
    clearReauth(this.#deps.reauth);
    this.#setSnapshot(SIGNED_OUT);
    if (current === null) {
      this.#deps.browser.navigate(this.#deps.signedOutPath);
      return;
    }
    try {
      // Q3: a form POST to Keycloak's end-session endpoint; Keycloak then redirects to /signed-out.
      this.#deps.browser.submitSignOut(await this.#deps.protocol.createSignOut(current.idToken));
    } catch {
      // Keycloak not reachable: this browser forgot the tokens; the Keycloak session expires by itself.
      this.#deps.browser.navigate(this.#deps.signedOutPath);
    }
  }
```

**Tests.** `signIn passes a safe return path` (`'//evil.example'` → `'/'`); `signUp uses mode signUp`;
`completeSignIn stores the token set and restores the path of the same user`; `completeSignIn runs the
exchange once when called twice`; `signOut removes the token set, the oidc state and the re-sign-in record,
then submits the sign-out form with the ID token`.

**How to check it yourself.** Run the tests. After PR 06 in the browser: click Sign out, and in DevTools →
Network see a `POST …/openid-connect/logout` (Payload: `id_token_hint`, `client_id`,
`post_logout_redirect_uri`) followed by `GET /signed-out`. The address bar never shows the ID token.

**Common mistakes.** Navigating before the storage is cleared (the unload can stop the code). Letting
`completeSignIn` run twice (Keycloak rejects the second code exchange; the state is already deleted).

**Review checklist.** Sign-out works offline (falls back to `/signed-out`); every path that leaves the app
went through `safeReturnTo`.

#### Step 4.4 — Browser adapters: `OidcClient`, Web Locks, browser port, factory

**Why.** These are the only places that touch `oidc-client-ts`, `navigator.locks`, `window` and `document`.
They are thin on purpose; the mocked e2e tests cover them against a fake Keycloak.

**Concepts.** C1, C4, C7, C16.

**Files.** `src/features/auth/transport/oidc-protocol.ts`, `oidc-state-store.ts`, `web-locks.ts`,
`browser-port.ts`, `create-auth-session.ts`, `src/features/auth/index.ts`.

**Key code.** `oidc-protocol.ts`:

```ts
import { ErrorResponse, OidcClient, RefreshState, type SigninResponse } from 'oidc-client-ts';
import type { RuntimeConfig } from '@/shared/config';
import type { PrefixedStore } from '@/shared/lib/storage';
import { AuthUnavailableError, RefreshRejectedError, type OidcProtocol } from '../model/ports';
import type { TokenSet } from '../model/token-set';
import { toStateStore } from './oidc-state-store';

/** OAuth errors after which a retry cannot help: the session is over. */
const FINAL_ERRORS = new Set(['invalid_grant', 'invalid_client', 'unauthorized_client', 'unsupported_grant_type', 'invalid_scope']);

export function createOidcProtocol(oidc: RuntimeConfig['oidc'], appOrigin: string, state: PrefixedStore): OidcProtocol {
  const postLogoutRedirectUri = new URL(oidc.postLogoutRedirectPath, appOrigin).href;
  // OidcClient: protocol only. No user store, no timers, no session iframe (Q2).
  const client = new OidcClient({
    authority: oidc.authority,
    client_id: oidc.clientId,
    redirect_uri: new URL(oidc.redirectPath, appOrigin).href,
    post_logout_redirect_uri: postLogoutRedirectUri,
    scope: oidc.scope,
    response_type: 'code',
    response_mode: 'fragment', // Q4: code and state never reach a server or its logs
    loadUserInfo: false, // the profile comes from GET /v1/me
    requestTimeoutInSeconds: 10, // a stuck token request must not hold the cross-tab lock for long
    stateStore: toStateStore(state),
  });

  return {
    async createSignInUrl({ mode, returnTo }) {
      const request = await client.createSigninRequest({
        state: { returnTo }, // kept in the oidc.* entry, never in the URL
        ui_locales: document.documentElement.lang, // Q13: Keycloak pages in the UI language when it has it
        ...(mode === 'signUp' ? { prompt: 'create' } : {}),
      });
      return request.url;
    },
    async completeSignIn(callbackUrl) {
      const response = await client.processSigninResponse(callbackUrl); // checks state, exchanges code
      return { tokenSet: toTokenSet(response, null), returnTo: returnToOf(response.userState) };
    },
    async refresh(current) {
      let response: SigninResponse;
      try {
        response = await client.useRefreshToken({
          state: new RefreshState({
            refresh_token: current.refreshToken,
            id_token: current.idToken,
            session_state: current.sessionState,
            scope: current.scope,
            profile: current.claims,
          }),
        });
      } catch (error) {
        // Never keep, wrap or log `error`: ErrorResponse.form holds the refresh token we sent.
        if (error instanceof ErrorResponse && FINAL_ERRORS.has(error.error ?? '')) throw new RefreshRejectedError();
        throw new AuthUnavailableError();
      }
      return toTokenSet(response, current);
    },
    async createSignOut(idTokenHint) {
      const action = await client.metadataService.getEndSessionEndpoint();
      if (action === undefined) throw new AuthUnavailableError();
      return {
        action,
        fields: { id_token_hint: idTokenHint, client_id: oidc.clientId, post_logout_redirect_uri: postLogoutRedirectUri },
      };
    },
    clearSignInState() {
      for (const name of state.names()) state.remove(name);
    },
  };
}

function toTokenSet(response: SigninResponse, previous: TokenSet | null): TokenSet {
  const idToken = response.id_token ?? previous?.idToken; // Keycloak sends a new one; keep the old if not
  if (!response.access_token || response.refresh_token === undefined || idToken === undefined || response.expires_at === undefined) {
    throw new AuthUnavailableError(); // Keycloak always sends these; anything else is a broken answer
  }
  const { iss, sub, aud, exp, iat } = response.profile;
  return {
    v: 1,
    accessToken: response.access_token,
    refreshToken: response.refresh_token,
    idToken,
    expiresAt: response.expires_at * 1_000, // the library: arrival time + expires_in, in seconds
    scope: response.scope ?? previous?.scope ?? '',
    sessionState: response.session_state ?? previous?.sessionState ?? null,
    claims: { iss, sub, aud, exp, iat },
  };
}

function returnToOf(userState: unknown): string {
  if (typeof userState === 'object' && userState !== null && 'returnTo' in userState && typeof userState.returnTo === 'string') {
    return userState.returnTo;
  }
  return '/';
}
```

`oidc-state-store.ts`, `web-locks.ts`, `browser-port.ts`, `create-auth-session.ts`:

```ts
// oidc-state-store.ts — the library's StateStore interface over our prefix store.
export function toStateStore(store: PrefixedStore): StateStore {
  return {
    set: (key, value) => {
      store.set(key, value);
      return Promise.resolve();
    },
    get: (key) => Promise.resolve(store.get(key)),
    remove: (key) => {
      const value = store.get(key);
      store.remove(key);
      return Promise.resolve(value);
    },
    getAllKeys: () => Promise.resolve(store.names()), // clearStaleState() removes entries older than 15 min
  };
}

// web-locks.ts
const LOCK_WAIT_MS = 30_000; // never wait for ever behind a stuck tab

export function createWebLocks(): LockPort {
  if (!('locks' in navigator)) {
    // Only very old browsers or an insecure origin (not https, not localhost) lack the API.
    console.warn('Web Locks API is missing; token refresh is coordinated in this tab only.');
    return new InTabLock(); // the same FIFO queue as the test fake, for one tab
  }
  return {
    async withLock(name, task) {
      try {
        return await navigator.locks.request(name, { mode: 'exclusive', signal: AbortSignal.timeout(LOCK_WAIT_MS) }, () => task());
      } catch (error) {
        // The signal only limits the WAIT; once granted, the lock is held until `task` settles.
        if (error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
          throw new AuthUnavailableError();
        }
        throw error;
      }
    },
  };
}

// browser-port.ts
export function createBrowserPort(): BrowserPort {
  return {
    currentPath: () => `${window.location.pathname}${window.location.search}`,
    navigate: (url) => {
      window.location.assign(url);
    },
    submitSignOut: (request) => {
      // A POST keeps the ID token out of the URL, the history and Keycloak's access log (Q3).
      // CSP form-action allows the identity provider (config/security-headers.ts).
      const form = document.createElement('form');
      form.method = 'post';
      form.action = request.action;
      for (const [name, value] of Object.entries(request.fields)) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        form.append(input);
      }
      document.body.append(form);
      form.submit();
    },
    onWake: (listener) => {
      const onVisible = (): void => {
        if (document.visibilityState === 'visible') listener();
      };
      document.addEventListener('visibilitychange', onVisible);
      window.addEventListener('online', listener);
      return () => {
        document.removeEventListener('visibilitychange', onVisible);
        window.removeEventListener('online', listener);
      };
    },
    isOnline: () => navigator.onLine,
  };
}

// create-auth-session.ts — the real wiring, used by main.tsx.
export function createBrowserAuthSession(config: RuntimeConfig): AuthSession {
  return new AuthSession({
    protocol: createOidcProtocol(config.oidc, window.location.origin, oidcStateStore),
    locks: createWebLocks(),
    tokens: {
      get: () => localStore.get(StorageKeys.authTokenSet),
      set: (value) => {
        localStore.set(StorageKeys.authTokenSet, value);
      },
      remove: () => {
        localStore.remove(StorageKeys.authTokenSet);
      },
      watch: (listener) => localStore.watch(StorageKeys.authTokenSet, listener),
    },
    reauth: sessionStore,
    browser: createBrowserPort(),
    signedOutPath: config.oidc.postLogoutRedirectPath,
  });
}
```

`features/auth/index.ts` exports: `AuthSession` (type), `AuthSnapshot`, `SessionEndReason`,
`createBrowserAuthSession`, the UI components (from PR 06) and the hooks. Not the transport functions.

**Tests.** The adapters are covered by the mocked e2e tests (PR 06–08), which run the real `OidcClient`
against the fake Keycloak. Unit: `toStateStore round-trips through the prefix store`; `createWebLocks turns a
lock timeout into AuthUnavailableError` (a fake `navigator.locks` with `vi.stubGlobal`).

**How to check it yourself.** After PR 06: DevTools console on the app, `await navigator.locks.query()` while
a refresh runs (or set a breakpoint in `refresh`) shows `held: [{ name: 'lalo:auth:refresh', … }]` and the
other tab in `pending`. Network → the token POST → Response headers show `access-control-allow-origin:
http://127.0.0.1:3000` (BC-01).

**Common mistakes.** Calling `Log.setLogger(console)` while debugging and committing it (token responses in
the console). Building `UserManager` "just to try" (timers come back, Q2). Logging `ErrorResponse` (its
`form` has the refresh token). Forgetting `response_mode` in the fake Keycloak (Step 6.5): the code then comes
back in the query and the guard still works, but the privacy test fails.

**Review checklist.** No `console.log`; no import of `oidc-client-ts` outside `transport/`; the factory is
the only place that knows the real storage keys.

### PR 05 — API client: bearer token, one forced refresh, one retry (`f1/pr05`)

#### Step 5.1 — The auth middleware

**Why.** TRD 7.3: every API request carries the bearer token, except the public invitation preview. A 401
means the token was rejected (expired on a sleeping laptop, an email change that needs a newer token, a
disabled account). The client refreshes **once** and retries **once**; a second 401 ends the session.

**Concepts.** C6, C11.

**Files.** `src/shared/api/client.ts`, `src/shared/api/client.test.ts`.

**Key code.**

```ts
export interface AccessTokenSource {
  /** A valid access token (refreshed first if needed), or null when signed out. */
  getAccessToken(): Promise<string | null>;
  /** The API rejected `rejectedToken` with 401. Refresh once (shared) and return the new token, or null. */
  forceRefresh(rejectedToken: string): Promise<string | null>;
  /** A retried request got 401 again: the session is over (TRD 7.2.5). */
  onUnauthorized(): void;
}

/** Routes that never get a bearer token. Key: "METHOD schemaPath" (contract: `security: []`). */
const PUBLIC_ROUTES = new Set(['GET /v1/invitations/{token}']);

function bearerAuth(tokens: AccessTokenSource): Middleware {
  // A copy of every request that carried a token, taken BEFORE the body is sent: a body can be read
  // only once, and a retry must send the same body and headers (same Idempotency-Key).
  const copies = new Map<string, { readonly request: Request; readonly token: string }>();
  return {
    async onRequest({ request, schemaPath, id }) {
      if (PUBLIC_ROUTES.has(`${request.method} ${schemaPath}`)) return request;
      // May throw AuthUnavailableError; unwrap() turns it into a network ApiError (status 0).
      const token = await tokens.getAccessToken();
      if (token === null) return request; // signed out: the server answers 401, no retry
      request.headers.set('Authorization', `Bearer ${token}`);
      copies.set(id, { request: request.clone(), token });
      return request;
    },
    async onResponse({ response, id, options }) {
      const copy = copies.get(id);
      copies.delete(id);
      if (copy === undefined || response.status !== 401) return response;
      const fresh = await tokens.forceRefresh(copy.token); // 10 parallel 401s share one refresh
      if (fresh === null) return response; // the session ended meanwhile
      copy.request.headers.set('Authorization', `Bearer ${fresh}`);
      const retried = await options.fetch(copy.request); // our fetch wrapper: timeout again
      if (retried.status === 401) tokens.onUnauthorized();
      return retried;
    },
    onError({ id }) {
      copies.delete(id);
    },
  };
}
```

**Tests** (`client.test.ts`, a fake `AccessTokenSource` with counters, a fake `fetch`):

- `ID-09: sends the bearer token` (exists; adapt to the new interface).
- `ORG-06: never sends a token to the public invitation preview` (exists).
- `ID-03: a 401 refreshes once and retries once with the new token` — first response 401 for `t1`, 200 for
  `t2`; `forceRefresh` called with `'t1'`; two fetch calls; the result is the 200 data.
- `the retry sends the same body and Idempotency-Key` — a `POST /v1/orgs` with a body and header.
- `ID-12: a second 401 ends the session and returns the 401` — `onUnauthorized` called once; `unwrap` throws
  `ApiError` 401.
- `a 401 for a request without a token is not retried`; `a 403 is not retried`.
- `an unreachable Keycloak becomes a network ApiError` — `getAccessToken` throws; `unwrap` gives status 0.

**How to check it yourself.** `npx vitest run src/shared/api/client.test.ts`. After PR 07, in the browser:
sign in, then in DevTools → Application → Local storage edit `lalo.auth.v1` and change one character of
`accessToken`. Reload: Network shows `GET /v1/me` 401, `POST …/token` (refresh), `GET /v1/me` 200 — and the
app works.

**Common mistakes.** Cloning **after** `fetch` (the body is gone: "body used already"). Retrying inside
`onError` (network errors are the query layer's job). Retrying every 401 again and again (exactly once).
Putting the token or URL into an error message.

**Review checklist.** The map entry is removed in every path; public routes skip both token and retry; no
new `fetch` call site outside `shared/api`.

#### Step 5.2 — `unwrapModel()` and the API client context

**Why.** Components and query functions need the one API client instance (created in `main.tsx`, Step 6.2),
and the `GET /v1/me` result should have the strict `Me` type from `models.ts` without a cast in every
caller.

**Concepts.** C12.

**Files.** `src/shared/api/client.ts`, `src/shared/api/ApiClientContext.tsx` (new), `src/shared/api/index.ts`.

**Key code.**

```ts
/**
 * unwrap() for the strict models in models.ts (TRD 7.3). The generated types mark every field optional
 * until FQ-03 is fixed; the backend always sends them (backend TRD 9.2), and FE-ADR-015 trusts REST
 * responses. This is the one documented place for that assumption.
 */
export async function unwrapModel<M>(call: Promise<FetchResult<Partial<M>>>): Promise<M> {
  return (await unwrap(call)) as M;
}
```

```tsx
// ApiClientContext.tsx — same pattern as RuntimeConfigContext.
const ApiClientContext = createContext<LaloApiClient | null>(null);

export function ApiClientProvider({ client, children }: { client: LaloApiClient; children: ReactNode }) {
  return <ApiClientContext value={client}>{children}</ApiClientContext>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useApiClient(): LaloApiClient {
  const client = use(ApiClientContext);
  if (client === null) throw new Error('useApiClient() needs <ApiClientProvider>.');
  return client;
}
```

**Tests.** `unwrapModel returns the data typed as the model` (with `expectTypeOf(me).toEqualTypeOf<Me>()`).

**How to check it yourself.** `npm run typecheck`. In an editor, hover `me` in `meQuery` (Step 7.1): the type
is `Me` and `me.displayName` is `string`, not `string | undefined`.

**Common mistakes.** Using `as Me` in feature code instead of `unwrapModel` (the rule against casts).

**Review checklist.** The cast exists once, in `shared/api`, with its comment.

### PR 06 — Boot, routes and screens (`f1/pr06`)

#### Step 6.1 — Capture the OIDC callback at boot

**Why.** Keycloak returns to `/callback#code=…&state=…` (Q4; the guard also accepts `?code=…`, in case a
provider ignores `response_mode`). The code and the state must leave the address bar before anything else
runs, like the invitation token (TRD 10.5): no history entry, no `Referer`, no chance for other code to read
or log them.

**Concepts.** C1, C9.

**Files.** `src/app/boot/capture-oidc-callback.ts`, `capture-oidc-callback.test.ts`,
`src/app/boot/oidc-callback-guard.ts`.

**Key code.**

```ts
// capture-oidc-callback.ts — imports only the constant module, not the config index (which pulls React)
import { OIDC_CALLBACK_PATH } from '@/shared/config/oidc-paths';

export type OidcCallbackCapture = { readonly kind: 'none' } | { readonly kind: 'captured'; readonly url: string };

export interface CallbackEnvironment {
  readonly location: Pick<Location, 'origin' | 'pathname' | 'search' | 'hash'>;
  readonly history: Pick<History, 'replaceState' | 'state'>;
}

export function captureOidcCallback({ location, history }: CallbackEnvironment): OidcCallbackCapture {
  if (location.pathname !== OIDC_CALLBACK_PATH) return { kind: 'none' };
  if (location.search === '' && location.hash === '') return { kind: 'none' };
  // Keep the full URL in memory only; oidc-client-ts reads code and state from it.
  const url = `${location.origin}${location.pathname}${location.search}${location.hash}`;
  // Remove code and state from the address bar and from history at once.
  history.replaceState(history.state, '', OIDC_CALLBACK_PATH);
  return { kind: 'captured', url };
}

// oidc-callback-guard.ts — side-effect module, imported SECOND in main.tsx. Keep its imports minimal.
export const initialOidcCallback = captureOidcCallback({ location: window.location, history: window.history });
```

`main.tsx`:

```ts
// SECURITY: these two imports MUST stay first, in this order. They remove secrets from the URL
// before any other code runs (TRD 10.5 and 7.2.4).
import '@/app/boot/invite-fragment-guard';
import '@/app/boot/oidc-callback-guard';
```

**Tests.** `captures a fragment callback and removes it from the URL`; `captures a query callback`; `does
nothing on other paths`; `does nothing on /callback without parameters`.

**How to check it yourself.** `npm run build && npm run preview`, open
`http://127.0.0.1:4173/callback#code=abc&state=xyz`: the address bar shows `/callback` at once, and Back does
not show the code (the page then says "Sign-in did not finish", because no sign-in was started).

**Common mistakes.** Importing `@/features/auth` in the guard (pulls in React components before the URL is
clean; keep it tiny). Reading `location.hash` after the router started (React Router may already have
copied the URL).

**Review checklist.** Same shape as `capture-invite-fragment.ts`; `replaceState` comes before any other work.

#### Step 6.2 — Boot wiring and providers

**Why.** One `AuthSession` and one API client for the whole tab, created outside React (StrictMode renders
components twice; a session created inside a component would exist twice).

**Concepts.** C8, C12.

**Files.** `src/main.tsx`, `src/app/providers/AppProviders.tsx` (new props `auth` and `api`; wraps the
children in `AuthSessionProvider` and `ApiClientProvider` inside `RuntimeConfigProvider`),
`src/features/auth/ui/AuthSessionContext.tsx`.

**Key code.** `main.tsx` after `loadRuntimeConfig()`:

```tsx
  const queryClient = createQueryClient();
  const auth = createBrowserAuthSession(config);
  // TRD 7.2.5 step 2. F5 registers "stop the RealtimeClient" BEFORE this line.
  auth.onTeardown(() => {
    void queryClient.cancelQueries();
    queryClient.clear();
  });
  auth.start(); // storage watch, wake events; refreshes at once if the stored token is due
  const api = createApiClient({ baseUrl: config.apiBaseUrl, tokens: auth });
  const router = createAppRouter(config, { auth, callback: initialOidcCallback });

  root.render(
    <StrictMode>
      <RootErrorBoundary>
        <AppProviders config={config} queryClient={queryClient} auth={auth} api={api}>
          <RouterProvider router={router} />
        </AppProviders>
      </RootErrorBoundary>
    </StrictMode>,
  );
```

`AuthSessionContext.tsx`:

```tsx
const AuthSessionContext = createContext<AuthSession | null>(null);

export function AuthSessionProvider({ session, children }: { session: AuthSession; children: ReactNode }) {
  return <AuthSessionContext value={session}>{children}</AuthSessionContext>;
}

export function useAuthSession(): AuthSession {
  const session = use(AuthSessionContext);
  if (session === null) throw new Error('useAuthSession() needs <AuthSessionProvider>.');
  return session;
}

/** Re-renders when the session starts, ends or changes user — not on a refresh (C8). */
export function useAuthSnapshot(): AuthSnapshot {
  const session = useAuthSession();
  return useSyncExternalStore(session.subscribe, session.getSnapshot);
}
```

**Tests.** `useAuthSnapshot re-renders on a status change` (render a component that prints the status with
a session built on fakes; trigger `endSession` inside `act`; the text changes).

**How to check it yourself.** React DevTools → Components → `AuthSessionProvider`: one instance. The Profiler
("Highlight updates") shows no re-render of the app when a refresh happens after about 4 minutes.

**Common mistakes.** Creating the session in a `useEffect` or `useMemo` (two sessions in dev). Passing
`() => session.getSnapshot()` (a new function each render → re-subscribe; pass the field itself).

**Review checklist.** `main.tsx` keeps the boot order of TRD 4.3; the guard imports are first.

#### Step 6.3 — Routes: `/callback` with a loader, `/signed-out`, route handles

**Why.** The code exchange must run once per page load, outside React rendering: a loader is that place
(C9). Route handles mark which routes are public, so the layout can gate the rest.

**Concepts.** C9, C10.

**Files.** `src/app/router.tsx`, `src/app/routes/callback-loader.ts`, `src/app/routes/CallbackPage.tsx`,
`src/app/routes/route-access.ts`.

**Key code.**

```ts
// route-access.ts
export type RouteAccess = 'signedIn' | 'public' | 'callback';
export interface RouteHandle {
  readonly access: RouteAccess;
}
export const publicRoute: RouteHandle = { access: 'public' };

/** The access rule of the deepest matched route; routes without a handle need a session. */
export function accessOf(handles: readonly unknown[]): RouteAccess {
  const handle = handles.at(-1);
  if (typeof handle === 'object' && handle !== null && 'access' in handle) {
    if (handle.access === 'public' || handle.access === 'callback') return handle.access;
  }
  return 'signedIn';
}

// callback-loader.ts
export interface CallbackFailure {
  readonly failed: 'missing' | 'rejected';
}

export function callbackLoader(deps: { auth: AuthSession; callback: OidcCallbackCapture }): LoaderFunction {
  let pending: Promise<string | null> | null = null;
  return async () => {
    const signedIn = (): boolean => deps.auth.getSnapshot().status === 'signedIn';
    if (deps.callback.kind !== 'captured') {
      // Opened by hand, by Back or by a reload: nothing to finish.
      return signedIn() ? replace('/') : ({ failed: 'missing' } satisfies CallbackFailure);
    }
    // Once per page load, even if the loader runs again.
    pending ??= deps.auth.completeSignIn(deps.callback.url).catch((error: unknown) => {
      console.warn('Sign-in did not finish', error instanceof Error ? error.name : typeof error);
      return null;
    });
    const returnTo = await pending;
    if (returnTo !== null) return replace(returnTo); // replace: /callback leaves no history entry
    // "No matching state" after Back into Keycloak while still signed in: just go home.
    return signedIn() ? replace('/') : ({ failed: 'rejected' } satisfies CallbackFailure);
  };
}

// router.tsx (children of the root route)
{ index: true, element: <HomePage /> },
{
  path: 'callback',
  handle: { access: 'callback' } satisfies RouteHandle,
  loader: callbackLoader(deps),
  HydrateFallback: CallbackPendingPage, // "Signing you in…" while the first load runs the loader
  element: <CallbackPage />,
},
{ path: 'signed-out', handle: publicRoute, element: <SignedOutPage /> },
{ path: 'invite', handle: publicRoute, element: <InvitePage /> },
...devRoutes, // each with handle: publicRoute
{ path: '*', handle: publicRoute, element: <NotFoundPage /> },
```

`CallbackPage` reads `useLoaderData()` as `unknown`, checks it with a small type guard, and shows
`auth.callback.failedTitle`, `auth.callback.failedBody` and a "Sign in" button.

**Tests.** `accessOf` unit tests; a component test with `createMemoryRouter` and a fake session:
`the callback loader replaces /callback with the return path`; `a second loader run does not exchange the
code again`; `without a captured callback and signed out, the page says sign-in did not finish`.

**How to check it yourself.** After Step 6.5, in the browser with the local stack: sign in, and in DevTools →
Network see `GET …/auth?…` (document), `GET /callback` (document, **no** code in its URL with fragment mode),
`POST …/token`, then the app at `/`. Press Back: you do not land on `/callback?code=…`.

**Common mistakes.** Doing the exchange in a `useEffect` (runs twice in dev StrictMode → second exchange
fails with `invalid_grant` "Code not valid"). Returning `redirect()` instead of `replace()` (leaves `/callback`
in history). Forgetting `HydrateFallback` (React Router warns and shows nothing).

**Review checklist.** The loader never throws for expected failures (it returns a value); unexpected errors
reach `RouteErrorPage`.

#### Step 6.4 — The auth gate and the screens

**Why.** TRD 8.1: `/` shows the start page when signed out. Every non-public route needs a session; when a
session ends, every route except `/callback` shows "Your session ended. Sign in again." (TRD 7.2.5), with a
button and no automatic redirect.

**Concepts.** C8, C9.

**Files.** `src/app/routes/RootLayout.tsx`, `src/app/routes/HomePage.tsx`, `src/app/routes/SignedInGate.tsx`
(pass-through), `src/features/auth/ui/StartPage.tsx`, `SessionEndedScreen.tsx`, `SignedOutPage.tsx`,
`src/shared/i18n/locales/en.json`, `fa.json`, component tests.

**Key code.**

```tsx
// RootLayout.tsx
export function RootLayout() {
  const auth = useAuthSnapshot();
  const access = accessOf(useMatches().map((match) => match.handle));
  const location = useLocation();

  if (access === 'callback') return <Outlet />;
  if (auth.status === 'ended') return <SessionEndedScreen />;
  if (access === 'public') return <Outlet />;
  if (auth.status === 'signedOut') return <StartPage returnTo={`${location.pathname}${location.search}`} />;
  // key: another user in another tab remounts everything below (Q7)
  return (
    <SignedInGate key={auth.userId}>
      <Outlet />
    </SignedInGate>
  );
}

// StartPage.tsx (features/auth/ui) — the old HomePage layout, with working buttons
export function StartPage({ returnTo }: { returnTo: string }) {
  const { t } = useTranslation();
  const auth = useAuthSession();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div className="flex justify-end">
        <LanguageSelect />
      </div>
      <h1 className="text-3xl font-semibold text-ink">{t('home.title')}</h1>
      <p className="text-ink-muted">{t('home.body')}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => { void auth.signIn(returnTo); }} className="rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none">
          {t('home.signIn')}
        </button>
        <button type="button" onClick={() => { void auth.signUp(returnTo); }} className="rounded-lg border border-line px-4 py-2 font-semibold text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none">
          {t('home.createAccount')}
        </button>
      </div>
    </main>
  );
}
```

`StartPage` keeps the dev-preview link of the old `HomePage` when `features.devPreview` is on.
`SessionEndedScreen` has an `<h1>` with `auth.sessionEnded.title` and a "Sign in" button that calls
`auth.signIn(currentPath)`. `SignedOutPage` has `auth.signedOut.title`, `auth.signedOut.body` and "Sign in".
The `SignedInGate` is a pass-through in this PR (`return children`); Step 7.2 fills it. `HomePage`
becomes the signed-in home in this PR (heading `home.signedInTitle` and a Sign out button); Step 7.2 adds the
display name from `GET /v1/me`.

**New UI strings** (Persian drafts need a native speaker's review, FQ-04):

| Key | English | Persian (draft) |
| --- | --- | --- |
| `home.createAccount` | Create account | ساخت حساب |
| `home.signedInTitle` | You are signed in | وارد شده‌اید |
| `auth.signOut` | Sign out | خروج |
| `auth.loading` | Loading… | در حال بارگذاری… |
| `auth.callback.pending` | Signing you in… | در حال ورود… |
| `auth.callback.failedTitle` | Sign-in did not finish | ورود کامل نشد |
| `auth.callback.failedBody` | Start again. If it does not work, close this tab and open Lalo again. | دوباره شروع کنید. اگر درست نشد، این زبانه را ببندید و Lalo را دوباره باز کنید. |
| `auth.signedOut.title` | You signed out | از حساب خود خارج شدید |
| `auth.signedOut.body` | Sign in again to continue. | برای ادامه دوباره وارد شوید. |
| `auth.sessionEnded.title` | Your session ended. Sign in again. | نشست شما تمام شد. دوباره وارد شوید. |
| `auth.emailNotVerified.title` | Verify your email address first. | اول نشانی ایمیل خود را تأیید کنید. |
| `auth.emailNotVerified.body` | Open the link in the email that we sent you. Then select Try again. | پیوند ایمیلی را که برایتان فرستادیم باز کنید. سپس «دوباره امتحان کنید» را انتخاب کنید. |
| `auth.emailNotVerified.account` | Open your account page | باز کردن صفحه‌ی حساب |
| `auth.emailNotVerified.retry` | Try again | دوباره امتحان کنید |
| `auth.profileConflict.title` | We could not set up your profile. Contact support. | نتوانستیم نمایه‌ی شما را آماده کنیم. با پشتیبانی تماس بگیرید. |

Remove `home.signInLater` from both files. The `auth.emailNotVerified.*` and `auth.profileConflict.*` strings
are used in PR 07; add them now so the locale test stays green in one place.

**Tests.** `StartPage: Sign in calls signIn with the return path`; `Create account calls signUp`;
`SessionEndedScreen: the button signs in again with the current path`; `RootLayout shows the start page for a
protected route when signed out, the outlet for a public route, the ended screen in every route except
/callback` (memory router, fake session).

**How to check it yourself.** `npm run dev`, open `http://127.0.0.1:3000`: two buttons; Tab moves focus to
both, Enter activates. Switch to Persian: the layout mirrors and the buttons stay in reading order.
`npm run check:rtl` passes.

**Common mistakes.** Redirecting from the ended screen automatically (TRD: no redirect loop). Using
`navigate()` inside render. Hard-coding English in tests (use `t()`).

**Review checklist.** Every new string exists in `en.json` and `fa.json`; buttons are `<button>`; logical
CSS only.

#### Step 6.5 — E2E support and the sign-in test

**Why.** The deliverable's mocked tests need a Keycloak that behaves like the real one (including rotation),
a fake `/v1/me`, a second guarded page, and a way to accept the console errors that Chromium prints for
expected HTTP errors.

**Concepts.** C13, C14, C16.

**Files.** `e2e/support/fake-keycloak.ts`, `e2e/support/fake-api.ts`, `e2e/support/auth-flow.ts`,
`e2e/support/fixtures.ts`, `e2e/auth/sign-in.spec.ts`.

**Key code.** `fake-keycloak.ts`:

```ts
import type { BrowserContext, Route } from '@playwright/test';

export const AUTHORITY = 'http://localhost:8180/realms/lalo'; // public/config.json
const OIDC = `${AUTHORITY}/protocol/openid-connect`;
const APP_ORIGIN = 'http://127.0.0.1:4173';
/** The browser checks CORS even for a faked response (C13, C16). */
const CORS = { 'access-control-allow-origin': APP_ORIGIN };
const AUTH_TIME = 1_800_000_000; // stays the same across refreshes, like Keycloak

export class FakeKeycloak {
  readonly tokenRequests: { readonly grantType: string }[] = [];
  readonly logoutRequests: { readonly method: string; readonly url: string }[] = [];
  /** Every token, code and state this fake handed out, for the privacy test. */
  readonly secrets: string[] = [];
  authorizeParams: URLSearchParams | null = null;
  refreshAnswer: 'ok' | 'invalid_grant' = 'ok';
  latestAccessToken: string | null = null;
  #validRefreshToken: string | null = null;
  #counter = 0;
  readonly #userId: string;

  constructor(userId = '00000000-0000-4000-8000-100000000004') {
    this.#userId = userId;
  }

  refreshCount(): number {
    return this.tokenRequests.filter((r) => r.grantType === 'refresh_token').length;
  }

  async install(context: BrowserContext): Promise<void> {
    await context.route(`${AUTHORITY}/.well-known/openid-configuration`, (route) =>
      route.fulfill({ json: this.#discovery(), headers: CORS }),
    );
    // URL predicates avoid glob surprises with "?" in the query string.
    await context.route((url) => url.href.startsWith(`${OIDC}/auth`), (route) => this.#authorize(route));
    await context.route(`${OIDC}/token`, (route) => this.#token(route));
    await context.route((url) => url.href.startsWith(`${OIDC}/logout`), (route) => this.#logout(route));
  }

  #discovery() {
    return {
      issuer: AUTHORITY,
      authorization_endpoint: `${OIDC}/auth`,
      token_endpoint: `${OIDC}/token`,
      end_session_endpoint: `${OIDC}/logout`,
      jwks_uri: `${OIDC}/certs`,
      response_modes_supported: ['query', 'fragment'],
      code_challenge_methods_supported: ['S256'],
      prompt_values_supported: ['none', 'login', 'consent', 'create'],
    };
  }

  async #authorize(route: Route): Promise<void> {
    const params = new URL(route.request().url()).searchParams;
    this.authorizeParams = params;
    const state = params.get('state') ?? '';
    this.secrets.push(state);
    const answer = new URLSearchParams({ state, session_state: 'sid-1', iss: AUTHORITY, code: this.#secret('code') });
    const target = new URL(params.get('redirect_uri') ?? `${APP_ORIGIN}/callback`);
    if (params.get('response_mode') === 'fragment') target.hash = answer.toString();
    else target.search = answer.toString();
    await route.fulfill({ status: 302, headers: { location: target.href } }); // "the password was right"
  }

  async #token(route: Route): Promise<void> {
    const form = new URLSearchParams(route.request().postData() ?? '');
    const grantType = form.get('grant_type') ?? '';
    this.tokenRequests.push({ grantType });
    if (grantType === 'refresh_token') {
      // Like Keycloak with refreshTokenMaxReuse 0: only the newest refresh token works.
      const reused = form.get('refresh_token') !== this.#validRefreshToken;
      if (reused || this.refreshAnswer === 'invalid_grant') {
        await route.fulfill({ status: 400, json: { error: 'invalid_grant', error_description: 'Token is not active' }, headers: CORS });
        return;
      }
    }
    await route.fulfill({ json: this.#issue(), headers: CORS });
  }

  async #logout(route: Route): Promise<void> {
    const request = route.request();
    this.logoutRequests.push({ method: request.method(), url: request.url() });
    const params = request.method() === 'POST' ? new URLSearchParams(request.postData() ?? '') : new URL(request.url()).searchParams;
    this.#validRefreshToken = null; // the Keycloak session ends
    await route.fulfill({ status: 302, headers: { location: params.get('post_logout_redirect_uri') ?? `${APP_ORIGIN}/signed-out` } });
  }

  #issue() {
    const now = Math.floor(Date.now() / 1_000);
    const accessToken = this.#secret('at');
    const refreshToken = this.#secret('rt');
    this.latestAccessToken = accessToken;
    this.#validRefreshToken = refreshToken;
    const idToken = unsignedJwt({ iss: AUTHORITY, sub: this.#userId, aud: 'lalo-web', azp: 'lalo-web', exp: now + 300, iat: now, auth_time: AUTH_TIME });
    this.secrets.push(idToken);
    return { access_token: accessToken, refresh_token: refreshToken, id_token: idToken, token_type: 'Bearer', expires_in: 300, refresh_expires_in: 604_800, scope: 'openid profile email', session_state: 'sid-1' };
  }

  #secret(kind: string): string {
    this.#counter += 1;
    const value = `${kind}-${String(this.#counter)}-${crypto.randomUUID()}`;
    this.secrets.push(value);
    return value;
  }
}

/** oidc-client-ts decodes the ID token but does not check its signature; the fake needs none. */
function unsignedJwt(claims: Record<string, unknown>): string {
  const part = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'none', typ: 'JWT' })}.${part(claims)}.`;
}
```

`fake-api.ts` answers `**/v1/me` with a profile (`displayName: 'Mehmet'`) and records every request in
`meRequests` (`{ status, token }`; `lastTokens(n)` returns the bearer tokens of the last `n` requests).
Options: `rejectFirstToken` (401 for the first access token only), `rejectAll` (401 always), and `problem`
(a fixed `403 EMAIL_NOT_VERIFIED` or `409 PROFILE_EMAIL_CONFLICT` for the first token). Problems use
`content-type: application/problem+json` and a 32-hex `traceId`, like the backend. `auth-flow.ts`:

```ts
export async function signIn(page: Page, t: Translate): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
}
```

`fixtures.ts`: move the body of the `page` fixture into `guardPage(page)` that returns the collected
problems, expose it as a fixture for extra pages (`context.newPage()`), and add
`allowConsoleErrors(pattern: RegExp)`. Chromium reports every HTTP error status as a console error
("Failed to load resource: the server responded with a status of 401 …"), so tests that expect a 400, 401,
403 or 409 must allow exactly that message; every other console error still fails the test.

**Tests** (`e2e/auth/sign-in.spec.ts`, both projects):

```ts
test('ID-03: signs in through Keycloak and comes back without code or state in the URL', async ({ context, page, t, expectNoA11yViolations }) => {
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await new FakeApi().install(context);

  await page.goto('/');
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: t('home.signIn') }).click();

  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
  expect(page.url()).not.toMatch(/code=|state=/);
  expect(keycloak.authorizeParams?.get('code_challenge_method')).toBe('S256');
  expect(keycloak.authorizeParams?.get('response_mode')).toBe('fragment'); // Q4
  expect(keycloak.tokenRequests.map((r) => r.grantType)).toEqual(['authorization_code']);
});
```

Also: `ID-01: Create account asks Keycloak for the registration page` (`prompt` is `create`); `ID-08: the
app never shows a password field` (`page.locator('input[type=password]')` count 0 on `/`); `the return path
survives the sign-in` (open `/?view=1`, sign in, expect `/?view=1` in the address bar); `the signed-out page after Sign out` (`POST` to the logout fake,
heading `auth.signedOut.title`, axe clean).

**How to check it yourself.** `npm run test:e2e -- e2e/auth/sign-in.spec.ts` (builds first), or
`npx playwright test e2e/auth --ui` to watch each step, with the Network tab of the trace showing the faked
Keycloak calls.

**Common mistakes.** Forgetting `access-control-allow-origin` (console: "blocked by CORS policy"). If a
`302` from `route.fulfill` is not followed for a navigation in your Playwright version, answer the authorize
request with a tiny HTML page instead, keep the callback URL in the fake, and `page.goto()` it. Routing
with `page.route` in multi-page tests (the second page then talks to nothing; use `context.route`). A fake
that does not rotate refresh tokens. Asserting English text instead of `t()`.

**Review checklist.** Every new screen and state calls `expectNoA11yViolations`; each test runs in
`chromium-ltr` and `chromium-rtl`; no `waitForTimeout`.

### PR 07 — `GET /v1/me` bootstrap and account screens (`f1/pr07`)

#### Step 7.1 — The query key factory and `meQuery`

**Why.** TRD 4.3 step 5: after sign-in the app calls `GET /v1/me`; the backend creates the profile on first
use. The answer is server data, so it lives in TanStack Query under `['me']` (TRD 7.4), and the key comes from
the factory that F2 extends.

**Concepts.** C12.

**Files.** `src/shared/api/query-keys.ts` (new), `src/features/profile/api/queries.ts`,
`src/features/profile/index.ts`.

**Key code.**

```ts
// shared/api/query-keys.ts
/** Every TanStack Query key comes from here (TRD 7.4). F2 adds the ['org', orgId, …] keys. */
export const queryKeys = {
  me: () => ['me'] as const,
};

// features/profile/api/queries.ts
export function meQuery(api: LaloApiClient) {
  return queryOptions({
    queryKey: queryKeys.me(),
    // `signal`: TanStack Query cancels the request when the query is cancelled (session end).
    queryFn: ({ signal }) => unwrapModel<Me>(api.GET('/v1/me', { signal })),
    staleTime: 60_000, // TRD 7.4
  });
}
```

**Tests.** `meQuery uses the ['me'] key and returns the profile` (fake fetch; `queryClient.fetchQuery`).

**How to check it yourself.** After Step 7.2: TanStack Query Devtools (dev build only) shows `["me"]` with the
profile; status "fresh" for 60 s, then "stale".

**Common mistakes.** Writing `['me']` by hand in a component (use the factory). Fetching in `useEffect`.

**Review checklist.** `profile` is imported only through `@/features/profile`.

#### Step 7.2 — `SignedInGate`, the signed-in home and the account screens

**Why.** A signed-in user sees the app only after `GET /v1/me` worked. Two known failures need their own
screens (TRD 7.9): the email is not verified (the token says so; after verifying, the app needs a **new
token**), and the profile cannot be created. Anything else, including `404 NOT_FOUND` (not documented by the
backend yet, Q11), goes to the route error page with its `traceId`.

**Concepts.** C10, C12.

**Files.** `src/app/routes/SignedInGate.tsx`, `src/app/routes/HomePage.tsx`,
`src/features/auth/ui/EmailNotVerifiedScreen.tsx`, `ProfileConflictScreen.tsx`,
`src/features/auth/model/auth-session.ts` (`refreshNow`), tests.

**Key code.**

```tsx
// SignedInGate.tsx
export function SignedInGate({ children }: { children: ReactNode }) {
  const api = useApiClient();
  const me = useQuery(meQuery(api));
  if (me.isPending) return <LoadingScreen />;
  if (me.isError) {
    const error = me.error;
    if (isApiError(error) && error.is(ErrorCodes.EMAIL_NOT_VERIFIED)) return <EmailNotVerifiedScreen />;
    if (isApiError(error) && error.is(ErrorCodes.PROFILE_EMAIL_CONFLICT)) return <ProfileConflictScreen />;
    throw error; // also 404 NOT_FOUND (Q11): RouteErrorPage shows "Something went wrong" with the trace ID (C10)
  }
  return children;
}

// HomePage.tsx — the signed-in home until F2 shows the app shell (Q14)
export function HomePage() {
  const { t } = useTranslation();
  const auth = useAuthSession();
  const { data: me } = useQuery(meQuery(useApiClient())); // already in the cache (the gate loaded it)
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('home.signedInTitle')}</h1>
      <p dir="auto" className="text-lg text-ink">{me?.displayName}</p>
      <button type="button" onClick={() => { void auth.signOut(); }} className="self-start rounded-lg border border-line px-4 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none">
        {t('auth.signOut')}
      </button>
    </main>
  );
}

// EmailNotVerifiedScreen.tsx — "Try again" needs a NEW token: email_verified is a token claim.
export function EmailNotVerifiedScreen() {
  const { t } = useTranslation();
  const auth = useAuthSession();
  const config = useRuntimeConfig();
  const queryClient = useQueryClient();
  const retry = useMutation({
    mutationFn: async () => {
      await auth.refreshNow();
      await queryClient.resetQueries({ queryKey: queryKeys.me() });
    },
  });
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('auth.emailNotVerified.title')}</h1>
      <p className="text-ink-muted">{t('auth.emailNotVerified.body')}</p>
      <a href={`${config.oidc.authority}/account`} target="_blank" rel="noopener noreferrer" className="self-start text-accent underline">
        {t('auth.emailNotVerified.account')}
      </a>
      <div className="flex gap-3">
        <button type="button" disabled={retry.isPending} onClick={() => { retry.mutate(); }} className="rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none">
          {t('auth.emailNotVerified.retry')}
        </button>
        <button type="button" onClick={() => { void auth.signOut(); }} className="rounded-lg border border-line px-4 py-2 text-ink focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none">
          {t('auth.signOut')}
        </button>
      </div>
    </main>
  );
}
```

`refreshNow()` in `AuthSession`:

```ts
  /** Get a new token now, for example after the person verified the email address. */
  async refreshNow(): Promise<void> {
    const current = this.#read();
    if (current !== null) await this.#replace(current.accessToken);
  }
```

`ProfileConflictScreen`: `<h1>` with `auth.profileConflict.title` and a Sign out button. `LoadingScreen`: a
`<main aria-busy="true">` with `auth.loading`.

**Tests.** `SignedInGate shows the email screen for 403 EMAIL_NOT_VERIFIED` (a real `QueryClient` with
`retry: false`, a fake API client); `shows the support screen for 409 PROFILE_EMAIL_CONFLICT`; `throws other
errors, including 404 NOT_FOUND (Q11)`; `refreshNow replaces the token even when it is not near expiry`
(unit, `auth-session.test.ts`).

**How to check it yourself.** With the local stack: sign in as Mehmet: "You are signed in" and "Mehmet".
DevTools → Network → `GET /v1/me` → Headers: `Authorization: Bearer eyJ…` (only in the header, never in the
URL). To see the email screen without a new account: in the fake API e2e test (Step 7.3) or by temporarily
answering 403 in DevTools → Network → right click → "Override content".

**Common mistakes.** Showing the server's `title` text (use `errors`/`auth` keys; decide by `code`). A
"Try again" that only refetches (the old token still says `email_verified: false`). Forgetting `dir="auto"`
on the display name.

**Review checklist.** Decisions by `error.code` only; the account link uses `rel="noopener noreferrer"`;
`aria-busy` on the loading screen.

#### Step 7.3 — End-to-end: bootstrap screens and the 401 path

**Why.** Prove the TRD 7.9 screens and the 401 refresh-and-retry in the production build, under the CSP, in
LTR and RTL, with axe.

**Concepts.** C13.

**Files.** `e2e/auth/bootstrap.spec.ts`, `e2e/support/fake-api.ts` (options for 401/403/409).

**Key code.**

```ts
test('ID-03: a 401 refreshes the token once and the app loads', async ({ context, page, t, allowConsoleErrors }) => {
  allowConsoleErrors(/status of 401/); // Chromium logs the expected 401 as a console error
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  const api = new FakeApi({ rejectFirstToken: true }); // 401 for the first access token only
  await api.install(context);

  await signIn(page, t);

  expect(keycloak.refreshCount()).toBe(1);
  expect(api.meRequests.map((r) => r.status)).toEqual([401, 200]);
  await expect(page.getByText('Mehmet', { exact: true })).toBeVisible();
});
```

**Tests.** The test above, and: `ID-12: a second 401 ends the session` (API rejects every token → `auth.sessionEnded.title`, axe);
`EMAIL_NOT_VERIFIED: shows the screen, and Try again gets a new token and opens the app` (403 for the first
token, 200 for the next; one `refresh_token` grant after the click); `PROFILE_EMAIL_CONFLICT: shows the
support screen with Sign out` (axe in both directions).

**How to check it yourself.** `npm run test:e2e -- e2e/auth/bootstrap.spec.ts`; open the HTML report or
`--ui` and look at the network list: one `/token` refresh between the two `/v1/me` calls.

**Common mistakes.** Not allowing the expected "Failed to load resource" console error (the guard fails the
test); allowing too much (`/.*/`) and hiding real errors.

**Review checklist.** Each allow pattern names one status; each screen has an axe check.

### PR 08 — Multi-tab and privacy end-to-end tests (`f1/pr08`)

#### Step 8.1 — Two tabs, 4 minutes, one token request

**Why.** This is the main risk of FE-ADR-002 (FR-02): two tabs that refresh with the same rotated token end
the session. The test runs the real code in two pages of one browser context, which share `localStorage` and
Web Locks, with a fake Keycloak that rejects a reused refresh token.

**Concepts.** C3, C4, C13, C14.

**Files.** `e2e/auth/multi-tab.spec.ts`.

**Key code.**

```ts
test.describe('session across tabs (TRD 7.2.2, FE-ADR-002)', () => {
  test('ID-03: two tabs make exactly one token request after 4 minutes', async ({ context, page, t, guardPage }) => {
    await context.clock.install({ time: new Date('2026-12-16T09:00:00Z') }); // one clock for all pages
    const keycloak = new FakeKeycloak();
    await keycloak.install(context);
    const api = new FakeApi();
    await api.install(context);

    await signIn(page, t);
    const second = await context.newPage();
    await guardPage(second); // the same console/CSP checks as `page`
    await second.goto('/');
    await expect(second.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
    expect(keycloak.refreshCount()).toBe(0);

    // Jump 4 minutes, like a laptop that wakes up: both tabs' refresh timers (230–240 s after issue, Q1)
    // are due now (C14).
    // runFor() would also fire oidc-client-ts's 10 s request timeout before the fake answers.
    await context.clock.fastForward('04:00');

    await expect.poll(() => keycloak.refreshCount()).toBe(1);
    // Both tabs use the new token on their next request.
    await Promise.all([page.reload(), second.reload()]);
    await expect.poll(() => api.lastTokens(2)).toEqual([keycloak.latestAccessToken, keycloak.latestAccessToken]);
    // Later, no second refresh from the other tab's old timer.
    await context.clock.fastForward('00:30');
    expect(keycloak.refreshCount()).toBe(1);
  });
});
```

**Tests.** The test above, in both projects.

**How to check it yourself.** `npx playwright test e2e/auth/multi-tab.spec.ts --ui`. To see the lock at
work, comment out the `withLock` call in `#refreshAcrossTabs` (run the task directly), rebuild and run: the
test fails with `refreshCount` 2, and the second tab shows "Your session ended" — the bug the lock prevents.
Undo it. Manually with the local stack: open two tabs, sign in, then in tab A's console run
`const s = JSON.parse(localStorage.getItem('lalo.auth.v1')); s.expiresAt = Date.now() + 65_000; localStorage.setItem('lalo.auth.v1', JSON.stringify(s));`
— tab B gets the storage event and plans its refresh at half of the remaining 65 s (Step 2.2), so within
about half a minute; the Network tabs of A and B together show **one** token POST.

**Common mistakes.** `page.clock.install()` after `goto` (timers created before install stay real).
`runFor` instead of `fastForward` (see C14). A new page created with `browser.newPage()` (another context:
no shared storage). Counting all token requests (the sign-in's `authorization_code` request is one too).

**Review checklist.** `context.route` and `context.clock`, not `page.*`; the assertion is "exactly one" and
is checked again after more time passed.

#### Step 8.2 — Rejected refresh, sign-out across tabs, callback in another tab

**Why.** The other three multi-tab behaviors of the deliverable and PRD ID-02.

**Concepts.** C5, C13, C14.

**Files.** `e2e/auth/multi-tab.spec.ts`.

**Key code.**

```ts
  test('ID-12: a rejected refresh shows "Your session ended. Sign in again." in both tabs', async ({ context, page, t, guardPage, allowConsoleErrors, expectNoA11yViolations }) => {
    allowConsoleErrors(/status of 400/); // the token endpoint answers 400 invalid_grant
    await context.clock.install({ time: new Date('2026-12-16T09:00:00Z') });
    const keycloak = new FakeKeycloak();
    await keycloak.install(context);
    await new FakeApi().install(context);
    await signIn(page, t);
    const second = await context.newPage();
    await guardPage(second);
    await second.goto('/');

    keycloak.refreshAnswer = 'invalid_grant';
    await context.clock.fastForward('04:00');

    for (const tab of [page, second]) {
      await expect(tab.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible();
    }
    expect(await page.evaluate(() => localStorage.getItem('lalo.auth.v1'))).toBeNull();
    await expectNoA11yViolations(page);
  });

  test('ID-04: signing out in one tab signs out the other tab', async ({ context, page, t, guardPage }) => {
    const keycloak = new FakeKeycloak();
    await keycloak.install(context);
    await new FakeApi().install(context);
    await signIn(page, t);
    const second = await context.newPage();
    await guardPage(second);
    await second.goto('/');

    await page.getByRole('button', { name: t('auth.signOut') }).click();

    await expect(page.getByRole('heading', { name: t('auth.signedOut.title') })).toBeVisible();
    await expect(second.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible(); // Q6
    expect(keycloak.logoutRequests.map((r) => r.method)).toEqual(['POST']); // Q3: no token in the URL
  });
```

**Tests.** The two tests above, and `ID-02: a sign-in that ends in another tab still completes`: the fake Keycloak holds the authorize
request (answers a small "Check your email" HTML page and keeps the callback URL); the test opens that
callback URL in a second page of the same context; the second page is signed in (the PKCE state was in
shared `localStorage`), and the first page shows the signed-in home after `bringToFront()` (storage event).

**How to check it yourself.** `npx playwright test e2e/auth/multi-tab.spec.ts`. In the trace of the
sign-out test, the second page has no network request at all when it switches to "session ended": the change
came from the storage event.

**Common mistakes.** Expecting the second tab to reach Keycloak's logout (it must not; only one end-session
request). Forgetting that the first page is the one that writes, so it gets no storage event.

**Review checklist.** Both tabs are asserted; storage is asserted; axe runs on the ended screen.

#### Step 8.3 — Privacy: no token, code or state in URLs, the console or the address bar

**Why.** Deliverable and PRD NFR-11, TRD 10.8: tokens and codes must never appear in URLs (server and proxy
logs, history, `Referer`) or in the console (support screenshots, log collectors).

**Concepts.** C1, C13.

**Files.** `e2e/auth/privacy.spec.ts`.

**Key code.**

```ts
test('NFR-11: no token, code or state in app URLs, the console or the address bar', async ({ context, page, t }) => {
  const appUrls: string[] = [];
  context.on('request', (request) => {
    if (request.url().startsWith('http://127.0.0.1:4173')) appUrls.push(request.url()); // app + /v1
  });
  const consoleTexts: string[] = [];
  page.on('console', (message) => consoleTexts.push(message.text()));
  await context.clock.install({ time: new Date('2026-12-16T09:00:00Z') });
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await new FakeApi().install(context);

  await signIn(page, t);
  await context.clock.fastForward('04:00'); // include a refresh
  await expect.poll(() => keycloak.refreshCount()).toBe(1);
  await page.reload();

  expect(page.url()).toBe('http://127.0.0.1:4173/');
  for (const secret of keycloak.secrets) {
    expect(appUrls.filter((url) => url.includes(secret))).toEqual([]);
    expect(consoleTexts.filter((text) => text.includes(secret))).toEqual([]);
  }
  // The PKCE verifier and state are gone after the callback (TRD 10.7).
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((key) => key.startsWith('oidc.'))).toEqual([]);
});
```

**Tests.** The test above, in both projects.

**How to check it yourself.** Run it; then switch the protocol to `response_mode: 'query'` (the option that Q4
rejected) and run again: the `GET /callback?code=…` document request now contains the code (it reaches the
web server's access log), and the first assertion fails — that is what fragment mode avoids. Undo it.

**Common mistakes.** Collecting only `page` requests (the second page and redirects need `context`).
Checking only `access_token`s (the ID token, refresh tokens, code and state are secrets too).

**Review checklist.** The secret list comes from the fake (complete by construction), not from hand-written
strings.

### PR 09 — Integration tests against the local stack (`f1/pr09`)

#### Step 9.1 — Configuration, script and stack check

**Why.** The mocked tests prove our logic against our idea of Keycloak. One test against the real Keycloak
page and the real backend proves the idea: CORS (`webOrigins`), the redirect URI, PKCE, `prompt=create`, the
end-session POST, the `lalo-api` audience and `GET /v1/me`. The global setup first checks that the running
Keycloak has BC-01 (Q10), so a stale realm fails at once with a clear message instead of a CORS error inside
a test.

**Concepts.** C13, C16.

**Files.** `playwright.integration.config.ts`, `e2e-integration/support/global-setup.ts`,
`e2e-integration/support/backend.ts`, `package.json` (`test:integration`), `tsconfig.node.json` (include the
new files), `eslint.config.js` (node globals for `e2e-integration/**` and the config file).

**Key code.**

```ts
// playwright.integration.config.ts
/**
 * Integration tests (TRD 9.4, 9.5): the real Keycloak page and the real backend on this computer.
 * Start the stack first, in lalo-backend: make reset && make up && make run && make seed.
 * The app must run on http://127.0.0.1:3000: it is the only redirect URI and web origin of lalo-web.
 */
export default defineConfig({
  testDir: 'e2e-integration',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e-integration/support/global-setup.ts',
  fullyParallel: false,
  workers: 1, // one shared backend; tests change real data
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL: 'http://127.0.0.1:3000', trace: 'retain-on-failure' },
  projects: [
    { name: 'integration-ltr', use: { ...devices['Desktop Chrome'], locale: 'en-US' } },
    { name: 'integration-rtl', use: { ...devices['Desktop Chrome'], locale: 'fa-IR' } },
  ],
  // Q9: the production build with the production CSP, on port 3000. `vite preview` uses the same /v1
  // proxy as the dev server (preview.proxy defaults to server.proxy).
  webServer: {
    command: 'npm run build && npx vite preview --port 3000',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true, // a running `npm run dev` is used as it is
    timeout: 120_000,
  },
});

// e2e-integration/support/global-setup.ts
export default async function globalSetup(): Promise<void> {
  const checks = [
    ['Keycloak', 'http://localhost:8180/realms/lalo/.well-known/openid-configuration', 200],
    ['Backend', 'http://127.0.0.1:8080/v1/me', 401], // 401 without a token = the backend runs
  ] as const;
  for (const [name, url, expected] of checks) {
    let status = 0;
    try {
      status = (await fetch(url)).status;
    } catch {
      // not running
    }
    if (status !== expected) {
      throw new Error(`${name} is not ready (${url} gave ${String(status)}). In lalo-backend run: make up, make run, make seed.`);
    }
  }
  await checkWebOrigin();
}

const APP_ORIGIN = 'http://127.0.0.1:3000';
const TOKEN_ENDPOINT = 'http://localhost:8180/realms/lalo/protocol/openid-connect/token';

/**
 * Q10: BC-01 must be in the RUNNING Keycloak. The realm file is imported only when the container is
 * created, so switching the backend branch is not enough. Same check as Step 7 of the local setup guide.
 */
async function checkWebOrigin(): Promise<void> {
  let allowed: string | null = null;
  try {
    // Node's fetch lets us set Origin (a browser would not): this is the browser's CORS preflight.
    const preflight = await fetch(TOKEN_ENDPOINT, {
      method: 'OPTIONS',
      headers: { Origin: APP_ORIGIN, 'Access-Control-Request-Method': 'POST' },
    });
    allowed = preflight.headers.get('access-control-allow-origin');
  } catch {
    // Keycloak stopped after the first check; the message below still applies
  }
  if (allowed !== APP_ORIGIN) {
    throw new Error(
      `Keycloak does not allow ${APP_ORIGIN} (BC-01; Access-Control-Allow-Origin: ${String(allowed)}). ` +
        'In lalo-backend: merge or check out web/local-client, then run `docker compose rm -sf keycloak && make up`. ' +
        'See docs/Lalo_frontend_local_development_environment_setup.md, Step 7.',
    );
  }
}

// e2e-integration/support/backend.ts — the expected profile, read with the local-only CLI client.
export const LOCAL_PASSWORD = 'Local-dev-pass-1'; // backend TRD 14.8: not a secret, local only

export async function displayNameOf(request: APIRequestContext, email: string): Promise<string> {
  const tokenResponse = await request.post('http://localhost:8180/realms/lalo/protocol/openid-connect/token', {
    form: { grant_type: 'password', client_id: 'lalo-dev-cli', username: email, password: LOCAL_PASSWORD, scope: 'openid' },
  });
  expect(tokenResponse.ok()).toBe(true);
  const token: unknown = await tokenResponse.json();
  if (typeof token !== 'object' || token === null || !('access_token' in token) || typeof token.access_token !== 'string') {
    throw new Error('No access token from lalo-dev-cli.'); // never print the token
  }
  const me = await request.get('http://127.0.0.1:8080/v1/me', { headers: { Authorization: `Bearer ${token.access_token}` } });
  const body: unknown = await me.json();
  if (typeof body !== 'object' || body === null || !('displayName' in body) || typeof body.displayName !== 'string') {
    throw new Error('GET /v1/me has no displayName.');
  }
  return body.displayName;
}
```

`package.json`: `"test:integration": "playwright test -c playwright.integration.config.ts"`. It is **not**
part of `npm run verify` (it needs the backend); the milestone rule in the guide requires it before F1 is
done.

**Tests.** The global setup itself: stop Keycloak and run the command; it fails at once with the "not
ready" message. Against a Keycloak container that was created before BC-01, it fails with the BC-01 message
(Q10).

**How to check it yourself.** `cd ../lalo-backend && make reset && make up`, `make run` in its own terminal,
then `make seed`. Back here: `npm run test:integration`. Without the backend you get the "not ready" message
in a second, not a 60-second timeout.

**Common mistakes.** Opening the app on `localhost:3000` (not the registered redirect URI; Keycloak shows
"Invalid parameter: redirect_uri"). Switching the backend to `web/local-client` without recreating Keycloak
(the realm file is imported only when the container is created; the global setup catches it, Q10). Port
3000 taken by Grafana from the backend's optional `observability` compose profile (backend TRD 14.2).
Running tests in parallel against shared data.

**Review checklist.** No token is printed; the password constant has the "local only" comment; `verify` is
unchanged.

#### Step 9.2 — Sign in as Mehmet on the real Keycloak page; sign-up page; sign-out

**Why.** The deliverable's integration point, plus the TRD 7.2.4 "verify `prompt=create` in F1" and ID-04 end
to end.

**Concepts.** C1, C16.

**Files.** `e2e-integration/sign-in.spec.ts`.

**Key code.**

```ts
// Keycloak's pages are English: the realm supports only "en". The RTL project sends ui_locales=fa (Q13),
// which Keycloak ignores until BC-08 adds "fa"; then pick the labels per project here. Check the names
// with `npx playwright codegen http://127.0.0.1:3000` when Keycloak is upgraded.
async function signInOnKeycloak(page: Page, t: Translate, email: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await page.waitForURL(/^http:\/\/localhost:8180\/realms\/lalo\//);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(LOCAL_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL('http://127.0.0.1:3000/');
}

test('ID-03: Mehmet signs in on the real Keycloak page and sees his display name', async ({ page, t, request }) => {
  const expected = await displayNameOf(request, 'mehmet@acme.test'); // the backend's answer, not a guess
  await signInOnKeycloak(page, t, 'mehmet@acme.test');

  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
  await expect(page.getByText(expected, { exact: true })).toBeVisible();
  expect(page.url()).not.toMatch(/code=|state=/);
});
```

**Tests.** The test above, and: `ID-01: Create account opens the Keycloak registration page` (heading "Register"; nothing is
submitted); `ID-05: the Keycloak sign-in page offers password reset` (link "Forgot Password?" visible);
`ID-04: Sign out ends the Keycloak session` (after Sign out, `/signed-out`; Sign in again shows the Keycloak
password form instead of signing in silently).

**How to check it yourself.** `npm run test:integration -- --headed` to watch the browser.
`npx playwright show-trace test-results/…/trace.zip` after a failure: the Network tab shows the real token
response headers (`access-control-allow-origin: http://127.0.0.1:3000`).

**Common mistakes.** The guard fixture failing on console errors of the **Keycloak** page: count only
messages whose `location().url` starts with the app origin (extend `guardPage` with an origin filter for
integration). Hard-coding "Mehmet": F2 lets users change their display name.

**Review checklist.** Keycloak selectors are in one helper; English strings appear only for Keycloak's
page.

#### Step 9.3 — (Optional, recommended) The real refresh across two tabs

**Why.** The strongest proof of FE-ADR-002: real rotation in the real Keycloak, two pages, one refresh, and
both pages still work afterwards.

**Concepts.** C3, C14.

**Files.** `e2e-integration/multi-tab.spec.ts`.

**Key code.** Like Step 8.1, with `signInOnKeycloak`, and the token requests counted with
`context.on('request')` on `…/openid-connect/token` where `postData()` contains `grant_type=refresh_token`.
The app's clock runs 4 minutes ahead of Keycloak's after `fastForward`; that is fine: the app refreshes
"early" from Keycloak's point of view, and the backend checks the new token with real time.

**Tests.** `ID-03: with the real Keycloak, two tabs refresh once and both keep working` (both pages reload
and show the display name).

**How to check it yourself.** `npm run test:integration -- e2e-integration/multi-tab.spec.ts --headed`.

**Common mistakes.** Using `runFor` (real network is slower than the fake; see C14).

**Review checklist.** The test reloads both pages after the refresh and asserts the profile.

#### Step 9.4 — Documentation

**Why.** The next developer must find the command and its prerequisites.

**Concepts.** None new.

**Files.** `README.md` (commands table: `npm run test:integration`), `docs/TRD.md` 9.4 (how the integration
server runs, Q9), `docs/TRD-changelog.md`.

**Key code.** README row: "`npm run test:integration` — Sign-in and API against the local backend and
Keycloak. Start the backend stack first (`make up`, `make run`, `make seed` in `lalo-backend`, with BC-01 and
BC-02 from local setup guide Step 7)." TRD 9.4 row: "`npm run test:integration` (F1) | production build on
`vite preview --port 3000`, or a server that already runs on port 3000; LTR and RTL; one worker. The global
setup checks Keycloak, the backend and the BC-01 web origin | before a milestone is done" (Q9, Q10).

**Tests.** None. **How to check it yourself.** Follow the README on a clean checkout.
**Common mistakes.** Documenting the dev-server port and the preview port inconsistently.
**Review checklist.** README, TRD 9.4 and the config file say the same.

---

## 7. Deliverable → test

| Deliverable point | Test file › test name | Command |
| --- | --- | --- |
| Ten concurrent `getAccessToken()` → one refresh | `src/features/auth/model/auth-session.test.ts` › `ID-03: ten concurrent getAccessToken() calls make one refresh` | `npm test` |
| Two instances, shared storage and lock → one Keycloak call | same file › `ID-03: two sessions that share storage and the lock make one Keycloak call` | `npm test` |
| Refresh planned in the jitter window | same file › `ID-03: plans the refresh 60 to 70 seconds before expiry` (Q1) | `npm test` |
| `invalid_grant` → session-ended | same file › `ID-12: invalid_grant ends the session and clears the shared token set` | `npm test` |
| `storage` event removing the set → other instance signs out | same file › `ID-04: a storage event that removes the token set ends the session in the other tab` | `npm test` |
| Sign-in redirect and callback, code/state not in the URL | `e2e/auth/sign-in.spec.ts` › `ID-03: signs in through Keycloak and comes back without code or state in the URL` | `npm run test:e2e` |
| Two pages, 4 minutes → exactly one token request | `e2e/auth/multi-tab.spec.ts` › `ID-03: two tabs make exactly one token request after 4 minutes` | `npm run test:e2e` |
| `invalid_grant` → message in both pages | same file › `ID-12: a rejected refresh shows "Your session ended. Sign in again." in both tabs` | `npm run test:e2e` |
| Sign-out in A → B signed out | same file › `ID-04: signing out in one tab signs out the other tab` | `npm run test:e2e` |
| Real Keycloak sign-in as Mehmet → display name from `GET /v1/me` | `e2e-integration/sign-in.spec.ts` › `ID-03: Mehmet signs in on the real Keycloak page and sees his display name` | `npm run test:integration` |
| No token, code or state in URLs, console, address bar | `e2e/auth/privacy.spec.ts` › `NFR-11: no token, code or state in app URLs, the console or the address bar` | `npm run test:e2e` |
| Bearer token; never on the invitation preview | `src/shared/api/client.test.ts` › `ID-09: sends the bearer token`, `ORG-06: never sends a token to the public invitation preview` | `npm test` |
| One forced refresh plus one retry on 401 | same file › `ID-03: a 401 refreshes once and retries once with the new token`; `e2e/auth/bootstrap.spec.ts` › `ID-03: a 401 refreshes the token once and the app loads` | `npm test`, `npm run test:e2e` |
| Second 401 ends the session | `client.test.ts` › `ID-12: a second 401 ends the session and returns the 401`; `bootstrap.spec.ts` › `ID-12: a second 401 ends the session` | both |
| `EMAIL_NOT_VERIFIED`, `PROFILE_EMAIL_CONFLICT` screens | `e2e/auth/bootstrap.spec.ts` › `EMAIL_NOT_VERIFIED: …`, `PROFILE_EMAIL_CONFLICT: …` | `npm run test:e2e` |
| `lalo.reauth.v1` (return path and draft, 10 min) | `src/features/auth/model/reauth.test.ts` (5 tests); `auth-session.test.ts` › `saves the re-sign-in record …` | `npm test` |
| ID-01 sign-up | `sign-in.spec.ts` › `ID-01: Create account asks Keycloak for the registration page`; `e2e-integration/sign-in.spec.ts` › `ID-01: …` | both |
| ID-02 callback in another tab | `multi-tab.spec.ts` › `ID-02: a sign-in that ends in another tab still completes` | `npm run test:e2e` |
| ID-08 no password field in the app | `sign-in.spec.ts` › `ID-08: the app never shows a password field` | `npm run test:e2e` |
| Open redirect protection | `return-to.test.ts` › `rejects open-redirect inputs` | `npm test` |
| License and bundle | `npm run check:licenses`, `npm run check:bundle` | `npm run verify` |

---

## 8. Open questions

**Answered on 18 December 2026: option A (the recommended option) for all fifteen questions.** The steps
above implement these answers, and Step 1.1 records them in the TRD.
Markers: **TRD unclear**, **Contract unclear**, **Suggestion** (a design that differs from the TRD), **Process**.

### Q1 — Refresh window: 60–70 s or 50–60 s before expiry? (TRD unclear)

TRD 7.2.3 says "refresh when the access token has ≤ 60 s left, plus a random 0–10 s jitter … about every 4
minutes". The development guide's unit test says "refresh scheduled between **50 and 60 s** before expiry",
but its e2e test says "advance **4 minutes** → exactly one token request". With a 300 s token these do not fit
together: a 50–60 s window fires 240–250 s after issue, so after exactly 4 minutes most runs have **no**
refresh yet.

- **A (recommended):** plan the refresh **60–70 s** before expiry (240 → 230–240 s after issue). The "≤ 60 s"
  rule stays as the check before every request (a late timer in a background tab). The 4-minute e2e test
  works as written.
- **B:** 50–60 s before expiry; the e2e test advances 4 min 10 s.

Plan changes: A as written. B changes one line in `refreshDelayMs` (Step 2.2), the unit test name and
numbers, and `fastForward('04:10')` in Steps 8.1–8.3.

Answer: **A** (owner, 18 December 2026). Plan the refresh 60 s plus a random 0–10 s before expiry:
60–70 s before expiry, which is **230–240 s after issue** for a 300 s token (`refreshDelayMs`, Step 2.2).
Keep the "≤ 60 s left" check before every request (`needsRefresh`, Step 3.2) for timers that fire late in
background tabs. The 4-minute e2e tests stay as written (`fastForward('04:00')`, Steps 8.1–8.3). Step 1.1
records the window in TRD 7.2.3; the development guide's F1 deliverable now says 60–70 s.

### Q2 — Use `OidcClient` instead of `UserManager`? (Suggestion)

TRD 7.2.3 names `UserManager` with `userStore: new WebStorageStateStore({ store: localStorage })` and its
timers turned off. Reading the 3.5.0 source shows three problems: (1) `UserManager` still starts
`setInterval` timers (every ≤ 5 s) for its "access token expiring/expired" events whenever it loads a user,
even with `automaticSilentRenew: false` and `monitorSession: false` — so "turn off the library's own timers"
cannot be done fully; (2) its user store names the key itself (`oidc.user:<authority>:<client>`), so
`lalo.auth.v1` needs an adapter that ignores the library's key, and `UserManager` caches and raises events on
its own copy; (3) it adds 6.7 KiB gzip over `OidcClient` (17.1 vs 10.4 KiB).

- **A (recommended):** `OidcClient` for the protocol only (authorize URL with PKCE, state store, code exchange,
  refresh grant, end-session endpoint). `AuthSession` owns the token set, the timers and the events. The
  library's `oidc.*` state goes through a new prefix store in `storage.ts` (so `storage.ts` stays the only
  module that touches Web Storage) — this is a small extension of the `StorageKeys` rule in `AGENTS.md`;
  please confirm it.
- **B:** `UserManager` as in the TRD; accept its interval timers; write a `StateStore` adapter for the user key.

Plan changes: A as written (TRD 7.2.3 and FE-ADR-002 text change in Step 1.1). B rewrites Step 4.4 and adds
work to Step 3.x to keep `UserManager`'s user copy in sync with `lalo.auth.v1` across tabs.

Answer: **A** (owner, 18 December 2026). Use `OidcClient` for the protocol only: discovery, the authorize
URL with PKCE `S256`, the state store, the code exchange, the refresh grant and the end-session endpoint
(Step 4.4). `AuthSession` owns the token set (`lalo.auth.v1`), the timers and the events; no `UserManager`.
The library's `oidc.*` state goes through the prefix store in `storage.ts` (Step 1.3). The owner confirms
this extension of the `StorageKeys` rule: Step 1.1 adds it to `AGENTS.md` and rewrites the library bullets
of TRD 7.2.3 and the FE-ADR-002 decision text.

### Q3 — Sign out with a form POST to Keycloak? (Suggestion)

TRD 7.2.4 says `signoutRedirect({ id_token_hint })`: a GET with the **ID token in the URL**. That breaks your
rule "no token in any URL": the token lands in the browser history and in Keycloak's (and later Traefik's)
access logs. OpenID RP-Initiated Logout requires providers to accept POST, and our CSP already allows
`form-action` to the identity provider (`config/security-headers.ts`).

- **A (recommended):** a hidden form POST with `id_token_hint`, `client_id`, `post_logout_redirect_uri`
  (Step 4.4). No token in any URL.
- **B:** GET with `id_token_hint` (library default). Simpler; token in the URL.
- **C:** GET without `id_token_hint`, with `client_id`: Keycloak then shows a "Do you want to log out?" page.

Plan changes: A as written. B/C change `submitSignOut` to `location.assign(url)` and the e2e assertion on
the logout method.

Answer: **A** (owner, 18 December 2026). Sign out with a hidden form POST to Keycloak's end-session
endpoint with `id_token_hint`, `client_id` and `post_logout_redirect_uri` (`submitSignOut`, Step 4.4). The
ID token never goes into a URL. Step 8.2 asserts that the only logout request is a POST; Step 1.1 changes
the sign-out row of TRD 7.2.4.

### Q4 — `response_mode=fragment` for the authorization response? (Suggestion)

With the default (`query`), Keycloak redirects to `/callback?code=…&state=…&session_state=…`. The browser sends
that URL to our web server, so the code, the state and Keycloak's session id end up in the static server and
edge access logs (W1). PKCE makes a logged code useless, so this is not a break — but `fragment` mode keeps them
out of every server, exactly like the invitation token (TRD 10.5). Keycloak and `oidc-client-ts` both support
it; the boot guard handles both.

- **A (recommended):** `response_mode: 'fragment'`.
- **B:** `query` (the common default).

Plan changes: A as written. B: one setting in Step 4.4; the privacy test (Step 8.3) must then exclude the
first `GET /callback` document request, which will contain the code.

Answer: **A** (owner, 18 December 2026). Set `response_mode: 'fragment'` (Step 4.4). Code, state and
`session_state` come back in the fragment, which the browser never sends to a server, so they stay out of
the web server and edge access logs. The boot guard still accepts a query callback (Step 6.1). Steps 6.5
and 8.3 assert fragment mode; Step 1.1 records it in TRD 7.2.4.

### Q5 — `lalo.reauth.v1`: bind it to the user, and what is the draft? (TRD unclear)

TRD 7.2.5 keeps "`returnTo` and the current composer draft" for 10 minutes but does not say **for whom**. On a
shared computer, person B could sign in after person A's session ended and get A's draft and page. The
composer does not exist for real until F4, and its draft is per conversation.

- **A (recommended):** store `userId` (the Keycloak `sub`, not personal data) and restore only for the same
  user; the draft is `{ orgId, conversationId, text }` of the **open** conversation; F1 ships the hook
  (`setDraftSource`, `takeRestoredDraft`) and no source; F4/F7 connect the composer.
- **B:** as the TRD text: restore for whoever signs in next.

Plan changes: A as written (Steps 2.4, 4.2). B removes the `userId` check.

Answer: **A** (owner, 18 December 2026). `lalo.reauth.v1` stores the Keycloak `userId` (`sub`) and is
restored only when the same user signs in again; for anyone else it is deleted unread. The draft is
`{ orgId, conversationId, text }` of the open conversation. F1 ships the hooks (`setDraftSource`,
`takeRestoredDraft`) without a source; F4/F7 connect the composer (Steps 2.4, 4.2, 4.3). Step 1.1 updates
TRD 7.2.5 and 10.7.

### Q6 — What does tab B show when tab A signs out? (TRD unclear)

TRD 7.2.5 lists "another tab signs out" as a session-end cause, so tab B shows "Your session ended. Sign in
again." Tab B cannot tell a sign-out from a session end in tab A (both remove the key) unless tab A writes a
marker. The deliverable only says "page B is signed out".

- **A (recommended):** as the TRD: the session-ended screen. It tells a person with unsent work in tab B what
  happened, and needs no marker.
- **B:** a quieter "You signed out" screen in tab B; tab A writes a short "signed out" marker instead of only
  removing the key.

Plan changes: A as written. B adds a marker value to `lalo.auth.v1` handling (Steps 4.1, 4.3) and changes the
assertion in Step 8.2.

Answer: **A** (owner, 18 December 2026). When tab A signs out, tab B shows the standard "Your session
ended. Sign in again." screen. No marker value: tab B reacts to the removed `lalo.auth.v1` key (Step 4.1).
Step 8.2 asserts it; Step 1.1 notes it in TRD 7.2.4.

### Q7 — A different person signs in in another tab (TRD gap)

Tab A is signed in as Mehmet; in tab B someone signs out and signs in as Ines. Tab A receives Ines's token set
through the storage event. The TRD does not say what tab A does; without care, tab A would show Mehmet's
cached data with Ines's token.

- **A (recommended):** when the `sub` changes, run the teardown hooks (clear the query cache, later stop
  real-time) and remount the signed-in tree (`key={userId}`); then bootstrap again as Ines. Add one sentence
  to TRD 7.2.5.
- **B:** treat it as a session end in tab A (show "Your session ended").

Plan changes: A as written (Steps 4.1, 6.4). B: `#adopt` calls `#end('otherTab', false)` on a user change.

Answer: **A** (owner, 18 December 2026). When a `storage` event brings a token set with a different `sub`,
the tab runs the teardown hooks (clear the query cache; F5 adds "stop real-time" before it), remounts the
signed-in tree with `key={userId}` and bootstraps again (`GET /v1/me`) as the new user (Steps 4.1, 6.4).
Step 1.1 adds one sentence to TRD 7.2.5.

### Q8 — Compare-and-end on `invalid_grant` (TRD gap, Suggestion)

Browsers do not promise that a `localStorage` write in tab A is visible to tab B at the very moment the Web Lock
moves to tab B (tabs can run in different processes). If tab B reads the old set inside the lock, it sends
the old refresh token, gets `invalid_grant`, and by TRD 7.2.5 would **end the session for all tabs** — while
tab A holds a perfectly good new set. The round trip to Keycloak is far longer than the storage sync, so
reading again after the error almost always shows the new set.

- **A (recommended):** on `invalid_grant`, read the token set again; end the session only if the stored
  refresh token is still the one that failed (Step 3.3). Add one sentence to TRD 7.2.3.
- **B:** end at once, as the TRD says.

Plan changes: A as written. B removes four lines and one unit test.

Answer: **A** (owner, 18 December 2026). On `invalid_grant`, read `lalo.auth.v1` again inside the lock. End
the session only if the stored refresh token is still the one that failed; otherwise adopt the newer set
(compare-and-end, Step 3.3, with its unit test). Step 1.1 adds one sentence to TRD 7.2.3.

### Q9 — How does `npm run test:integration` serve the app? (TRD unclear)

The redirect URI and the web origin of `lalo-web` allow only `http://127.0.0.1:3000`, so the integration tests
must use port 3000. TRD 9.4 does not say whether that is the dev server or the production build.

- **A (recommended):** build, then `vite preview --port 3000` (production build, production CSP, same `/v1`
  proxy); reuse a server that already runs on port 3000 (for example your `npm run dev`); two projects, LTR
  and RTL; one worker.
- **B:** always `npm run dev` (faster start, no CSP check).
- **C:** like A but only LTR (half the Keycloak sign-ins).

Plan changes: A as written (Step 9.1). B/C change the `webServer` command or the project list.

Answer: **A** (owner, 18 December 2026). `npm run test:integration` builds the app and serves it with
`vite preview --port 3000` (production build, production CSP, the same `/v1` proxy), or reuses a server that
already runs on port 3000 (for example `npm run dev`). Two projects (LTR and RTL), one worker (Step 9.1).
Step 9.4 records this in TRD 9.4 and the README.

### Q10 — BC-01 is not committed in the backend (Process, FQ-02)

The two BC-01 lines (`webOrigins`, `post.logout.redirect.uris`) and BC-02 are **uncommitted changes on
`main`** in `../lalo-backend`, and `docs/platform-handoff.md` has no "local only" entry for them (local setup
guide Step 7.3). Integration tests pass only when Keycloak was recreated after that change. Agents in this
repository do not change the backend repository.

- **A (recommended):** you commit them in `lalo-backend` on a branch (`web/local-client`, as the setup guide
  says), add the platform-handoff lines, and merge before PR 09. I add a check to the integration global
  setup: a CORS preflight to the token endpoint must return `Access-Control-Allow-Origin:
  http://127.0.0.1:3000`, with a message that points to Step 7 of the setup guide.
- **B:** keep them uncommitted for now; the integration README says so.

Plan changes: A adds the preflight check to Step 9.1. B: only a README note.

Answer: **A** (owner, 18 December 2026). BC-01 and BC-02 must be committed in `lalo-backend` on branch
`web/local-client`. Status on 18 December 2026: done in commit `2c3946f` ("add needed web origins and
sign-out redirect"), and `docs/platform-handoff.md` has the two "local only" rows and the BC-07 platform
task. Still to do before PR 09: merge the branch (or have it checked out) and recreate the Keycloak
container. The integration global setup (Step 9.1) sends a CORS preflight to the token endpoint and stops
with a pointer to Step 7 of the local setup guide unless the answer has `Access-Control-Allow-Origin:
http://127.0.0.1:3000`. Step 1.1 marks FQ-02 as answered.

### Q11 — What does `404 NOT_FOUND` on `GET /v1/me` mean? (Contract unclear)

The contract lists `404 NOT_FOUND` for `GET /v1/me`; backend TRD 8.1 and 9.2 do not say when it happens
(perhaps a deleted profile, USR-06, milestone 20?). The app needs to know whether to show the generic error,
the profile-conflict screen, or to end the session.

- **A (recommended):** until the backend answers, treat it like any unexpected error (route error page with
  the `traceId`), and ask the backend team to document it in TRD 9.2/9.5.
- **B:** treat it as "account gone": end the session with a specific message (needs a new string and a TRD
  7.9 row).

Plan changes: none for A (Step 7.2 already throws unknown errors). B adds a branch in `SignedInGate` and an
e2e test.

Answer: **A** (owner, 18 December 2026). Until the backend documents it, `404 NOT_FOUND` on `GET /v1/me` is
an unexpected error: `SignedInGate` throws it to the route error page, which shows the `traceId` (Step 7.2).
Ask the backend team to document when it happens in backend TRD 9.2/9.5; Step 1.1 records the request as
BC-09 and adds a TRD 7.9 row.

### Q12 — Fixed callback paths in the runtime config? (TRD unclear)

`config.json` has `oidc.redirectPath` and `oidc.postLogoutRedirectPath`, but the routes are fixed by TRD 8.1,
and the boot guard runs before `config.json` is loaded. A different value would silently break sign-in.

- **A (recommended):** keep the fields (they document what Keycloak must allow), but the schema accepts only
  `/callback` and `/signed-out` (Step 1.4). Also reject `offline_access` in `scope` (TRD 10.2 says "never").
- **B:** make the routes follow the config: the guard reads a second copy of the path from `index.html` or a
  build-time constant.

Plan changes: A as written. B replaces Step 1.4 and changes Step 6.1.

Answer: **A** (owner, 18 December 2026). Keep `oidc.redirectPath` and `oidc.postLogoutRedirectPath` in
`config.json` as the record of what Keycloak must allow, but the schema accepts only `/callback` and
`/signed-out`, and it rejects `offline_access` in `oidc.scope` (Step 1.4). A wrong value fails at boot with
the config error screen. Step 1.1 updates TRD 10.2.

### Q13 — Send the UI language to Keycloak (`ui_locales`)? (Suggestion)

Keycloak can show its pages in the app's language if the app sends `ui_locales=fa`. The local realm supports
only `en` today, so nothing changes yet; a Persian Keycloak theme and `supportedLocales` are backend/platform
work.

- **A (recommended):** send `ui_locales` with the current UI language now (one line in Step 4.4); record a
  follow-up for the backend: add `fa` to `supportedLocales` and a translated theme.
- **B:** do not send it in Phase 1.

Answer: **A** (owner, 18 December 2026). Send `ui_locales` with the active UI language in the authorization
request (Step 4.4). The local realm supports only `en`, so Keycloak stays English for now. Follow-up for the
backend: add `fa` to `supportedLocales` of realm `lalo`, with a translated login and email theme; Step 1.1
records it as BC-08 in TRD section 11. When BC-08 lands, the Keycloak labels in the RTL integration project
change (Step 9.2).

### Q14 — What does a signed-in user see in F1? (TRD unclear)

TRD 8.1: `/` is "start page (signed out) or redirect to the last organization" — the organization part is
F2. F1 needs something to show (the integration test asserts the display name).

- **A (recommended):** a minimal signed-in home: "You are signed in", the display name from `GET /v1/me`, and
  Sign out (Step 7.2). F2 replaces it with the redirect and the app shell.
- **B:** a list of the user's organizations from `memberships` already in F1 (more UI, overlaps F2).

Answer: **A** (owner, 18 December 2026). F1 shows a minimal signed-in home: "You are signed in", the display
name from `GET /v1/me` and a Sign out button (Steps 6.4, 7.2). F2 replaces it with the redirect to the last
organization and the app shell. Step 1.1 notes this in the TRD 8.1 row for `/`.

### Q15 — Security sign-off (FQ-06) and BC-06 (Process)

FE-ADR-002 is "Proposed" and needs the security sign-off (FQ-06); the development guide allows it "during the
milestone". BC-06 (backend TRD 12.1 "Web clients (later): use a BFF…" → point to FE-ADR-002) is a change in
the backend documents.

- **A (recommended):** implement F1 now; keep FE-ADR-002 "Proposed"; before PR 09 you send the security
  reviewer this plan's Design section plus answers Q2, Q3, Q4 and Q8; you make the BC-06 edit in the backend
  repository. If security asks for a BFF, only `features/auth` and the API middleware change (TRD 7.2.6).
- **B:** pause after PR 05 until the sign-off.

Answer: **A** (owner, 18 December 2026). Implement F1 now; FE-ADR-002 stays "Proposed" until security signs
off (FQ-06). Before PR 09 you send the security reviewer [section 4 (Design)](#4-design) and the answers to
Q2, Q3, Q4 and Q8. BC-06 is done in the backend repository: backend TRD 0.3.19 §12.1 now points web clients
to FE-ADR-002 and keeps the BFF as the fallback, and TQ-02 is deferred. If security asks for a BFF, only
`features/auth` and the API middleware change (TRD 7.2.6).

---

## 9. Reports

**F1 Done — 19 December 2026.** The nine local branches run from `mf1/pr01` to `mf1/pr09`.
The owner confirmed the Q15 handoff before PR 09. Security sign-off is still pending (FQ-06).

Filled after each PR: what changed, the `npm run verify` table, follow-ups.

### PR 01 — Verified

Recorded the approved choices and pinned oidc-client-ts 3.5.0. The [GitHub issue list](https://github.com/authts/oidc-client-ts/issues) showed 122 issues in the available snapshot. Tabs can watch shared keys. Boot rejects unexpected callback paths and offline access. Security sign-off remains open.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '0.7'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.2'   │
│ 2       │ 'lint'            │ 'passed' │ '2.8'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.3'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '1.4'   │
│ 7       │ 'build'           │ 'passed' │ '0.4'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '4.6'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 02 — Verified

Added token checks and a refresh timer calculation. Local return paths are checked after URL parsing. Only the same user can recover a draft once within ten minutes. The composer will supply drafts in F4/F7.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '0.7'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.2'   │
│ 2       │ 'lint'            │ 'passed' │ '2.9'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.3'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.1'   │
│ 7       │ 'build'           │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '4.4'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 03 — Verified

A tab waits for the shared lock and reads the latest token before refreshing. A delayed response cannot restore a signed-out session. Tests cover rotation, rejection, timing, offline recovery and retries. Browser wiring follows in PR 04.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '0.8'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.2'   │
│ 2       │ 'lint'            │ 'passed' │ '3.1'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.1'   │
│ 7       │ 'build'           │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '4.5'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 04 — Verified

Tabs react to sign-in, user changes and session end. Cleanup reads the draft first. Sign-out posts the ID token in a hidden form. The browser tests in PRs 06–08 will exercise the protocol.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '1.0'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.5'   │
│ 2       │ 'lint'            │ 'passed' │ '4.3'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.5'   │
│ 7       │ 'build'           │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '6.0'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 05 — Verified

Protected calls reuse the original request body and key on retry. Public previews omit credentials. A user change cancels the retry. Added a shared client provider and a typed response helper pending backend required fields (FQ-03).

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '0.8'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.3'   │
│ 2       │ 'lint'            │ 'passed' │ '3.2'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.3'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.0'   │
│ 7       │ 'build'           │ 'passed' │ '0.4'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '4.4'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 06 — Verified

The callback guard clears the address bar before boot. Protected routes show sign-in, while invitations and preview remain public. Mocked browser tests exercise PKCE, registration, return paths and form logout. FQ-04 covers Persian copy review. Profile loading follows in PR 07.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '1.0'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.4'   │
│ 2       │ 'lint'            │ 'passed' │ '3.5'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.3'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.5'   │
│ 7       │ 'build'           │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '5.8'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 07 — Verified

The home page shows the profile name from GET /v1/me. Email verification retries with a new token. Profile conflicts offer sign-out. Unexpected errors show the trace ID until BC-09 clarifies 404 responses.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '0.8'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.4'   │
│ 2       │ 'lint'            │ 'passed' │ '3.5'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.7'   │
│ 7       │ 'build'           │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '6.8'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 08 — Verified

Two tabs share one refresh and both react to rejection or logout. The email-link test returns the original tab to the app origin before the second tab finishes registration. Privacy checks cover app and API URLs, console output and leftover OIDC keys. Real Keycloak remains for PR 09.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '0.9'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.4'   │
│ 2       │ 'lint'            │ 'passed' │ '3.7'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.3'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.3'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.5'   │
│ 7       │ 'build'           │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '8.0'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

### PR 09 — Verified

Added the integration suite, setup checks and documentation. Backend main contains 2c3946f. After the approved reset, startup and seed, the live token endpoint allowed http://127.0.0.1:3000. All 10 integration tests passed in English and Persian, including one real refresh across two tabs and profile reloads in both. The final gate passed 149 unit and component tests and 62 browser tests. Integration recording is off to protect credentials.

Follow-up for the Keycloak theme owner — registration renders the email form without a password input. Its inline script calls addEventListener on that missing input. The integration fixture annotates this specific Keycloak exception during ID-01. It still fails on Lalo errors. Guard the listener when the input is absent. Registration was opened without submitting a new account.

```text
npm run verify
┌─────────┬───────────────────┬──────────┬─────────┐
│ (index) │ step              │ result   │ seconds │
├─────────┼───────────────────┼──────────┼─────────┤
│ 0       │ 'format'          │ 'passed' │ '1.1'   │
│ 1       │ 'typecheck'       │ 'passed' │ '1.8'   │
│ 2       │ 'lint'            │ 'passed' │ '4.4'   │
│ 3       │ 'rtl-classes'     │ 'passed' │ '0.0'   │
│ 4       │ 'api-types'       │ 'passed' │ '0.4'   │
│ 5       │ 'licenses'        │ 'passed' │ '0.4'   │
│ 6       │ 'unit-tests'      │ 'passed' │ '2.7'   │
│ 7       │ 'build'           │ 'passed' │ '0.5'   │
│ 8       │ 'bundle-size'     │ 'passed' │ '0.0'   │
│ 9       │ 'e2e (LTR + RTL)' │ 'passed' │ '8.6'   │
└─────────┴───────────────────┴──────────┴─────────┘

✔ verify passed.
```

**Milestone done when:** all rows of section 7 pass; `npm run verify` passes on the last PR;
`npm run test:integration` passes against a clean local stack (`make reset && make up && make run && make
seed`) with `lalo-backend` branch `web/local-client` merged (Q10); the security review package went out
before PR 09 (Q15); the TRD and changelog reflect the answers; the development guide's "At a glance" row for F1 says
**Done**.
