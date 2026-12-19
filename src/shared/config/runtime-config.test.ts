import { describe, expect, it } from 'vitest';
import localConfig from '../../../public/config.json';
import { parseRuntimeConfig, realtimeEndpoint, RuntimeConfigError } from './runtime-config';

describe('runtime configuration (FE-ADR-008)', () => {
  it('accepts the committed local configuration', () => {
    const config = parseRuntimeConfig(localConfig);
    expect(config.oidc.clientId).toBe('lalo-web');
    expect(config.features.devPreview).toBe(true);
  });

  it('rejects insecure URLs and the dev preview in production', () => {
    const production = { ...localConfig, environment: 'production' };
    expect(() => parseRuntimeConfig(production)).toThrow(RuntimeConfigError);
    try {
      parseRuntimeConfig(production);
    } catch (error) {
      expect((error as RuntimeConfigError).issues).toEqual(
        expect.arrayContaining([
          expect.stringContaining('oidc.authority'),
          expect.stringContaining('features.devPreview'),
        ]),
      );
    }
  });

  it('derives the WebSocket URL from the page origin', () => {
    const config = parseRuntimeConfig(localConfig);
    expect(realtimeEndpoint(config, new URL('https://app.lalo.example/o/1')).href).toBe(
      'wss://app.lalo.example/v1/realtime',
    );
    expect(realtimeEndpoint(config, new URL('http://127.0.0.1:3000/')).href).toBe(
      'ws://127.0.0.1:3000/v1/realtime',
    );
  });
});
it.each([
  { redirectPath: '/other' },
  { postLogoutRedirectPath: '/other' },
  { scope: 'openid offline_access email' },
])('ID-03: rejects invalid OIDC settings %o', (change) => {
  expect(() =>
    parseRuntimeConfig({ ...localConfig, oidc: { ...localConfig.oidc, ...change } }),
  ).toThrow(RuntimeConfigError);
});

it('TRD 10.2: testHooks defaults to false', () => {
  expect(parseRuntimeConfig(localConfig).features.testHooks).toBe(false);
  expect(parseRuntimeConfig({ ...localConfig, features: undefined }).features.testHooks).toBe(
    false,
  );
});
it.each(['staging', 'production'])('TRD 10.2: rejects testHooks in %s', (environment) => {
  try {
    parseRuntimeConfig({ ...localConfig, environment, features: { testHooks: true } });
  } catch (error) {
    if (!(error instanceof RuntimeConfigError)) throw error;
    expect(error.issues).toContain('features.testHooks: Turn off.');
    return;
  }
  throw new Error('Expected rejected configuration');
});
