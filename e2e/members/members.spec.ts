import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
test('ORG-07: a Member never sees email addresses or status filters', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  const memberRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/members')) memberRequests.push(request.url());
  });
  await openAcmeAs(page, api, t, 'MEMBER', '/members');
  await expect(page.locator('main li')).toHaveCount(4); // active people only
  await expect(page.locator('main')).not.toContainText('@acme.test');
  await expect(page.getByRole('combobox', { name: t('members.show') })).toHaveCount(0);
  await expect(page.getByRole('button', { name: t('members.remove') })).toHaveCount(0);
  expect(memberRequests.every((url) => !new URL(url).searchParams.has('status'))).toBe(true);
  await expectNoA11yViolations(page);
});

test('ORG-07: managers see details, pagination and former members', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.members.pageSize = 2;
  await api.install(context);
  await openAcmeAs(page, api, t, 'OWNER', '/members');
  const main = page.getByRole('main');
  await expect(main.getByRole('listitem')).toHaveCount(2);
  await expect(main).toContainText('olivia@acme.test');
  await expect(main).toContainText(t('roles.OWNER'));
  await expect(main).toContainText(t('members.joined', { date: 'December 1, 2026' }));
  await expect(main.locator('span:dir(rtl)').filter({ hasText: 'احمد' })).toBeVisible();
  await expectNoA11yViolations(page);
  await main.getByRole('button', { name: t('members.showMore') }).click();
  await expect(main.getByRole('listitem')).toHaveCount(4);
  await expect(main.getByText('@mehmet', { exact: true })).toBeVisible();
  expect(
    await main.getByText('@mehmet', { exact: true }).evaluate((el) => el.matches(':dir(ltr)')),
  ).toBe(true);
  const select = main.getByLabel(t('members.show'));
  await select.selectOption('LEFT');
  await expect(page).toHaveURL(/status=LEFT$/);
  await expect(main).toContainText('@ines');
  await expect(main).toContainText(t('members.ended.LEFT', { date: 'December 10, 2026' }));
  await expectNoA11yViolations(page);
  await page.goBack();
  await expect(select).toHaveValue('ACTIVE');
  await expect(main.getByRole('listitem')).toHaveCount(4);
});
test('ORG-19: cached rows read the newest nickname', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'OWNER', '/members');
  const main = page.getByRole('main');
  await expect(main.getByText('Sara', { exact: true })).toBeVisible();
  const sara = api.members.list.find((m) => m.username === 'sara');
  if (!sara) throw new Error('Missing fixture');
  api.members.changeNicknameOf(sara.userId, 'Sara K');
  const select = main.getByLabel(t('members.show'));
  await select.selectOption('ALL');
  await expect(main.getByText('Sara K', { exact: true })).toBeVisible();
  await select.selectOption('ACTIVE');
  await expect(main.getByRole('listitem')).toHaveCount(4);
  await expect(main.getByText('Sara K', { exact: true })).toBeVisible();
  expect(api.members.requests).toHaveLength(2);
  await main.getByRole('button', { name: t('members.editOwnNames') }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoA11yViolations(page);
});
