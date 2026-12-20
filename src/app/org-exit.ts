import { createContext, use } from 'react';
import type { createOrgExit } from './access-loss';
export type OrgExit = ReturnType<typeof createOrgExit>['exit'];
export const OrgExitContext = createContext<OrgExit | null>(null);
export function useOrgExit() {
  const exit = use(OrgExitContext);
  if (!exit) throw new Error('Missing organization exit provider');
  return exit;
}
