import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';
import en from '../../src/shared/i18n/locales/en.json' with { type: 'json' };
import fa from '../../src/shared/i18n/locales/fa.json' with { type: 'json' };

/**
 * Shared fixtures for end-to-end tests (TRD section 9.5).
 *
 * - `t(key)` returns the UI string in the project's language, so one test checks both
 *   English (LTR) and Persian (RTL). Find elements by role and accessible name.
 * - `expectNoA11yViolations()` runs axe with the WCAG 2.2 AA rules.
 * - Every test fails if the page reports a CSP violation or an uncaught error.
 */
type Messages = typeof en;
const catalogs: Record<string, Messages> = { en, fa };

export type Translate = (key: string, values?: Record<string, string | number>) => string;

function translator(locale: string): Translate {
  const catalog = catalogs[locale.split('-')[0] ?? 'en'] ?? en;
  return (key, values = {}) => {
    const raw = key
      .split('.')
      .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], catalog);
    if (typeof raw !== 'string') throw new Error(`Missing UI string: ${key}`);
    return raw.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? ''));
  };
}

interface Fixtures {
  t: Translate;
  allowConsoleErrors: (pattern: RegExp) => void;
  guardPage: (page: Page) => Promise<void>;
  isRtl: boolean;
  expectNoA11yViolations: (page: Page) => Promise<void>;
}

export const test = base.extend<Fixtures>({
  t: async ({ locale }, use) => {
    await use(translator(locale ?? 'en-US'));
  },
  isRtl: async ({ locale }, use) => {
    await use((locale ?? 'en-US').startsWith('fa'));
  },
  // Playwright needs the empty pattern for a fixture without dependencies.
  // eslint-disable-next-line no-empty-pattern
  expectNoA11yViolations: async ({}, use) => {
    await use(async (page) => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const summary = results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
      }));
      expect(summary).toEqual([]);
    });
  },
  allowConsoleErrors: async ({ context }, use) => {
    const allowed: RegExp[] = [];
    const problems: string[] = [];
    context.on('console', (message) => {
      if (message.type() === 'error' && !allowed.some((pattern) => pattern.test(message.text())))
        problems.push('unexpected console error');
    });
    await use((pattern) => {
      allowed.push(pattern);
    });
    expect(problems).toEqual([]);
  },
  guardPage: async ({ allowConsoleErrors }, use, testInfo) => {
    expect(allowConsoleErrors).toBeDefined();
    const problems: string[] = [];
    const pages: Page[] = [];
    await use(async (page) => {
      pages.push(page);
      // Collect CSP violations inside the page (they do not always reach the console).
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const store = ((window as unknown as { __csp?: string[] }).__csp ??= []);
          store.push(event.violatedDirective);
        });
      });
      page.on('pageerror', (error) => {
        // Integration also visits the external Keycloak theme (F1 step 9.2).
        // Report provider errors separately. An unknown source still fails the test.
        const provider = 'http://localhost:8180/realms/lalo/';
        if (
          testInfo.project.name.startsWith('integration-') &&
          testInfo.title.startsWith('ID-01:') &&
          error.name === 'TypeError' &&
          error.message === "Cannot read properties of null (reading 'addEventListener')" &&
          page.url().startsWith(provider) &&
          error.stack?.split('\n')[1]?.includes(provider)
        ) {
          testInfo.annotations.push({ type: 'Keycloak page error', description: error.name });
          return;
        }
        problems.push(error.name);
      });
    });
    for (const page of pages) {
      const csp = await page
        .evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])
        .catch(() => []);
      expect([...problems, ...csp.map((c) => `csp: ${c}`)]).toEqual([]);
    }
  },
  page: async ({ page, guardPage }, use) => {
    await guardPage(page);
    await use(page);
  },
});
export { expect };
