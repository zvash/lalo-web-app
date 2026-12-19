import type { Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';
import { ACME } from './fake-api';

/** Signed in: the organization page of `org` (the FakeApi default lands on Acme Design). */
export async function expectSignedIn(
  page: Page,
  org: { id: string; name: string } = ACME,
): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`/o/${org.id}$`));
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible();
}

export async function signIn(page: Page, t: Translate): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expectSignedIn(page);
}
