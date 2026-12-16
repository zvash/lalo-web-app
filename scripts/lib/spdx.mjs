// Small SPDX license expression evaluator for scripts/check-licenses.mjs.

/** Evaluate an SPDX expression such as "(MIT OR Apache-2.0)" or "MIT AND BSD-3-Clause". */
export function spdxAllowed(expression, allowed) {
  const tokens = expression
    .replace(/[()]/g, (p) => ` ${p} `)
    .trim()
    .split(/\s+/);
  let position = 0;
  const peek = () => tokens[position];
  const next = () => tokens[position++];
  function parseOr() {
    let value = parseAnd();
    while (peek()?.toUpperCase() === 'OR') {
      next();
      const right = parseAnd();
      value = value || right;
    }
    return value;
  }
  function parseAnd() {
    let value = parseAtom();
    while (peek()?.toUpperCase() === 'AND') {
      next();
      const right = parseAtom();
      value = value && right;
    }
    return value;
  }
  function parseAtom() {
    const token = next();
    if (token === '(') {
      const value = parseOr();
      next(); // ')'
      return value;
    }
    if (peek()?.toUpperCase() === 'WITH') {
      next();
      next(); // the exception name, for example "Classpath-exception-2.0"
    }
    return allowed.has(token?.replace(/\+$/, ''));
  }
  return parseOr();
}
