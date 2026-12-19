import { use, createContext, type ReactNode } from 'react';
import type { LaloApiClient } from './client';
const ApiClientContext = createContext<LaloApiClient | null>(null);

export function ApiClientProvider({
  client,
  children,
}: {
  client: LaloApiClient;
  children: ReactNode;
}) {
  return <ApiClientContext value={client}>{children}</ApiClientContext>;
}

// eslint-disable-next-line react-refresh/only-export-components -- hook belongs with its provider
export function useApiClient(): LaloApiClient {
  const client = use(ApiClientContext);
  if (client === null) throw new Error('useApiClient() needs <ApiClientProvider>.');
  return client;
}
