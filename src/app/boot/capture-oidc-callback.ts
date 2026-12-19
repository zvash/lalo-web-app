// capture-oidc-callback.ts — imports only the constant module, not the config index (which pulls React)
import { OIDC_CALLBACK_PATH } from '@/shared/config/oidc-paths';

export type OidcCallbackCapture =
  { readonly kind: 'none' } | { readonly kind: 'captured'; readonly url: string };

export interface CallbackEnvironment {
  readonly location: Pick<Location, 'origin' | 'pathname' | 'search' | 'hash'>;
  readonly history: Pick<History, 'replaceState' | 'state'>;
}

export function captureOidcCallback({
  location,
  history,
}: CallbackEnvironment): OidcCallbackCapture {
  if (location.pathname !== OIDC_CALLBACK_PATH) return { kind: 'none' };
  if (location.search === '' && location.hash === '') return { kind: 'none' };
  // Keep the full URL in memory only; oidc-client-ts reads code and state from it.
  const url = `${location.origin}${location.pathname}${location.search}${location.hash}`;
  // Remove code and state from the address bar and from history at once.
  history.replaceState(history.state, '', OIDC_CALLBACK_PATH);
  return { kind: 'captured', url };
}
