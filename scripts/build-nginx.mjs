import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { localCspOrigins, securityHeaders } from '../config/security-headers.ts';

// Preserve the preview WebSocket origins only for the local configuration.
const headers = securityHeaders({ identityProvider: '@OIDC@', connect: ['@CONNECT@'] });
const directives = Object.entries(headers)
  .map(([name, value]) => `add_header ${name} "${value}" always;`)
  .join('\n    ');
const template = readFileSync('config/nginx.conf.template', 'utf8');
writeFileSync(
  'nginx.template',
  template
    .replace('# SECURITY_HEADERS', directives)
    .replace('@CONNECT@', `@LOCAL(${localCspOrigins.connect.join(' ')})@`),
);

const config = JSON.parse(readFileSync('dist/config.json', 'utf8'));
delete config.productName;
config.features.devPreview = false;
writeFileSync('config.json.template', JSON.stringify(config, null, 2));
rmSync('dist/config.json');
rmSync('dist/.vite', { recursive: true });
