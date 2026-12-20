import type { PersonName } from '@/shared/api';

/**
 * Q6 (backend TRD 9.2, the same rule for every app): a visible character is a code point that is not white space, not
 * a default-ignorable code point (zero-width spaces and joiners, the Hangul filler, variation selectors), not a
 * control, format or surrogate character, not a combining mark and not the Braille blank U+2800. Letters, digits,
 * punctuation, symbols, emoji and private-use characters are visible.
 */
const VISIBLE = /[^\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{Cs}\p{M}\u2800]/gu;
export const NICKNAME_MIN_VISIBLE = 2;

export function visibleCount(text: string): number {
  return text.match(VISIBLE)?.length ?? 0;
}

/** Q6: a nickname shows only with at least two visible characters; otherwise the label is @username. */
export function hasVisibleNickname(nickname: string | null): nickname is string {
  return nickname !== null && visibleCount(nickname) >= NICKNAME_MIN_VISIBLE;
}

export type MemberLabel =
  | { readonly kind: 'nickname'; readonly text: string }
  | { readonly kind: 'username'; readonly text: string } // without '@'
  | { readonly kind: 'removed' }
  | { readonly kind: 'deleted' };

/** TRD 8.11: the nickname, else @username; never profile names. Not ACTIVE → "Removed member" / "Deleted user". */
export function memberLabel(
  person: Pick<PersonName, 'username' | 'nickname' | 'status'>,
): MemberLabel {
  if (person.status === 'DELETED') return { kind: 'deleted' };
  if (person.status !== 'ACTIVE') return { kind: 'removed' }; // REMOVED, LEFT and any future exit status
  if (hasVisibleNickname(person.nickname)) return { kind: 'nickname', text: person.nickname };
  if (person.username !== null) return { kind: 'username', text: person.username };
  return { kind: 'removed' }; // an active member always has a username; never show an empty label
}

/** A plain string for aria-labels and sentence values; null for removed and deleted people (use the catalog text). */
export function labelText(label: MemberLabel): string | null {
  if (label.kind === 'nickname') return label.text;
  if (label.kind === 'username') return `@${label.text}`;
  return null;
}

/** The avatar initial comes from the same label (TRD 8.11): the nickname, or the username without '@'. */
export function initialSource(label: MemberLabel): string {
  return label.kind === 'nickname' || label.kind === 'username' ? label.text : '?';
}
