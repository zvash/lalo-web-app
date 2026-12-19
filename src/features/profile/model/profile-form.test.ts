import { it, expect } from 'vitest';
import { toMePatch, checkProfileFields } from './profile-form';
const me = { fullName: 'Alex Doe', displayName: 'Alex', timeZone: 'UTC' };
it('USR-02: toMePatch sends only changed, normalized fields', () => {
  const changed = {
    ...me,
    displayName: ' Alex ',
    fullName: ' A Doe ',
    timeZone: 'Asia/Tehran',
    locale: 'fa',
  };
  expect(toMePatch(me, changed)).toEqual({ fullName: 'A Doe', timeZone: 'Asia/Tehran' });
});
it('USR-02: checkProfileFields reports blank and too long names', () => {
  expect(checkProfileFields({ displayName: ' ', fullName: '👍'.repeat(101) })).toEqual([
    { field: 'fullName', reason: 'SIZE' },
    { field: 'displayName', reason: 'NOT_BLANK' },
  ]);
});
it('USR-02: a Persian display name is normalized like any other name', () => {
  expect(toMePatch(me, { ...me, displayName: ' ا\u0653رش ' })).toEqual({ displayName: 'آرش' });
});
