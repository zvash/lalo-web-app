#!/usr/bin/env node
// Bundle size budget (TRD section 3, FQA-01). Run after `npm run build`: npm run check:bundle
// Low-end phones pay for every kilobyte twice: download and parse. Keep the entry small and
// load big features (editor, timeline) as lazy chunks.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const budget = JSON.parse(readFileSync(join(root, 'config/bundle-budget.json'), 'utf8'));
const assets = join(root, 'dist/assets');

let names;
try {
  names = readdirSync(assets);
} catch {
  console.error('No build output. Run `npm run build` first.');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(join(root, 'dist/.vite/manifest.json'), 'utf8'));
const files = new Set();
function visit(key) {
  // Shared chunks have hashed keys but stable names.
  const part = Object.hasOwn(manifest, key)
    ? manifest[key]
    : Object.values(manifest).find((chunk) => chunk.name === key);
  if (!part) throw new Error(`Not in the manifest: ${key}`);
  if (files.has(part.file)) return;
  files.add(part.file);
  part.imports?.forEach(visit);
}
['index.html', ...budget.firstConversation].forEach(visit);
const entry = manifest['index.html'].file;
const kib = (bytes) => Math.round((bytes / 1024) * 10) / 10;

const rows = [];
const problems = [];
let totalJs = 0;
for (const name of names.filter((n) => n.endsWith('.js') || n.endsWith('.css'))) {
  const gzip = gzipSync(readFileSync(join(assets, name))).length;
  const isCss = name.endsWith('.css');
  const isEntry = `assets/${name}` === entry;
  const limit = isCss
    ? budget.cssGzipKiB
    : isEntry
      ? budget.entryJsGzipKiB
      : budget.lazyChunkGzipKiB;
  if (!isCss && files.delete(`assets/${name}`)) totalJs += gzip;
  rows.push({
    file: name,
    kind: isCss ? 'css' : isEntry ? 'entry' : 'lazy',
    gzipKiB: kib(gzip),
    limitKiB: limit,
  });
  if (kib(gzip) > limit) problems.push(`${name}: ${kib(gzip)} KiB > ${limit} KiB`);
}
if (files.size) throw new Error(`Missing generated files: ${[...files].join(', ')}`);
if (kib(totalJs) > budget.firstConversationGzipKiB) {
  problems.push(`first conversation: ${kib(totalJs)} KiB > ${budget.firstConversationGzipKiB} KiB`);
}

console.table(rows);
console.log(
  `First conversation JavaScript (gzip): ${kib(totalJs)} KiB of ${budget.firstConversationGzipKiB} KiB`,
);
if (problems.length > 0) {
  console.error('Bundle budget exceeded:\n  ' + problems.join('\n  '));
  process.exit(1);
}
