import { use, createContext, type ReactNode } from 'react';
import type { ApiClient } from './client';
const ApiClientContext = createContext<ApiClient | null>(null);

export function ApiClientProvider({
  client,
  children,
}: {
  client: ApiClient;
  children: ReactNode;
}) {
  return <ApiClientContext value={client}>{children}</ApiClientContext>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useApiClient(): ApiClient {
  const client = use(ApiClientContext);
  if (client === null) throw new Error('useApiClient() needs <ApiClientProvider>.');
  return client;
}
