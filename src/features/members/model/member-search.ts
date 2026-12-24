import type { MemberHit, PersonName } from '@/shared/api';
import { codePoints, normalizeSingleLine } from '@/shared/lib/text';

/** Below this length every keystroke would match half of the organization and cost one of 30 searches (F8 Q8). */
export const MIN_SEARCH_LENGTH = 2;
/** The server refuses more (backend TRD 9.2). No name is longer. */
const MAX_SEARCH_LENGTH = 100;
/** One screen of a typeahead. More letters find a person faster than more rows. */
export const MEMBER_HITS = 10;

/**
 * The text to send as `q`, or null when it is too short to search. A leading "@" goes: people type "@ines", and the
 * index holds usernames without it (backend TRD 11.1).
 */
export function memberSearchText(raw: string): string | null {
  const text = normalizeSingleLine(raw).replace(/^@+/u, '');
  if (codePoints(text) < MIN_SEARCH_LENGTH) return null;
  return Array.from(text).slice(0, MAX_SEARCH_LENGTH).join(''); // code points, as the server counts
}

/** The person types on ("mar" → "mari") or deletes ("mari" → "mar"): the old rows still say something. */
export function refinesSearch(before: string, now: string): boolean {
  return now.startsWith(before) || before.startsWith(now);
}

/** A found person as the people entry stores names: never with the email. Search finds active members only (SRC-01). */
export function personOfHit({ userId, username, nickname }: MemberHit): PersonName {
  return { userId, username, nickname, status: 'ACTIVE' };
}
