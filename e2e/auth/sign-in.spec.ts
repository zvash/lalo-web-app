import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi } from '../support/fake-api';
import { signIn } from '../support/auth-flow';
test('ID-03: signs in through Keycloak and comes back without code or state in the URL', async ({
  context,
  page,
  t,
  expectNoA11yViolations,
}) => {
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
  await test.step('Q1: the sign-in redirect sends no ui_locales', () => {
    expect(keycloak.authorizeParams?.has('ui_locales')).toBe(false);
  });
  await expectNoA11yViolations(page);
});
test('ID-08: the app never shows a password field', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading')).toBeVisible();
  await expect(page.locator('input[type=password]')).toHaveCount(0);
});
test('ID-01: Create account asks Keycloak for the registration page', async ({
  page,
  context,
  t,
}) => {
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await new FakeApi().install(context);
  await page.goto('/?view=1');
  await page.getByRole('button', { name: t('home.createAccount') }).click();
  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
  expect(keycloak.authorizeParams?.get('prompt')).toBe('create');
  expect(new URL(page.url()).search).toBe('?view=1');
});
test('ID-04: signs out with a form POST', async ({ page, context, t, expectNoA11yViolations }) => {
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  await page.getByRole('button', { name: t('auth.signOut') }).click();
  await expect(page.getByRole('heading', { name: t('auth.signedOut.title') })).toBeVisible();
  expect(keycloak.logoutRequests.map((r) => r.method)).toEqual(['POST']);
  await expectNoA11yViolations(page);
});
test('ID-03: missing callback offers a way back', async ({ page, t, expectNoA11yViolations }) => {
  await page.goto('/callback');
  await expect(page.getByRole('heading', { name: t('auth.callback.failedTitle') })).toBeVisible();
  await expectNoA11yViolations(page);
});
