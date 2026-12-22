/**
 * Client-side checks for message text (TRD section 8.5).
 *
 * The backend is the authority (backend TRD 12.7). The app mirrors its rules only to give
 * early feedback: it disables Send for blank text and shows a counter near the limit.
 * The app does not rewrite the text, except CRLF/CR → LF, which the server does too.
 */
export const MAX_MESSAGE_CODE_POINTS = 10_000;
/** Show the counter when the text is this long. */
export const COUNTER_THRESHOLD = 9_000;

// Unicode Cc controls except TAB (U+0009) and LF (U+000A). The server removes them.
/* eslint-disable no-control-regex -- matching control characters is the purpose */
const REMOVED_CONTROLS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/gu;
// Java Character.isWhitespace (used by String.isBlank): no-break spaces do NOT count.
const JAVA_WHITESPACE =
  /^[\t\n\v\f\r\x1C-\x1F \u{1680}\u{2000}-\u{2006}\u{2008}-\u{200A}\u{2028}\u{2029}\u{205F}\u{3000}]*$/u;
/* eslint-enable no-control-regex */

export interface PreparedText {
  /** The text to send: line endings normalized, nothing else changed. */
  readonly text: string;
  /** Length as the server counts it: code points after control removal and NFC. */
  readonly codePoints: number;
  readonly isBlank: boolean;
  readonly isTooLong: boolean;
  readonly canSend: boolean;
}

// Formatting markers count toward the wire limit, but cannot make an empty editor sendable.
export function prepareMessageText(raw: string, visibleText?: string): PreparedText {
  const text = raw.replace(/\r\n?/g, '\n');
  const serverView = text.replace(REMOVED_CONTROLS, '').normalize('NFC');
  const codePoints = Array.from(serverView).length; // code points, as the server counts
  const isBlank =
    JAVA_WHITESPACE.test(serverView) ||
    (visibleText !== undefined && JAVA_WHITESPACE.test(visibleText.replace(REMOVED_CONTROLS, '')));
  const isTooLong = codePoints > MAX_MESSAGE_CODE_POINTS;
  return { text, codePoints, isBlank, isTooLong, canSend: !isBlank && !isTooLong };
}
