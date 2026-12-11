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

export async function prepareSync() {
  return prepare(await activeSyncContext())
}

export async function createSnapshot() {
  return executeSync(await prepareSync(), "upload", { forceSnapshot: true })
}

export async function readSyncHistory() {
  return readHistory(await activeSyncContext())
}

export async function resetSyncIndex() {
  return resetRemoteIndex(await activeSyncContext())
}
