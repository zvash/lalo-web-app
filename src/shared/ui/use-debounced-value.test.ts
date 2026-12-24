import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useDebouncedValue } from './use-debounced-value';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

it('SRC-01: three quick changes give one settled value, 250 ms after the last one', () => {
  const seen: string[] = [];
  const { rerender } = renderHook(
    ({ value }) => {
      seen.push(useDebouncedValue(value, 250));
    },
    { initialProps: { value: '' } },
  );
  for (const value of ['m', 'ma', 'mar']) {
    rerender({ value });
    wait(200);
  }
  expect(seen.at(-1)).toBe('');
  wait(49);
  expect(seen.at(-1)).toBe('');
  wait(1);
  expect(seen.at(-1)).toBe('mar');
  expect(new Set(seen)).toEqual(new Set(['', 'mar'])); // never 'm' or 'ma'
});
