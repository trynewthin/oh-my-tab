import { restoreBackup } from "@/application/backup"
import { workspaceRevision } from "@/application/workspace"
import { DataError } from "@/lib/data/errors"
import { syncLockKey } from "@/lib/sync/backend"
import {
  parseRemoteIndex,
  RemoteIndexError,
  type SyncIndex,
  type SyncSnapshot,
} from "@/lib/sync/history"
import { stableJson, validSnapshotName, snapshotName } from "@/lib/sync/model"
import { syncError, syncConflict } from "./errors"
import { cleanHistory, putIndex, readCurrentIndex } from "./remote-index"
import {
  assertRemovableSnapshots,
  damaged,
  markSnapshots,
  retainedIndex,
  uniqueSnapshots,
  verifyDuplicateSurvivors,
  verifySnapshot,
  type SnapshotDamage,
} from "./retention"
import { readSession } from "./session"
import { readIndexedSnapshot } from "./snapshot"
import type {
  SyncContext,
  MarkedSnapshot,
  SyncHistory,
  SyncSession,
} from "./types"

export async function readSyncHistory<S extends SyncSession>(
  options: SyncContext<S>
): Promise<SyncHistory<S>> {
  return (await readHistory(options)).history
}

async function readHistory<S extends SyncSession>(
  options: SyncContext<S>,
  mode: "view" | "edit" = "view"
): Promise<{ history: SyncHistory<S>; markedSnapshots: MarkedSnapshot[] }> {
  const { backend, store } = options
  const current = await readSession(options)
  const { session, raw } = current
  let file
  let index: SyncIndex | null = null
  let indexCorrupt = false
  try {
    file = await readCurrentIndex(backend, session.snapshotLimit)
  } catch (error) {
    if (!(error instanceof RemoteIndexError)) throw error
    indexCorrupt = true
  }
  if (file)
    try {
      index = parseRemoteIndex(await file.blob.text())
    } catch (error) {
      if (error instanceof DataError) throw error
      indexCorrupt = true
    }
  const entries = index?.snapshots ?? []
  const damage: SnapshotDamage = { corrupt: [], legacy: [], unsupported: [] }
  const verified = new Set<string>()
  const allowUnreadable = mode === "view"
  // 先确认当前头部，避免将历史副本提前到头部之前的损坏位置。
  for (const snapshot of entries) {
    if (
      await verifySnapshot(backend, snapshot, damage, verified, allowUnreadable)
    )
      break
  }
  await verifyDuplicateSurvivors(
    backend,
    entries,
    damage,
    verified,
    allowUnreadable
  )
  for (const snapshot of uniqueSnapshots(markSnapshots(entries, damage))) {
    if (!damaged(snapshot))
      await verifySnapshot(backend, snapshot, damage, verified, allowUnreadable)
  }
  const markedSnapshots = markSnapshots(entries, damage)
  const persisted = await store.read()
  if (!persisted || persisted.raw !== raw) throw syncError("connectionChanged")
  return {
    history: {
      backend,
      session,
      store,
      raw,
      index,
      indexCorrupt,
      etag: file?.etag ?? null,
      snapshots: uniqueSnapshots(markedSnapshots),
    },
    markedSnapshots,
  }
}

async function currentHistory<S extends SyncSession>(
  history: SyncHistory<S>,
  mode: "view" | "edit" = "view"
) {
  const result = await readHistory(
    { ...history, expectedRaw: history.raw },
    mode
  )
  const { history: current } = result
  if (
    current.etag !== history.etag ||
    stableJson(current.snapshots) !== stableJson(history.snapshots)
  )
    throw syncConflict()
  return result
}

export async function renameSnapshot<S extends SyncSession>(
  history: SyncHistory<S>,
  snapshotId: string,
  value: string
) {
  const name = value.trim()
  if (!validSnapshotName(name)) throw syncError("invalidSnapshotName")
  return navigator.locks.request(syncLockKey(history.backend.id), async () => {
    const { history: current, markedSnapshots } = await currentHistory(
      history,
      "edit"
    )
    const target = current.snapshots.find(
      (snapshot) => snapshot.id === snapshotId
    )
    if (!target) throw syncConflict()
    if (name === snapshotName(target))
      return { history: current, changed: false, cleanupComplete: true }
    if (!current.index) throw syncConflict()
    const snapshots = markedSnapshots.map((snapshot) =>
      snapshot.id === snapshotId
        ? { ...snapshot, name, protected: true }
        : snapshot
    )
    const index = retainedIndex(current.index, snapshots)
    await assertRemovableSnapshots(current.backend, current.index, index)
    await putIndex(current.backend, index, current.etag, true)
    const cleanupComplete = await cleanHistory(current.backend, index)
    return {
      history: await readSyncHistory({
        backend: current.backend,
        store: current.store,
      }),
      changed: true,
      cleanupComplete,
    }
  })
}

export async function applySnapshot<S extends SyncSession>(
  history: SyncHistory<S>,
  snapshotId: string
) {
  return navigator.locks.request(syncLockKey(history.backend.id), async () => {
    const { history: current } = await currentHistory(history)
    const target = current.snapshots.find(
      (snapshot) => snapshot.id === snapshotId
    )
    if (!target) throw syncConflict()
    if (target.state === "corrupt") throw syncError("invalidHistory")
    const revision = await workspaceRevision()
    if (!current.index) throw syncConflict()
    const contents = await readIndexedSnapshot(current.backend, target)
    if (contents.status === "newer") throw contents.error
    if (contents.status !== "ok") throw syncError("invalidHistory")
    const backup = contents.backup
    await currentHistory(current)
    await restoreBackup(backup, revision)
    // Mirror remoteState: the baseline tracks the first readable snapshot,
    // not the index head, which may be a damaged entry.
    const latest = current.snapshots.find(
      (snapshot) => !snapshot.state || snapshot.state === "ok"
    )
    const session = {
      ...current.session,
      ...(latest
        ? { baseline: { localHash: latest.hash, remoteId: latest.id } }
        : {}),
      lastSyncAt: Date.now(),
      connectedAt: Date.now(),
    }
    await history.store.write(session, current.raw)
    return { session }
  })
}

export async function deleteSnapshot<S extends SyncSession>(
  history: SyncHistory<S>,
  snapshotId: string
) {
  return navigator.locks.request(syncLockKey(history.backend.id), async () => {
    const { history: current, markedSnapshots } = await currentHistory(
      history,
      "edit"
    )
    const target = current.snapshots.find(
      (snapshot) => snapshot.id === snapshotId
    )
    if (!target) throw syncConflict()
    let cleanupComplete = true
    if (current.index) {
      const matchesTarget = (snapshot: SyncSnapshot) =>
        snapshot.id === target.id ||
        (!target.manual && !snapshot.manual && snapshot.hash === target.hash)
      const removed = markedSnapshots.filter(matchesTarget)
      const remaining = markedSnapshots.filter(
        (snapshot) => !matchesTarget(snapshot)
      )
      const index = retainedIndex(
        {
          ...current.index,
          garbage: [
            ...current.index.garbage,
            ...removed.map((snapshot) => snapshot.file),
          ],
        },
        remaining
      )
      await assertRemovableSnapshots(current.backend, current.index, index)
      await putIndex(current.backend, index, current.etag, true)
      cleanupComplete = await cleanHistory(current.backend, index)
    }
    return {
      history: await readSyncHistory({
        backend: current.backend,
        store: current.store,
      }),
      cleanupComplete,
    }
  })
}
