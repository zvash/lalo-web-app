import { MAILPIT } from './mailpit';
export default async function globalSetup(): Promise<void> {
  const checks = [
    ['Mailpit', MAILPIT + '/api/v1/info', 200],
    ['Keycloak', 'http://localhost:8180/realms/comms/.well-known/openid-configuration', 200],
    ['Backend', 'http://127.0.0.1:8080/v1/me', 401], // 401 without a token = the backend runs
  ] as const;
  for (const [name, url, expected] of checks) {
    let status = 0;
    try {
      status = (await fetch(url)).status;
    } catch {
      // not running
    }
    if (status !== expected) {
      throw new Error(
        `${name} is not ready (${url} gave ${String(status)}). In comms-backend run: make up, make run, make seed.`,
      );
    }
  }
  await checkWebOrigin();
}

const APP_ORIGIN = 'http://127.0.0.1:3000';
const TOKEN_ENDPOINT = 'http://localhost:8180/realms/comms/protocol/openid-connect/token';

/**
 * Q10: BC-01 must be in the RUNNING Keycloak. The realm file is imported only when the container is
 * created, so switching the backend branch is not enough. Same check as Step 7 of the local setup guide.
 */
async function checkWebOrigin(): Promise<void> {
  let allowed: string | null = null;
  try {
    // Node's fetch lets us set Origin (a browser would not): this is the browser's CORS preflight.
    const preflight = await fetch(TOKEN_ENDPOINT, {
      method: 'OPTIONS',
      headers: { Origin: APP_ORIGIN, 'Access-Control-Request-Method': 'POST' },
    });
    allowed = preflight.headers.get('access-control-allow-origin');
  } catch {
    // Keycloak stopped after the first check; the message below still applies
  }
  if (allowed !== APP_ORIGIN) {
    throw new Error(
      `Keycloak does not allow ${APP_ORIGIN} (BC-01; Access-Control-Allow-Origin: ${String(allowed)}). ` +
        'In comms-backend: merge or check out web/local-client, then run `docker compose rm -sf keycloak && make up`. ' +
        'See docs/Lalo_frontend_local_development_environment_setup.md, Step 7.',
    );
  }
}
