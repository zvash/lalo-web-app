import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { localCspOrigins, securityHeaders } from './config/security-headers.ts';

/**
 * Local ports are fixed by the backend's local stack (comms-backend TRD 14.7, 14.8):
 * - Keycloak client `comms-web` accepts only http://127.0.0.1:3000/callback.
 * - Invitation links point to http://127.0.0.1:3000/invite#<token>.
 * - The backend API listens on 127.0.0.1:8080. The dev server proxies /v1 to it, so the
 *   browser sees one origin and no CORS is needed (TRD section 10.3).
 */
const BACKEND = process.env.COMMS_BACKEND_URL ?? 'http://127.0.0.1:8080';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 3000,
    strictPort: true,
    proxy: {
      '/v1': {
        target: BACKEND,
        ws: true,
        // Keep the browser's Origin header. The backend checks it on the WebSocket upgrade.
        changeOrigin: false,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    headers: securityHeaders(localCspOrigins),
  },
  build: {
    manifest: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              includeDependenciesRecursively: false,
              name: 'organization-forms',
              test: /features\/organizations\/ui\/.*Form/,
            },
          ],
        },
      },
    },
    target: 'baseline-widely-available',
    sourcemap: true,
    // No inline scripts or styles: the CSP has no 'unsafe-inline'.
    assetsInlineLimit: 0,
  },
});
