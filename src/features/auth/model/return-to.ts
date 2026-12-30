const BASE = 'http://comms.invalid'; // a fixed origin to resolve against; never contacted
const NOT_A_TARGET = new Set(['/callback', '/signed-out']);

/** A same-origin path with its query, or `fallback`. Never an absolute or protocol-relative URL. */
export function safeReturnTo(candidate: unknown, fallback = '/'): string {
  if (typeof candidate !== 'string' || candidate.length > 2_048 || !candidate.startsWith('/')) {
    return fallback;
  }
  let url: URL;
  try {
    url = new URL(candidate, BASE);
  } catch {
    return fallback;
  }
  // "//evil.example", "/\evil.example" and "/\t/evil.example" all resolve to another origin.
  if (
    url.origin !== BASE ||
    url.pathname.startsWith('//') ||
    NOT_A_TARGET.has(url.pathname.toLowerCase().replace(/\/+$/, ''))
  )
    return fallback;
  return `${url.pathname}${url.search}`; // the fragment is dropped on purpose
}
