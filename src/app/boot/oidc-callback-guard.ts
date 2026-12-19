import { captureOidcCallback } from './capture-oidc-callback';
export const initialOidcCallback = captureOidcCallback({
  location: window.location,
  history: window.history,
});
