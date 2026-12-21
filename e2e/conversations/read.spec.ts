import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openConversation } from '../support/auth-flow';
import { DM_SARA, DM_AHMED, GROUP_RELEASE } from '../support/chat-data';
import { setVisibility, startHidden } from '../support/page-state';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

test('CHT-11: a hidden tab marks nothing until it is visible again', async ({
  page,
  context,
  t,
}) => {
  await page.clock.install();
  await startHidden(page);
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED);
  await page.clock.runFor(5_000);
  expect(api.conversations.reads).toEqual([]);
  await setVisibility(page, 'visible');
  await expect.poll(() => api.conversations.reads).toEqual([120]);
  await page.clock.runFor(5_000);
  expect(api.conversations.reads).toEqual([120]); // once
  await expect(page.locator(`a[href$="${DM_AHMED}"]`)).toBeVisible();
  await expect(
    page.locator(`a[href$="${DM_AHMED}"]`).getByText(t('shell.unread_other', { count: 3 })),
  ).toHaveCount(0);
});

test('CHT-11: a visible reader at the newest message marks read once', async ({
  page,
  context,
  t,
}) => {
  await page.clock.install();
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED, '');
  await expect.poll(() => api.conversations.reads).toEqual([120]);
  await page.clock.runFor(5000);
  expect(api.conversations.reads).toEqual([120]);
  await expect(page.locator(`a[href$="${DM_AHMED}"]`)).toBeVisible();
  await expect(
    page.locator(`a[href$="${DM_AHMED}"]`).getByText(t('shell.unread_other', { count: 3 })),
  ).toHaveCount(0);
});
test('CHT-11: a reader away from the newest messages marks nothing', async ({
  page,
  context,
  t,
}) => {
  await page.clock.install();
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED, '?seq=10');
  await page.clock.runFor(5000);
  expect(api.conversations.reads).toEqual([]);
  await page.getByRole('button', { name: t('timeline.jumpToLatest') }).click();
  await expect.poll(() => api.conversations.reads).toEqual([120]);
  await page.clock.runFor(5000);
  expect(api.conversations.reads).toEqual([120]);
});
test('CHT-11: a burst sends one PUT', async ({ page, context, t }) => {
  await page.clock.install();
  await startHidden(page);
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED, '');
  await setVisibility(page, 'visible');
  await setVisibility(page, 'hidden');
  await setVisibility(page, 'visible');
  await page.clock.runFor(1500);
  await expect.poll(() => api.conversations.reads).toEqual([120]);
  await page.clock.runFor(5000);
  expect(api.conversations.reads).toEqual([120]);
});
test('CHT-11: losing focus cancels the pending read', async ({ page, context, t }) => {
  await page.clock.install();
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED, '');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hasFocus', { configurable: true, value: () => false });
    window.dispatchEvent(new Event('blur'));
  });
  await page.clock.runFor(5000);
  expect(api.conversations.reads).toEqual([]);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hasFocus', { configurable: true, value: () => true });
    window.dispatchEvent(new Event('focus'));
  });
  await expect.poll(() => api.conversations.reads).toEqual([120]);
  await page.clock.runFor(5000);
  expect(api.conversations.reads).toEqual([120]);
});
test('Q12: the new messages divider stays until I reply', async ({ page, context, t }) => {
  await page.clock.install();
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED, '');
  await expect.poll(() => api.conversations.reads).toEqual([120]);
  await page.clock.runFor(5000);
  expect(api.conversations.reads).toEqual([120]);
  const marker = page.getByText(t('timeline.newMessages'));
  await expect(marker).toBeVisible();
  await page.getByRole('textbox').click();
  await page.keyboard.type('reply');
  await page.keyboard.press('Enter');
  await expect(marker).toHaveCount(0);
});
test('TRD 8.8: Alt+↓ and Alt+↑ move through the sidebar: groups, then direct messages', async ({
  page,
  context,
  t,
}) => {
  await page.clock.install();
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_AHMED, '');
  await page.keyboard.press('Alt+ArrowDown');
  await expect(page).toHaveURL(new RegExp(DM_SARA + '$'));
  await page.keyboard.press('Alt+ArrowUp');
  await expect(page).toHaveURL(new RegExp(DM_AHMED + '$'));
  await page.keyboard.press('Alt+ArrowUp'); // F6: the Groups section is above
  await expect(page).toHaveURL(new RegExp(GROUP_RELEASE + '$'));
});
