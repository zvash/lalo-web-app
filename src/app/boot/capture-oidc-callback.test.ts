import { it, expect, vi } from 'vitest';
import { captureOidcCallback } from './capture-oidc-callback';
it.each(['/callback#code=a&state=b', '/callback?code=a&state=b'])(
  'NFR-11: captures and clears %s',
  (path) => {
    const location = new URL(path, 'https://app.test');
    const history = { replaceState: vi.fn(), state: {} };
    expect(captureOidcCallback({ location, history })).toEqual({
      kind: 'captured',
      url: location.href,
    });
    expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '/callback');
  },
);
it.each(['/invite#test', '/callback'])('NFR-11: leaves %s alone', (path) => {
  const history = { replaceState: vi.fn(), state: null };
  expect(captureOidcCallback({ location: new URL(path, 'https://app.test'), history })).toEqual({
    kind: 'none',
  });
  expect(history.replaceState).not.toHaveBeenCalled();
});
