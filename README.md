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

| Command                  | What it does                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `npm run dev`            | Dev server on 127.0.0.1:3000. Proxies `/v1` (REST and WebSocket) to the backend on 127.0.0.1:8080. |
| `npm run verify`         | All checks. Run it before every pull request.                                                      |
| `npm run verify:fast`    | All checks except build and end-to-end tests.                                                      |
| `npm test`               | Unit and component tests (Vitest).                                                                 |
| `npm run test:e2e`       | Build, then end-to-end tests in Chromium, English (LTR) and Persian (RTL).                         |
| `npm run test:e2e:all`   | Also Firefox, WebKit and a mobile viewport. Run `npx playwright install` first.                    |
| `npm run contracts:sync` | Copy the API contracts from `../lalo-backend/api`. Then `npm run api:generate`.                    |
