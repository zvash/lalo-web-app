import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { CreateOrganizationForm } from './CreateOrganizationForm';
function setup(status = 429) {
  const keys: (string | null)[] = [];
  const created = vi.fn();
  const { wrapper } = withQuery((request) => {
    keys.push(request.headers.get('Idempotency-Key'));
    return Promise.resolve(
      keys.length === 2 && status === 429
        ? Response.json({ id: 'a' }, { status: 201 })
        : Response.json({ code: status === 409 ? 'SLUG_TAKEN' : 'UNKNOWN' }, { status }),
    );
  });
  render(
    <MemoryRouter>
      <CreateOrganizationForm onCreated={created} />
    </MemoryRouter>,
    { wrapper },
  );
  const name = screen.getByLabelText(en.orgForm.name);
  const slug = screen.getByLabelText(en.orgForm.slug);
  function change(value: string) {
    fireEvent.change(name, { target: { value } });
  }
  function submit() {
    fireEvent.click(screen.getByRole('button'));
  }
  return { keys, created, change, name, slug, submit };
}
it('ORG-01: suggests a short name until edited', () => {
  const { change, slug } = setup();
  change('Hello World');
  expect(slug).toHaveValue('hello-world');
  fireEvent.change(slug, { target: { value: 'mine' } });
  change('New');
  expect(slug).toHaveValue('mine');
});
it('ORG-01: focuses the first invalid field without a request', () => {
  const { submit, keys, name } = setup();
  submit();
  expect(name).toHaveFocus();
  expect(name).toHaveAccessibleDescription('Enter a name.');
  expect(keys).toEqual([]);
});
it('ORG-01: SLUG_TAKEN focuses the short name', async () => {
  const { change, submit, slug } = setup(409);
  change('Team');
  submit();
  expect(await screen.findByText(en.fields.slug.SLUG_TAKEN)).toBeVisible();
  expect(slug).toHaveFocus();
});
it.each([false, true])(
  'ORG-01: manual retry changes key only for changed body (changed %s)',
  async (changed) => {
    const { keys, change, submit, created } = setup();
    change('Team');
    submit();
    await screen.findByRole('alert');
    if (changed) change('Other');
    submit();
    await waitFor(() => {
      expect(created).toHaveBeenCalledOnce();
    });
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1] === keys[0]).toBe(!changed);
  },
);
it('ORG-01: exhausted retries show a form alert', async () => {
  vi.useFakeTimers();
  try {
    const { change, submit, keys } = setup(500);
    change('Team');
    submit();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(keys.length).toBeGreaterThan(1);
    expect(screen.getByRole('alert')).toHaveTextContent(en.errorFallback.server);
  } finally {
    vi.useRealTimers();
  }
});
