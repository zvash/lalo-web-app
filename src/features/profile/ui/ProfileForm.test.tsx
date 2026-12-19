import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { ProfileForm } from './ProfileForm';
vi.mock('@/shared/config', () => ({
  useRuntimeConfig: () => ({ oidc: { authority: 'https://example.test/realm' } }),
}));
vi.mock(import('../model/time-zones'), async (importOriginal) => ({
  ...(await importOriginal()),
  deviceTimeZone: () => 'Asia/Tehran',
}));
const me = {
  userId: 'a',
  memberships: [],
  locale: 'fa',
  timeZone: 'UTC',
  displayName: 'Sam',
  fullName: 'Sam Doe',
  email: 'sam@example.test',
};
function setup(invalid = false) {
  const requests: unknown[] = [];
  const { wrapper } = withQuery(async (request) => {
    requests.push(await request.json());
    return invalid
      ? Response.json(
          {
            code: 'VALIDATION_FAILED',
            errors: [{ field: 'timeZone', reason: 'INVALID_FORMAT', message: 'unused' }],
          },
          { status: 400 },
        )
      : Response.json(me);
  });
  render(<ProfileForm me={me} />, { wrapper });
  return {
    requests,
    display: screen.getByLabelText(en.profile.displayName),
    zone: screen.getByLabelText(en.profile.timeZone),
    save: screen.getByRole('button', { name: en.orgSettings.save }),
  };
}
it('USR-02: shows the current names and time zone', () => {
  const { display, zone, save } = setup();
  expect(display).toHaveValue(me.displayName);
  expect(screen.getByLabelText(en.profile.fullName)).toHaveValue(me.fullName);
  expect(zone).toHaveValue(me.timeZone);
  expect(save).toBeDisabled();
});
it('USR-02: sends only the changed Persian name with automatic direction', async () => {
  const { display, save, requests } = setup();
  fireEvent.change(display, { target: { value: 'مهمت' } });
  expect(display).toHaveAttribute('dir', 'auto');
  fireEvent.click(save);
  await waitFor(() => {
    expect(requests).toEqual([{ displayName: 'مهمت' }]);
  });
});
it('USR-02: blank name focuses the field and sends nothing', () => {
  const { display, save, requests } = setup();
  fireEvent.change(display, { target: { value: ' ' } });
  fireEvent.click(save);
  expect(display).toHaveFocus();
  expect(screen.getByText(en.fields.displayName.NOT_BLANK)).toBeVisible();
  expect(requests).toEqual([]);
});
it('USR-02: shows a server time zone error on the field', async () => {
  const { zone, save } = setup(true);
  fireEvent.change(zone, { target: { value: 'Asia/Tehran' } });
  fireEvent.click(save);
  expect(await screen.findByText(en.fields.timeZone.INVALID_FORMAT)).toBeVisible();
  expect(zone).toHaveFocus();
});
it('USR-03: read-only email links to the account page', () => {
  setup();
  const email = screen.getByLabelText(en.profile.email);
  expect(email).toHaveValue(me.email);
  expect(email).toHaveAttribute('readonly');
  const link = screen.getByRole('link', { name: en.profile.changeEmail });
  expect(link).toHaveAttribute('href', 'https://example.test/realm/account');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});
it('USR-01: selects the device time zone', () => {
  const { zone } = setup();
  fireEvent.click(screen.getByText(en.profile.useDeviceTimeZone));
  expect(zone).toHaveValue('Asia/Tehran');
});
