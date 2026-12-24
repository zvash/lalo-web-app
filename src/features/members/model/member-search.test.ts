import { expect, it } from 'vitest';
import { memberSearchText, personOfHit, refinesSearch } from './member-search';

it.each([
  ['mar', 'mar'],
  ['  Mar ', 'Mar'],
  ['@maria.k', 'maria.k'],
  ['نس', 'نس'],
  ['m', null],
  ['@m', null],
  ['   ', null],
  ['', null],
  ['👍'.repeat(101), '👍'.repeat(100)], // code points, as the server counts
])('SRC-01: %j is searched as %j', (raw, expected) => {
  expect(memberSearchText(raw)).toBe(expected);
});

it('SRC-01: old rows stay only while the person refines the same text', () => {
  expect(refinesSearch('mar', 'mari')).toBe(true);
  expect(refinesSearch('mari', 'mar')).toBe(true);
  expect(refinesSearch('mar', 'sa')).toBe(false);
});

it('ORG-07: the email of a found person never goes into the people entry', () => {
  const hit = { userId: 'i', username: 'ines', nickname: null, email: 'ines@acme.test' };
  expect(personOfHit(hit)).toEqual({
    userId: 'i',
    username: 'ines',
    nickname: null,
    status: 'ACTIVE',
  });
});
