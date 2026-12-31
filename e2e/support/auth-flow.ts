import type { Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';
import { ACME, type FakeApi, type Role } from './fake-api';

/** Signed in: the organization page of `org` (the FakeApi default lands on Acme Design). */
export async function expectSignedIn(
  page: Page,
  org: { workspaceId: string; name: string } = ACME,
): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`/w/${org.workspaceId}$`));
  await expect(page.getByRole('button').filter({ hasText: org.name })).toBeVisible();
}

export async function signIn(page: Page, t: Translate): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expectSignedIn(page);
}

// e2e/support/auth-flow.ts — addition
/** Sign in with the fakes, as `role` in Acme Design, and open `path` (for example '/members'). */
export async function openAcmeAs(
  page: Page,
  api: FakeApi,
  t: Translate,
  role: Role,
  path = '',
): Promise<void> {
  api.setMyRole(ACME.id, role); // the detail, me.memberships and the member list agree
  await signIn(page, t);
  await page.goto(
    (path === '/settings' || path === '/invitations' ? '/o/' + ACME.id : '/w/' + ACME.workspaceId) +
      path,
  );
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

// e2e/support/auth-flow.ts — addition
/** Sign in as a Member of Acme Design and open one conversation (optionally with `?seq=`). */
export async function openConversation(
  page: Page,
  api: FakeApi,
  t: Translate,
  id: string,
  query = '',
): Promise<void> {
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${id}${query}`);
  await expect(page.getByTestId('timeline')).toBeVisible();
}
