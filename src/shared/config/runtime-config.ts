import { OIDC_CALLBACK_PATH, OIDC_SIGNED_OUT_PATH } from './oidc-paths';
import * as z from 'zod/mini';

/**
 * Runtime configuration (TRD section 10.2, FE-ADR-008).
 *
 * The same build runs in every environment. Each environment serves its own
 * `/config.json`. The app loads and checks it before anything else renders.
 * Secrets never go into this file: it is public.
 *
 * We use `zod/mini` (functional API, small bundle) for runtime checks at boundaries
 * (TRD 7.3). Its API: `z.string().check(z.minLength(1))` instead of `z.string().min(1)`.
 */
const environments = ['local', 'test', 'dev', 'staging', 'production'] as const;

const httpUrl = z.url({ protocol: /^https?$/ });
const wsUrl = z.url({ protocol: /^wss?$/ });
export const runtimeConfigSchema = z
  .object({
    productName: z
      .string()
      .check(z.minLength(1), z.maxLength(40), z.regex(/^[^\r\n\u2028\u2029]+$/)),
    environment: z.enum(environments),
    /** "/" means same origin as the app. Otherwise an absolute http(s) URL. */
    apiBaseUrl: z.union([z.literal('/'), httpUrl]),
    /** null means "derive from the page origin": ws(s)://<host>/v1/realtime. */
    realtimeUrl: z.nullable(wsUrl),

    oidc: z.object({
      authority: httpUrl,
      clientId: z.string().check(z.minLength(1)),
      redirectPath: z.literal(OIDC_CALLBACK_PATH),
      postLogoutRedirectPath: z.literal(OIDC_SIGNED_OUT_PATH),
      scope: z.string().check(
        z.minLength(1),
        z.refine((s) => !s.split(/\s+/).includes('offline_access')),
      ),
    }),
    features: z._default(
      z.object({
        /** The /dev/preview screen with sample data. Only for local and dev. */
        devPreview: z._default(z.boolean(), false),
        testHooks: z._default(z.boolean(), false),
      }),
      { devPreview: false, testHooks: false },
    ),
  })
  .check(
    z.superRefine((config, ctx) => {
      const isDeployed = config.environment === 'staging' || config.environment === 'production';
      if (!isDeployed) return;
      // Outside local development every URL must be secure (backend TRD 10.1, 12.6).
      const issue = (path: (string | number)[], message: string) => {
        ctx.addIssue({ code: 'custom', path, message, input: config });
      };
      if (!config.oidc.authority.startsWith('https://')) issue(['oidc', 'authority'], 'Use HTTPS.');
      if (config.apiBaseUrl !== '/' && !config.apiBaseUrl.startsWith('https://')) {
        issue(['apiBaseUrl'], 'Use HTTPS.');
      }
      if (config.realtimeUrl !== null && !config.realtimeUrl.startsWith('wss://')) {
        issue(['realtimeUrl'], 'Use WSS.');
      }
      if (config.features.testHooks) issue(['features', 'testHooks'], 'Turn off.');
      if (config.features.devPreview) issue(['features', 'devPreview'], 'Turn off.');
    }),
  );

export type RuntimeConfig = z.infer<typeof runtimeConfigSchema>;

export class RuntimeConfigError extends Error {
  readonly issues: readonly string[];

  constructor(message: string, issues: readonly string[] = []) {
    super(message);
    this.name = 'RuntimeConfigError';
    this.issues = issues;
  }
}

export function parseRuntimeConfig(raw: unknown): RuntimeConfig {
  const result = runtimeConfigSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new RuntimeConfigError('The app configuration is not valid.', issues);
  }
  return result.data;
}

/** The WebSocket URL for the real-time connection, without the ticket. */
export function realtimeEndpoint(config: RuntimeConfig, pageUrl: URL): URL {
  if (config.realtimeUrl !== null) return new URL(config.realtimeUrl);
  const url = new URL('/v1/realtime', pageUrl);
  url.protocol = pageUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  return url;
}
