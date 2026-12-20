import { expect, test } from '../e2e/support/fixtures';
import {
  registrationEmail,
  password,
  registration,
  resetLink,
  signInOnKeycloak,
} from './support/keycloak';
import { displayNameOf, profileOf } from './support/backend';
test('ID-03: Mehmet signs in on the real Keycloak page and sees his organization username', async ({
  page,
  t,
  request,
  expectNoA11yViolations,
}) => {
  const expected = await displayNameOf(request, 'mehmet@acme.test'); // the backend's answer, not a guess
  await signInOnKeycloak(page, t, 'mehmet@acme.test');

  await expect(page.getByRole('heading', { level: 1, name: 'Acme Design' })).toBeVisible();
  await expect(page.getByText(expected, { exact: true })).toHaveCount(0);
  await expect(page.getByText('@mehmet', { exact: true })).toBeVisible();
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

test('USR-05: mixed-case and lowercase email sign-ins open the same Lalo account', async ({
  page,
  t,
  request,
  expectNoA11yViolations,
}) => {
  const email = 'mehmet@acme.test';
  const expected = await profileOf(request, email);
  const me = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/v1/me' &&
      response.request().method() === 'GET' &&
      response.ok(),
  );
  await signInOnKeycloak(page, t, 'MeHmEt@AcMe.TeSt');
  const profile: unknown = await (await me).json();
  // Keep the response and personal details out of assertion failures.
  expect(
    typeof profile === 'object' &&
      profile !== null &&
      'userId' in profile &&
      profile.userId === expected.userId &&
      'email' in profile &&
      profile.email === expected.email &&
      expected.email.toLowerCase() === email,
  ).toBe(true);
  await expectNoA11yViolations(page);
});
