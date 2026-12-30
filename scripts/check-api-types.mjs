#!/usr/bin/env node
// Fails when src/shared/api/generated/api-types.d.ts is not generated from the committed
// contracts/openapi.json (TRD section 7.3). Fix: npm run api:generate
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const committed = join(root, 'src/shared/api/generated/api-types.d.ts');
const dir = mkdtempSync(join(tmpdir(), 'api-types-'));
const fresh = join(dir, 'api-types.d.ts');

try {
  execFileSync(
    process.execPath,
    [
      join(root, 'node_modules/openapi-typescript/bin/cli.js'),
      join(root, 'contracts/openapi.json'),
      '-o',
      fresh,
    ],
    { stdio: 'pipe' },
  );
  if (readFileSync(fresh, 'utf8') !== readFileSync(committed, 'utf8')) {
    console.error('API types are out of date. Run `npm run api:generate` and commit the result.');
    process.exit(1);
  }
  console.log('API types match contracts/openapi.json.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
