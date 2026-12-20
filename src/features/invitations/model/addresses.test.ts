import { it, expect } from 'vitest';
import { parseAddresses, isValidAddress, checkAddresses, addressesAt } from './addresses';
it('ORG-03: accepts dot atoms and requires two valid domain labels', () => {
  for (const value of [
    '.a@b.test',
    'a.@b.test',
    'a..b@c.test',
    'a@b',
    'a@-b.test',
    'a@b-.test',
    'a@b..test',
    'é@b.test',
    'a@b@c.test',
  ])
    expect(isValidAddress(value)).toBe(false);
  expect(isValidAddress("o'neil+x@b.test")).toBe(true);
});
it('ORG-03: enforces local, domain label and total address lengths', () => {
  const x = 'x'.repeat(63);
  const address = x + 'x@' + x + '.' + x + '.' + 'x'.repeat(61);
  expect(address).toHaveLength(254);
  expect(isValidAddress(address)).toBe(true);
  for (const v of [address + 'a', 'a' + address, 'a@' + x + 'a.test'])
    expect(isValidAddress(v)).toBe(false);
});
it('ORG-03: separates pasted addresses, folds case and keeps first occurrences', () => {
  const parsed = parseAddresses(
    'A@b.test; b@b.test، C Name <c@b.test>\na@b.test d@b.test, bad؛bad',
  );
  expect(parsed).toEqual({
    valid: ['a@b.test', 'b@b.test', 'c@b.test', 'd@b.test'],
    duplicates: 1,
    invalid: ['bad'],
  });
  expect(checkAddresses(parsed)).toBe('INVALID_FORMAT');
  expect(addressesAt([{ field: 'emails[2]' }, { field: 'other' }], parsed.valid)).toEqual([
    'c@b.test',
  ]);
});
it('ORG-03: requires one to fifty unique addresses', () => {
  const all = Array.from({ length: 50 }, (_, i) => String(i) + '@a.test');
  expect(checkAddresses(parseAddresses(''))).toBe('NOT_BLANK');
  expect(checkAddresses(parseAddresses([...all, ...all.slice(0, 5)].join(',')))).toBeNull();
  expect(checkAddresses(parseAddresses([...all, 'x@a.test'].join(',')))).toBe('SIZE');
});
it('ORG-03: keeps bare addresses around a named address', () => {
  expect(parseAddresses('a@b.test Pat Lee <pat@b.test> c@b.test').valid).toEqual([
    'a@b.test',
    'pat@b.test',
    'c@b.test',
  ]);
});
