import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi } from '../support/fake-api';
import { signIn } from '../support/auth-flow';
test('ID-03: a 401 refreshes the token once and the app loads', async ({
  context,
  page,
  t,
  expectNoA11yViolations,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 401/); // Chromium logs the expected 401 as a console error
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  const api = new FakeApi();
  api.rejectFirstToken = true; // 401 for the first access token only
  await api.install(context);

  await signIn(page, t);

  expect(keycloak.refreshCount()).toBe(1);
  expect(api.meRequests.map((r) => r.status)).toEqual([401, 200]);
  await expect(page.getByText('Mehmet', { exact: true })).toBeVisible();
  await expect(page.getByText('Mehmet')).toHaveAttribute('dir', 'auto');
  await expectNoA11yViolations(page);
});
for (const [title, status, code, heading] of [
  ['ID-12: a second 401 ends the session', 401, 'UNAUTHENTICATED', 'auth.sessionEnded.title'],
  [
    'EMAIL_NOT_VERIFIED: Try again gets a new token and opens the app',
    403,
    'EMAIL_NOT_VERIFIED',
    'auth.emailNotVerified.title',
  ],
  [
    'PROFILE_EMAIL_CONFLICT: shows support and sign out',
    409,
    'PROFILE_EMAIL_CONFLICT',
    'auth.profileConflict.title',
  ],
] as const) {
  test(title, async ({ context, page, t, allowConsoleErrors, expectNoA11yViolations }) => {
    allowConsoleErrors(new RegExp('status of ' + String(status) + '\\b'));
    const keycloak = new FakeKeycloak();
    await keycloak.install(context);
    const api = new FakeApi();
    api.rejectAll = status === 401;
    api.problem = { status, code };
    await api.install(context);
    await page.goto('/');
    await page.getByRole('button', { name: t('home.signIn') }).click();
    await expect(page.getByRole('heading', { name: t(heading) })).toBeVisible();
    await expectNoA11yViolations(page);
    if (status === 401) {
      expect(api.meRequests.map((r) => r.status)).toEqual([401, 401]);
      expect(keycloak.refreshCount()).toBe(1);
    } else {
      await expect(page.getByRole('button', { name: t('auth.signOut') })).toBeVisible();
    }
    if (status === 403) {
      await expect(
        page.getByRole('link', { name: t('auth.emailNotVerified.account') }),
      ).toHaveAttribute('rel', 'noopener noreferrer');
      await page.getByRole('button', { name: t('auth.emailNotVerified.retry') }).click();
      await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
      expect(keycloak.refreshCount()).toBe(1);
      expect(api.meRequests.map((r) => r.status)).toEqual([403, 200]);
      await expectNoA11yViolations(page);
    }
  });
}
