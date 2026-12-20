import type { Page } from '@playwright/test';
import { expect, type Translate } from '../../e2e/support/fixtures';
import { LOCAL_PASSWORD } from './backend';
export const password = (page: Page) => page.getByLabel('Password', { exact: true });
export const resetLink = (page: Page) => page.getByRole('link', { name: /forgot password/i });
export const registration = (page: Page) =>
  page.getByRole('heading', { name: /register|create account/i });
// Keycloak uses English. Check the names
// with `npx playwright codegen http://127.0.0.1:3000` when Keycloak is upgraded.
export async function signInOnKeycloak(page: Page, t: Translate, email: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await page.waitForURL(/^http:\/\/localhost:8180\/realms\/lalo\//);
  await page.getByLabel('Email').fill(email);
  await password(page).fill(LOCAL_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/(o\/[0-9a-f-]{36}|orgs)$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
export const registrationEmail = (page: Page) =>
  page.locator('#kc-register-form').getByLabel(/email/i);

// e2e-integration/support/keycloak.ts — additions (check the labels with `npx playwright codegen` after a Keycloak upgrade)
export async function registerOnKeycloak(
  page: Page,
  person: { email: string; firstName: string; lastName: string },
) {
  const form = page.locator('#kc-register-form');
  await expect(form).toBeVisible();
  await form.getByLabel('First name').fill(person.firstName);
  await form.getByLabel('Last name').fill(person.lastName);
  await form.getByLabel('Email').fill(person.email);
  if (await form.locator('#password').isVisible()) {
    await form.locator('#password').fill(LOCAL_PASSWORD);
    await form.locator('#password-confirm').fill(LOCAL_PASSWORD);
  }
  await form.locator('[type=submit]').click();
  await expect(
    page.getByText(/verify your email|email verification|verification link/i).first(),
  ).toBeVisible();
}

export async function finishVerification(page: Page, t: Translate, email: string) {
  // Some Keycloak themes ask for a password only after email verification.
  const update = page.locator('#kc-passwd-update-form');
  if (await update.isVisible()) {
    await update.locator('[name=password-new]').fill(LOCAL_PASSWORD);
    await update.locator('[name=password-confirm]').fill(LOCAL_PASSWORD);
    await update.locator('[type=submit]').first().click();
  }
  const join = page.getByLabel(t('invite.username'));
  const signIn = page.getByRole('button', { name: t('home.signIn') });
  const back = page.getByRole('link', { name: /back to application|proceed/i });
  const login = page.getByLabel('Email', { exact: true });
  await expect(join.or(signIn).or(back).or(login).first()).toBeVisible();
  if (await back.isVisible()) await page.goto('/invite');
  await expect(join.or(signIn).or(login).first()).toBeVisible();
  if (await signIn.isVisible()) await signIn.click();
  await expect(join.or(login).first()).toBeVisible();
  if (await login.isVisible()) {
    await login.fill(email);
    await password(page).fill(LOCAL_PASSWORD);
    await page.getByRole('button', { name: 'Sign In' }).click();
  }
  await expect(join).toBeVisible();
  await expect(page).toHaveURL(/\/invite$/);
}
