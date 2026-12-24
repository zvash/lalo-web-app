import type { CursorPage } from './models';
import createClient, { type Client, type Middleware } from 'openapi-fetch';
import type { paths } from './generated/lalo-api';
import type { SearchPaths } from './search-paths';
import { apiErrorFromResponse, networkError } from './problem';

/**
 * The typed REST client (TRD section 7.3).
 *
 * Types come from contracts/openapi.json (`npm run api:generate`). Paths are typed, so a
 * wrong path, method, parameter or body is a compile error.
 *
 * F1 includes the auth middleware with the single-flight refresh and the one retry
 * after a 401 (TRD 7.2). Do not add a second client: every request goes through this one.
 */
type ApiPaths = paths & SearchPaths; // F8: SearchPaths goes when the contract has the search endpoints
export type LaloApiClient = Client<ApiPaths>;

export interface AccessTokenSource {
  /** A valid access token (refreshed first if needed), or null when signed out. */
  getAccessToken(): Promise<string | null>;
  /** The API rejected `rejectedToken` with 401. Refresh once (shared) and return the new token, or null. */
  forceRefresh(rejectedToken: string): Promise<string | null>;
  /** A retried request got 401 again: the session is over (TRD 7.2.5). */
  getSnapshot?(): unknown;
  onUnauthorized(rejected: string): void;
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
  const client = createClient<ApiPaths>({
    baseUrl,
    fetch: (request: Request) =>
      fetchImpl(request, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs)]),
      }),
  });
  if (options.tokens) {
    client.use(bearerAuth(options.tokens));
  }
  return client;
}

/** Routes that never get a bearer token. Key: "METHOD schemaPath" (contract: `security: []`). */
const PUBLIC_ROUTES = new Set(['GET /v1/invitations/{token}']);

function bearerAuth(tokens: AccessTokenSource): Middleware {
  // A copy of every request that carried a token, taken BEFORE the body is sent: a body can be read
  // only once, and a retry must send the same body and headers (same Idempotency-Key).
  const copies = new Map<
    string,
    { readonly owner: unknown; readonly request: Request; readonly token: string }
  >();
  return {
    async onRequest({ request, schemaPath, id }) {
      if (PUBLIC_ROUTES.has(`${request.method} ${schemaPath}`)) {
        request.headers.delete('Authorization');
        return request;
      }
      // May throw AuthUnavailableError; unwrap() turns it into a network ApiError (status 0).
      const token = await tokens.getAccessToken();
      if (token === null) return request; // signed out: the server answers 401, no retry
      request.headers.set('Authorization', `Bearer ${token}`);
      copies.set(id, { owner: tokens.getSnapshot?.(), request: request.clone(), token });
      return request;
    },
    async onResponse({ response, id, options }) {
      const copy = copies.get(id);
      copies.delete(id);
      if (copy === undefined || response.status !== 401) return response;
      if (copy.owner !== tokens.getSnapshot?.() || copy.request.signal.aborted) return response;
      const fresh = await tokens.forceRefresh(copy.token); // 10 parallel 401s share one refresh
      if (fresh === null || copy.owner !== tokens.getSnapshot?.()) return response; // the session ended meanwhile
      copy.request.headers.set('Authorization', `Bearer ${fresh}`);
      const retried = await options.fetch(copy.request); // our fetch wrapper: timeout again
      if (retried.status === 401) tokens.onUnauthorized(fresh);
      return retried;
    },
    onError({ id }) {
      copies.delete(id);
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
/**
 * unwrap() for the strict models in models.ts (TRD 7.3). The generated types mark every field optional
 * until FQ-03 is fixed; the backend always sends them (backend TRD 9.2), and FE-ADR-015 trusts REST
 * responses. This is the one documented place for that assumption.
 */
export async function unwrapModel<M>(call: Promise<FetchResult<DeepPartial<M>>>): Promise<M> {
  return (await unwrap(call)) as M;
}
/**
 * unwrap() for CursorPage responses (backend TRD 9.1). Same documented assumption as unwrapModel: the backend
 * always sends every field of each item (FQ-03). A missing or null nextCursor means "no next page".
 */
export async function unwrapPage<T>(
  call: Promise<FetchResult<{ items?: DeepPartial<T>[]; nextCursor?: string | null }>>,
): Promise<CursorPage<T>> {
  const page = await unwrap(call);
  return { items: (page.items ?? []) as T[], nextCursor: page.nextCursor ?? null };
}

type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
