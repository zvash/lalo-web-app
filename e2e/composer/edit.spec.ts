import type { Page } from '@playwright/test';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openConversation } from '../support/auth-flow';
import { DM_AHMED, DM_SARA } from '../support/chat-data';
import { messageDeleted } from '../support/frames';
import { expect, test, type Translate } from '../support/fixtures';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

const newMessage = (page: Page, t: Translate, name: string) =>
  page.getByRole('textbox', { name: t('composer.label', { name }) });
const editor = (page: Page, t: Translate) =>
  page.getByRole('textbox', { name: t('composer.editLabel') });

test('CHT-14: ↑ in an empty composer edits my last message with its formatting; Enter saves Markdown', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.conversations.edit(DM_SARA, 60, '**سلام** Sara, see `a_b`\nline two');
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.press('ArrowUp');
  await expect(editor(page, t)).toBeFocused();
  await expect(editor(page, t).locator('.composer-bold')).toHaveText('سلام');
  await expect(editor(page, t).locator('.composer-code')).toHaveText('a_b');
  await expect(editor(page, t).locator('p')).toHaveCount(2);
  await expect(page.locator('[data-seq="60"] [data-editing]')).toHaveCount(1);
  await expectNoA11yViolations(page);
  await page.keyboard.type(' and more');
  await page.keyboard.press('Enter');
  await expect.poll(() => api.conversations.writes.length).toBe(1);
  expect(api.conversations.messagesOf(DM_SARA).at(-1)?.text).toBe(
    '**سلام** Sara, see `a_b`\nline two and more',
  );
  await expect(newMessage(page, t, 'Sara')).toBeFocused();
  await expect(page.locator('[data-editing]')).toHaveCount(0);
  // Enter without a change closes the edit and sends nothing.
  await page.keyboard.press('ArrowUp');
  await expect(editor(page, t)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(newMessage(page, t, 'Sara')).toBeFocused();
  expect(api.conversations.writes).toHaveLength(1);
});

test('CHT-14: Esc cancels the edit, sends nothing and brings the draft back', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.type('my **draft**');
  await page.keyboard.press('ArrowUp'); // not empty: the caret moves, nothing else
  await expect(editor(page, t)).toHaveCount(0);
  const row = page.locator('[data-seq="60"]');
  await row.getByRole('button', { name: t('timeline.moreActions') }).press('Enter');
  await row.getByRole('button', { name: t('timeline.edit') }).click();
  await editor(page, t).fill('changed');
  await page.keyboard.press('Escape');
  await expect(newMessage(page, t, 'Sara')).toBeFocused();
  await expect(newMessage(page, t, 'Sara')).toHaveText('my draft');
  await expect(newMessage(page, t, 'Sara').locator('.composer-bold')).toHaveText('draft');
  expect(api.conversations.writes).toHaveLength(0);
});

test('CHT-15: an edit ends when the message is deleted on another device', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.press('ArrowUp');
  await expect(editor(page, t)).toBeFocused();
  const last = api.conversations.messagesOf(DM_SARA).at(-1);
  if (last === undefined) throw new Error('Missing message fixture');
  Object.assign(last, { text: null, version: last.version + 1, deletedAt: last.createdAt });
  api.realtime.send(messageDeleted(ACME.workspaceId, DM_SARA, last));
  await expect(page.locator('[data-seq="60"]')).toContainText(t('timeline.deleted'));
  await expect(editor(page, t)).toHaveCount(0);
  await expect(newMessage(page, t, 'Sara')).toBeVisible();
});

test('TRD 7.1: each conversation keeps its own draft in memory; a send clears it', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.type('for _Sara_');
  await page.locator(`a[href$="${DM_AHMED}"]`).click();
  await expect(newMessage(page, t, 'احمد')).toHaveText('');
  await newMessage(page, t, 'احمد').click();
  await page.keyboard.type('برای احمد');
  await page.locator(`a[href$="${DM_SARA}"]`).click();
  await expect(newMessage(page, t, 'Sara').locator('.composer-italic')).toHaveText('Sara');
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.press('Enter');
  await expect.poll(() => api.conversations.sends.map((s) => s.text)).toEqual(['for _Sara_']);
  await page.locator(`a[href$="${DM_AHMED}"]`).click();
  await expect(newMessage(page, t, 'احمد')).toHaveText('برای احمد');
  await page.locator(`a[href$="${DM_SARA}"]`).click();
  await expect(newMessage(page, t, 'Sara')).toHaveText('');
  // Memory only: nothing of a draft reaches the browser's storage (TRD 10.7).
  const stored = await page.evaluate(() =>
    JSON.stringify([Object.values(localStorage), Object.values(sessionStorage)]).includes(
      'برای احمد',
    ),
  );
  expect(stored).toBe(false);
});

test('TRD 7.2.5: a forced re-sign-in keeps the draft of the open conversation', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.type('half a **thought**');
  await api.realtime.last.close({ code: 4001, reason: 'SESSION_REVOKED' });
  await expect(page.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible();
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(page).toHaveURL(new RegExp(`${DM_SARA}$`));
  await expect(newMessage(page, t, 'Sara')).toHaveText('half a thought');
  await expect(newMessage(page, t, 'Sara').locator('.composer-bold')).toHaveText('thought');
  expect(await page.evaluate(() => sessionStorage.getItem('comms.reauth.v1'))).toBeNull();
});

test('CHT-14: clicking Save waits for the IME to commit', async ({ page, context, t }) => {
  const api = new FakeApi();
  api.conversations.edit(DM_SARA, 60, 'start');
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await newMessage(page, t, 'Sara').click();
  await page.keyboard.press('ArrowUp');
  await expect(editor(page, t)).toBeFocused();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
  const save = page.getByRole('button', { name: t('composer.save'), exact: true });
  await save.click();
  await expect(editor(page, t)).toContainText('にほん');
  expect(api.conversations.writes).toHaveLength(0);
  await cdp.send('Input.insertText', { text: '日本' });
  await expect(editor(page, t)).toContainText('日本');
  await save.click();
  await expect.poll(() => api.conversations.writes.length).toBe(1);
  expect(api.conversations.messagesOf(DM_SARA).at(-1)?.text).toBe('start日本');
});

test.describe('touch editing', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 740 } });
  test('TRD 8.8: the edit hint explains Enter and Save on touch', async ({
    page,
    context,
    t,
    expectNoA11yViolations,
  }) => {
    const api = new FakeApi();
    api.conversations.edit(DM_SARA, 60, 'start');
    await api.install(context);
    await openConversation(page, api, t, DM_SARA);
    await newMessage(page, t, 'Sara').tap();
    await page.keyboard.press('ArrowUp');
    await expect(editor(page, t)).toHaveAccessibleDescription(t('composer.touchEditHint'));
    await page.keyboard.press('Enter');
    await expect(editor(page, t).locator('p')).toHaveCount(2);
    await page.keyboard.insertText('x'.repeat(9000));
    const save = page.getByRole('button', { name: t('composer.save'), exact: true });
    await expect(save).toBeInViewport({ ratio: 1 });
    await expectNoA11yViolations(page);
    await save.tap();
    await expect.poll(() => api.conversations.writes.length).toBe(1);
  });
});
