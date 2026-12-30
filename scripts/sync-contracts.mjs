#!/usr/bin/env node
// Copy the backend API contracts into contracts/ (TRD section 7.3).
//
//   npm run contracts:sync                       # auto-detect the backend
//   npm run contracts:sync -- --from /path/to/backend
//
// Then run `npm run api:generate`, fix the compile errors, and commit contracts/ and
// src/shared/api/generated/ in the same pull request.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
function findBackend() {
  const parent = resolve(root, '..');
  const matches = readdirSync(parent)
    .map((name) => join(parent, name))
    .filter(
      (dir) =>
        dir !== resolve(root) &&
        statSync(join(dir, 'api/openapi.json'), { throwIfNoEntry: false })?.isFile(),
    );
  if (matches.length !== 1) {
    console.error(
      `Expected one sibling folder with api/openapi.json, found ${matches.length}. Set COMMS_BACKEND_DIR or use --from <folder>.`,
    );
    process.exit(1);
  }
  return matches[0];
}

const fromIndex = process.argv.indexOf('--from');
const backend =
  fromIndex > 0 ? process.argv[fromIndex + 1] : (process.env.COMMS_BACKEND_DIR ?? findBackend());
if (!backend) {
  console.error('Specify a backend folder with --from <folder> or COMMS_BACKEND_DIR.');
  process.exit(1);
}
const source = resolve(backend, 'api');

if (!statSync(join(source, 'openapi.json'), { throwIfNoEntry: false })?.isFile()) {
  console.error(`No API contract at ${source}/openapi.json. Use --from <backend folder>.`);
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
