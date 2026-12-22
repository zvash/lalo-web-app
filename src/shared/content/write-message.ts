import {
  bareLinks,
  docText,
  lineText,
  parseMessage,
  PLAIN,
  sameFormat,
  sameHref,
  type MessageDoc,
  type MessageRun,
} from './message-doc';

/**
 * MessageDoc → Markdown (F7 Q1). The rule: what the sender sees in the editor is what everybody reads.
 *
 * Text that needs no escapes goes out exactly as typed ("snake_case", "2 * 3", an address with "_"), because search,
 * previews and other apps see the stored text. The writer does not guess which text is safe: it writes a candidate,
 * reads it back with the reader of the timeline, and takes the first candidate that gives the same message. The last
 * candidate has no formatting and escapes everything, so the TEXT is always right.
 */
export function writeMessage(doc: MessageDoc): string {
  const out: string[] = [];
  let paragraph: (readonly MessageRun[])[] = [];
  const endParagraph = () => {
    if (paragraph.length > 0) out.push(writeParagraph(paragraph));
    paragraph = [];
  };
  for (const block of doc) {
    if (block.kind === 'line' && lineText(block.runs).trim() !== '') {
      paragraph.push(block.runs);
      continue;
    }
    endParagraph();
    out.push(block.kind === 'code' ? writeCode(block.info, block.text) : lineText(block.runs));
  }
  endParagraph();
  return out.join('\n');
}

function writeCode(info: string, text: string): string {
  const fence = '`'.repeat(Math.max(3, longestRun(text) + 1));
  return `${fence}${info.replaceAll('`', '')}\n${text === '' ? '' : `${text}\n`}${fence}`;
}

const longestRun = (text: string): number =>
  Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));

interface Style {
  readonly escape: boolean;
  /** `_` is easier to read next to `**`; `*` also works inside a word. */
  readonly italic: '_' | '*';
  /** Write a bare address as `<address>`, so a marker beside it does not become a part of it. */
  readonly angle: boolean;
}
const STYLES: readonly Style[] = [false, true].flatMap((angle) =>
  [false, true].flatMap((escape) =>
    (['_', '*'] as const).map((italic) => ({ escape, italic, angle })),
  ),
);

type Line = readonly MessageRun[];

function writeParagraph(lines: readonly Line[]): string {
  // 1. Formatting as in the editor. 2. Punctuation at the edge of a format moves out of it: `**«word»**s` is not bold
  // in any Markdown reader (CommonMark "flanking"), `«**word**»s` is.
  for (const variant of [lines, lines.map(withoutEdgePunctuation)]) {
    const whole = firstGood(variant);
    if (whole !== null) return whole;
  }
  // 3. Keep the formatting of the lines that work alone. 4. Text only. 5. Text only, every special
  // character escaped.
  const text = lines.map(lineText).join('\n');
  const alone = lines.map(
    (line) => firstGood([line]) ?? firstGood([withoutEdgePunctuation(line)]) ?? textOnly(line),
  );
  const escaped = lines.map((line) => inlineText(textRun(line), { ...PLAIN_STYLE, escape: true }));
  return (
    [alone.join('\n'), escaped.join('\n')].find((c) => docText(parseMessage(c)) === text) ??
    escapeAll(text)
  );
}

function firstGood(lines: readonly Line[]): string | null {
  const wanted = lines.map(canonical);
  for (const style of STYLES) {
    const text = lines.map((line) => writeLine(canonical(line), style)).join('\n');
    if (reads(text, wanted)) return text;
  }
  return null;
}

/** Does the timeline read `text` as exactly these lines? */
function reads(text: string, wanted: readonly Line[]): boolean {
  const doc = parseMessage(text);
  return (
    doc.length === wanted.length &&
    doc.every(
      (block, i) => block.kind === 'line' && sameLine(canonical(block.runs), wanted[i] ?? []),
    )
  );
}

function sameLine(a: Line, b: Line): boolean {
  return (
    a.length === b.length &&
    a.every((run, i) => {
      const other = b[i];
      return run.text === other?.text && sameFormat(run, other);
    })
  );
}

/** One spelling for equal lines: spaces at the edge of a format are outside it, equal neighbours are one run. */
function canonical(line: Line): Line {
  return merge(moveEdgesOut(line, /\s/u));
}

function withoutEdgePunctuation(line: Line): Line {
  return merge(moveEdgesOut(line, /[\s\p{P}\p{S}]/u));
}

interface Piece {
  readonly run: MessageRun;
  readonly edge: boolean;
}

/** The formats of the nearest piece that is not an edge, to the left (-1) or to the right (1). */
function neighbour(pieces: readonly Piece[], from: number, step: -1 | 1): Omit<MessageRun, 'text'> {
  for (let i = from + step; i >= 0 && i < pieces.length; i += step) {
    const piece = pieces[i];
    if (piece?.edge === false) return piece.run;
  }
  return PLAIN;
}

/** How many UTF-16 units at the start (or the end) of `text` match `edge`. Linear: the text can be 10,000 dashes. */
function edgeLength(chars: readonly string[], edge: RegExp): number {
  let length = 0;
  for (const char of chars) {
    if (!edge.test(char)) break;
    length += char.length;
  }
  return length;
}

/** Give the characters at the start and end of every run that match `edge` only the formats of both neighbours. */
function moveEdgesOut(line: Line, edge: RegExp): Line {
  const pieces = line.flatMap((run): readonly Piece[] => {
    if (run.code) return [{ run, edge: false }];
    const { text } = run;
    const chars = Array.from(text);
    const start = edgeLength(chars, edge);
    const end = Math.max(start, text.length - edgeLength(chars.reverse(), edge));
    return [
      { run: { ...run, text: text.slice(0, start) }, edge: true },
      { run: { ...run, text: text.slice(start, end) }, edge: false },
      { run: { ...run, text: text.slice(end) }, edge: true },
    ].filter((piece) => piece.run.text !== '');
  });
  return pieces.map(({ run, edge: isEdge }, i) => {
    if (!isEdge) return run;
    const before = neighbour(pieces, i, -1);
    const after = neighbour(pieces, i, 1);
    return {
      text: run.text,
      bold: run.bold && before.bold && after.bold,
      italic: run.italic && before.italic && after.italic,
      strike: run.strike && before.strike && after.strike,
      code: false,
      href: sameHref(before.href, after.href) ? run.href : null,
    };
  });
}

function merge(line: Line): Line {
  const out: MessageRun[] = [];
  for (const run of line) {
    const last = out.at(-1);
    if (last !== undefined && sameFormat(last, run))
      out[out.length - 1] = { ...last, text: last.text + run.text };
    else out.push(run);
  }
  return out;
}

interface Mark {
  readonly open: string;
  readonly close: string;
  readonly on: (run: MessageRun) => boolean;
}

function writeLine(line: Line, style: Style): string {
  let out = '';
  const open: Mark[] = [];
  line.forEach((run, i) => {
    // Close from the inside until every open mark still applies to this run.
    while (open.some((mark) => !mark.on(run))) out += open.pop()?.close ?? '';
    // Open the missing marks. The one that lasts longest goes outside.
    const missing = marksOf(run, style).filter(
      (mark) => !open.some((other) => other.open === mark.open),
    );
    const lasts = (mark: Mark) => {
      let end = i;
      while (end < line.length && mark.on(line[end] ?? run)) end++;
      return end;
    };
    for (const mark of missing.sort((a, b) => lasts(b) - lasts(a))) {
      out += mark.open;
      open.push(mark);
    }
    out += run.code ? codeSpan(run.text) : inlineText(run, style);
  });
  while (open.length > 0) out += open.pop()?.close ?? '';
  return out;
}

function marksOf(run: MessageRun, style: Style): Mark[] {
  const marks: Mark[] = [];
  const { href } = run;
  if (href !== null)
    marks.push({ open: '[', close: `](${writeHref(href)})`, on: (r) => sameHref(r.href, href) });
  if (run.bold) marks.push({ open: '**', close: '**', on: (r) => r.bold });
  if (run.strike) marks.push({ open: '~~', close: '~~', on: (r) => r.strike });
  if (run.italic) marks.push({ open: style.italic, close: style.italic, on: (r) => r.italic });
  return marks;
}

function inlineText(run: MessageRun, style: Style): string {
  const { text } = run;
  if (run.href !== null) return style.escape ? escapeText(text) : text;
  let out = '';
  let from = 0;
  for (const [start, end] of bareLinks(text)) {
    const address = text.slice(start, end);
    out += style.escape ? escapeText(text.slice(from, start)) : text.slice(from, start);
    out += style.angle && /^[a-z][a-z\d+.-]*:/i.test(address) ? `<${address}>` : address;
    from = end;
  }
  const tail = text.slice(from);
  return out + (style.escape ? escapeText(tail) : tail);
}

const PLAIN_STYLE: Style = { escape: false, italic: '_', angle: false };
const textRun = (line: Line): MessageRun => ({ ...PLAIN, text: lineText(line) });

function textOnly(line: Line): string {
  const plain = textRun(line);
  const text = STYLES.map((style) => inlineText(plain, style)).find(
    (candidate) => docText(parseMessage(candidate)) === plain.text,
  );
  return text ?? escapeAll(plain.text);
}

const escapeText = (text: string): string => text.replace(/[\\`*_~[\]<]/g, '\\$&');
/** Also breaks "scheme://" apart: the address is not a link any more, but the text is right in every case. */
const escapeAll = (text: string): string => escapeText(text).replace(/:(?=\/\/)/g, '\\:');

const writeHref = (href: string): string =>
  href
    .replace(/\s/g, (space) => encodeURIComponent(space))
    .replace(/[\\()<>]|&(?=#?\w+;)/g, '\\$&');

function codeSpan(text: string): string {
  const fence = '`'.repeat(longestRun(text) + 1);
  // The reader takes one space off each end, so a text with a backtick or a space at both ends gets one more.
  const spaces = text.startsWith(' ') && text.endsWith(' ') && text.trim() !== '';
  const pad = spaces || text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return fence + pad + text + pad + fence;
}
