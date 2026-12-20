import { it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { OrgSettingsForm } from './OrgSettingsForm';
function setup(role: 'ADMIN' | 'OWNER' | 'MEMBER', taken = false) {
  const org = {
    id: 'a',
    username: 'olivia',
    nickname: null,
    role,
    name: 'Team',
    slug: 'team',
    description: 'Hello',
    createdAt: '',
    joinedAt: '',
  };
  const requests: unknown[] = [];
  const { wrapper } = withQuery(async (request) => {
    requests.push(await request.json());
    return taken ? Response.json({ code: 'SLUG_TAKEN' }, { status: 409 }) : Response.json(org);
  });
  render(<OrgSettingsForm org={org} />, { wrapper });
  return {
    requests,
    name: screen.getByLabelText(en.orgForm.name),
    slug: screen.getByLabelText(en.orgForm.slug),
    description: screen.getByLabelText(en.orgForm.description),
  };
}
it('ORG-02: Admin edits name and description and can focus the read-only slug', () => {
  const { slug, name, description } = setup('ADMIN');
  expect(name).not.toHaveAttribute('readonly');
  expect(description).not.toHaveAttribute('readonly');
  expect(slug).toHaveAttribute('readonly');
  slug.focus();
  expect(slug).toHaveFocus();
});
it('ORG-02: Member has read-only settings without Save', () => {
  setup('MEMBER');
  for (const field of screen.getAllByRole('textbox')) expect(field).toHaveAttribute('readonly');
  expect(screen.queryByRole('button')).toBeNull();
});
it.each<['name' | 'description' | 'slug', string]>([
  ['name', 'Next'],
  ['description', ''],
  ['slug', 'new-slug'],
])('ORG-02: Owner saves only changed %s', async (field, value) => {
  const form = setup('OWNER');
  const save = screen.getByRole('button');
  expect(save).toBeDisabled();
  expect(form[field]).not.toHaveAttribute('readonly');
  fireEvent.change(form[field], { target: { value } });
  fireEvent.click(save);
  await waitFor(() => {
    expect(form.requests).toEqual([{ [field]: value }]);
  });
});
it('ORG-02: SLUG_TAKEN focuses the short name', async () => {
  const { slug } = setup('OWNER', true);
  fireEvent.change(slug, { target: { value: 'taken' } });
  fireEvent.click(screen.getByRole('button'));
  expect(await screen.findByText(en.fields.slug.SLUG_TAKEN)).toBeVisible();
  expect(slug).toHaveFocus();
});
