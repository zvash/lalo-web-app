/** Short name ("slug") rules: backend TRD 9.2 and `organizations…Slug`. */
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EDGE_SPACE_SEPARATORS = /^\p{Zs}+|\p{Zs}+$/gu;

/** Slug.normalize: trim space separators, lowercase A–Z only. Other characters stay and fail PATTERN. */
export function normalizeSlug(raw: string): string {
  return raw.replace(EDGE_SPACE_SEPARATORS, '').replace(/[A-Z]/g, (c) => c.toLowerCase());
}

export type SlugReason = 'NOT_BLANK' | 'SIZE' | 'PATTERN';

/** The first rule a normalized short name breaks, in the server's order, or null. */
export function checkSlug(slug: string): SlugReason | null {
  if (slug.length === 0) return 'NOT_BLANK';
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX) return 'SIZE';
  return SLUG_PATTERN.test(slug) ? null : 'PATTERN';
}

/**
 * A suggestion from the organization name (Q10). Latin letters lose their accents ("Café" → "cafe"), every
 * other run of characters becomes one hyphen, and a long result is cut at 40 characters on a word boundary.
 * A name without Latin letters or digits ("شرکت آکمه") gives '' and the person types a short name.
 */
export function suggestSlug(name: string): string {
  const ascii = name
    .toLowerCase()
    .normalize('NFKD') // "é" → "e" + U+0301; "①" → "1"
    .replace(/\p{M}/gu, '') // drop the accents
    .replace(/[^a-z0-9]+/g, '-') // spaces, punctuation, other scripts, emoji → one hyphen
    .replace(/^-+|-+$/g, '');
  const cut =
    ascii.length <= SLUG_MAX ? ascii : ascii.slice(0, SLUG_MAX + 1).replace(/-[^-]*$/, '');
  const result = cut.length > SLUG_MAX ? cut.slice(0, SLUG_MAX) : cut; // one 50-letter word: hard cut
  return checkSlug(result) === null ? result : '';
}
