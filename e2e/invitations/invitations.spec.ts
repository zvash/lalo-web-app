import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi } from '../support/fake-api';
import { openAcmeAs } from '../support/auth-flow';
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
test('ORG-03: mixed results and a lost response create one invitation', async ({
  context,
  page,
  t,
  expectNoA11yViolations,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/ERR_CONNECTION_RESET/);
  const api = new FakeApi();
  const pending = api.invitations.create('pending@acme.test');
  api.invitations.loseNextInviteResponse = true;
  await api.install(context);
  await openAcmeAs(page, api, t, 'OWNER', '/invitations');
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: t('invite.open') }).click();
  const dialog = page.getByRole('dialog');
  const addresses = dialog.getByLabel(t('invite.addresses'));
  await addresses.fill('MEHMET@acme.test, pending@acme.test; New <new@acme.test>');
  await expect(dialog.getByLabel(t('invite.role'))).toHaveValue('MEMBER');
  await expectNoA11yViolations(page);
  const send = page.waitForRequest(
    (req) => req.method() === 'POST' && req.url().endsWith('/invitations'),
  );
  await dialog.getByRole('button', { name: t('invite.send') }).click();
  expect((await send).postDataJSON()).toEqual({
    role: 'MEMBER',
    emails: ['mehmet@acme.test', 'pending@acme.test', 'new@acme.test'],
  });
  await expect(dialog.getByRole('row')).toHaveCount(4);
  const [first, second] = api.invitations.inviteKeys;
  expect(first).toBeTruthy();
  expect(second).toBe(first);
  expect(api.invitations.list).toHaveLength(2);
  const date = (iso: string) =>
    new Intl.DateTimeFormat('en', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(iso));
  await expect(dialog).toContainText(t('invite.result.ALREADY_MEMBER'));
  await expect(dialog).toContainText(
    t('invite.result.ALREADY_INVITED', { date: date(pending.expiresAt) }),
  );
  await expect(dialog).toContainText(
    t('invite.result.INVITED', { date: date(api.invitations.list[0]?.expiresAt ?? '') }),
  );
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: t('invite.done') }).click();
  await expect(page.getByText('new@acme.test', { exact: true })).toBeVisible();
});
test('ORG-03: admins cannot invite admins or send invalid batches', async ({
  context,
  page,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'ADMIN', '/members');
  await page.getByRole('button', { name: t('invite.open') }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('combobox')).toHaveCount(0);
  const addresses = dialog.getByLabel(t('invite.addresses'));
  for (const value of [
    'bad',
    Array.from({ length: 51 }, (_, i) => String(i) + '@a.test').join(','),
  ]) {
    await addresses.fill(value);
    await dialog.getByRole('button', { name: t('invite.send') }).click();
    await expect(addresses).toHaveAttribute('aria-invalid', 'true');
    await expect(addresses).toBeFocused();
    await expectNoA11yViolations(page);
  }
  expect(api.invitations.inviteKeys).toEqual([]);
});
test('ORG-04: members cannot access invitations through a direct link', async ({
  context,
  page,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/invitations');
  await expect(page.getByText(t('invitations.ownersAndAdmins'))).toBeVisible();
  expect(api.invitations.requests).toBe(0);
  await expectNoA11yViolations(page);
});
test('ORG-04: resend shows the cooldown from Retry-After', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  allowConsoleErrors(/status of 429/);
  api.invitations.create('pending@acme.test');
  await api.install(context);
  api.invitations.resendRetryAfterSeconds = 240;
  await page.clock.install();
  await openAcmeAs(page, api, t, 'OWNER', '/invitations');
  const row = page.getByRole('listitem').filter({ hasText: 'pending@acme.test' });
  await row.getByRole('button', { name: t('invitations.resend') }).click();
  await expect(row.getByText(t('invitations.cooldown_other', { count: 4 }))).toBeVisible();
  await expect(row.getByRole('button', { name: t('invitations.resend') })).toBeDisabled();
  await expectNoA11yViolations(page);
  api.invitations.resendRetryAfterSeconds = 0;
  await page.clock.fastForward(240_000);
  await expect(row.getByRole('button', { name: t('invitations.resend') })).toBeEnabled();
});

test('ORG-04: each successful resend gets a new key, the limit disables it and revoke moves the row', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 409/);
  const api = new FakeApi();
  const invitation = api.invitations.create('pending@acme.test');
  await api.install(context);
  await openAcmeAs(page, api, t, 'OWNER', '/invitations');
  const main = page.getByRole('main');
  const resend = main.getByRole('button', { name: t('invitations.resend') });
  for (const count of [2, 3]) {
    await resend.click();
    await expect.poll(() => api.invitations.sendCount.get(invitation.id)).toBe(count);
    await expect(resend).toBeEnabled();
  }
  expect(new Set(api.invitations.resendKeys).size).toBe(2);
  api.invitations.sendCount.set(invitation.id, 5);
  await resend.click();
  await expect(main.getByText(t('invitations.sendLimit'))).toBeVisible();
  await expect(resend).toBeDisabled();
  await expectNoA11yViolations(page);
  await main.getByRole('button', { name: t('invitations.revoke') }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('bdi')).toHaveText(invitation.email);
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: t('invitations.revoke') }).click();
  await expect(main.getByText(t('invitations.empty'))).toBeVisible();
  await main.getByLabel(t('invitations.show')).selectOption('REVOKED');
  await expect(main.getByText(invitation.email)).toBeVisible();
  await expect(resend).toHaveCount(0);
  await expectNoA11yViolations(page);
});
