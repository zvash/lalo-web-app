import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openConversation } from '../support/auth-flow';
import { DM_SARA } from '../support/chat-data';
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
import { overlaps, topVisibleRow } from '../support/timeline';
import { Hold } from '../support/fake-conversations'; // e2e/timeline/history.spec.ts — the two FQA-04 tests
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
  api.conversations.holdNextHistory = hold; // the next older page waits
  await timeline.evaluate((el) => {
    el.scrollTop = 0;
  });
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
