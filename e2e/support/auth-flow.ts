import type { Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';
export async function signIn(page: Page, t: Translate): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();
}
