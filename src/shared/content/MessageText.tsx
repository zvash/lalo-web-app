import { memo } from 'react';
import { renderMessageMarkdown } from './markdown';
import { SafeHtml } from './SafeHtml';

/** Message body with the Markdown subset of CHT-04. Styles: `.message-body` in app.css. */
export const MessageText = memo(function MessageText({ text }: { text: string }) {
  return <SafeHtml html={renderMessageMarkdown(text)} className="message-body" />;
});
