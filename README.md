# Lalo web app

The browser client for Lalo, a self-hosted team messaging service. React 19, TypeScript (strict),
Vite 8, TanStack Query and Virtual, Tailwind CSS v4, Lexical, DOMPurify, Vitest and Playwright.

## Quick start

You need Node.js 24 LTS (or 22.22 or later) and npm.

```bash
npm ci
npx playwright install chromium   # once, for the end-to-end tests
npm run dev                       # http://127.0.0.1:3000
```

After sign-in, the app opens your last organization if you still belong to it. Otherwise it opens
your first organization. If you have none, the app opens the organization picker. Visit
[/orgs](http://127.0.0.1:3000/orgs) to choose or create an organization. Use **Your profile** in
the sidebar to change your names and time zone.

Open <http://127.0.0.1:3000/dev/preview> for the design preview with sample data. It needs no
backend.

## Commands

| Command                    | What it does                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`              | Dev server on 127.0.0.1:3000. Proxies `/v1` (REST and WebSocket) to the backend on 127.0.0.1:8080.                                                                                                                                                                                                                                                                 |
| `npm run verify`           | All checks. Run it before every pull request.                                                                                                                                                                                                                                                                                                                      |
| `npm run verify:fast`      | All checks except build and end-to-end tests.                                                                                                                                                                                                                                                                                                                      |
| `npm test`                 | Unit and component tests (Vitest).                                                                                                                                                                                                                                                                                                                                 |
| `npm run test:e2e`         | Build, then end-to-end tests in Chromium: one English project with right-to-left content checks (F2 PR 00 removes the Persian RTL project).                                                                                                                                                                                                                        |
| `npm run test:e2e:all`     | Also Firefox, WebKit and a mobile viewport. Run `npx playwright install` first.                                                                                                                                                                                                                                                                                    |
| `npm run test:integration` | Tests sign-in and the API in English on port 3000. In `../lalo-backend`, apply BC-01 and BC-02 from [local setup step 7](docs/Lalo_frontend_local_development_environment_setup.md), run `make up`, then `make run`. Run `make seed` in another terminal once the backend is ready. The tests reuse an existing server on port 3000 or start a production preview. |
| `npm run contracts:sync`   | Copy the API contracts from `../lalo-backend/api`. Then `npm run api:generate`.                                                                                                                                                                                                                                                                                    |

## Invitation integration test

Run `npm run test:integration` against a seeded local development stack. The suite also needs
Mailpit. Set `LALO_MAILPIT_URL` if its HTTP address differs from `http://localhost:8025`.
The startup check calls `/api/v1/info`.

Each run invites a unique local test address, registers a Keycloak account and opens the verification
email in another tab. The test removes the new member from Acme Design and deletes mail for that
address. The account and accepted invitation record remain until the local stack is reset.

## Direct messages

Open Members and choose Message next to an active member. You can also open a conversation
from the sidebar. Use Alt+Up or Alt+Down to move between conversations. Scroll up to load older
messages. Write with Markdown (`**bold**`, `_italic_`, `` `code` ``, a line with three backticks for a code block) or with the
toolbar. Press Up in an empty box to edit your last message; Esc cancels. Unsent text stays in this tab, per conversation, until
you send it, sign out or reload. You can edit or delete your own messages. Failed sends stay in this tab until you retry,
discard them or leave the app. Messages and changes from other browsers appear live. If the connection drops, the app reconnects and checks for missed changes.

Each of the direct message and live delivery tests adds one message to the seeded Mehmet–Ines conversation per run (two for the full suite).
Run either flow with `npm run test:integration -- messages.spec.ts` or `npm run test:integration -- realtime.spec.ts`.

The composer test adds one formatted message to the same conversation per run. Run it alone with
`npm run test:integration -- composer.spec.ts`.

The group test creates one group per run, `Release team <id>`, and leaves it with Mehmet as creator and Ahmed as a member.
Sara can create 20 groups per hour. Run this flow alone with `npm run test:integration -- groups.spec.ts`.

## Search

"Find people" in the sidebar finds active members by the start of a nickname, a username or an email address and opens the
direct message. "Search messages" searches the text of your conversations. Use quotes for an exact phrase. `from:@username`,
`after:2026-11-01` and `before:2026-12-01` become filters when you press Enter. The server allows 30 searches a minute; after
that the page waits and then searches again by itself.

The search test sends one message from Ines to Mehmet per run. It skips itself while the backend has no search endpoints
(backend milestone 17). Run it alone with `npm run test:integration -- search.spec.ts`.

The integration suite may pause between sign-ins to stay within the backend limit of ten live connection tickets per minute.
