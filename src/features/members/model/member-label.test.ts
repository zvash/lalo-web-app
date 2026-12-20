import { it, expect } from 'vitest';
import { memberLabel, labelText, initialSource } from './member-label';
const name = (nickname: string | null, status = 'ACTIVE') =>
  memberLabel({ nickname, status, username: 'ali' });
it('ORG-18: keeps nicknames with two visible characters exactly', () => {
  for (const n of ['احمد', 'Sara سارا', 'Al', '👩‍💻', 'e\u0301x']) expect(labelText(name(n))).toBe(n);
});
it('ORG-19: missing or invisible nicknames fall back to the username', () => {
  for (const n of [
    null,
    '',
    '\u200B\u200B',
    '\u200C\u200D',
    '\u2800\u2800',
    '\u3164\u3164',
    '\u0301\u0301',
    '\u202E\u202C',
    'A\u200B',
    '❤\uFE0F',
  ]) {
    expect(labelText(name(n))).toBe('@ali');
    expect(initialSource(name(n))).toBe('ali');
  }
});
it('ORG-19: hides names after exit, deletion and unknown statuses', () => {
  for (const status of ['REMOVED', 'LEFT', 'SUSPENDED', 'DELETED'])
    expect(name('Al', status)).toEqual({ kind: status === 'DELETED' ? 'deleted' : 'removed' });
});
