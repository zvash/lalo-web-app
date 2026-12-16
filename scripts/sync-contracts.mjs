#!/usr/bin/env node
// Copy the backend API contracts into contracts/ (TRD section 7.3).
//
//   npm run contracts:sync                       # from ../lalo-backend
//   npm run contracts:sync -- --from /path/to/lalo-backend
//
// Then run `npm run api:generate`, fix the compile errors, and commit contracts/ and
// src/shared/api/generated/ in the same pull request.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const fromIndex = process.argv.indexOf('--from');
const backend = resolve(
  fromIndex > 0
    ? process.argv[fromIndex + 1]
    : (process.env.LALO_BACKEND_DIR ?? join(root, '../lalo-backend')),
);
const source = join(backend, 'api');

if (!existsSync(join(source, 'openapi.json'))) {
  console.error(`No API contract at ${source}/openapi.json. Use --from <lalo-backend folder>.`);
  process.exit(1);
}

const target = join(root, 'contracts');
const before = existsSync(join(target, 'openapi.json'))
  ? readFileSync(join(target, 'openapi.json'), 'utf8')
  : '';

mkdirSync(target, { recursive: true });
cpSync(join(source, 'openapi.json'), join(target, 'openapi.json'));
rmSync(join(target, 'realtime'), { recursive: true, force: true });
if (existsSync(join(source, 'realtime'))) {
  cpSync(join(source, 'realtime'), join(target, 'realtime'), { recursive: true });
}

const after = readFileSync(join(target, 'openapi.json'), 'utf8');
console.log(`Copied contracts from ${source}.`);
console.log(before === after ? 'openapi.json did not change.' : 'openapi.json CHANGED.');
console.log('Next: npm run api:generate && npm run typecheck');
