import { expect, test } from './support/fixtures';

test.describe('app start', () => {
  test('Q1: the UI is English and left to right on every page', async ({
    page,
    t,
    expectNoA11yViolations,
  }) => {
    for (const path of ['/', '/dev/preview', '/signed-out']) {
      await page.goto(path);
      await expect(page).toHaveTitle(t('app.name'));
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    }
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: t('home.title') })).toBeVisible();
    await expect(page.getByRole('combobox')).toHaveCount(0); // no language picker
    await expectNoA11yViolations(page);
  });

  test('FE-ADR-018: missing settings show a neutral start error', async ({
    page,
    t,
    allowConsoleErrors,
    expectNoA11yViolations,
  }) => {
    allowConsoleErrors(/^Configuration error RuntimeConfigError$/);
    await page.route('**/config.json', (route) => route.fulfill({ json: {} }));
    await page.goto('/');
    await expect(page).toHaveTitle(t('error.configTitle'));
    await expect(page.getByRole('heading', { name: t('error.configTitle') })).toBeVisible();
    await expect(page.getByText(t('error.configBody'))).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('sends the production security headers', async ({ request }) => {
    const response = await request.get('/');
    const csp = response.headers()['content-security-policy'] ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(response.headers()['referrer-policy']).toBe('no-referrer');
  });

  test('shows a not-found page for unknown routes', async ({ page, t }) => {
    await page.goto('/no/such/page');
    await expect(page.getByRole('heading', { name: t('notFound.title') })).toBeVisible();
  });
});
