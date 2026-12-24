import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TextPart } from '@/shared/api';
import { ATTACKS } from '@/shared/content/attacks.test-data';
import { Snippet } from './Snippet';

const elements = (root: HTMLElement) =>
  [...root.querySelectorAll('*')].map((element) => element.tagName);
/** Cut a text into parts of `size` characters; every second part is a match. */
const cut = (text: string, size: number): TextPart[] =>
  Array.from({ length: Math.ceil(text.length / size) }, (_, i) => ({
    text: text.slice(i * size, (i + 1) * size),
    match: i % 2 === 1,
  }));

it('SRC-04: matches are <mark> elements; the text around them is unchanged', () => {
  const { container } = render(
    <Snippet
      parts={[
        { text: 'Our ', match: false },
        { text: 'release plan', match: true },
        { text: ' for\nبرنامه.', match: false },
      ]}
    />,
  );
  expect(container.querySelector('mark')?.textContent).toBe('release plan');
  expect(container.textContent).toBe('Our release plan for\nبرنامه.');
  expect(container.querySelector('p')).toHaveAttribute('dir', 'auto');
});

describe('TRD 10.6: a snippet never creates an element other than <mark>', () => {
  const wrapped = ATTACKS.map((attack) => `plan ${attack} برنامه`);
  it.each([...ATTACKS, ...wrapped])('%s', (text) => {
    // No match, everything a match, and tags cut in the middle by the marks.
    for (const parts of [
      [{ text, match: false }],
      [{ text, match: true }],
      cut(text, 3),
      cut(text, Math.ceil(text.length / 2)),
    ]) {
      const { container, unmount } = render(<Snippet parts={parts} />);
      expect(new Set(elements(container))).toEqual(
        new Set(parts.some((part) => part.match) ? ['P', 'MARK'] : ['P']),
      );
      expect(container.textContent).toBe(text); // shown as written, tags included
      unmount();
    }
  });
});
