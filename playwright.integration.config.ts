import { defineConfig, devices } from '@playwright/test';
/**
 * Integration tests (TRD 9.4, 9.5): the real Keycloak page and the real backend on this computer.
 * Start the local services, run the backend and seed it before testing.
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
  use: { baseURL: 'http://127.0.0.1:3000', trace: 'off', screenshot: 'off', video: 'off' },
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
