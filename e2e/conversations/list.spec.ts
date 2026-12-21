import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
import { DM_AHMED, DM_SARA, DM_INES, OLIVIA, GROUP_RELEASE } from '../support/chat-data';
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
test('CHT-10: the sidebar lists direct messages with names, previews and unread badges', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  const link = page.locator(`a[href$="${DM_AHMED}"]`);
  await expect(link).toContainText('احمد');
  await expect(link).toContainText(t('shell.unread_other', { count: 3 }));
  await expect(link.locator('bdi:dir(rtl)').last()).toBeVisible();
  await expect(page.locator(`a[href$="${DM_SARA}"]`)).toContainText(t('conversations.edited'));
  await expect(page.locator(`a[href$="${DM_INES}"]`)).toContainText(t('people.removedMember'));
  // F6 (Q15): the group shows in its own section, above the direct messages, with a name-free system preview.
  const groups = page.getByRole('region', { name: t('conversations.groupsTitle') });
  await expect(groups.locator(`a[href$="${GROUP_RELEASE}"]`)).toContainText('Release team');
  await expectNoA11yViolations(page);
});
test('CHT-10: Show more loads the next page', async ({ page, context, t }) => {
  const api = new FakeApi();
  api.conversations.pageSize = 2;
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('conversations.showMore') }).click();
  await expect(page.locator(`a[href$="${DM_INES}"]`)).toBeVisible();
});
for (const [name, status] of [
  ['Olivia', 201],
  ['Sara', 200],
  ['Olivia', 422],
] as const) {
  test(`CHT-01: Message opens or reports a DM (${status})`, async ({
    page,
    context,
    t,
    expectNoA11yViolations,
    allowConsoleErrors,
  }) => {
    if (status === 422) allowConsoleErrors(/status of 422/);
    const api = new FakeApi();
    await api.install(context);
    await openAcmeAs(page, api, t, 'MEMBER', '/members');
    const button = page.getByRole('button', { name: t('members.messageTo', { name }) });
    await expect(button).toBeVisible();
    const person = api.members.list.find((p) => p.userId === OLIVIA);
    if (status === 422 && person) person.status = 'LEFT';
    await button.click();
    if (status === 422) {
      await expect(page.getByText(t('errors.NOT_ACTIVE_MEMBERS'))).toBeVisible();
      await expect(page).toHaveURL(/members$/);
    } else {
      await expect(page).toHaveURL(status === 200 ? new RegExp(DM_SARA + '$') : /\/c\/[^/]+$/);
      await expect(page.locator('h1')).toContainText(name);
    }
    await expectNoA11yViolations(page);
  });
}
test('TRD 8.2: a phone shows one conversation pane with Back', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/c/' + DM_SARA);
  await expect(page.getByTestId('sidebar')).toBeHidden();
  await expect(page.getByTestId('timeline')).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('link', { name: t('shell.back') }).click();
  await expect(page.getByTestId('sidebar')).toBeVisible();
});
