import { expect, it } from 'vitest';
import { replaceInPages } from './pages';
it('TRD 7.4: replaces every match and leaves unaffected pages alone', () => {
  const data = {
    pages: [[1], [2], [1, 3]].map((items) => ({ items, nextCursor: null })),
    pageParams: [null, 'a', 'b'],
  };
  expect(replaceInPages(data, (n) => n === 0, 4)).toBe(data);
  const result = replaceInPages(data, (n) => n === 1, 4);
  expect(result?.pages.map((p) => p.items)).toEqual([[4], [2], [4, 3]]);
  expect(result?.pages[1]).toBe(data.pages[1]);
});
