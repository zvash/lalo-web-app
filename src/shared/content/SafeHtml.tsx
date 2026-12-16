import type { SanitizedHtml } from './markdown';

/**
 * The ONLY place in the app that writes an HTML string to the DOM (TRD section 10.6).
 * ESLint blocks `dangerouslySetInnerHTML` everywhere else. The `html` prop accepts only
 * `SanitizedHtml`, which only `sanitizeHtml()` and `renderMessageMarkdown()` create.
 */
export function SafeHtml({ html, className }: { html: SanitizedHtml; className?: string }) {
  return <div className={className} dir="auto" dangerouslySetInnerHTML={{ __html: html }} />;
}
