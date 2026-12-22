import { describe, expect, it } from 'vitest';
import { renderMessageMarkdown, sanitizeHtml } from './markdown';

function render(text: string): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = renderMessageMarkdown(text);
  return container;
}

describe('message Markdown (CHT-04)', () => {
  it('renders the supported formatting', () => {
    const html = render('**bold** _italic_ ~~gone~~ `code`');
    expect(html.querySelector('strong')?.textContent).toBe('bold');
    expect(html.querySelector('em')?.textContent).toBe('italic');
    expect(html.querySelector('s')?.textContent).toBe('gone');
    expect(html.querySelector('code')?.textContent).toBe('code');
  });

  it('renders code blocks without the language class', () => {
    const html = render('```fixed inset-0 z-50\nconst a = 1;\n```');
    const pre = html.querySelector('pre');
    expect(pre?.textContent).toBe('const a = 1;\n');
    expect(html.querySelector('[class]')).toBeNull();
  });

  it('keeps single line breaks as text for CSS to show', () => {
    expect(render('line one\nline two').querySelector('p')?.textContent).toBe('line one\nline two');
  });

  it('marks every paragraph and code block dir="auto" (TRD 8.4)', () => {
    const html = render('سلام دنیا\n\n```\nconst x = "متن";\n```');
    expect(html.querySelector('p')?.getAttribute('dir')).toBe('auto');
    expect(html.querySelector('pre')?.getAttribute('dir')).toBe('auto');
  });

  it('opens safe links in a new tab without a referrer', () => {
    const link = render('See https://lalo.example/docs').querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://lalo.example/docs');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer nofollow');
  });

  it('F7: the title of a link is its full address, never a title that the sender wrote', () => {
    const link = render('[bank](https://evil.example/x "https://bank.example")').querySelector('a');
    expect(link?.getAttribute('title')).toBe('https://evil.example/x');
    expect(render('[x](/relative "t")').querySelector('a')?.hasAttribute('title')).toBe(false);
  });

  it('F7: spaces at the start and the end of a line are text; they never add a second line break', () => {
    const html = render('- a\n  - b  \n    c\\\nd');
    expect(html.querySelector('br')).toBeNull();
    expect(html.querySelector('p')?.textContent).toBe('- a\n  - b  \n    c\\\nd');
  });

  it('allows mailto links', () => {
    expect(render('[mail](mailto:ines@acme.test)').querySelector('a')?.getAttribute('href')).toBe(
      'mailto:ines@acme.test',
    );
  });
});

describe('XSS protection (TRD 10.6)', () => {
  const attacks = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '[click](javascript:alert(1))',
    '[click](JaVaScRiPt:alert(1))',
    '[click](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)',
    '[click](vbscript:msgbox(1))',
    '<a href="javascript:alert(1)">x</a>',
    '<svg onload=alert(1)>',
    '<iframe src="https://evil.example"></iframe>',
    '<div style="position:fixed;inset:0">overlay</div>',
  ];

  it.each(attacks)('neutralizes %s', (attack) => {
    const html = render(attack);
    expect(html.querySelector('script, img, svg, iframe, div, [style], [onerror], [onload]')).toBe(
      null,
    );
    for (const link of html.querySelectorAll('a')) {
      const href = link.getAttribute('href');
      expect(href === null || /^(https?:|mailto:)/i.test(href)).toBe(true);
    }
  });

  it('shows raw HTML as text instead of running it', () => {
    expect(render('<b>hi</b>').querySelector('p')?.textContent).toBe('<b>hi</b>');
  });

  it('removes event handlers and unknown tags from raw HTML input', () => {
    const clean = sanitizeHtml('<p onclick="x()">a</p><form><input></form>');
    expect(clean).toBe('<p dir="auto">a</p>');
  });
});
