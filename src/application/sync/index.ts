import {
  executeSync,
  prepareSync as prepare,
  readSyncHistory as readHistory,
  resetRemoteIndex,
} from "./engine"
import { activeSyncContext } from "./provider"

export {
  saveSyncProvider,
  checkSyncConnection,
  readSyncSettings,
  subscribeSyncSettings,
} from "./provider"
export {
  applySnapshot,
  deleteSnapshot,
  executeSync,
  renameSnapshot,
  syncPlanSnapshots,
  type MarkedSnapshot,
  type SyncHistory,
  type SyncPlan,
} from "./engine"

export async function prepareSync(expectedIdentity?: string) {
  return prepare(await activeSyncContext(expectedIdentity))
}

export async function createSnapshot(expectedIdentity?: string) {
  return executeSync(await prepareSync(expectedIdentity), "upload", {
    forceSnapshot: true,
  })
}

export async function readSyncHistory() {
  return readHistory(await activeSyncContext())
}

export async function resetSyncIndex() {
  return resetRemoteIndex(await activeSyncContext())
}
