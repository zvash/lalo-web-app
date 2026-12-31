import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { OwnNamesDialog } from './OwnNamesDialog';
function setup(taken = false) {
  const current = { userId: 'a', username: 'ali', nickname: 'Al', status: 'ACTIVE' };
  const requests: unknown[] = [];
  const { wrapper } = withQuery(async (req) => {
    requests.push(await req.json());
    return taken
      ? Response.json({ code: 'USERNAME_TAKEN' }, { status: 409 })
      : Response.json({ ...current, nickname: null });
  });
  const close = vi.fn();
  render(<OwnNamesDialog open workspaceId="o" orgName="Team" current={current} onClose={close} />, {
    wrapper,
  });
  return {
    close,
    requests,
    save: () => fireEvent.click(screen.getByRole('button', { name: en.names.save })),
    change: (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } }),
  };
}
it('ORG-17: closes unchanged or refuses invalid names without a request', () => {
  const { requests, close, save, change } = setup();
  save();
  expect(close).toHaveBeenCalledOnce();
  change(en.names.username, 'a..b');
  change(en.names.nickname, 'a\u200b');
  expect(screen.getByText('@a..b')).toBeVisible();
  save();
  expect(screen.getByText(en.fields.username.PATTERN)).toBeVisible();
  expect(screen.getByText(en.fields.nickname.VISIBLE)).toBeVisible();
  expect(requests).toEqual([]);
});
it('ORG-17: a taken username returns focus to the field', async () => {
  const { save, change } = setup(true);
  change(en.names.username, 'sara');
  save();
  expect(await screen.findByText(en.fields.username.USERNAME_TAKEN)).toBeVisible();
  expect(screen.getByLabelText(en.names.username)).toHaveFocus();
});
it('ORG-18: emptying a nickname sends an empty string', async () => {
  const { save, change, requests, close } = setup();
  change(en.names.nickname, '');
  save();
  await waitFor(() => {
    expect(close).toHaveBeenCalledOnce();
  });
  expect(requests).toEqual([{ nickname: '' }]);
});
