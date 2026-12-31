import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { PeoplePicker } from './PeoplePicker';

const member = (userId: string, username: string, nickname: string | null) => ({
  userId,
  username,
  nickname,
});
const PAGE = {
  items: [
    member('me', 'mehmet', null),
    member('i', 'ines', null),
    member('a', 'ahmed', 'احمد'),
    member('s', 'sara', 'Sara'),
  ],
  nextCursor: null,
};

function setup(
  props: {
    failFirst?: boolean;
    disabled?: boolean;
    max?: number;
    excluded?: ReadonlySet<string>;
  } = {},
) {
  const urls: string[] = [];
  const { wrapper } = withQuery((request) => {
    urls.push(request.url);
    if (props.failFirst && urls.length === 1)
      return Promise.resolve(new Response(null, { status: 500 }));
    return Promise.resolve(Response.json(PAGE));
  });
  const changes: (readonly string[])[] = [];
  function Host() {
    const [selected, setSelected] = useState<readonly string[]>([]);
    return (
      <PeoplePicker
        workspaceId="o"
        meId="me"
        label="People"
        disabled={props.disabled ?? false}
        selected={selected}
        onChange={(ids) => {
          changes.push(ids);
          setSelected(ids);
        }}
        max={props.max ?? 99}
        {...(props.excluded === undefined ? {} : { excluded: props.excluded })}
      />
    );
  }
  render(<Host />, { wrapper });
  const box = screen.getByRole('combobox', { name: 'People' });
  return { box, urls, changes };
}

it('GRP-01: the combobox names its list, opens with ↓ and points at the active option', async () => {
  const { box, urls } = setup();
  expect(box).toHaveAttribute('aria-expanded', 'false');
  expect(box).toHaveAttribute('aria-autocomplete', 'list');
  const list = screen.getByRole('listbox', { hidden: true });
  expect(box).toHaveAttribute('aria-controls', list.id); // exists even while closed
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(box).toHaveAttribute('aria-expanded', 'true');
  const options = within(screen.getByRole('listbox')).getAllByRole('option');
  expect(options).toHaveLength(3); // never me
  ['@ines', 'Sara', 'احمد'].forEach((name, index) => {
    expect(options[index]).toHaveAccessibleName(name);
  });
  expect(box).toHaveAttribute('aria-activedescendant', options[0]?.id);
  expect(new URL(urls[0] ?? '', 'http://x').searchParams.get('status')).toBe('ACTIVE');
});

it('GRP-01: Enter chooses the active option, keeps the list open and shows a chip', async () => {
  const { box, changes } = setup();
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(changes.at(-1)).toEqual(['s']);
  expect(screen.getByRole('option', { name: /Sara/ })).toHaveAttribute('aria-selected', 'true');
  const chips = screen.getByRole('list', { name: en.groups.picker.selected });
  expect(within(chips).getByRole('button', { name: 'Remove Sara' })).toBeVisible();
  expect(screen.getByText('1 person selected.')).toBeVisible();
});

it('GRP-01: typing filters; a mouse choice keeps focus in the box; Backspace removes the last chip', async () => {
  const { box, changes } = setup();
  await screen.findAllByRole('option', { hidden: true });
  box.focus();
  fireEvent.change(box, { target: { value: '@IN' } });
  const ines = screen.getByRole('option', { name: '@ines' });
  expect(screen.getAllByRole('option')).toHaveLength(1);
  fireEvent.mouseDown(ines);
  expect(changes.at(-1)).toEqual(['i']);
  expect(box).toHaveFocus();
  expect(box).toHaveValue(''); // cleared for the next name
  fireEvent.keyDown(box, { key: 'Backspace' });
  expect(changes.at(-1)).toEqual([]);
});

it('TRD 8.8: Esc closes the list first and is marked handled; the next Esc is left to the dialog', async () => {
  const { box } = setup();
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  // fireEvent returns false when a handler called preventDefault() (the Dialog then stays open, Step 4.1).
  expect(fireEvent.keyDown(box, { key: 'Escape' })).toBe(false);
  expect(box).toHaveAttribute('aria-expanded', 'false');
  expect(fireEvent.keyDown(box, { key: 'Escape' })).toBe(true);
});

it('GRP-05: people already in the group are disabled; the limit disables the rest', async () => {
  const { box, changes } = setup({ max: 1, excluded: new Set(['a']) });
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  const ahmed = screen.getByRole('option', { name: /احمد/ });
  expect(ahmed).toHaveAttribute('aria-disabled', 'true');
  expect(ahmed).toHaveTextContent(en.groups.inGroup);
  fireEvent.mouseDown(ahmed);
  expect(changes).toEqual([]);
  fireEvent.mouseDown(screen.getByRole('option', { name: '@ines' }));
  expect(screen.getByRole('option', { name: /Sara/ })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByText(/You can choose at most 1 people\./)).toBeVisible();
});

it('GRP-01: a pending create locks keyboard and mouse choices', async () => {
  const { box, changes } = setup({ disabled: true });
  const options = await screen.findAllByRole('option', { hidden: true });
  fireEvent.click(box);
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'Enter' });
  fireEvent.mouseDown(options[0] ?? box);
  expect(box).toHaveAttribute('aria-expanded', 'false');
  expect(changes).toEqual([]);
});

it('GRP-01: a failed member page offers retry instead of an empty search result', async () => {
  const { box, urls } = setup({ failFirst: true });
  fireEvent.click(box);
  const alert = await screen.findByRole('alert');
  expect(screen.queryByText(en.groups.picker.noMatches)).toBeNull();
  fireEvent.click(within(alert).getByRole('button', { name: en.common.retry }));
  fireEvent.click(box);
  expect(await screen.findAllByRole('option')).toHaveLength(3);
  expect(urls).toHaveLength(2);
});

it('SRC-01: typed text also finds people beyond the loaded pages, through member search', async () => {
  const zoe = member('z', 'zoe', 'Zoë');
  const { wrapper } = withQuery((request) =>
    Promise.resolve(
      Response.json(
        request.url.includes('/search/members')
          ? { items: [zoe] }
          : { ...PAGE, nextCursor: 'next' },
      ),
    ),
  );
  const onChange = vi.fn();
  render(
    <PeoplePicker
      workspaceId="o"
      meId="me"
      label="People"
      selected={[]}
      onChange={onChange}
      max={9}
    />,
    { wrapper },
  );
  const box = screen.getByRole('combobox', { name: 'People' });
  await screen.findAllByRole('option', { hidden: true });
  expect(screen.getByRole('button', { name: en.groups.picker.loadMore })).toBeVisible();
  fireEvent.change(box, { target: { value: 'zo' } });
  expect(screen.queryByRole('button', { name: en.groups.picker.loadMore })).toBeNull();
  await waitFor(() => {
    expect(screen.getByRole('option')).toHaveAccessibleName('Zoë');
  });
  fireEvent.mouseDown(screen.getByRole('option'));
  expect(onChange).toHaveBeenCalledWith(['z']);
  expect(box).toHaveValue(''); // the box is empty again: the member pages are back
  expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(3);
});

it('SRC-01: a failed member search shows its error, not "nobody matches"', async () => {
  const { wrapper } = withQuery((request) =>
    Promise.resolve(
      request.url.includes('/search/members')
        ? new Response('{"code":"SEARCH_UNAVAILABLE"}', {
            status: 503,
            headers: { 'Content-Type': 'application/problem+json' },
          })
        : Response.json(PAGE),
    ),
  );
  render(
    <PeoplePicker
      workspaceId="o"
      meId="me"
      label="People"
      selected={[]}
      onChange={vi.fn()}
      max={9}
    />,
    { wrapper },
  );
  await screen.findAllByRole('option', { hidden: true });
  fireEvent.change(screen.getByRole('combobox', { name: 'People' }), { target: { value: 'zo' } });
  expect(await screen.findByRole('alert')).toHaveTextContent(en.errors.SEARCH_UNAVAILABLE);
  expect(screen.queryByText(en.groups.picker.noMatches)).toBeNull();
});
