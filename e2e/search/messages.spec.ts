import { test, expect, type Translate } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { signInLive } from '../support/realtime-flow';
import { openAcmeAs } from '../support/auth-flow';
import { AHMED, DM_AHMED, DM_SARA, GROUP_RELEASE, SARA } from '../support/chat-data';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

const results = (page: Page, t: Translate) =>
  page.getByRole('region', { name: t('search.results') });
const hits = (page: Page, t: Translate) => results(page, t).getByRole('listitem');
const words = (page: Page, t: Translate) => page.getByRole('searchbox', { name: t('search.text') });
/**
 * Open a search and wait until session.ready was handled: it checks the search again (TRD 7.8.5, F8 D-17) and then reads
 * the conversation list a second time. Tests that count searches start after that.
 */
async function openSearchLive(page: Page, api: FakeApi, t: Translate, query: string) {
  let lists = 0;
  page.on('request', (request) => {
    const onSearchPage = new URL(request.frame().url()).pathname.endsWith('/search');
    const path = new URL(request.url()).pathname;
    if (onSearchPage && path === `/v1/workspaces/${ACME.workspaceId}/conversations`) lists++;
  });

  await signInLive(page, api, t);
  api.realtime.autoReady = false;

  await page.goto('/w/' + ACME.workspaceId + '/search?' + query);
  await expect.poll(() => api.realtime.sockets.length).toBe(2);
  await expect.poll(() => lists).toBe(1);
  await expect(hits(page, t)).not.toHaveCount(0);
  api.realtime.ready();
  api.realtime.autoReady = true;
  await expect.poll(() => lists).toBeGreaterThan(1);
}
/** The parameters of the last message search, without the page size. */
function lastSearch(api: FakeApi) {
  const { limit, ...params } = Object.fromEntries(
    api.search.requests.filter((r) => r.kind === 'messages').at(-1)?.params ?? [],
  );
  expect(limit).toBe('20');
  return params;
}

test('SRC-09: "release plan" from:@sara after:… fills the filters and finds only her messages (flow F6)', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.profile.timeZone = 'Asia/Tehran';
  api.conversations.receive(DM_SARA, 'The **release plan** is ready.');
  api.conversations.receive(DM_AHMED, 'Is the release plan ready?');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page
    .getByRole('navigation')
    .getByRole('link', { name: t('shell.search') })
    .click();
  await expect(words(page, t)).toBeFocused(); // an empty search page starts in its box
  await expect(page.getByText(t('search.start'))).toBeVisible();
  await expectNoA11yViolations(page);
  await page.keyboard.type('"release plan" from:@sara after:2026-12-01');
  await page.keyboard.press('Enter');

  await expect(hits(page, t)).toHaveCount(1);
  await expect(hits(page, t)).toContainText('Sara');
  await expect(hits(page, t).locator('mark')).toHaveText('release plan');
  expect(lastSearch(api)).toEqual({
    q: '"release plan"',
    from: SARA,
    after: '2026-11-30T20:30:00Z', // 1 December starts in Tehran
    sort: 'relevance',
  });
  await expect(words(page, t)).toHaveValue('"release plan"');
  await expect(page.getByLabel(t('search.after'))).toHaveValue('2026-12-01');
  await expect(
    page.getByRole('button', { name: t('search.removeFrom', { name: 'Sara' }) }),
  ).toBeVisible();
  await expectNoA11yViolations(page);

  // The address holds the search: a reload shows the same page.
  await page.reload();
  await expect(hits(page, t)).toHaveCount(1);
  await expect(words(page, t)).toHaveValue('"release plan"');
});

test('SRC-03: every filter and the sort map to one query parameter', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openSearchLive(page, api, t, 'q=release');
  await expect(hits(page, t)).not.toHaveCount(0);
  expect(lastSearch(api)).toEqual({ q: 'release', sort: 'relevance' });
  const run = async () => {
    const before = api.search.requests.filter((r) => r.kind === 'messages').length;
    await page.getByRole('button', { name: t('search.submit') }).click();
    await expect
      .poll(() => api.search.requests.filter((r) => r.kind === 'messages').length)
      .toBe(before + 1);
    return lastSearch(api);
  };
  const place = page.getByLabel(t('search.place'), { exact: true });
  await place.selectOption({ label: t('search.groupPlace', { name: 'Release team' }) });
  expect(await run()).toEqual({ q: 'release', conversationId: GROUP_RELEASE, sort: 'relevance' });
  await place.selectOption({ label: t('search.directPlace', { name: 'احمد' }) });
  expect(await run()).toEqual({ q: 'release', with: AHMED, sort: 'relevance' });

  // "From" is the member search; the focus follows the choice.
  const from = page.getByRole('combobox', { name: t('search.from') });
  await from.fill('sar');
  await page.getByRole('main').getByRole('option', { name: /^Sara/ }).click();
  await expect(
    page.getByRole('button', { name: t('search.removeFrom', { name: 'Sara' }) }),
  ).toBeFocused();
  await page.getByLabel(t('search.after')).fill('2026-12-01');
  await page.getByLabel(t('search.before')).fill('2026-12-31');
  expect(await run()).toEqual({
    q: 'release',
    with: AHMED,
    from: SARA,
    after: '2026-12-01T00:00:00Z',
    before: '2026-12-31T00:00:00Z',
    sort: 'relevance',
  });
  await page.getByLabel(t('search.sort')).selectOption('date');
  await expect(page).toHaveURL(/sort=date/);
  await expect.poll(() => lastSearch(api).sort).toBe('date');

  // Filters alone are a search too: always the newest first, so there is no sort to choose.
  await page.getByRole('button', { name: t('search.removeFrom', { name: 'Sara' }) }).click();
  await words(page, t).fill('');
  expect(await run()).toEqual({
    with: AHMED,
    after: '2026-12-01T00:00:00Z',
    before: '2026-12-31T00:00:00Z',
    sort: 'date',
  });
  await expect(page.getByLabel(t('search.sort'))).toHaveCount(0);
  await expect(hits(page, t)).not.toHaveCount(0);

  await page.getByRole('button', { name: t('search.clear') }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${ACME.workspaceId}/search$`));
  await expect(from).toBeVisible();
});

test('SRC-05: results come in pages; opening one jumps to its row, and Back returns to the results', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.conversations.fill(DM_SARA, 5_000);
  const chat = api.conversations.find(DM_SARA);
  for (const m of chat.messages.filter((x) => x.seq % 100 === 34)) m.text = `budget ${m.seq}`; // 50 messages
  await api.install(context);
  await openSearchLive(page, api, t, 'q=budget&sort=date');
  await expect(hits(page, t)).toHaveCount(20);
  const more = page.getByRole('button', { name: t('search.showMore') });
  await more.click();
  await expect(hits(page, t)).toHaveCount(40);
  await more.click();
  await expect(hits(page, t)).toHaveCount(50);
  await expect(more).toHaveCount(0);
  await expect(results(page, t).getByRole('status')).toHaveText(
    t('search.shown_other', { count: 50 }),
  );
  const searches = api.search.requests.length;

  await results(page, t)
    .getByRole('link', { name: /budget 1234$/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/c/${DM_SARA}\\?seq=1234$`));
  await expect(page.locator('[data-seq="1234"][aria-current=true]')).toBeInViewport();
  await expect(page.locator('[data-seq="1234"]')).toContainText('budget 1234');
  await expectNoA11yViolations(page);

  await page.goBack();
  await expect(hits(page, t)).toHaveCount(50); // from the cache
  expect(api.search.requests).toHaveLength(searches);
});

test('TRD 8.4: a Persian snippet reads right to left inside the English page; marks keep the letters joined', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  api.conversations.receive(DM_AHMED, 'برنامه‌ی انتشار فردا آماده است.');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=%D8%A7%D9%86%D8%AA%D8%B4'); // انتش, a part of انتشار
  const snippet = hits(page, t).locator('p');
  await expect(snippet).toHaveCount(1);
  expect(await snippet.evaluate((p) => p.matches(':dir(rtl)'))).toBe(true);
  await expect(snippet.locator('mark')).toHaveText('انتش');
  await expectNoA11yViolations(page);
  // Padding or another font weight on <mark> would push the letters of one word apart: compare with the plain text.
  const [marked, plain] = await snippet.evaluate((p) => {
    const width = () => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return range.getBoundingClientRect().width;
    };
    const before = width();
    p.replaceChildren(p.textContent);
    return [before, width()];
  });
  expect(plain).toBeGreaterThan(50);
  expect(Math.abs(marked - plain)).toBeLessThan(0.5);
});

test('TRD 8.4: an English snippet reads left to right, also in a group with a Persian name', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.conversations.find(GROUP_RELEASE).name = 'تیم انتشار';
  api.conversations.receive(GROUP_RELEASE, 'The budget is ready.');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=budget');
  await expect(hits(page, t)).toHaveCount(1);
  const directionOf = (selector: string) =>
    hits(page, t)
      .locator(selector)
      .last()
      .evaluate((element) => getComputedStyle(element).direction);
  expect(await directionOf('p')).toBe('ltr');
  await expect(hits(page, t).locator('bdi', { hasText: 'تیم انتشار' })).toHaveCount(1);
  expect(
    await hits(page, t)
      .locator('bdi', { hasText: 'تیم انتشار' })
      .evaluate((name) => name.matches(':dir(rtl)')),
  ).toBe(true);
});

test('TRD 10.6: HTML in a found message shows as text; the page gets no element from it', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  const attack = 'plan <img src=x onerror="document.title=\'hacked\'"><script>alert(1)</script>';
  api.conversations.receive(DM_AHMED, attack);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=plan%20img');
  const snippet = hits(page, t).locator('p');
  await expect(snippet).toHaveText(attack);
  expect(
    await snippet.locator('*').evaluateAll((elements) => elements.map((e) => e.tagName)),
  ).toEqual(['MARK', 'MARK']);
  await expect(page).not.toHaveTitle('hacked');
});

test('TRD 8.2: on a phone the filters wait behind a button, nothing is wider than the screen, and an error opens them', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const api = new FakeApi();
  api.conversations.find(GROUP_RELEASE).name = 'A very long group name '.repeat(3).trim();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search');
  const button = page.getByRole('button', { name: t('search.filters_zero') });
  const before = page.getByLabel(t('search.before'));
  await expect(before).toBeHidden();
  await button.click();
  await expect(before).toBeVisible();
  const widest = await page
    .getByRole('main')
    .locator('input, select, button, a')
    .evaluateAll((elements) => Math.max(...elements.map((e) => e.getBoundingClientRect().right)));
  expect(widest).toBeLessThanOrEqual(320);
  await expectNoA11yViolations(page);
  await button.click();
  await expect(before).toBeHidden();

  // The words set two days in the wrong order: the filters open, and the focus is in the wrong field.
  await words(page, t).fill('plan after:2026-12-02 before:2026-12-01');
  await words(page, t).press('Enter');
  await expect(before).toBeFocused();
  await expect(page.getByText(t('fields.before.ORDER'))).toBeVisible();
  expect(api.search.requests).toHaveLength(0);
});
