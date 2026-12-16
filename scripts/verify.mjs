#!/usr/bin/env node
// The one command that proves a change is ready (TRD section 9.4). Coding agents and humans
// run it before every pull request. It stops at the first failure.
//
//   npm run verify         all checks, including end-to-end tests (LTR and RTL)
//   npm run verify:fast    everything except the build-based checks and end-to-end tests
import { spawnSync } from 'node:child_process';

const fast = process.argv.includes('--fast');
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const node = process.execPath;

const steps = [
  ['format', npx, ['prettier', '--check', '.']],
  ['typecheck', npx, ['tsc', '-b']],
  ['lint', npx, ['eslint', '--max-warnings=0', '.']],
  ['rtl-classes', node, ['scripts/check-rtl-classes.mjs']],
  ['api-types', node, ['scripts/check-api-types.mjs']],
  ['licenses', node, ['scripts/check-licenses.mjs']],
  ['unit-tests', npx, ['vitest', 'run']],
  ...(fast
    ? []
    : [
        ['build', npx, ['vite', 'build']],
        ['bundle-size', node, ['scripts/check-bundle-size.mjs']],
        [
          'e2e (LTR + RTL)',
          npx,
          ['playwright', 'test', '--project=chromium-ltr', '--project=chromium-rtl'],
        ],
      ]),
];

const results = [];
for (const [name, command, args] of steps) {
  const started = Date.now();
  console.log(`\n▶ ${name}`);
  const result = spawnSync(command, args, { stdio: 'inherit', env: process.env });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  results.push({ step: name, result: result.status === 0 ? 'passed' : 'FAILED', seconds });
  if (result.status !== 0) {
    console.table(results);
    console.error(`\n✖ verify failed at step "${name}".`);
    process.exit(result.status ?? 1);
  }
}
console.table(results);
console.log(fast ? '\n✔ verify:fast passed.' : '\n✔ verify passed.');
