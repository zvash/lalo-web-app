import * as z from 'zod/mini';

/**
 * The token set that all tabs share in localStorage `comms.auth.v1` (TRD 7.2.3, 10.7).
 * Only what the protocol needs. `claims` keeps five ID-token claims without personal data; the
 * refresh check of oidc-client-ts needs them when Keycloak sends no new ID token.
 */
const claimsSchema = z.object({
  iss: z.string(),
  sub: z.string().check(z.minLength(1)),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  iat: z.number(),
});

const tokenSetSchema = z.object({
  v: z.literal(1),
  accessToken: z.string().check(z.minLength(1)),
  refreshToken: z.string().check(z.minLength(1)),
  idToken: z.string().check(z.minLength(1)),
  /** Epoch ms = arrival time + expires_in (TRD 7.2.3). Never the JWT `exp` against the local clock. */
  expiresAt: z.number(),
  scope: z.string(),
  sessionState: z.nullable(z.string()),
  claims: claimsSchema,
});

export type TokenSet = z.infer<typeof tokenSetSchema>;

/** null for a missing, damaged or unknown value: the caller treats it as "no session". */
export function parseTokenSet(raw: string | null): TokenSet | null {
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = tokenSetSchema.safeParse(json);
  return result.success ? result.data : null;
}

export function serializeTokenSet(set: TokenSet): string {
  return JSON.stringify(tokenSetSchema.parse(set));
}
