import { i18n, type resources } from "@/i18n"
import { DataError, type DataErrorCode } from "@/lib/data/errors"

type StorageMessage =
  keyof (typeof resources)["zh-CN"]["translation"]["core"]["storage"]

const storageKeys: Partial<Record<DataErrorCode, StorageMessage>> = {
  CONFLICT: "staleWrite",
  LEGACY_CHANGED: "legacyChanged",
  MIGRATION_BLOCKED: "blocked",
  MISSING_ASSET: "missingAsset",
  STORAGE_PERMISSION: "permission",
  UNSUPPORTED_VERSION: "readOnly",
  WRITE_FAILED: "persistFailed",
}

export function storageErrorMessage(error: unknown) {
  if (!(error instanceof DataError)) return undefined
  if (error.message !== error.code) return error.message
  const details = error.details
  const key =
    error.code === "VALIDATION" &&
    details &&
    typeof details === "object" &&
    "reason" in details &&
    details.reason === "invalidImage"
      ? "invalidImage"
      : storageKeys[error.code]
  return key && i18n.t(`core.storage.${key}`)
}

export function localizeStorageError(error: unknown) {
  const message = storageErrorMessage(error)
  return message ? new Error(message, { cause: error }) : error
}
