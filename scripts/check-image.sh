#!/usr/bin/env bash
# Run separately from verify so the browser tests do not need Docker.
set -euo pipefail
cd "$(dirname "$0")/.."
network="web-check-$$"
web="$network-web"
stub="$network-api"
tmp=$(mktemp -d)
cleanup() {
  docker rm -f "$web" "$stub" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
  rm -f "$tmp"/{build,start,config.json.template}
  rmdir "$tmp"
}
trap cleanup EXIT
docker build -t comms-web . >"$tmp/build" 2>&1 || { tail -15 "$tmp/build"; exit 1; }
docker run --rm comms-web sh -ec '
  test "$(id -u)" != 0
  test -z "$(find /srv /opt /tmp /usr/share/nginx -name config.json)"
'
if docker run --rm comms-web >"$tmp/start" 2>&1; then
  echo 'Missing PRODUCT_NAME should prevent startup' >&2
  exit 1
fi
grep -q 'Set PRODUCT_NAME' "$tmp/start"

docker network create "$network" >/dev/null
docker run -d --name "$stub" --network "$network" node:24-alpine node -e '
  require("node:http").createServer((req, res) => {
    res.writeHead(req.url === "/v1/x" ? 204 : 404).end();
  }).on("upgrade", (req, socket) => {
    socket.end("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n");
  }).listen(8080);
' >/dev/null

start_web() {
  docker run -d --name "$web" --network "$network" -p 127.0.0.1::8080 \
    -e 'PRODUCT_NAME=Demo "Web"' -e BACKEND_ADDRESS="$stub:8080" "$@" comms-web >/dev/null
  url="http://$(docker port "$web" 8080/tcp)"
  curl -fs --retry 5 --retry-delay 1 --retry-connrefused --retry-all-errors "$url/" >/dev/null
}
start_web
npm run build >"$tmp/build" 2>&1 || { tail -15 "$tmp/build"; exit 1; }
node --input-type=module - "$url" <<'JS'
import assert from 'node:assert/strict';
import { get } from 'node:http';
import { preview } from 'vite';
import { securityHeaders, localCspOrigins } from './config/security-headers.ts';

const base = process.argv[2];
const server = await preview({ preview: { port: 0 }, logLevel: 'error' });
try {
  const reference = await fetch(server.resolvedUrls.local[0]);
  assert.equal(reference.status, 200);
  async function check(path, status, cache) {
    const response = await fetch(base + path);
    assert.equal(response.status, status);
    for (const [key, expected] of Object.entries(securityHeaders(localCspOrigins))) {
      assert.equal(reference.headers.get(key), expected, key);
      assert.equal(response.headers.get(key), reference.headers.get(key), key);
    }
    if (cache) assert.equal(response.headers.get('cache-control'), cache);
    return response;
  }
  const html = await (await check('/', 200, 'no-cache')).text();
  assert.match(html, /id="root"/);
  assert.equal(await (await check('/o/test', 200, 'no-cache')).text(), html);
  const config = await (await check('/config.json', 200, 'no-cache')).json();
  assert.equal(config.productName, 'Demo "Web"');
  await check('/assets/unknown.js', 404);
  await check('/v1/x', 204);
  await check('/v1/realtime?probe=log-check', 404);
  await new Promise((resolve, reject) => {
    const request = get(base + '/v1/realtime?probe=log-check', {
      headers: { Connection: 'Upgrade', Upgrade: 'websocket' },
      signal: AbortSignal.timeout(5000),
    });
    request.on('error', reject);
    request.on('response', () => reject(new Error('Upgrade failed')));
    request.on('upgrade', (response, socket) => {
      socket.destroy();
      resolve(response.statusCode);
    });
  }).then(status => assert.equal(status, 101));
} finally {
  await server.close();
}
JS
lazy=$(docker exec "$web" sh -ec 'cd /srv/web && ls assets/ConversationPage-*.js')
curl -fsSI "$url/$lazy" | grep -qi '^Cache-Control: public, max-age=31536000, immutable'
docker stop "$web" >/dev/null
logs=$(docker logs "$web" 2>&1)
if [[ "$logs" == *log-check* ]]; then
  echo 'Realtime query appeared in the log' >&2
  exit 1
fi
docker rm "$web" >/dev/null

# A mounted template must change both the browser settings and the policy.
node -e '
  const config = require("./public/config.json");
  config.oidc.authority = "https://login.example.test/realms/test";
  config.environment = "production";
  config.features.devPreview = false;
  process.stdout.write(JSON.stringify(config));
' >"$tmp/config.json.template"
start_web -v "$tmp/config.json.template:/opt/web/config.json.template:ro"
curl -fsS "$url/config.json" | grep -q 'login.example.test'
curl -fsSI "$url/" | grep -i '^Content-Security-Policy:' | \
  grep -F "connect-src 'self' https://login.example.test;" | \
  grep -Fq "form-action 'self' https://login.example.test"
echo 'Image checks passed.'
