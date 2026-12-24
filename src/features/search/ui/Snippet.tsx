import type { TextPart } from '@/shared/api';

/**
 * SRC-04, BC-05, K5: a part of the message with the search words marked. The API sends the text already cut into parts.
 * Every part is a React text node and the only elements are <p> and <mark>: no HTML string exists here, so there is
 * nothing to sanitize (TRD 10.6).
 *
 * The <mark> has no padding and no other font weight on purpose: both would break the joined letters of a Persian or
 * Arabic word that is marked only in part.
 */
export function Snippet({ parts }: { readonly parts: readonly TextPart[] }) {
  return (
    <p
      dir="auto"
      className="line-clamp-4 wrap-anywhere whitespace-pre-wrap [unicode-bidi:plaintext]"
    >
      {parts.map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-xs bg-accent-soft text-on-accent-soft">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}
