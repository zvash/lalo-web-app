import createClient, { type Client, type Middleware } from 'openapi-fetch';
import type { paths } from './generated/lalo-api';
import { apiErrorFromResponse, networkError } from './problem';

/**
 * The typed REST client (TRD section 7.3).
 *
 * Types come from contracts/openapi.json (`npm run api:generate`). Paths are typed, so a
 * wrong path, method, parameter or body is a compile error.
 *
 * Milestone F1 adds the auth middleware with the single-flight refresh and the one retry
 * after a 401 (TRD 7.2). Do not add a second client: every request goes through this one.
 */
export type LaloApiClient = Client<paths>;

export interface AccessTokenSource {
  /** Returns a valid access token, refreshing first when needed, or null when signed out. */
  getAccessToken(): Promise<string | null>;
}

export interface ApiClientOptions {
  readonly baseUrl: string;
  readonly tokens?: AccessTokenSource;
  /** Injected for tests and for the mock mode. */
  readonly fetch?: (request: Request, init?: RequestInit) => Promise<Response>;
  /** Abort a request that takes longer than this. Default: 20 seconds. */
  readonly timeoutMs?: number;
}

export function createApiClient(options: ApiClientOptions): LaloApiClient {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const fetchImpl =
    options.fetch ?? ((request: Request, init?: RequestInit) => globalThis.fetch(request, init));
  // "/" in the runtime config means "same origin as the app" (TRD 10.2).
  const baseUrl = new URL(options.baseUrl, globalThis.location.href).href.replace(/\/$/, '');
  const client = createClient<paths>({
    baseUrl,
    fetch: (request: Request) =>
      fetchImpl(request, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]),
      }),
  });
  if (options.tokens) {
    client.use(bearerToken(options.tokens));
  }
  return client;
}

function bearerToken(tokens: AccessTokenSource): Middleware {
  return {
    async onRequest({ request, schemaPath }) {
      // Public routes (backend TRD 9.2): the invitation preview ignores Authorization.
      if (schemaPath === '/v1/invitations/{token}') return request;
      const token = await tokens.getAccessToken();
      if (token) request.headers.set('Authorization', `Bearer ${token}`);
      return request;
    },
  };
}

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * Turn an openapi-fetch result into data or a thrown ApiError. Use it in every
 * TanStack Query `queryFn` and `mutationFn`, so errors always have the same shape.
 */
export async function unwrap<T>(call: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await call;
  } catch (cause) {
    throw networkError(cause);
  }
  if (!result.response.ok) {
    throw apiErrorFromResponse(result.response, result.error);
  }
  return result.data as T;
}
