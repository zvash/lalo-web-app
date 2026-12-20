import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { InviteDialog } from './InviteDialog';
function setup() {
  const keys: (string | null)[] = [];
  const { wrapper } = withQuery((req) => {
    keys.push(req.headers.get('Idempotency-Key'));
    return Promise.resolve(
      keys.length === 1
        ? Response.json({ code: 'MEMBER_LIMIT_REACHED' }, { status: 409 })
        : Response.json({
            role: 'MEMBER',
            items: [{ email: 'a@b.test', result: 'ALREADY_MEMBER', expiresAt: null }],
          }),
    );
  });
  render(
    <InviteDialog open orgId="o" orgName="Team" myRole="ADMIN" timeZone="UTC" onClose={vi.fn()} />,
    { wrapper },
  );
  return {
    keys,
    fill: (value: string) =>
      fireEvent.change(screen.getByLabelText(en.invite.addresses), { target: { value } }),
    send: () => fireEvent.click(screen.getByText(en.invite.send)),
  };
}
it('ORG-03: an Admin can only invite Members and invalid batches never leave the form', () => {
  const { keys, fill, send } = setup();
  expect(screen.queryByRole('combobox')).toBeNull();
  fill('bad a@b.test');
  send();
  expect(
    screen.getByText(en.fields.emails.INVALID_FORMAT.replace('{{addresses}}', 'bad')),
  ).toBeVisible();
  fill(Array.from({ length: 51 }, (_, i) => String(i) + '@a.test').join(','));
  send();
  expect(screen.getByText(en.fields.emails.SIZE)).toBeVisible();
  expect(keys).toHaveLength(0);
});
it('ORG-03: a manual retry keeps its key and shows a result row', async () => {
  const { keys, fill, send } = setup();
  fill('a@b.test');
  send();
  await screen.findByRole('alert');
  send();
  await screen.findByRole('table');
  expect(screen.getAllByRole('row')).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys).toEqual([keys[0], keys[0]]);
});
