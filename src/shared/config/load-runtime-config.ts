import { parseRuntimeConfig, RuntimeConfigError, type RuntimeConfig } from './runtime-config';

/** Fetch `/config.json` once at boot. Never cache it: each deploy can change it. */
export async function loadRuntimeConfig(url = '/config.json'): Promise<RuntimeConfig> {
  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store', credentials: 'omit' });
  } catch (cause) {
    throw new RuntimeConfigError('Could not load the app configuration.', [String(cause)]);
  }
  if (!response.ok) {
    throw new RuntimeConfigError('Could not load the app configuration.', [
      `HTTP ${String(response.status)}`,
    ]);
  }
  return parseRuntimeConfig(await response.json());
}
