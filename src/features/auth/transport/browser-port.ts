import type { BrowserPort } from '../model/ports';
export function createBrowserPort(): BrowserPort {
  return {
    currentPath: () => `${window.location.pathname}${window.location.search}`,
    navigate: (url) => {
      window.location.assign(url);
    },
    submitSignOut: (request) => {
      // A POST keeps the ID token out of the URL, the history and Keycloak's access log (Q3).
      // CSP form-action allows the identity provider (config/security-headers.ts).
      const form = document.createElement('form');
      form.method = 'post';
      form.action = request.action;
      for (const [name, value] of Object.entries(request.fields)) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        form.append(input);
      }
      document.body.append(form);
      form.submit();
    },
    onWake: (listener) => {
      const onVisible = (): void => {
        if (document.visibilityState === 'visible') listener();
      };
      document.addEventListener('visibilitychange', onVisible);
      window.addEventListener('online', listener);
      return () => {
        document.removeEventListener('visibilitychange', onVisible);
        window.removeEventListener('online', listener);
      };
    },
    isOnline: () => navigator.onLine,
  };
}
