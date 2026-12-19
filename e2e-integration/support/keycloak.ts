import type { Page } from '@playwright/test';
import { expect, type Translate } from '../../e2e/support/fixtures';
import { LOCAL_PASSWORD } from './backend';
export const password = (page: Page) => page.getByLabel('Password', { exact: true });
export const resetLink = (page: Page) => page.getByRole('link', { name: /forgot password/i });
export const registration = (page: Page) =>
  page.getByRole('heading', { name: /register|create account/i });
// Keycloak's pages are English: the realm supports only "en". The RTL project sends ui_locales=fa (Q13),
// which Keycloak ignores until BC-08 adds "fa"; then pick the labels per project here. Check the names
// with `npx playwright codegen http://127.0.0.1:3000` when Keycloak is upgraded.
export async function signInOnKeycloak(page: Page, t: Translate, email: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await page.waitForURL(/^http:\/\/localhost:8180\/realms\/lalo\//);
  await page.getByLabel('Email').fill(email);
  await password(page).fill(LOCAL_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
}
export const registrationEmail = (page: Page) =>
  page.locator('#kc-register-form').getByLabel(/email/i);
