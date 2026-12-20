/**
 * Mirrors of the backend's text rules (backend TRD 12.7; `com.lalo.shared.Text`). The server is the
 * authority. The app uses them for early feedback and to send the value the server would store.
 */
/* eslint-disable no-control-regex -- matching control characters is the purpose */
const ALL_CONTROLS = /\p{Cc}/gu;
const CONTROLS_EXCEPT_LF_TAB = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/gu;
// Java Character.isWhitespace, used by String.isBlank(): no-break spaces do not count.
const JAVA_BLANK =
  /^[\t\n\v\f\r\x1C-\x1F \u{1680}\u{2000}-\u{2006}\u{2008}-\u{200A}\u{2028}\u{2029}\u{205F}\u{3000}]*$/u;
/* eslint-enable no-control-regex */
const EDGE_SPACE_SEPARATORS = /^\p{Zs}+|\p{Zs}+$/gu; // Character.SPACE_SEPARATOR, includes U+00A0
const LINE_SEPARATORS = /[\u2028\u2029]/u;

/** Text.singleLine: organization, full and display names. */
export function normalizeSingleLine(raw: string): string {
  return raw.replace(ALL_CONTROLS, '').normalize('NFC').replace(EDGE_SPACE_SEPARATORS, '');
}

/** Text.multiLine: the organization description. */
export function normalizeMultiLine(raw: string): string {
  return raw.replace(/\r\n?/gu, '\n').replace(CONTROLS_EXCEPT_LF_TAB, '').normalize('NFC');
}

/** Length as the server counts it: Unicode code points, not UTF-16 units ("👍" is 1, not 2). */
export function codePoints(text: string): number {
  return Array.from(text).length;
}

export function isJavaBlank(text: string): boolean {
  return JAVA_BLANK.test(text);
}

export function hasLineSeparator(text: string): boolean {
  return LINE_SEPARATORS.test(text);
}

/** Slug.normalize and Usernames.normalize: trim space separators, lowercase only A–Z. Others stay and fail PATTERN. */
export function trimAndFoldAscii(raw: string): string {
  return raw.replace(EDGE_SPACE_SEPARATORS, '').replace(/[A-Z]/g, (c) => c.toLowerCase());
}
