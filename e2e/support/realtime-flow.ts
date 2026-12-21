import type { Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';
import { ACME, type FakeApi, type Role } from './fake-api';
import { signIn } from './auth-flow';

/**
 * Sign in as `role` in Acme Design and wait for the first socket. `openAcmeAs()` would load the page a second time
 * (`page.goto`), which closes the first socket and opens another: realtime specs count sockets and tickets.
 */
export async function signInLive(page: Page, api: FakeApi, t: Translate, role: Role = 'MEMBER') {
  api.setMyRole(ACME.id, role);
  await signIn(page, t);
  await expect.poll(() => api.realtime.sockets.length).toBe(1);
}

/** Open a conversation from the sidebar: a client-side navigation, so the socket stays open. */
export async function openFromSidebar(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name }).click();
  await expect(page.getByTestId('timeline')).toBeVisible();
}
