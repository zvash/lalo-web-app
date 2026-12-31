import { localStore, StorageKeys } from '@/shared/lib/storage';
import {
  parseLastWorkspace,
  serializeLastWorkspace,
  type LastWorkspace,
} from '../model/last-workspace';

export function readLastWorkspace(): LastWorkspace | null {
  return parseLastWorkspace(localStore.get(StorageKeys.lastWorkspace));
}
export function rememberLastWorkspace(last: LastWorkspace): void {
  localStore.set(StorageKeys.lastWorkspace, serializeLastWorkspace(last));
}
/** After access loss (TRD 7.9). Another remembered organization stays. */
export function forgetLastWorkspace(workspaceId: string): void {
  if (readLastWorkspace()?.workspaceId === workspaceId)
    localStore.remove(StorageKeys.lastWorkspace);
}
