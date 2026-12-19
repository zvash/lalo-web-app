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

Open <http://127.0.0.1:3000/dev/preview> for the design preview with sample data. It needs no
backend.

## Commands

| Command                    | What it does                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Dev server on 127.0.0.1:3000. Proxies `/v1` (REST and WebSocket) to the backend on 127.0.0.1:8080.                                                                                                                                                                                                                                                                        |
| `npm run verify`           | All checks. Run it before every pull request.                                                                                                                                                                                                                                                                                                                             |
| `npm run verify:fast`      | All checks except build and end-to-end tests.                                                                                                                                                                                                                                                                                                                             |
| `npm test`                 | Unit and component tests (Vitest).                                                                                                                                                                                                                                                                                                                                        |
| `npm run test:e2e`         | Build, then end-to-end tests in Chromium, English (LTR) and Persian (RTL).                                                                                                                                                                                                                                                                                                |
| `npm run test:e2e:all`     | Also Firefox, WebKit and a mobile viewport. Run `npx playwright install` first.                                                                                                                                                                                                                                                                                           |
| `npm run test:integration` | Tests sign-in and the API in both languages on port 3000. In `../lalo-backend`, apply BC-01 and BC-02 from [local setup step 7](docs/Lalo_frontend_local_development_environment_setup.md), run `make up`, then `make run`. Run `make seed` in another terminal once the backend is ready. The tests reuse an existing server on port 3000 or start a production preview. |
| `npm run contracts:sync`   | Copy the API contracts from `../lalo-backend/api`. Then `npm run api:generate`.                                                                                                                                                                                                                                                                                           |
