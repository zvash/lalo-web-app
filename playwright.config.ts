import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests (TRD section 9.5).
 *
 * - The "mocked" tests run against the production build (`vite preview`, port 4173) with the
 *   production security headers. They mock HTTP with page.route() and WebSockets with
 *   page.routeWebSocket(). They need no backend.
 * - Each test runs twice: in English (LTR) and in Persian (RTL).
 * - Set PW_CHANNEL=chrome to use an installed Google Chrome instead of the Playwright build.
 */
const channel = process.env.PW_CHANNEL;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  ...(isCI ? { workers: 2 } : {}),
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    { name: 'chromium-ltr', use: { ...devices['Desktop Chrome'], locale: 'en-US' } },
    { name: 'chromium-rtl', use: { ...devices['Desktop Chrome'], locale: 'fa-IR' } },
    { name: 'firefox-ltr', use: { ...devices['Desktop Firefox'], locale: 'en-US' } },
    { name: 'webkit-rtl', use: { ...devices['Desktop Safari'], locale: 'fa-IR' } },
    { name: 'mobile-chromium-rtl', use: { ...devices['Pixel 7'], locale: 'fa-IR' } },
  ],
  webServer: {
    command: 'npx vite preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !isCI,
    timeout: 60_000,
  },
});
