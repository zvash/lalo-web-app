import { randomUUID } from 'node:crypto';
import { test, expect } from '../e2e/support/fixtures';
import { workspaceIdBySlug } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

/**
 * CHT-05 and NFR-02 (client part) against the local stack: two browser contexts, real Keycloak, real backend
 * (milestone 13) and BC-02 (allowed origin http://127.0.0.1:3000). Restarts nothing. Each run adds one message to the
 * seeded Mehmet–Ines DM, like the F4 test.
 */
test('CHT-05 (integration): Mehmet sends; Ines sees it live in under 1 s without a reload', async ({
  browser,
  request,
  t,
  guardPage,
  expectNoA11yViolations,
}) => {
  const workspaceId = await workspaceIdBySlug(request, 'mehmet@acme.test', 'acme-design');
  const mehmet = await (await browser.newContext()).newPage();
  const ines = await (await browser.newContext()).newPage();
  await guardPage(mehmet);
  await guardPage(ines);
  await signInOnKeycloak(mehmet, t, 'mehmet@acme.test');
  await signInOnKeycloak(ines, t, 'ines@acme.test');

  // Mehmet opens the seeded DM from the member list (200: it exists).
  await mehmet.goto(`/w/${workspaceId}/members`);
  await mehmet.getByRole('button', { name: t('members.messageTo', { name: '@ines' }) }).click();
  await expect(mehmet).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const path = new URL(mehmet.url()).pathname;

  // Ines opens the same DM and waits until her socket is ready.
  let ticketRequests = 0;
  ines.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === '/v1/realtime/tickets')
      ticketRequests += 1;
  });
  const socket = ines.waitForEvent(
    'websocket',
    (ws) => new URL(ws.url()).pathname === '/v1/realtime',
  );
  const ready = socket.then((ws) =>
    ws.waitForEvent('framereceived', (frame) => String(frame.payload).includes('"session.ready"')),
  );
  await Promise.all([ines.goto(path), ready]);
  await expect(ines.getByTestId('timeline')).toBeVisible();

  // Mehmet sends a unique message.
  const text = `Live check ${randomUUID().slice(0, 8)}`;
  // Check the actual push as well as the rendered row. A REST refresh could race the send.
  const delivered = socket.then((ws) =>
    ws.waitForEvent('framereceived', (frame) => {
      const payload = String(frame.payload);
      return payload.includes('"message.created"') && payload.includes(text);
    }),
  );
  const created = mehmet.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/messages') && r.status() === 201,
  );
  await mehmet.getByRole('textbox', { name: t('composer.label', { name: '@ines' }) }).click();
  await mehmet.keyboard.type(text);
  await mehmet.keyboard.press('Enter');
  await created;
  const sentAt = Date.now();

  await Promise.all([
    delivered,
    expect(ines.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1, {
      timeout: 1_000,
    }),
  ]);
  expect(Date.now() - sentAt).toBeLessThan(1_000);
  expect(ticketRequests).toBe(1); // one connection, no reload
  await expect(mehmet.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1); // echo deduped
  await expect(ines.getByTestId('connection-status')).toBeEmpty();
  await expectNoA11yViolations(ines);
});
