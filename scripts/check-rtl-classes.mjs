#!/usr/bin/env node
// RTL guard (TRD section 8.3). Fails when code uses physical left/right styles instead of
// logical start/end styles. Run: npm run check:rtl
//
// Not allowed in class strings:  ml-4 mr-2 pl-3 pr-1 left-0 right-2 text-left text-right
//   border-l border-r rounded-l-* rounded-tr-* float-left scroll-ml-* ...
// Use instead:                   ms-4 me-2 ps-3 pe-1 start-0 end-2 text-start text-end
//   border-s border-e rounded-s-* rounded-se-* float-start scroll-ms-* ...
// Allowed exception: a class with an explicit rtl: or ltr: variant (true mirroring).
// Test files are not checked. To skip one line on purpose, add the comment
// "rtl-check-ignore" to that line and explain why.
//
// Not allowed in CSS: margin-left/right, padding-left/right, left:, right:,
//   border-left/right, text-align: left|right, float: left|right.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['generated', 'node_modules']);

const PHYSICAL_CLASS =
  /^-?(?:m[lr]|p[lr]|scroll-m[lr]|scroll-p[lr]|left|right|border-[lr]|rounded-(?:[lr]|tl|tr|bl|br)|text-(?:left|right)|float-(?:left|right)|clear-(?:left|right))(?:-|$)/;
const PHYSICAL_CSS =
  /\b(?:margin-(?:left|right)|padding-(?:left|right)|border-(?:left|right)(?:-[a-z]+)?|(?<![\w-])(?:left|right))\s*:|text-align\s*:\s*(?:left|right)|float\s*:\s*(?:left|right)/g;

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (SKIP.has(name)) return [];
    if (statSync(path).isDirectory()) return files(path);
    if (/\.test\.tsx?$/.test(name)) return [];
    return ['.ts', '.tsx', '.css'].includes(extname(path)) ? [path] : [];
  });
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

/** Contents of string literals: '...', "..." and `...`. */
function stringLiterals(source) {
  return [...source.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map(
    (m) => m[1] ?? m[2] ?? m[3],
  );
}

const problems = [];
for (const file of files(join(ROOT, 'src'))) {
  const source = stripComments(
    readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => !line.includes('rtl-check-ignore'))
      .join('\n'),
  );
  const where = relative(ROOT, file);
  if (file.endsWith('.css')) {
    for (const match of source.matchAll(PHYSICAL_CSS)) {
      problems.push(`${where}: CSS "${match[0].trim()}" -> use a logical property`);
    }
    continue;
  }
  for (const literal of stringLiterals(source)) {
    for (const token of literal.split(/\s+/)) {
      const variants = token.split(':');
      const utility = variants.pop() ?? '';
      if (variants.includes('rtl') || variants.includes('ltr')) continue;
      if (PHYSICAL_CLASS.test(utility)) {
        problems.push(`${where}: class "${token}" -> use the logical utility (TRD 8.3)`);
      }
    }
  }
}

if (problems.length > 0) {
  console.error('RTL check failed:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('RTL check passed: only logical (start/end) styles found.');
