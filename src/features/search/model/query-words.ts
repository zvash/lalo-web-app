import { isCalendarDate } from '@/shared/lib/calendar-date';
import { checkUsername, normalizeUsername } from '@/shared/lib/username';

export interface QueryWords {
  /** The text without the words that became filters. */
  readonly text: string;
  readonly from?: string; // user ID
  readonly after?: string;
  readonly before?: string;
}

// A quoted phrase (also one that is not closed yet) is one piece; everything else splits at white space.
const PIECES = /"[^"]*"?|[^\s"]+/gu;
const WORD = /^(from|after|before):(.+)$/iu;

/**
 * SRC-09: `"release plan" from:@ines after:2026-11-01` → the phrase stays text, the words become filters. A word that
 * this app cannot read stays in the text, because the server reads the same words (backend TRD 8.9 step 3, F8 Q4): a
 * username that is not in the cache, for example. Words inside quotes are text. Repeated words narrow the search, as
 * on the server: the later `after`, the earlier `before`, and a second sender stays in the text (nothing matches both).
 */
export function takeQueryWords(
  raw: string,
  userIdOf: (username: string) => string | null,
): QueryWords {
  const words: { from?: string; after?: string; before?: string } = {};
  const rest: string[] = [];
  for (const piece of raw.match(PIECES) ?? []) {
    const [, name = '', value = ''] = WORD.exec(piece) ?? [];
    switch (name.toLowerCase()) {
      case 'from': {
        const username = normalizeUsername(value.replace(/^@/u, ''));
        const userId = checkUsername(username) === null ? userIdOf(username) : null;
        if (userId === null || (words.from ?? userId) !== userId) rest.push(piece);
        else words.from = userId;
        break;
      }
      case 'after':
        if (!isCalendarDate(value)) rest.push(piece);
        else if (words.after === undefined || value > words.after) words.after = value;
        break;
      case 'before':
        if (!isCalendarDate(value)) rest.push(piece);
        else if (words.before === undefined || value < words.before) words.before = value;
        break;
      default:
        rest.push(piece);
    }
  }
  return { ...words, text: rest.join(' ') };
}
