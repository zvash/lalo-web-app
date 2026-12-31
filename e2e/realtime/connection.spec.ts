import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { Hold } from '../support/fake-conversations';
import { problem } from '../support/fake-members';
import { cachedKeys, enableTestHooks } from '../support/test-hooks';
import { FakeKeycloak } from '../support/fake-keycloak';
import { signIn } from '../support/auth-flow';
import { DM_AHMED } from '../support/chat-data';
import { openFromSidebar, signInLive } from '../support/realtime-flow';
import { again, messageCreated, serverShutdown } from '../support/frames';

// The test is the real-time server (TRD 9.5): FakeApi installs FakeRealtime (tickets + routeWebSocket).
// Time windows leave about a second for the test's own work, because page.clock keeps flowing after install().
// signInLive() loads the page once, so there is exactly one socket at the start of each test.
const AHMED_LINK = /احمد/;
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

test('FQA-07: reconnects after 1012 with a fresh ticket, reconciles in time, and shows no duplicate', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  const history = api.conversations.historyQueries.length;
  const closedAt = await page.evaluate(() => Date.now());

  api.realtime.send(serverShutdown(1_500)); // TRD 9.5 example
  await api.realtime.last.close({ code: 1012, reason: 'SERVICE_RESTART' });
  await page.clock.runFor(500);
  expect(api.realtime.sockets).toHaveLength(1); // waits reconnectAfterMs
  await page.clock.runFor(1_500);
  await expect.poll(() => api.realtime.sockets.length).toBe(2);
  expect(new Set(api.realtime.tickets).size).toBe(2); // never reuse a ticket
  expect(api.realtime.ticketOf(api.realtime.last)).toBe(api.realtime.tickets[1]);
  // Reconciled (TRD 7.8.5 step 4): the gap after the last message was asked for over REST.
  await expect
    .poll(() =>
      api.conversations.historyQueries.slice(history).some((q) => q.get('afterSeq') === '120'),
    )
    .toBe(true);
  const liveAt = await page.evaluate(() => Date.now());
  expect(liveAt - closedAt).toBeLessThanOrEqual(1_500 + 3_000); // FQA-07

  const m = api.conversations.receive(DM_AHMED, 'after deploy');
  const frame = messageCreated(ACME.workspaceId, DM_AHMED, m);
  api.realtime.send(frame);
  api.realtime.send(again(frame)); // the same eventId
  await expect(page.getByTestId('timeline').getByText('after deploy', { exact: true })).toHaveCount(
    1,
  );
  await expect(page.getByTestId('connection-status')).toBeEmpty();
  await expectNoA11yViolations(page);
});

test('ID-12: close 4001 ends the session with "Your session ended" and asks for no new ticket', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await api.realtime.last.close({ code: 4001, reason: 'SESSION_REVOKED' });
  await expect(page.getByRole('heading', { name: t('auth.sessionEnded.title') })).toBeVisible();
  await page.clock.runFor(120_000);
  expect(api.realtime.ticketRequests).toBe(1);
});

test('TRD 7.8.3: 4003 shows the too-many-sessions banner and tries again after 60 s', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await api.realtime.last.close({ code: 4003, reason: 'TOO_MANY_SESSIONS' });
  const status = page.getByTestId('connection-status');
  await expect(status).toContainText(t('realtime.tooManySessions'));
  await expectNoA11yViolations(page);
  await page.clock.runFor(55_000);
  expect(api.realtime.ticketRequests).toBe(1);
  await page.clock.runFor(6_000);
  await expect.poll(() => api.realtime.ticketRequests).toBe(2);
  await expect(status).toBeEmpty(); // live again
});

test('TRD 7.8.3: a 429 on the ticket waits Retry-After, never less', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 429/); // expected response to the ticket request
  const api = new FakeApi();
  api.realtime.ticketProblems.push({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 7 });
  await api.install(context);
  await page.clock.install();
  await signIn(page, t);
  await expect.poll(() => api.realtime.ticketRequests).toBe(1);
  await page.clock.runFor(6_000); // a backoff alone would be at most 1 s
  expect(api.realtime.ticketRequests).toBe(1);
  await page.clock.runFor(1_500);
  await expect.poll(() => api.realtime.ticketRequests).toBe(2);
  await expect.poll(() => api.realtime.sockets.length).toBe(1);
});

test('TRD 7.8.3: no ticket while offline; back online reconnects at once', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await context.setOffline(true);
  const status = page.getByTestId('connection-status');
  await expect(status).toContainText(t('realtime.offline'));
  await expectNoA11yViolations(page);
  await page.clock.runFor(120_000);
  expect(api.realtime.ticketRequests).toBe(1);
  await context.setOffline(false);
  await expect.poll(() => api.realtime.ticketRequests).toBe(2);
  await expect(status).toBeEmpty();
});

test('TRD 7.8.4: after the laptop slept, the app reconnects at once with a new ticket', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await page.clock.install();
  await signInLive(page, api, t);
  await page.clock.fastForward('00:45'); // the 5 s timer fires once, 40 s late
  await expect.poll(() => api.realtime.sockets.length).toBe(2);
  expect(api.realtime.closedByPage).toEqual([1000]);
  expect(api.realtime.tickets).toHaveLength(2);
});

test('TRD 7.8.5: without a live connection for 30 s, the list and the open timeline reload every 30 s', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 503/); // expected response to the ticket request
  const api = new FakeApi();
  api.realtime.refuseTickets = true; // 503 REALTIME_UNAVAILABLE, Retry-After 1
  await api.install(context);
  await page.clock.install();
  const lists: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      request.method() === 'GET' &&
      url.pathname === `/v1/workspaces/${ACME.workspaceId}/conversations`
    )
      lists.push(url.search);
  });
  await signIn(page, t); // tickets fail: no socket to wait for
  await openFromSidebar(page, AHMED_LINK);
  await expect.poll(() => lists.length).toBe(1);
  const history = api.conversations.historyQueries.length;
  await page.clock.runFor(25_000);
  expect(lists).toHaveLength(1);
  await page.clock.runFor(6_000);
  await expect.poll(() => lists.length).toBe(2);
  await expect.poll(() => api.conversations.historyQueries.length).toBeGreaterThan(history);
  await expect(page.getByTestId('connection-status')).toContainText(t('realtime.unavailable'));
  await expectNoA11yViolations(page);
  await page.clock.runFor(30_000);
  await expect.poll(() => lists.length).toBe(3);
});

test('GRP-08: reconnect leaves a conversation lost while disconnected', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 404/);
  const api = new FakeApi();
  await api.install(context);
  await enableTestHooks(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, AHMED_LINK);
  await page.route(
    (url) =>
      url.pathname.endsWith('/' + DM_AHMED + '/messages') && url.searchParams.has('afterSeq'),
    (route) => problem(route, 404, 'CONVERSATION_NOT_FOUND'),
  );
  await api.realtime.last.close({ code: 1001 });
  await expect.poll(() => api.realtime.sockets.length).toBe(2);
  await expect(page).toHaveURL(new RegExp('/w/' + ACME.workspaceId + '$'));
  await expect(page.getByText(t('errors.CONVERSATION_NOT_FOUND'))).toBeVisible();
  await expect
    .poll(async () => (await cachedKeys(page)).some((key) => key.includes(DM_AHMED)))
    .toBe(false);
  await expectNoA11yViolations(page);
});

test('ID-04: real time waits for the profile and closes on sign-out', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  const profile = new Hold();
  await page.route('**/v1/me', async (route) => {
    await profile.done;
    await route.fallback();
  });
  try {
    await page.goto('/');
    await page.getByRole('button', { name: t('home.signIn') }).click();
    await expect(page.getByRole('heading', { name: t('auth.loading') })).toBeVisible();
    await expectNoA11yViolations(page);
    expect(api.realtime.ticketRequests).toBe(0);
  } finally {
    profile.release();
  }
  await expect.poll(() => api.realtime.sockets.length).toBe(1);
  await page.getByRole('button', { name: t('auth.signOut') }).click();
  await expect(page.getByRole('heading', { name: t('auth.signedOut.title') })).toBeVisible();
  await expect.poll(() => api.realtime.closedByPage).toEqual([1000]);
  expect(api.realtime.ticketRequests).toBe(1);
  await expectNoA11yViolations(page);
});
