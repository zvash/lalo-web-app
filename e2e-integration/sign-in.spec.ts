import { expect, test } from '../e2e/support/fixtures';
import {
  registrationEmail,
  password,
  registration,
  resetLink,
  signInOnKeycloak,
} from './support/keycloak';
import { displayNameOf } from './support/backend';
test('ID-03: Mehmet signs in on the real Keycloak page and sees his display name', async ({
  page,
  t,
  request,
  expectNoA11yViolations,
}) => {
  const expected = await displayNameOf(request, 'mehmet@acme.test'); // the backend's answer, not a guess
  await signInOnKeycloak(page, t, 'mehmet@acme.test');

  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
  await expect(page.getByText(expected, { exact: true })).toBeVisible();
  expect(new URL(page.url()).search + new URL(page.url()).hash).toBe('');
  await expectNoA11yViolations(page);
});
test('ID-01: Create account opens the Keycloak registration page', async ({ page, t }) => {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.createAccount') }).click();
  await expect(registration(page)).toBeVisible();
  await expect(registrationEmail(page)).toBeVisible();
});
test('ID-05: the Keycloak sign-in page offers password reset', async ({ page, t }) => {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(resetLink(page)).toBeVisible();
});
test('ID-04: Sign out ends the Keycloak session', async ({ page, t, expectNoA11yViolations }) => {
  await signInOnKeycloak(page, t, 'mehmet@acme.test');
  await page.getByRole('button', { name: t('auth.signOut') }).click();
  await expect(page.getByRole('heading', { name: t('auth.signedOut.title') })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(password(page)).toBeVisible();
});
