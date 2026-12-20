export const MAX_INVITES = 50;

/** Q13: between entries: commas, semicolons (also the Arabic ، and ؛) and new lines. */
const LIST_SEPARATORS = /[,;\n\r\u060C\u061B]+/u;
const ANGLE = /(?:^|\s)(?:[^@<>\s]+\s+)*<([^<>]+)>/gu; // "Ines Ivanova <ines@acme.test>"
const PRINTABLE_ASCII = /^[!-~]+$/;
const LOCAL = /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~.-]+$/;
const LABEL = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

/** InvitationAddresses.validAsciiAddress (backend), in the same order. */
export function isValidAddress(value: string): boolean {
  const at = value.indexOf('@');
  if (value.length > 254 || at < 1 || at > 64 || !PRINTABLE_ASCII.test(value)) return false;
  const local = value.slice(0, at);
  if (!LOCAL.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..'))
    return false;
  const labels = value.slice(at + 1).split('.');
  return labels.length >= 2 && labels.every((label) => LABEL.test(label)); // a second '@' fails LABEL
}

/** The entries a person meant, in order: "a@x.test b@y.test" and "Bob <b@y.test>" both work. */
function entriesOf(text: string): string[] {
  return text
    .split(LIST_SEPARATORS)
    .flatMap((chunk) => {
      // Preserve bare addresses before and after a named entry.
      return chunk.replace(ANGLE, ' $1 ').split(/\s+/u);
    })
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}

export interface ParsedAddresses {
  readonly valid: readonly string[]; // lowercased, first occurrence order, no duplicates
  readonly invalid: readonly string[]; // as typed, first occurrence order, no duplicates
  readonly duplicates: number;
}

export function parseAddresses(text: string): ParsedAddresses {
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (const entry of entriesOf(text)) {
    if (!isValidAddress(entry)) {
      if (!invalid.includes(entry)) invalid.push(entry);
      continue;
    }
    const address = entry.toLowerCase(); // ASCII only here, like Locale.ROOT
    if (seen.has(address)) duplicates += 1;
    else {
      seen.add(address);
      valid.push(address);
    }
  }
  return { valid, invalid, duplicates };
}

/** One problem for the text area, in the server's terms (field `emails`). */
export function checkAddresses(
  parsed: ParsedAddresses,
): 'NOT_BLANK' | 'SIZE' | 'INVALID_FORMAT' | null {
  if (parsed.invalid.length > 0) return 'INVALID_FORMAT';
  if (parsed.valid.length === 0) return 'NOT_BLANK';
  return parsed.valid.length > MAX_INVITES ? 'SIZE' : null;
}

/** 400 VALIDATION_FAILED names entries by position (`emails[3]`): map them back to what was sent (D5). */
export function addressesAt(
  fieldErrors: readonly { readonly field: string }[],
  sent: readonly string[],
): string[] {
  return fieldErrors.flatMap(({ field }) => {
    const index = /^emails\[(\d+)\]$/.exec(field)?.[1];
    const address = index === undefined ? undefined : sent[Number(index)];
    return address === undefined ? [] : [address];
  });
}
