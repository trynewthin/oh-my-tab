import { i18n } from "@/i18n"
import { readBackupContents } from "@/application/backup"
import { encodeBackup } from "@/lib/backup-codec"
import { DataError } from "@/lib/data/errors"
import {
  SyncConflictError,
  syncLockKey,
  type SyncBackend,
} from "@/lib/sync/backend"
import {
  MAX_INDEX_BYTES,
  MAX_SNAPSHOTS,
  INDEX_FILE,
  parseRemoteIndex,
  REMOTE_INDEX_VERSION,
  RemoteIndexError,
  type SyncIndex,
} from "@/lib/sync/history"
import { contentHash, stableJson } from "@/lib/sync/model"
import { syncError, syncConflict } from "./errors"
import { readSession } from "./session"
import { readIndexedSnapshot } from "./snapshot"
import type { RemoteState, SyncSession, SyncContext } from "./types"

export async function readCurrentIndex(
  backend: SyncBackend,
  snapshotLimit: number
) {
  if (!backend.migrateIndex) return readIndex(backend)
  return backend.migrateIndex({
    snapshotLimit,
    convert: async (blob) => {
      const contents = await readBackupContents(blob)
      const sourceHash = await contentHash(
        contents.sourceConfig,
        contents.backup.image
      )
      const hash = await contentHash(
        contents.backup.config,
        contents.backup.image
      )
      return {
        blob:
          sourceHash === hash
            ? blob
            : await encodeBackup(contents.backup.config, contents.backup.image),
        sourceHash,
        hash,
      }
    },
    cleanup: (index) => cleanHistory(backend, index),
    putIndex: (index, etag, exists) => putIndex(backend, index, etag, exists),
  })
}

export async function remoteState(
  backend: SyncBackend,
  snapshotLimit: number
): Promise<RemoteState> {
  let indexFile
  let index: SyncIndex | null = null
  let indexCorrupt = false
  let retry = false
  try {
    indexFile = await readCurrentIndex(backend, snapshotLimit)
  } catch (error) {
    if (!(error instanceof RemoteIndexError)) throw error
    retry = true
  }
  if (indexFile) {
    try {
      index = parseRemoteIndex(await indexFile.blob.text())
    } catch (error) {
      if (error instanceof DataError) throw error
      indexCorrupt = true
      retry = error instanceof SyntaxError
    }
  }
  if (retry) {
    // Another device may have repaired the index since the read.
    indexFile = (await readIndex(backend).catch(() => null)) ?? indexFile
    if (indexFile) {
      try {
        index = parseRemoteIndex(await indexFile.blob.text())
      } catch (error) {
        if (error instanceof DataError) throw error
      }
    }
    indexCorrupt = !index
  }
  const indexState = {
    indexExists: !!indexFile,
    indexEtag: indexFile?.etag ?? null,
    indexCorrupt,
  }
  if (!index)
    return {
      ...indexState,
      index: null,
      backup: null,
      large: false,
      change: null,
      corrupt: [],
      legacy: [],
    }
  // Fall back from newest to oldest: the first fully readable snapshot is
  // current; failures are marked instead of failing the whole history.
  const corrupt: string[] = []
  const legacy: string[] = []
  for (const snapshot of index.snapshots) {
    const read = await readIndexedSnapshot(backend, snapshot)
    if (read.status === "ok")
      return {
        index,
        ...indexState,
        ...read,
        id: snapshot.id,
        deviceId: snapshot.deviceId,
        uploadedAt: snapshot.uploadedAt,
        large: snapshot.change?.large ?? true,
        change: snapshot.change,
        corrupt,
        legacy,
      }
    // An entry we could not fetch may still be a valid backup — possibly
    // newer than anything below it. Abort instead of deciding direction
    // against an indeterminate remote.
    if (read.status === "unreadable") throw read.error
    if (read.status === "newer") throw read.error
    if (read.status === "legacy") legacy.push(snapshot.id)
    else corrupt.push(snapshot.id)
  }
  return {
    index,
    ...indexState,
    backup: null,
    large: false,
    change: null,
    corrupt,
    legacy,
  }
}

function readIndex(backend: SyncBackend) {
  return backend.get(INDEX_FILE, MAX_INDEX_BYTES)
}

export function indexWriteCondition(
  backend: SyncBackend,
  etag: string | null,
  exists: boolean
): { ifMatch?: string; ifNoneMatch?: true } {
  if (!backend.capabilities.conditionalWrites) return {}
  if (!exists) return { ifNoneMatch: true }
  backend.validateWriteValidator?.(etag)
  if (!etag) throw new Error(i18n.t("settings.sync.missingValidator"))
  return { ifMatch: etag }
}

export async function putIndex(
  backend: SyncBackend,
  index: SyncIndex,
  etag: string | null,
  exists: boolean
) {
  const body = new Blob([JSON.stringify(index)], { type: "application/json" })
  if (index.snapshots.length > MAX_SNAPSHOTS || body.size > MAX_INDEX_BYTES)
    throw syncError("historyFull")
  await backend.put(
    INDEX_FILE,
    body,
    indexWriteCondition(backend, etag, exists)
  )
}

export async function cleanHistory(
  backend: SyncBackend,
  index: SyncIndex
): Promise<boolean> {
  if (!index.garbage.length) return true
  const failed: string[] = []
  for (const file of index.garbage) {
    try {
      await backend.delete(file)
    } catch {
      failed.push(file)
    }
  }
  // Clear garbage only if the index is unchanged; never overwrite another
  // upload.
  try {
    const current = await readIndex(backend)
    if (current) {
      const latest = parseRemoteIndex(await current.blob.text())
      if (stableJson(latest) === stableJson(index))
        await putIndex(
          backend,
          { ...latest, garbage: failed },
          current.etag,
          true
        )
    }
  } catch {
    return false
  }
  return failed.length === 0
}

// The index exists but is unreadable or written by an unrecognized format:
// replace it with an empty index so sync can resume. Existing snapshot files
// become orphaned and are collected through the garbage list.
export async function resetRemoteIndex<S extends SyncSession>(
  options: SyncContext<S>
) {
  const { backend } = options
  return navigator.locks.request(syncLockKey(backend.id), async () => {
    const current = await readSession(options)
    const latest = await readIndex(backend)
    // Refuse to wipe a healthy, non-empty index: that is real history, not
    // corruption.
    if (latest)
      try {
        const index = parseRemoteIndex(await latest.blob.text())
        if (index.snapshots.length || index.garbage.length) throw syncConflict()
        return { reset: false }
      } catch (error) {
        if (error instanceof DataError || error instanceof SyncConflictError)
          throw error
      }
    const empty: SyncIndex = {
      version: REMOTE_INDEX_VERSION,
      snapshotLimit: current.session.snapshotLimit,
      snapshots: [],
      garbage: [],
    }
    await putIndex(backend, empty, latest?.etag ?? null, !!latest)
    return { reset: true }
  })
}
