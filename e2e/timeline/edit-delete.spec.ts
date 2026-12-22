import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openConversation } from '../support/auth-flow';
import { DM_SARA } from '../support/chat-data';
import { Hold } from '../support/fake-conversations';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

test('CHT-14: an edit shows at once and "(edited)" after the answer', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const hold = new Hold();
  api.conversations.holdNextChange = hold;
  const last = page.getByTestId('timeline').locator('li[data-key]').last();
  await last.hover();
  await last.getByRole('button', { name: t('timeline.moreActions') }).click();
  await last.getByRole('button', { name: t('timeline.edit') }).click();
  const editor = page.getByRole('textbox', { name: t('composer.editLabel') });
  await expect(editor).toBeFocused();
  await expect(last.locator('[data-editing]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: t('composer.save') })).toBeDisabled(); // nothing changed yet
  await expectNoA11yViolations(page);
  await editor.fill('سلام، ویرایش شد');
  await page.getByRole('button', { name: t('composer.save') }).click();
  const paragraph = page
    .getByTestId('timeline')
    .locator('.message-body p', { hasText: 'سلام، ویرایش شد' });
  await expect(paragraph).toBeVisible(); // before the answer
  expect(await paragraph.evaluate((el) => el.matches(':dir(rtl)'))).toBe(true);
  hold.release();
  await expect(last).toContainText(t('timeline.edited'));
  await expect(page.locator('a[aria-current=page]').getByText('سلام، ویرایش شد')).toBeVisible(); // the sidebar preview
});

test('CHT-15: delete asks first and keeps the tombstone', async ({ page, context, t }) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const last = page.locator('[data-seq="60"]');
  const original = await last.locator('.message-body').innerText();
  await last.getByRole('button', { name: t('timeline.moreActions') }).press('Enter');
  await last.getByRole('button', { name: t('timeline.delete') }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: t('timeline.delete') }).click();
  expect(original).toBeTruthy();
  await expect(last).toContainText(t('timeline.deleted'));
  await expect(page.locator('a[aria-current=page]')).toContainText(t('timeline.deleted'));
});
test('CHT-15: a refused delete rolls back', async ({ page, context, t, allowConsoleErrors }) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const last = page.locator('[data-seq="60"]');
  const original = await last.locator('.message-body').innerText();
  await last.getByRole('button', { name: t('timeline.moreActions') }).press('Enter');
  allowConsoleErrors(/status of 403/);
  api.conversations.problemNext = { status: 403, code: 'FORBIDDEN' };
  await last.getByRole('button', { name: t('timeline.delete') }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: t('timeline.delete') }).click();
  await expect(page.getByText(t('errors.FORBIDDEN'))).toBeVisible();
  expect(await last.locator('.message-body').innerText()).toBe(original);
});
test('CHT-14: a refused edit rolls back', async ({ page, context, t, allowConsoleErrors }) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const last = page.locator('[data-seq="60"]');
  const original = await last.locator('.message-body').innerText();
  await last.getByRole('button', { name: t('timeline.moreActions') }).press('Enter');
  allowConsoleErrors(/status of 429/);
  api.conversations.problemNext = { status: 429, code: 'RATE_LIMITED' };
  await last.getByRole('button', { name: t('timeline.edit') }).click();
  await page.getByRole('textbox', { name: t('composer.editLabel') }).fill('changed');
  await page.getByRole('button', { name: t('composer.save') }).click();
  await expect.poll(() => api.conversations.writes.length).toBe(1);
  await expect.poll(() => last.locator('.message-body').innerText()).toBe(original);
});

test('CHT-14: MESSAGE_DELETED replaces the row and preview', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 409/);
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const row = page.locator('[data-seq="60"]');
  await row.getByRole('button', { name: t('timeline.moreActions') }).press('Enter');
  await row.getByRole('button', { name: t('timeline.edit') }).click();
  const last = api.conversations.list.find((c) => c.id === DM_SARA)?.messages.at(-1);
  if (last)
    Object.assign(last, { version: last.version + 1, deletedAt: last.createdAt, text: null });
  await page.getByRole('textbox', { name: t('composer.editLabel') }).fill('new edit');
  await page.getByRole('button', { name: t('composer.save') }).click();
  await expect(row).toContainText(t('timeline.deleted'));
  await expect(page.locator('a[aria-current=page]')).toContainText(t('timeline.deleted'));
});
