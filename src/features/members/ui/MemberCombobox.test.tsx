import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { searchGate } from '@/shared/api';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { MemberCombobox } from './MemberCombobox';

const MARIA = { userId: 'm', username: 'maria.k', nickname: 'Maria' };
const MARTA = { userId: 't', username: 'marta', nickname: null };
const ME = { userId: 'me', username: 'mary', nickname: null };

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  searchGate.clear();
  vi.useRealTimers();
});

/** The fake server answers only when the test says so: `answers[i](body)`. */
function setup() {
  const sent: { q: string | null; signal: AbortSignal; answer: (response: Response) => void }[] =
    [];
  const { wrapper } = withQuery(
    (request, init) =>
      new Promise((resolve, reject) => {
        const signal = init?.signal ?? request.signal;
        signal.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
        sent.push({ q: new URL(request.url).searchParams.get('q'), signal, answer: resolve });
      }),
  );
  const onChoose = vi.fn();
  render(
    <MemberCombobox workspaceId="o" label="Find people" excludeId="ME" onChoose={onChoose} />,
    {
      wrapper,
    },
  );
  return { box: screen.getByRole('combobox', { name: 'Find people' }), sent, onChoose };
}
const type = (box: HTMLElement, value: string) => {
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value } });
};
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it('SRC-01: one request 250 ms after the last key; the earlier request is aborted when the text changes', async () => {
  const { box, sent } = setup();
  type(box, 'm');
  await pass(300); // too short: nothing goes out
  type(box, 'ma');
  await pass(100);
  type(box, 'mar');
  await pass(249);
  expect(sent).toHaveLength(0);
  await pass(1);
  expect(sent.map((s) => s.q)).toEqual(['mar']);
  expect(screen.getByRole('status')).toHaveTextContent(en.members.find.searching);

  type(box, 'mart');
  await pass(250);
  expect(sent.map((s) => s.q)).toEqual(['mar', 'mart']);
  expect(sent[0]?.signal.aborted).toBe(true);
  expect(sent[1]?.signal.aborted).toBe(false);
});

it('SRC-01: the old rows stay while the person refines the text, not for another text', async () => {
  const { box, sent } = setup();
  type(box, 'mar');
  await pass(250);
  sent[0]?.answer(Response.json({ items: [MARIA, MARTA, ME] }));
  await pass(0);
  expect(screen.getAllByRole('option').map((o) => o.dataset.userId)).toEqual(['m', 't']); // never me
  expect(screen.getByRole('status')).toHaveTextContent('2 people found.');
  type(box, 'mari');
  await pass(250);
  expect(screen.getAllByRole('option')).toHaveLength(2);
  sent[1]?.answer(Response.json({ items: [MARIA] }));
  await pass(0);
  expect(screen.getAllByRole('option')).toHaveLength(1);
  type(box, 'sara');
  await pass(250);
  expect(screen.queryByRole('option')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent(en.members.find.searching);
});

it('ORG-07: the email shows only when the API returned it', async () => {
  const { box, sent } = setup();
  type(box, 'mar');
  await pass(250);
  sent[0]?.answer(Response.json({ items: [{ ...MARIA, email: 'maria@acme.test' }, MARTA] }));
  await pass(0);
  const [maria, marta] = screen.getAllByRole('option');
  expect(maria).toHaveTextContent('Maria@maria.k · maria@acme.test');
  expect(marta).toHaveTextContent('@marta');
  expect(marta).not.toHaveTextContent('acme.test');
});

it('TRD 8.8: ↓ and Enter choose; Enter without an active option and during IME input does nothing', async () => {
  const { box, sent, onChoose } = setup();
  type(box, '@mar');
  await pass(250);
  expect(sent[0]?.q).toBe('mar');
  sent[0]?.answer(Response.json({ items: [MARIA, MARTA] }));
  await pass(0);
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onChoose).not.toHaveBeenCalled();
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(box).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[1]?.id);
  fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
  expect(onChoose).not.toHaveBeenCalled();
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(onChoose).toHaveBeenCalledExactlyOnceWith('t');
  expect(box).toHaveValue('');
  expect(box).toHaveAttribute('aria-expanded', 'false');
});

it('TRD 7.9: after a 429 the box says so, sends nothing more, and searches the newest text when the wait is over', async () => {
  const { box, sent } = setup();
  type(box, 'mar');
  await pass(250);
  sent[0]?.answer(
    new Response('{"code":"RATE_LIMITED"}', {
      status: 429,
      headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '20' },
    }),
  );
  await pass(0);
  // Retries are off in this test client: this search will not run again by itself, so the box must not promise it.
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  expect(screen.getByRole('button', { name: en.common.retry })).toBeVisible();
  type(box, 'mart');
  expect(screen.getByRole('status')).toHaveTextContent(
    en.search.paused.replace('{{productName}}', 'Zebra'),
  );
  await pass(10_000);
  type(box, 'marta');
  await pass(9_000);
  expect(sent).toHaveLength(1);
  await pass(2_000);
  expect(sent.map((s) => s.q)).toEqual(['mar', 'marta']);
});
