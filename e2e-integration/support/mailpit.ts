// e2e-integration/support/mailpit.ts
import { expect, type APIRequestContext } from '@playwright/test';

export const MAILPIT = process.env.COMMS_MAILPIT_URL ?? 'http://localhost:8025'; // Q19
export const INVITE_LINK = /http:\/\/127\.0\.0\.1:3000\/invite#[A-Za-z0-9_-]{43}(?=\s|$)/;
export const VERIFY_LINK =
  /http:\/\/localhost:8180\/realms\/comms\/login-actions\/action-token\?[^\s<>]+/;

interface Summary {
  readonly id: string;
  readonly to: string;
  readonly subject: string;
}
function firstRecipient(list: unknown[]): unknown {
  return list[0];
}
function summaries(body: unknown): Summary[] {
  if (
    typeof body !== 'object' ||
    body === null ||
    !('messages' in body) ||
    !Array.isArray(body.messages)
  )
    throw new Error('Invalid Mailpit search result.');
  const list: unknown[] = body.messages;
  return list.flatMap((message) => {
    if (typeof message !== 'object' || message === null) return [];
    const id = 'ID' in message && typeof message.ID === 'string' ? message.ID : null;
    const to = 'To' in message && Array.isArray(message.To) ? firstRecipient(message.To) : null;
    const address =
      typeof to === 'object' && to !== null && 'Address' in to && typeof to.Address === 'string'
        ? to.Address
        : null;
    const subject =
      'Subject' in message && typeof message.Subject === 'string' ? message.Subject : '';
    return id === null || address === null ? [] : [{ id, to: address, subject }];
  });
}

/** IDs of the mail to `address` now. Take them BEFORE the action that sends the mail (D7). */
export async function mailIds(request: APIRequestContext, address: string): Promise<Set<string>> {
  const response = await request.get(`${MAILPIT}/api/v1/search`, {
    params: { query: `to:"${address}"` },
  });
  if (!response.ok()) throw new Error('Mailpit search failed.');
  return new Set(
    summaries(await response.json())
      .filter((m) => m.to === address)
      .map((m) => m.id),
  );
}

/** Wait for one new mail with `subject` and return the first match of `pattern` in its text. Never log the link. */
export async function waitForLink(
  request: APIRequestContext,
  options: {
    readonly address: string;
    readonly subject: string;
    readonly before: ReadonlySet<string>;
    readonly pattern: RegExp;
  },
): Promise<string> {
  let link = '';
  await expect
    .poll(
      async () => {
        const response = await request.get(`${MAILPIT}/api/v1/search`, {
          params: { query: `to:"${options.address}"` },
        });
        const fresh = summaries(await response.json()).filter(
          (m) =>
            m.to === options.address && m.subject === options.subject && !options.before.has(m.id),
        );
        const first = fresh[0];
        if (first === undefined) return false;
        const message: unknown = await (
          await request.get(`${MAILPIT}/api/v1/message/${encodeURIComponent(first.id)}`)
        ).json();
        const text =
          typeof message === 'object' &&
          message !== null &&
          'Text' in message &&
          typeof message.Text === 'string'
            ? message.Text
            : '';
        link = options.pattern.exec(text)?.[0] ?? '';
        return link.length > 0;
      },
      {
        message: `no "${options.subject}" mail arrived`,
        timeout: 30_000,
        intervals: [250, 500, 1_000],
      },
    )
    .toBe(true);
  return link;
}

export async function deleteMailTo(request: APIRequestContext, address: string): Promise<void> {
  const result = await request.delete(`${MAILPIT}/api/v1/search`, {
    params: { query: `to:"${address}"` },
  });
  expect(result.ok()).toBe(true);
}
