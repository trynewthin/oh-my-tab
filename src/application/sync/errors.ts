import { i18n } from "@/i18n"
import { SyncConflictError } from "@/lib/sync/backend"

// Keep the existing catalog keys for shared sync messages.
type SyncErrorKey =
  | "connectionChanged"
  | "dataChanged"
  | "historyFull"
  | "invalidSnapshotName"
  | "invalidHistory"
  | "legacySnapshotError"
  | "noRemoteBackup"

export function syncError(key: SyncErrorKey) {
  return new Error(i18n.t(`settings.webdav.${key}`))
}

export function syncConflict() {
  return new SyncConflictError(i18n.t("settings.webdav.conflict"))
}

export function notConnectedError() {
  return new Error(i18n.t("settings.sync.notConnected"))
}
