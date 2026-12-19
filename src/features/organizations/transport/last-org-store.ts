import { localStore, StorageKeys } from '@/shared/lib/storage';
import { parseLastOrg, serializeLastOrg, type LastOrg } from '../model/last-org';

export function readLastOrg(): LastOrg | null {
  return parseLastOrg(localStore.get(StorageKeys.lastOrg));
}
export function rememberLastOrg(last: LastOrg): void {
  localStore.set(StorageKeys.lastOrg, serializeLastOrg(last));
}
/** After access loss (TRD 7.9). Another remembered organization stays. */
export function forgetLastOrg(orgId: string): void {
  if (readLastOrg()?.orgId === orgId) localStore.remove(StorageKeys.lastOrg);
}
