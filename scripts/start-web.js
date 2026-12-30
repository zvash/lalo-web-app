// Runs under njs, supplied by the nginx image.
import fs from 'fs';

const name = process.env.PRODUCT_NAME;
if (!name || name.length > 40 || /[\r\n\u2028\u2029]/.test(name)) {
  throw new Error('Set PRODUCT_NAME to 1 to 40 characters on one line.');
}
const backend = process.env.BACKEND_ADDRESS || 'backend:8080';
if (!/^[a-zA-Z0-9.-]+:[0-9]{1,5}$/.test(backend)) {
  throw new Error('Set BACKEND_ADDRESS to a host and port.');
}

const config = JSON.parse(fs.readFileSync('/opt/web/config.json.template', 'utf8'));
config.productName = name;
// Only a literal origin may be inserted into an nginx directive.
const origin = /^(https?:\/\/[a-zA-Z0-9.-]+(?::[0-9]{1,5})?)(?:\/|$)/.exec(config.oidc.authority);
const local = config.environment === 'local';
if (!origin || (!local && !origin[1].startsWith('https://'))) {
  throw new Error('Invalid identity provider in the configuration template.');
}
const server = fs
  .readFileSync('/opt/web/nginx.template', 'utf8')
  .replace('@BACKEND@', backend)
  .replace(/@OIDC@/g, origin[1])
  .replace(/ @LOCAL\(([^)]+)\)@/, local ? ' $1' : '');
fs.writeFileSync('/tmp/config.json', JSON.stringify(config));
fs.writeFileSync('/etc/nginx/conf.d/default.conf', server);
