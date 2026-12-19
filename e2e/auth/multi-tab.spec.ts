import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi } from '../support/fake-api';
import { signIn } from '../support/auth-flow';
test.describe('session across tabs (TRD 7.2.2, FE-ADR-002)', () => {
  test('ID-03: two tabs make exactly one token request after 4 minutes', async ({
    context,
    page,
    t,
    guardPage,
  }) => {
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
    await expect
      .poll(() =>
        page.evaluate(
          (token) => localStorage.getItem('lalo.auth.v1')?.includes(token ?? 'missing'),
          keycloak.latestAccessToken,
        ),
      )
      .toBe(true);
    await Promise.all([page.reload(), second.reload()]);
    await expect.poll(() => api.meRequests.length).toBe(4);
    expect(api.lastTokens(2).every((t) => t === keycloak.latestAccessToken)).toBe(true);
    // Later, no second refresh from the other tab's old timer.
    await context.clock.fastForward('00:30');
    expect(keycloak.refreshCount()).toBe(1);
  });
});
test('ID-12: a rejected refresh shows "Your session ended. Sign in again." in both tabs', async ({
  context,
  page,
  t,
  guardPage,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 400/); // the token endpoint answers 400 invalid_grant
  await context.clock.install({ time: new Date('2026-12-16T09:00:00Z') });
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  const second = await context.newPage();
  await guardPage(second);
  await second.goto('/');
  await expect(second.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();

  keycloak.refreshAnswer = 'invalid_grant';
  await context.clock.fastForward('04:00');

  for (const tab of [page, second]) {
    await expect(tab.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible();
  }
  expect(await page.evaluate(() => localStorage.getItem('lalo.auth.v1'))).toBeNull();
  await expectNoA11yViolations(page);
});

test('ID-04: signing out in one tab signs out the other tab', async ({
  context,
  page,
  t,
  guardPage,
}) => {
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  const second = await context.newPage();
  await guardPage(second);
  await second.goto('/');
  await expect(second.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();

  await page.getByRole('button', { name: t('auth.signOut') }).click();

  await expect(page.getByRole('heading', { name: t('auth.signedOut.title') })).toBeVisible();
  await expect(second.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible(); // Q6
  expect(keycloak.logoutRequests.map((r) => r.method)).toEqual(['POST']); // Q3: no token in the URL
});
test('ID-02: a sign-in that ends in another tab still completes', async ({
  context,
  page,
  t,
  guardPage,
}) => {
  const keycloak = new FakeKeycloak();
  keycloak.holdCallback = true;
  await keycloak.install(context);
  await new FakeApi().install(context);
  await page.goto('/');
  await page.getByRole('button', { name: t('home.createAccount') }).click();
  await expect.poll(() => Boolean(keycloak.callbackUrl)).toBe(true);
  // Return to the app so the first tab can receive storage events on the app origin.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: t('home.title') })).toBeVisible();
  const second = await context.newPage();
  await guardPage(second);
  await second.goto(keycloak.callbackUrl);
  await expect(second.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
  await page.bringToFront();
  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
  expect(
    await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('oidc.'))),
  ).toBe(false);
});
