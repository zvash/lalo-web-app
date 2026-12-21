import { describe, expect, it } from 'vitest';
import {
  checkGroupName,
  CREATE_MAX_PEOPLE,
  leaveNote,
  normalizeGroupName,
  problemsByPerson,
  toggleChoice,
} from './group-rules';

describe('GRP-02: group names', () => {
  it.each([
    ['Release team', null],
    ['تیم انتشار', null],
    ['🚀'.repeat(80), null], // 80 code points (160 UTF-16 units)
    ['x'.repeat(81), 'SIZE'],
    ['', 'NOT_BLANK'],
    ['\u00a0', 'NOT_BLANK'], // trimmed like every single-line name (backend TRD 12.7)
    ['a\u2028b', 'PATTERN'],
  ])('GRP-02: %j → %s', (name, problem) => {
    expect(checkGroupName(normalizeGroupName(name))).toBe(problem);
  });
  it('GRP-02: normalization trims spaces, removes controls and composes (NFC)', () => {
    expect(normalizeGroupName('  Cafe\u0301\u0007 team ')).toBe('Café team');
  });
});

it('GRP-04: indexed errors map back to the people that were sent', () => {
  const problems = problemsByPerson(
    [
      { field: 'memberIds[2]', reason: 'NOT_ACTIVE_MEMBERS', message: 'x' },
      { field: 'memberIds[0]', reason: 'NOT_ACTIVE_MEMBERS', message: 'x' },
      { field: 'name', reason: 'SIZE', message: 'x' },
      { field: 'userIds[1]', reason: 'REMOVED_BY_CREATOR', message: 'x' },
    ],
    'memberIds',
    ['a', 'b', 'c'],
  );
  expect([...problems]).toEqual([
    ['c', 'NOT_ACTIVE_MEMBERS'],
    ['a', 'NOT_ACTIVE_MEMBERS'],
  ]);
});

it('GRP-10: the leave note: last member, creator, or none', () => {
  expect(leaveNote({ isCreator: true, memberCount: 1 })).toBe('last');
  expect(leaveNote({ isCreator: true, memberCount: 3 })).toBe('creator');
  expect(leaveNote({ isCreator: false, memberCount: 3 })).toBeNull();
});

it('GRP-03: a choice never repeats a person and stops at the limit', () => {
  const full = Array.from({ length: CREATE_MAX_PEOPLE }, (_, i) => String(i));
  expect(toggleChoice(full, 'new', CREATE_MAX_PEOPLE)).toBe(full);
  expect(toggleChoice(['a'], 'a', 2)).toEqual([]);
  expect(toggleChoice(['a'], 'b', 2)).toEqual(['a', 'b']);
});
