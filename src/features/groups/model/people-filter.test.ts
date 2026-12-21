import { expect, it } from 'vitest';
import type { PersonName } from '@/shared/api';
import { hasVisibleNickname } from '@/features/members';
import { filterPeople } from './people-filter';

const person = (userId: string, username: string, nickname: string | null): PersonName => ({
  userId,
  username,
  nickname,
  status: 'ACTIVE',
});
const PEOPLE = [
  person('me', 'mehmet', null),
  person('i', 'ines', null),
  person('a', 'ahmed', 'احمد'),
  person('s', 'sara', 'Sara'),
  person('z', 'zero', '\u200b\u200b'), // invisible nickname: shown as @zero (TRD 8.11)
  { ...person('l', 'lea', 'Lea'), status: 'REMOVED' },
];
const ids = (query: string) =>
  filterPeople(PEOPLE, query, { meId: 'ME', visibleNickname: hasVisibleNickname }).map(
    (p) => p.userId,
  );

it('GRP-04: the picker offers active members except me, sorted by the label people see', () => {
  expect(ids('')).toEqual(['i', 's', 'z', 'a']); // ines, Sara, zero, احمد (English collation, "@" ignored)
});
it('GRP-01: typing matches a username with or without "@", or a visible nickname, in any case', () => {
  expect(ids('@IN')).toEqual(['i']);
  expect(ids('sar')).toEqual(['s']);
  expect(ids('احم')).toEqual(['a']);
  expect(ids('\u200b')).toEqual([]); // an invisible nickname never matches
});
