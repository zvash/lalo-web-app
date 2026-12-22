import MarkdownIt from 'markdown-it';

/**
 * The Markdown grammar of a message (PRD CHT-04, TRD 8.5): bold, italic, strikethrough, inline code, code blocks and
 * links. The timeline renders with it, the editor loads with it, and the writer checks its own output with it, so the
 * three can never disagree about what a message means (F7 Q1).
 */
export type MessageMarkdown = InstanceType<typeof MarkdownIt>;

const RULES = [
  'newline',
  'escape',
  'backticks',
  'emphasis',
  'strikethrough',
  'link',
  'autolink',
  'linkify',
  'fence',
];
const LF = 0x0a;
const BACKSLASH = 0x5c;

/**
 * `exactText: false` is for reading: a percent-encoded address shows decoded ("…/wiki/تهران").
 * `exactText: true` is for editing: every character stays as the sender wrote it.
 */
export function createMessageMarkdown({
  exactText,
}: {
  readonly exactText: boolean;
}): MessageMarkdown {
  const markdown = new MarkdownIt('zero', {
    html: false,
    linkify: true,
    breaks: false, // Keep "\n" in the text; CSS shows it (white-space: pre-wrap). See TRD 8.4.
    typographer: false,
  }).enable(RULES);
  if (exactText) markdown.normalizeLinkText = (url) => url;

  // Chat text is not a document: spaces at the start of a line are the sender's (F7 Q3). markdown-it trims them, so
  // give the inline parser the source lines of the paragraph again …
  markdown.core.ruler.after('block', 'message_lines', (state) => {
    const lines = state.src.split('\n');
    // Markdown drops blank lines between blocks. Restore each gap as one pre-wrapped paragraph
    // for the timeline. The editor already reconstructs gaps from the original token maps.
    const rendered: typeof state.tokens = [];
    let next = 0;
    const gap = (end: number) => {
      if (end <= next) return;
      const text = new state.Token('text', '', 0);
      text.content = lines.slice(next, end).join('\n');
      rendered.push(new state.Token('paragraph_open', 'p', 1), text);
      // A trailing newline alone does not give the last empty line any height.
      if (lines[end - 1] === '') rendered.push(new state.Token('br', 'br', 0));
      rendered.push(new state.Token('paragraph_close', 'p', -1));
    };
    state.tokens.forEach((token) => {
      if (!exactText) {
        if (token.map && (token.type === 'paragraph_open' || token.type === 'fence')) {
          gap(token.map[0]);
          next = token.map[1];
        }
        rendered.push(token);
      }
      if (token.type === 'inline' && token.map !== null)
        token.content = lines.slice(token.map[0], token.map[1]).join('\n');
    });
    if (!exactText) {
      gap(lines.length);
      state.tokens = rendered;
    }
  });
  // … and end a line without trimming it. Two spaces or a backslash before the line end are text, not a second break.
  markdown.inline.ruler.at('newline', (state, silent) => {
    if (state.src.charCodeAt(state.pos) !== LF) return false;
    if (!silent) state.push('softbreak', 'br', 0);
    state.pos += 1;
    return true;
  });
  markdown.inline.ruler.before('escape', 'message_line_end', (state, silent) => {
    const { src, pos } = state;
    if (src.charCodeAt(pos) !== BACKSLASH || src.charCodeAt(pos + 1) !== LF) return false;
    if (!silent) state.pending += '\\';
    state.pos += 1;
    return true;
  });
  return markdown;
}
