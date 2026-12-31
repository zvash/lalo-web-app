import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openFromSidebar, signInLive } from '../support/realtime-flow';
import { AHMED, DM_AHMED, OLIVIA } from '../support/chat-data';
import { ME_ID } from '../support/people';
import {
  again,
  conversationCreated,
  conversationRead,
  membershipRemoved,
  messageCreated,
  messageUpdated,
  messageDeleted,
} from '../support/frames';
import { cachedKeys, enableTestHooks, hasOrgKeys } from '../support/test-hooks';
import { Hold } from '../support/fake-conversations';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
const AHMED_LINK = /احمد/; // the DM with Ahmed (nickname احمد) in the sidebar

test('FQA-08: the same event twice, and my own echo, show one row each', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'سلام از احمد');
  const frame = messageCreated(ACME.workspaceId, DM_AHMED, m);
  api.realtime.send(frame);
  api.realtime.send(again(frame));
  const timeline = page.getByTestId('timeline');
  await expect(timeline.getByText('سلام از احمد', { exact: true })).toHaveCount(1);
  await expect(timeline.locator('p:dir(rtl)').filter({ hasText: 'سلام از احمد' })).toHaveCount(1);

  // TRD 7.7 rule 7: the echo of my own send (no clientMessageId) arrives before the HTTP answer.
  const hold = new Hold();
  api.conversations.holdNextSend = hold; // the server stored the message; its answer waits
  const composer = page.getByRole('textbox', { name: t('composer.label', { name: 'احمد' }) });
  await composer.click();
  await page.keyboard.type('my own message');
  await page.keyboard.press('Enter');
  await expect.poll(() => api.conversations.sends.length).toBe(1);
  const mine = api.conversations.messagesOf(DM_AHMED).at(-1);
  if (mine === undefined) throw new Error('send missing');
  api.realtime.send(messageCreated(ACME.workspaceId, DM_AHMED, mine));
  await expect(timeline.locator(`li[data-key="${mine.id}"]`)).toBeVisible(); // the echo is in
  hold.release(); // now the HTTP answer: it removes the pending row and dedupes by id
  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0);
  await expect(timeline.getByText('my own message', { exact: true })).toHaveCount(1);
});

test('FQA-08: message.updated before message.created ends with the newest version', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'first text');
  const created = messageCreated(ACME.workspaceId, DM_AHMED, m); // built now: version 1, "first text"
  api.conversations.edit(DM_AHMED, m.seq, 'second text'); // the server is at version 2
  api.realtime.send(messageUpdated(ACME.workspaceId, DM_AHMED, m)); // the edit arrives first
  api.realtime.send(created); // then the late create
  const timeline = page.getByTestId('timeline');
  await expect(page.getByRole('navigation').getByRole('link', { name: AHMED_LINK })).toContainText(
    'second text',
  );
  await expect(timeline.getByText('second text', { exact: true })).toHaveCount(1);
  await expect(timeline.getByText('first text', { exact: true })).toHaveCount(0);
  await expect(timeline.locator(`li[data-seq="${String(m.seq)}"]`)).toContainText(
    t('timeline.edited'),
  );
});

test('CHT-09: a gap (121, then 124) triggers one gap-fill request and shows 122–124 in order', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const messages = ['one', 'two', 'three', 'four'].map((text) =>
    api.conversations.receive(DM_AHMED, text),
  );
  const [first, , , fourth] = messages;
  if (first === undefined || fourth === undefined) throw new Error('fixture');
  const before = api.conversations.historyQueries.length;
  api.realtime.send(messageCreated(ACME.workspaceId, DM_AHMED, first)); // 121
  api.realtime.send(messageCreated(ACME.workspaceId, DM_AHMED, fourth)); // 124
  const rows = page.getByTestId('timeline').locator('li[data-seq]');
  await expect
    .poll(() => rows.evaluateAll((li) => li.slice(-4).map((x) => x.getAttribute('data-seq'))))
    .toEqual(['121', '122', '123', '124']);
  const fills = api.conversations.historyQueries.slice(before);
  expect(fills.map((q) => [q.get('afterSeq'), q.get('beforeSeq')])).toEqual([['121', '124']]);
});

test('CHT-11: conversation.read from another device clears the badge; this tab sends no read', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  const badge = page
    .locator(`a[href$="${DM_AHMED}"]`)
    .getByText(t('shell.unread_other', { count: 3 }));
  await expect(badge).toBeAttached();
  api.realtime.send(conversationRead(ACME.workspaceId, DM_AHMED, 120));
  await expect(badge).toHaveCount(0);
  expect(api.conversations.reads).toEqual([]);
});

test('ID-11: membership.removed leaves the organization with a notice and removes its data', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await enableTestHooks(context);
  await signInLive(page, api, t);
  api.removedFrom.add(ACME.id); // REST agrees from now on
  api.realtime.send(membershipRemoved(ACME.workspaceId, 'removed'));
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByRole('status').filter({ hasText: ACME.name })).toContainText(
    t('access.lost', { org: ACME.name }),
  );
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  await expectNoA11yViolations(page);
});

test('CHT-01: conversation.created shows a new DM in the sidebar without a reload', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  const id = '0193a2c4-0000-7000-8000-00000000c0f1';
  api.conversations.list.push({
    id,
    kind: 'DIRECT',
    peerId: OLIVIA,
    name: null,
    createdAt: new Date().toISOString(),
    messages: [],
    myReadSeq: 0,
  });
  api.realtime.send(conversationCreated(ACME.workspaceId, id, [OLIVIA, ME_ID]));
  await expect(page.getByRole('navigation').getByRole('link', { name: /Olivia/ })).toBeVisible();
});

test('FQA-06: a pushed message is in the DOM within 100 ms of the frame', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  // Measure inside the page: when the frame arrived, and when its row appeared (no test hook in the app).
  await context.addInitScript(() => {
    const frames = new Map<string, number>();
    const shown = new Map<string, number>();
    Reflect.set(window, '__fqa06', { frames, shown });
    const Native = window.WebSocket;
    class Measured extends Native {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        this.addEventListener('message', (event: MessageEvent<unknown>) => {
          const id =
            typeof event.data === 'string'
              ? /"id":"([0-9a-f-]{36})"/.exec(event.data)?.[1]
              : undefined;
          if (id !== undefined) frames.set(id, performance.now());
        });
      }
    }
    window.WebSocket = Measured;
    new MutationObserver(() => {
      for (const id of frames.keys())
        if (!shown.has(id) && document.querySelector(`li[data-key="${id}"]`))
          shown.set(id, performance.now());
    }).observe(document, { childList: true, subtree: true });
  });
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'fast');
  api.realtime.send(messageCreated(ACME.workspaceId, DM_AHMED, m));
  await expect(page.getByTestId('timeline').getByText('fast', { exact: true })).toBeVisible();
  const elapsed = await page.evaluate((id) => {
    const marks: unknown = Reflect.get(window, '__fqa06');
    if (typeof marks !== 'object' || marks === null) return Number.NaN;
    const frames: unknown = Reflect.get(marks, 'frames');
    const shown: unknown = Reflect.get(marks, 'shown');
    if (!(frames instanceof Map) || !(shown instanceof Map)) return Number.NaN;
    return Number(shown.get(id)) - Number(frames.get(id));
  }, m.id);
  expect(elapsed).toBeGreaterThanOrEqual(0);
  expect(elapsed).toBeLessThanOrEqual(100);
});

test('Q9: the polite live region says who wrote a new message', async ({ page, context, t }) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'hello');
  api.realtime.send(messageCreated(ACME.workspaceId, DM_AHMED, m));
  const region = page.getByTestId('main').locator('[aria-live="polite"]'); // Lexical has its own one in <body>
  await expect(region).toHaveText(t('timeline.newMessageFrom', { name: 'احمد' }));
  await expect(region.locator('bdi:dir(rtl)')).toHaveCount(1);
  expect(m.senderId).toBe(AHMED);
});

test('FQA-08: session.ready repairs an older first history response', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.realtime.autoReady = false;
  await api.install(context);
  await signInLive(page, api, t);
  const hold = new Hold();
  const captured = new Hold();
  let firstHistory = true;
  await page.route(`**/conversations/${DM_AHMED}/messages?*`, async (route) => {
    if (!firstHistory) return route.fallback();
    firstHistory = false;
    const items = api.conversations.messagesOf(DM_AHMED).slice(-50).reverse();
    captured.release();
    await hold.done;
    await route.fulfill({ json: { items, people: [], hasMore: true } });
  });
  try {
    await page.getByRole('navigation').getByRole('link', { name: AHMED_LINK }).click();
    await captured.done;
    api.conversations.receive(DM_AHMED, 'sent before ready');
    api.realtime.ready();
    await expect(page.getByRole('navigation')).toContainText('sent before ready');
  } finally {
    hold.release();
  }
  await expect(
    page.getByTestId('timeline').getByText('sent before ready', { exact: true }),
  ).toBeVisible();
  await expectNoA11yViolations(page);
});
test('FQA-08: a late create keeps the deleted label in the timeline and sidebar', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const m = api.conversations.receive(DM_AHMED, 'removed before delivery');
  const created = messageCreated(ACME.workspaceId, DM_AHMED, m);
  Object.assign(m, { version: 2, text: null, deletedAt: new Date().toISOString() });
  api.realtime.send(messageDeleted(ACME.workspaceId, DM_AHMED, m));
  api.realtime.send(created);
  await expect(
    page.getByTestId('timeline').locator(`li[data-seq="${String(m.seq)}"]`),
  ).toContainText(t('timeline.deleted'));
  await expect(page.getByRole('navigation').getByRole('link', { name: AHMED_LINK })).toContainText(
    t('timeline.deleted'),
  );
  await expect(page.getByText('removed before delivery', { exact: true })).toHaveCount(0);
  await expectNoA11yViolations(page);
});
