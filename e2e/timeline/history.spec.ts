import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openConversation, openAcmeAs } from '../support/auth-flow';
import { DM_SARA } from '../support/chat-data';
import { overlaps, topVisibleRow } from '../support/timeline';
import { Hold } from '../support/fake-conversations';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

test('FQA-04: 10,000 messages keep fewer than 80 rows and never overlap after scrolling up 50 screens', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 10_000);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const timeline = page.getByTestId('timeline');
  const setSize = () =>
    timeline.locator('li[data-index]').first().getAttribute('aria-setsize').then(Number);
  for (let screen = 0; screen < 50; screen++) {
    const size = await setSize();
    const top = await timeline.evaluate((el) => {
      el.scrollTop = Math.max(0, el.scrollTop - el.clientHeight);
      return el.scrollTop;
    });
    if (top < 200) await expect.poll(setSize).toBeGreaterThan(size); // near the top: an older page must arrive
    expect(await timeline.locator('li[data-index]').count()).toBeLessThan(80);
  }
  await expect.poll(() => overlaps(timeline)).toEqual([]);
  expect(api.conversations.historyQueries.some((q) => q.has('beforeSeq'))).toBe(true);
});

test('FQA-04: older messages on top keep the reading position within 2 px', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 10_000);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const timeline = page.getByTestId('timeline');
  const hold = new Hold();
  await expect(timeline.locator('[data-seq="10000"]')).toBeInViewport();
  // Reconciliation can also read history. Only hold the first older page.
  api.conversations.holdNextOlder = hold;
  await timeline.evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect.poll(() => api.conversations.holdNextOlder).toBeNull();
  await expect.poll(() => api.conversations.historyQueries.length).toBeGreaterThan(1);
  const anchor = await topVisibleRow(timeline);
  expect(anchor).not.toBeNull();
  const size = Number(
    await timeline.locator('li[data-index]').first().getAttribute('aria-setsize'),
  );
  hold.release();
  await expect
    .poll(async () =>
      Number(await timeline.locator('li[data-index]').first().getAttribute('aria-setsize')),
    )
    .toBeGreaterThan(size);
  await expect
    .poll(async () => {
      const top = await timeline.evaluate((area, key) => {
        const li = area.querySelector<HTMLElement>(`li[data-key="${key}"]`);
        return li === null
          ? Number.NaN
          : li.getBoundingClientRect().top - area.getBoundingClientRect().top;
      }, anchor?.key ?? '');
      return Math.abs(top - (anchor?.top ?? 0));
    })
    .toBeLessThanOrEqual(2);
});

test('CHT-09: ?seq=1234 of 5,000 shows that message highlighted', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 5000);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA, '?seq=1234');
  await expect(page.locator('[data-seq="1234"][aria-current=true]')).toBeInViewport();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: t('timeline.jumpToLatest') }).click();
  await expect(page).not.toHaveURL(/seq=/);
  await expect(page.locator('[data-seq="5000"]')).toBeInViewport();
});
test('CHT-08: scrolling up loads older pages in seq order', async ({ page, context, t }) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 200);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA, '?seq=bad');
  await expect(page.locator('[data-seq="200"]')).toBeInViewport();
  await page.getByTestId('timeline').evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect
    .poll(() => api.conversations.historyQueries.some((q) => q.has('beforeSeq')))
    .toBe(true);
  const ids = await page
    .locator('[data-seq]')
    .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-seq'))));
  expect(ids).toEqual([...new Set(ids)].sort((a, b) => a - b));
});

test('TRD 7.11: day dividers use the profile time zone', async ({ page, context, t }) => {
  const api = new FakeApi();
  api.profile.timeZone = 'Asia/Tehran';
  api.conversations.fill(DM_SARA, 4);
  const chat = api.conversations.list.find((c) => c.id === DM_SARA);
  chat?.messages.forEach((m, i) => {
    m.createdAt = i === 0 ? '2026-12-15T20:20:00Z' : '2026-12-15T20:40:00Z';
  });
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const area = page.getByTestId('timeline');
  for (const day of [15, 16])
    await expect(
      area.getByText(
        new Intl.DateTimeFormat('en', { dateStyle: 'full', timeZone: 'UTC' }).format(
          Date.UTC(2026, 11, day),
        ),
      ),
    ).toBeVisible();
});
test('TRD 8.4: English and Persian messages choose direction independently', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 4);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  for (const dir of ['ltr', 'rtl'])
    await expect(page.locator(`[data-seq] .message-body p:dir(${dir})`).first()).toBeVisible();
});
test('CHT-09: Retry repeats the failed jump and retains its target', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 400/);
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 500);
  await api.install(context);
  await page.route(
    '**/messages?*beforeSeq=101*',
    async (route) => {
      await route.fulfill({ status: 400, json: { code: 'VALIDATION_FAILED' } });
    },
    { times: 1 },
  );
  await openAcmeAs(page, api, t, 'MEMBER', '/c/' + DM_SARA + '?seq=100');
  await page.getByRole('button', { name: t('common.retry') }).click();
  await expect(page.locator('[data-seq="100"][aria-current=true]')).toBeInViewport();
});

test('CHT-08: a failed edge waits for explicit Retry', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 400/);
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 500);
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  let calls = 0;
  await page.route('**/messages?*beforeSeq=*', async (route) => {
    // Reconnect fills and visible-range reads also have beforeSeq.
    if (new URL(route.request().url()).searchParams.has('afterSeq')) return route.fallback();
    calls++;
    if (calls === 1) await route.fulfill({ status: 400, json: { code: 'VALIDATION_FAILED' } });
    else await route.fallback();
  });
  await expect(page.locator('[data-seq="500"]')).toBeInViewport();
  await page.getByTestId('timeline').evaluate((area) => {
    area.scrollTop = 0;
  });
  const retry = page.getByRole('button', { name: t('common.retry') });
  await expect(retry).toBeVisible();
  expect(calls).toBe(1);
  await retry.click();
  await expect.poll(() => calls).toBe(2);
});
