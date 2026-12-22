import { describe, expect, it } from 'vitest';
import { CORPUS } from './corpus.test-data';
import { renderMessageMarkdown } from './markdown';
import {
  docText,
  parseMessage,
  PLAIN,
  toSafeHref,
  type MessageDoc,
  type MessageRun,
} from './message-doc';
import { writeMessage } from './write-message';

type Format = Partial<Omit<MessageRun, 'text'>>;
const run = (text: string, format: Format = {}): MessageRun => ({ ...PLAIN, ...format, text });
const line = (...runs: MessageRun[]): MessageDoc => [{ kind: 'line', runs }];
const B = { bold: true };
const I = { italic: true };

/** What a reader sees: the text of every rendered block, one block per line group. */
function renderedText(markdown: string): string {
  const container = document.createElement('div');
  container.innerHTML = renderMessageMarkdown(markdown);
  return [...container.children]
    .map((block) =>
      block.tagName === 'PRE' ? block.textContent.replace(/\n$/, '') : block.textContent,
    )
    .join('\n');
}
describe('F7: message Markdown round trip (CHT-04)', () => {
  it.each(CORPUS)('CHT-04: %j → editor document → Markdown reads the same', (markdown) => {
    const doc = parseMessage(markdown);
    const written = writeMessage(doc);
    expect(parseMessage(written)).toEqual(doc);
    expect(docText(parseMessage(written))).toBe(docText(doc));
  });

  it.each(CORPUS.filter((text) => !text.includes('%D8')))(
    'CHT-04: %j shows the same text as the editor',
    (markdown) => {
      const doc = parseMessage(markdown);
      expect(renderedText(writeMessage(doc))).toBe(docText(doc));
    },
  );

  it('CHT-04: plain text is sent as typed when the reader shows it unchanged', () => {
    for (const text of [
      'use snake_case_name',
      '2 * 3 * 4',
      'see https://x.example/a_b_c',
      'C:\\temp',
      'a [ ] b',
      '  indented',
    ])
      expect(writeMessage(line(run(text)))).toBe(text);
  });

  it('CHT-04: text that looks like Markdown is escaped, so it shows as typed', () => {
    expect(writeMessage(line(run('**not bold**')))).toBe('\\*\\*not bold\\*\\*');
    expect(writeMessage(line(run('[a](https://x.example)')))).toBe('\\[a\\](https://x.example)');
    const fence: MessageDoc = ['```', 'x', '```'].map((text) => ({
      kind: 'line',
      runs: [run(text)],
    }));
    expect(docText(parseMessage(writeMessage(fence)))).toBe('```\nx\n```');
    expect(parseMessage(writeMessage(fence)).every((block) => block.kind === 'line')).toBe(true);
  });

  it('CHT-04: formats that overlap, touch or sit inside a word', () => {
    const cases: [MessageDoc, string][] = [
      [line(run('a'), run(' b ', B), run('c')), 'a **b** c'],
      [line(run('x', B), run('y', { ...B, ...I })), '**x*y***'],
      [line(run('un', I), run('believable')), '*un*believable'],
      [line(run('a', B), run('b', { ...B, code: true })), '**a`b`**'],
      [
        line(run('see ', B), run('docs', { ...B, href: 'https://x.example' })),
        '**see [docs](https://x.example)**',
      ],
    ];
    for (const [doc, markdown] of cases) {
      expect(writeMessage(doc)).toBe(markdown);
      expect(parseMessage(markdown)).toEqual(parseMessage(writeMessage(doc)));
    }
  });

  it('CHT-04: bold on a quoted Persian word keeps the text and moves the quotes out of the bold', () => {
    const doc = line(run('این '), run('«کتاب»', B), run('ها خوب است'));
    expect(writeMessage(doc)).toBe('این «**کتاب**»ها خوب است');
  });

  it('CHT-04: a format over two lines is written per line and reads the same', () => {
    const doc = parseMessage('**one\ntwo**');
    expect(doc).toEqual([
      { kind: 'line', runs: [run('one', B)] },
      { kind: 'line', runs: [run('two', B)] },
    ]);
    expect(writeMessage(doc)).toBe('**one\ntwo**'.replace('\n', '**\n**'));
  });
});

/** Small seeded generator, so a failure repeats (the same one as in mocks/sample-data.ts). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const PIECES = [
  'word',
  'سلام',
  'کتاب‌ها',
  '«',
  '»',
  '(',
  ')',
  '"',
  ' ',
  ' ',
  '  ',
  '*',
  '**',
  '_',
  '__',
  '~~',
  '`',
  '```',
  '[',
  ']',
  '](',
  '\\',
  '<',
  '>',
  '&amp;',
  '!',
  '،',
  '.',
  ':',
  '😀',
  'é',
  'https://x.example/a_b*c',
  'www.x.example',
  'a@x.example',
  '1.',
  '#',
  '\t',
] as const;

function randomDoc(random: () => number): MessageDoc {
  const pick = <T>(items: readonly [T, ...T[]] | readonly T[]): T => {
    const item = items[Math.floor(random() * items.length)];
    if (item === undefined) throw new Error('empty list');
    return item;
  };
  const text = () =>
    Array.from({ length: 1 + Math.floor(random() * 5) }, () => pick(PIECES)).join('');
  return Array.from({ length: 1 + Math.floor(random() * 4) }, () => {
    const kind = random();
    if (kind < 0.1) return { kind: 'code', info: pick(['', 'sql']), text: `${text()}\n${text()}` };
    if (kind < 0.2) return { kind: 'line', runs: [] };
    return {
      kind: 'line',
      runs: Array.from({ length: 1 + Math.floor(random() * 4) }, () => {
        const code = random() < 0.15;
        return run(text(), {
          bold: random() < 0.3,
          italic: random() < 0.3,
          strike: random() < 0.15,
          code,
          href: random() < 0.1 ? 'https://x.example/q?a=1&b=(2)' : null,
        });
      }),
    };
  });
}

it('CHT-04: 2,000 random documents: the text a reader sees is always the text in the editor', () => {
  const random = seeded(7);
  for (let i = 0; i < 2_000; i++) {
    const doc = randomDoc(random);
    const written = writeMessage(doc);
    expect(docText(parseMessage(written)), JSON.stringify({ doc, written })).toBe(docText(doc));
    // Writing what was read changes nothing any more: editing without a change keeps the message.
    expect(docText(parseMessage(writeMessage(parseMessage(written))))).toBe(docText(doc));
  }
});

describe('toSafeHref (TRD 10.6)', () => {
  it.each([
    ['https://x.example/a', 'https://x.example/a'],
    [' x.example/docs ', 'https://x.example/docs'],
    ['mailto:a@x.example', 'mailto:a@x.example'],
    ['HTTP://x.example', 'HTTP://x.example'],
    ['javascript:alert(1)', null],
    ['JaVaScRiPt:alert(1)', null],
    ['data:text/html,x', null],
    ['vbscript:x', null],
    ['not a link', null],
    ['word', null],
    ['', null],
    ['https://', null],
  ])('%j → %j', (input, expected) => {
    expect(toSafeHref(input)).toBe(expected);
  });
});

it('CHT-04: a long group of separate tabs keeps the formatting of both neighbours', () => {
  const tabs = Array.from({ length: 9000 }, () => run('\t', B));
  expect(writeMessage(line(run('a', B), ...tabs, run('b', B)))).toBe(
    '**a' + '\t'.repeat(tabs.length) + 'b**',
  );
});

it.each(['\nسلام\n\n\nEnglish\n', 'one\n \t\n\nthree', '\n\n```\na\n\n```\n\n\nend\n\n'])(
  'CHT-04: preserve leading, internal and trailing blank lines (case %#)',
  (source) => {
    const doc = parseMessage(source);
    expect(renderedText(writeMessage(doc))).toBe(docText(doc));
  },
);
