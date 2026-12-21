import type { PersonName } from '@/shared/api';

/**
 * The people picker's list (F6 Q4): active members except me, sorted by the label people see (TRD 8.11), filtered by
 * what the person typed. Matching ignores case and a leading "@", and compares composed (NFC) text, so "@IN",
 * "ines" and a Persian nickname all match. Pure, so the combobox UI stays small.
 */
const COLLATOR = new Intl.Collator('en', { sensitivity: 'base' });
const fold = (text: string) => text.normalize('NFC').toLocaleLowerCase('en');

/** The label people see (TRD 8.11) without its "@", so usernames sort among nicknames. */
function sortKey(person: PersonName, visibleNickname: (nickname: string | null) => boolean) {
  return visibleNickname(person.nickname) ? (person.nickname ?? '') : (person.username ?? '');
}

export function filterPeople(
  people: readonly PersonName[],
  query: string,
  options: {
    readonly meId: string;
    readonly visibleNickname: (nickname: string | null) => boolean;
  },
): readonly PersonName[] {
  const me = options.meId.toLowerCase();
  const wanted = fold(query.trim()).replace(/^@/u, '');
  const matches = people
    .filter((p) => p.status === 'ACTIVE' && p.userId.toLowerCase() !== me)
    .filter(
      (p) =>
        wanted === '' ||
        fold(p.username ?? '').includes(wanted) ||
        (options.visibleNickname(p.nickname) && fold(p.nickname ?? '').includes(wanted)),
    );
  return [...matches].sort((a, b) =>
    COLLATOR.compare(sortKey(a, options.visibleNickname), sortKey(b, options.visibleNickname)),
  );
}
