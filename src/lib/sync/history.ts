import { i18n } from "@/i18n"
import { DataError } from "@/lib/data/errors"
import {
  validSnapshotLimit,
  validSnapshotName,
  type ChangeSummary,
} from "@/lib/sync/model"
export const REMOTE_INDEX_VERSION = 4
export const SUPPORTED_LEGACY_REMOTE_INDEX_VERSIONS: readonly number[] = [
  1, 2, 3,
]

export const INDEX_FILE = "oh-my-tab-sync.json"
export const MAX_INDEX_BYTES = 4 * 1024 * 1024
export const MAX_SNAPSHOTS = 10000
const snapshotFile = /^oh-my-tab-snapshot-[a-f0-9-]{36}\.zip$/
export class RemoteIndexError extends Error {
  constructor() {
    super(i18n.t("settings.webdav.invalidHistory"))
    this.name = "RemoteIndexError"
  }
}

function invalidIndex(): never {
  throw new RemoteIndexError()
}
export type SyncSnapshot = {
  id: string
  file: string
  deviceId: string
  manual?: boolean
  name?: string
  protected?: boolean
  uploadedAt: number | null
  modifiedAt?: number | null
  hash: string
  change: ChangeSummary | null
}
export type SyncIndex = {
  version: typeof REMOTE_INDEX_VERSION
  snapshotLimit: number
  snapshots: SyncSnapshot[]
  garbage: string[]
}

export function assertSupportedRemoteIndexVersion(version: unknown) {
  if (typeof version === "number" && version > REMOTE_INDEX_VERSION)
    throw new DataError(
      "UNSUPPORTED_VERSION",
      { version },
      i18n.t("core.storage.readOnly")
    )
}

export function parseRemoteIndex(text: string): SyncIndex {
  const value = JSON.parse(text)
  assertSupportedRemoteIndexVersion(value?.version)
  if (
    value?.version !== REMOTE_INDEX_VERSION ||
    !validSnapshotLimit(value.snapshotLimit) ||
    !Array.isArray(value.snapshots) ||
    value.snapshots.length > MAX_SNAPSHOTS ||
    !Array.isArray(value.garbage) ||
    value.garbage.length > MAX_SNAPSHOTS + 1000
  )
    invalidIndex()
  const ids = new Set<string>()
  const protectedHashes = new Set<string>()
  for (const item of value.snapshots) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !snapshotFile.test(item.file) ||
      item.file !== `oh-my-tab-snapshot-${item.id}.zip` ||
      ids.has(item.id) ||
      typeof item.deviceId !== "string" ||
      (item.manual !== undefined && typeof item.manual !== "boolean") ||
      (item.uploadedAt !== null &&
        (!Number.isFinite(item.uploadedAt) ||
          item.uploadedAt < 0 ||
          item.uploadedAt > 8.64e15)) ||
      (item.modifiedAt != null &&
        (!Number.isFinite(item.modifiedAt) ||
          item.modifiedAt < 0 ||
          item.modifiedAt > 8.64e15)) ||
      (item.name !== undefined && !validSnapshotName(item.name)) ||
      (item.protected !== undefined && typeof item.protected !== "boolean") ||
      !/^[a-f0-9]{64}$/.test(item.hash)
    )
      invalidIndex()
    ids.add(item.id)
    if (item.protected && !item.manual) {
      if (protectedHashes.has(item.hash)) invalidIndex()
      protectedHashes.add(item.hash)
    }
    if (
      item.change !== null &&
      (!item.change ||
        typeof item.change.large !== "boolean" ||
        !Number.isFinite(item.change.ratio) ||
        item.change.ratio < 0 ||
        item.change.ratio > 1 ||
        !Number.isInteger(item.change.changed) ||
        !Number.isInteger(item.change.removed) ||
        !Number.isInteger(item.change.total))
    )
      invalidIndex()
  }
  const active = new Set(value.snapshots.map((item: SyncSnapshot) => item.file))
  if (
    !value.garbage.every(
      (file: unknown) =>
        typeof file === "string" && snapshotFile.test(file) && !active.has(file)
    )
  )
    invalidIndex()
  return {
    ...value,
    // `state` is a read-time annotation added by the sync engine, not part
    // of the index schema: drop any copy an older write persisted, or a
    // repaired snapshot would stay flagged damaged.
    snapshots: value.snapshots.map(
      (item: SyncSnapshot & { state?: unknown }) => {
        const { state, ...snapshot } = item
        void state
        return snapshot
      }
    ),
  }
}
