import { createMessageMarkdown } from './message-markdown';

/**
 * A message as data: lines of formatted text and code blocks. It is what the editor and the Markdown on the wire have
 * in common (F7 Q1): `parseMessage()` reads Markdown into it, `writeMessage()` (write-message.ts) turns it into
 * Markdown again. No Lexical and no DOM here, so it is tested as plain functions.
 */
export interface MessageRun {
  readonly text: string; // never contains a line break
  readonly bold: boolean;
  readonly italic: boolean;
  readonly strike: boolean;
  readonly code: boolean;
  /** The address of an explicit link `[text](href)`. A bare address in the text is plain text (null). */
  readonly href: string | null;
}
export type MessageBlock =
  | { readonly kind: 'line'; readonly runs: readonly MessageRun[] }
  | { readonly kind: 'code'; readonly info: string; readonly text: string };
export type MessageDoc = readonly MessageBlock[];

export const PLAIN = {
  bold: false,
  italic: false,
  strike: false,
  code: false,
  href: null,
} as const;

const reader = createMessageMarkdown({ exactText: true });

/** Links that the app opens: the schemes that the sanitizer keeps (TRD 8.5). */
const SAFE_SCHEME = /^(?:https?|mailto):/i;
const HAS_SCHEME = /^[a-z][a-z\d+.-]*:/i;
const LOOKS_LIKE_HOST = /^[^\s/?#@]+\.[^\s/?#@]{2,}(?:[/?#:]|$)/;

/** What a person typed as an address → the address to store, or null when the app would not open it. */
export function toSafeHref(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed === '' || /\s/.test(trimmed)) return null;
  const url = HAS_SCHEME.test(trimmed)
    ? trimmed
    : LOOKS_LIKE_HOST.test(trimmed)
      ? `https://${trimmed}`
      : '';
  if (!SAFE_SCHEME.test(url) || !URL.canParse(url) || !reader.validateLink(url)) return null;
  return url;
}

export function sameHref(a: string | null, b: string | null): boolean {
  return (
    a === b || (a !== null && b !== null && reader.normalizeLink(a) === reader.normalizeLink(b))
  );
}

export function sameFormat(a: MessageRun, b: MessageRun): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.strike === b.strike &&
    a.code === b.code &&
    sameHref(a.href, b.href)
  );
}

/** The bare addresses in a text that the reader turns into links by itself: [start, end) pairs, in order. */
export function bareLinks(text: string): readonly (readonly [number, number])[] {
  const links: [number, number][] = [];
  // markdown-it finds "scheme://" while it reads the line, also after "_" or a letter …
  for (const { index } of text.matchAll(/:\/\//g)) {
    const scheme = /[a-z][a-z\d+.-]{0,9}$/i.exec(text.slice(0, index))?.[0] ?? '';
    const start = index - scheme.length;
    const link = scheme === '' ? null : reader.linkify.matchAtStart(text.slice(start));
    if (link !== null) links.push([start, start + link.url.replace(/\*+$/, '').length]);
  }
  // … and addresses without a scheme ("www.", "name@host") in a second pass.
  for (const link of reader.linkify.match(text) ?? [])
    if (!links.some(([start, end]) => link.index < end && start < link.lastIndex))
      links.push([link.index, link.lastIndex]);
  return links
    .sort((a, b) => a[0] - b[0])
    .filter(([start], i, all) => i === 0 || start >= (all[i - 1]?.[1] ?? 0));
}

export function lineText(runs: readonly MessageRun[]): string {
  return runs.map((run) => run.text).join('');
}

/** The text a reader sees, without formatting. */
export function docText(doc: MessageDoc): string {
  return doc.map((block) => (block.kind === 'code' ? block.text : lineText(block.runs))).join('\n');
}

type Tokens = ReturnType<typeof reader.parse>;

export function parseMessage(text: string): MessageDoc {
  const source = text.replace(/\r\n?/g, '\n').split('\n');
  const doc: MessageBlock[] = [];
  let next = 0; // the first source line that is not in `doc` yet
  const blankLinesUntil = (end: number) => {
    for (; next < end; next++) doc.push(plainLine(source[next] ?? ''));
  };
  for (const token of reader.parse(text, {})) {
    if (token.map === null || (token.type !== 'inline' && token.type !== 'fence')) continue;
    blankLinesUntil(token.map[0]);
    if (token.type === 'fence')
      doc.push({ kind: 'code', info: token.info.trim(), text: token.content.replace(/\n$/, '') });
    else for (const runs of inlineLines(token.children ?? [])) doc.push({ kind: 'line', runs });
    next = token.map[1];
  }
  blankLinesUntil(source.length);
  return doc;
}

function plainLine(text: string): MessageBlock {
  return { kind: 'line', runs: text === '' ? [] : [{ ...PLAIN, text }] };
}

function inlineLines(tokens: Tokens): MessageRun[][] {
  const lines: MessageRun[][] = [[]];
  const depth = { bold: 0, italic: 0, strike: 0 };
  let href: string | null = null;
  const add = (text: string, code: boolean) => {
    const line = lines.at(-1);
    if (text === '' || line === undefined) return;
    const run: MessageRun = {
      text,
      bold: depth.bold > 0,
      italic: depth.italic > 0,
      strike: depth.strike > 0,
      code,
      href,
    };
    // A bare address arrives as a token of its own. It is text, so it joins the text around it.
    const last = line.at(-1);
    if (last !== undefined && sameFormat(last, run))
      line[line.length - 1] = { ...last, text: last.text + text };
    else line.push(run);
  };
  for (const token of tokens) {
    if (token.type === 'text') add(token.content, false);
    else if (token.type === 'code_inline') add(token.content, true);
    else if (token.type === 'softbreak') lines.push([]);
    else if (token.type === 'strong_open' || token.type === 'strong_close')
      depth.bold += token.nesting;
    else if (token.type === 'em_open' || token.type === 'em_close') depth.italic += token.nesting;
    else if (token.type === 's_open' || token.type === 's_close') depth.strike += token.nesting;
    else if (token.type === 'link_open' && token.info !== 'auto') {
      // Only the link dialog may add a scheme. Keep inert timeline links inert during edits.
      const address = String(token.attrGet('href') ?? '');
      href = SAFE_SCHEME.test(address) ? toSafeHref(address) : null;
    } else if (token.type === 'link_close') href = null;
  }
  return lines;
}
