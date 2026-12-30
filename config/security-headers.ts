/**
 * Security headers for every HTML response of the web app (TRD section 10.4).
 *
 * `vite preview` uses these headers, so the end-to-end tests run against the same
 * Content Security Policy as production. The production web server (nginx or the
 * edge gateway) must send the same values. Keep this file and the platform
 * configuration in sync.
 */

export interface CspOrigins {
  /** Origin of the Keycloak realm, for example `https://auth.app.example`. */
  readonly identityProvider: string;
  /** Extra origins for `connect-src`, for example a separate API or WebSocket host. */
  readonly connect?: readonly string[];
}

export function contentSecurityPolicy(origins: CspOrigins): string {
  const connect = ["'self'", origins.identityProvider, ...(origins.connect ?? [])];
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'media-src': ["'self'", 'blob:'],
    'font-src': ["'self'"],
    'connect-src': connect,
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'frame-ancestors': ["'none'"],
    'form-action': ["'self'", origins.identityProvider],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

export function securityHeaders(origins: CspOrigins): Record<string, string> {
  return {
    'Content-Security-Policy': contentSecurityPolicy(origins),
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()',
  };
}

/** Values for the local stack (TRD section 10.1): Keycloak on localhost:8180. */
export const localCspOrigins: CspOrigins = {
  identityProvider: 'http://localhost:8180',
  connect: ['ws://127.0.0.1:3000', 'ws://127.0.0.1:4173'],
};
