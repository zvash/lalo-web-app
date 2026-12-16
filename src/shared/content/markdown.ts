import DOMPurify from 'dompurify';
import MarkdownIt from 'markdown-it';

/**
 * Message text → safe HTML (TRD section 8.5, FE-ADR-005).
 *
 * The backend stores the text exactly as the sender wrote it (PRD CHT-04). The app shows a
 * small Markdown subset: bold, italic, strikethrough, inline code, code blocks and links.
 *
 * Two layers protect against XSS:
 * 1. markdown-it runs with `html: false`, so raw HTML in a message is shown as text.
 * 2. DOMPurify cleans the result with a strict allowlist. No class or style attributes
 *    (a message must not be able to use the app's CSS classes), and only http, https and
 *    mailto links.
 *
 * The output type `SanitizedHtml` is the only thing <SafeHtml> accepts.
 */
export type SanitizedHtml = string & { readonly __brand: 'SanitizedHtml' };

const markdown = new MarkdownIt('zero', {
  html: false,
  linkify: true,
  breaks: false, // Keep "\n" in the text; CSS shows it (white-space: pre-wrap). See TRD 8.4.
  typographer: false,
}).enable([
  'newline',
  'escape',
  'backticks',
  'emphasis',
  'strikethrough',
  'link',
  'autolink',
  'linkify',
  'fence',
]);

const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 's', 'code', 'pre', 'a'];
const ALLOWED_ATTR = ['href', 'title', 'dir', 'target', 'rel'];
const SAFE_URL = /^(?:https?:|mailto:)/i;

// A private DOMPurify instance, so our hooks never affect other code.
const purifier = DOMPurify(window);
purifier.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    const href = node.getAttribute('href') ?? '';
    if (!SAFE_URL.test(href)) {
      node.removeAttribute('href');
    } else {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer nofollow');
    }
  }
  if (node.tagName === 'P' || node.tagName === 'PRE') {
    // Content direction comes from the text, never from the UI language (TRD 8.4).
    node.setAttribute('dir', 'auto');
  }
});

export function sanitizeHtml(html: string): SanitizedHtml {
  return purifier.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: SAFE_URL,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  }) as SanitizedHtml;
}

// Rendering is pure, so results are cached. The cache is bounded (TRD 7.4, memory limits).
const CACHE_LIMIT = 1_000;
const cache = new Map<string, SanitizedHtml>();

export function renderMessageMarkdown(text: string): SanitizedHtml {
  const cached = cache.get(text);
  if (cached !== undefined) {
    // Move to the end: the Map keeps insertion order, so the first key is the oldest.
    cache.delete(text);
    cache.set(text, cached);
    return cached;
  }
  const html = sanitizeHtml(markdown.render(text));
  cache.set(text, html);
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return html;
}
