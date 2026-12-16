#!/usr/bin/env node
// License check (TRD section 10.9). Fails when an installed npm package has a license that
// config/license-policy.json does not allow. Run: npm run check:licenses
//
// Production packages (anything that can reach the browser bundle) use the strict list.
// Development-only packages may also use the "development" list. Strong copyleft (GPL, AGPL)
// and source-available licenses (BUSL, SSPL, Elastic) are never on either list.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { spdxAllowed } from './lib/spdx.mjs';

const policy = JSON.parse(readFileSync(new URL('../config/license-policy.json', import.meta.url)));
const prodAllowed = new Set(policy.production.allowed);
const devAllowed = new Set([...policy.production.allowed, ...policy.development.allowed]);
const exceptions = Object.fromEntries(
  Object.entries(policy.exceptions).filter(([name]) => !name.startsWith('$')),
);

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const nodes = JSON.parse(
  execFileSync(npm, ['query', '*'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }),
);

function licenseOf(node) {
  if (typeof node.license === 'string') return node.license;
  if (node.license && typeof node.license.type === 'string') return node.license.type;
  if (Array.isArray(node.licenses)) {
    return node.licenses.map((l) => (typeof l === 'string' ? l : l.type)).join(' OR ');
  }
  return null;
}

const problems = [];
const seen = new Set();
let checked = 0;
for (const node of nodes) {
  if (!node.location) continue; // the root package
  const id = `${node.name}@${node.version}`;
  if (seen.has(id)) continue;
  seen.add(id);
  checked++;
  if (exceptions[node.name]) continue;
  const license = licenseOf(node);
  const production = !node.dev;
  const allowed = production ? prodAllowed : devAllowed;
  if (license === null) {
    problems.push({ id, license: '(none)', scope: production ? 'production' : 'development' });
  } else if (!spdxAllowed(license, allowed)) {
    problems.push({ id, license, scope: production ? 'production' : 'development' });
  }
}

if (problems.length > 0) {
  console.error(
    'License check failed. These packages are not allowed by config/license-policy.json:',
  );
  console.table(problems);
  console.error('Remove the package, choose another one, or add a reviewed exception (TRD 10.9).');
  process.exit(1);
}
console.log(`License check passed: ${checked} packages.`);
