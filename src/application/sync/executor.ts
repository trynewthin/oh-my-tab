import { captureBackup, restoreBackup } from "@/application/backup"
import { workspaceRevision } from "@/application/workspace"
import { syncLockKey } from "@/lib/sync/backend"
import { REMOTE_INDEX_VERSION, type SyncSnapshot } from "@/lib/sync/history"
import {
  compareBackupContent,
  contentHash,
  defaultSnapshotName,
  syncDirection,
  type SyncDirection,
} from "@/lib/sync/model"
import { syncError, syncConflict } from "./errors"
import {
  cleanHistory,
  putIndex,
  remoteState,
  indexWriteCondition,
} from "./remote-index"
import {
  assertRemovableSnapshots,
  coveredHistory,
  markSnapshots,
  retainedIndex,
  settleHistory,
  uniqueSnapshots,
  verifyDuplicateSurvivors,
} from "./retention"
import { readSession } from "./session"
import { readIndexedSnapshot } from "./snapshot"
import type {
  MarkedSnapshot,
  SyncContext,
  SyncPlan,
  SyncSession,
} from "./types"

export async function prepareSync<S extends SyncSession>(
  options: SyncContext<S>
): Promise<SyncPlan<S>> {
  const { backend, store } = options
  const current = await readSession(options)
  const { session, raw } = current
  const {
    revision,
    blob: localBlob,
    backup: localBackup,
  } = await captureBackup()
  const localHash = await contentHash(localBackup.config, localBackup.image)
  const remote = await remoteState(backend, session.snapshotLimit)
  const direction = syncDirection({
    localHash,
    remoteHash: remote.hash,
    remoteId: remote.id,
    remoteDevice: remote.deviceId,
    deviceId: session.deviceId,
    baseline: session.baseline,
    large: remote.large,
  })
  const plan: SyncPlan<S> = {
    backend,
    session,
    store,
    raw,
    revision,
    localBlob,
    localHash,
    localBackup,
    remote,
    direction,
  }
  await assertCurrent(plan)
  return plan
}

async function assertCurrent<S extends SyncSession>(plan: SyncPlan<S>) {
  if ((await workspaceRevision()) !== plan.revision)
    throw syncError("dataChanged")
  const current = await plan.store.read()
  if (!current || current.raw !== plan.raw) throw syncError("connectionChanged")
}

export function syncPlanSnapshots<S extends SyncSession>(
  plan: SyncPlan<S>
): MarkedSnapshot[] {
  if (!plan.remote.index) return []
  return uniqueSnapshots(
    markSnapshots(plan.remote.index.snapshots, plan.remote),
    plan.remote.id
  )
}

export async function executeSync<S extends SyncSession>(
  plan: SyncPlan<S>,
  direction: Exclude<SyncDirection, "choose">,
  options: { forceSnapshot?: boolean; snapshotId?: string } = {}
) {
  return navigator.locks.request(syncLockKey(plan.backend.id), async () => {
    const { backend } = plan
    await assertCurrent(plan)
    const current = await remoteState(backend, plan.session.snapshotLimit)
    if (current.indexCorrupt && direction !== "upload")
      throw syncError("invalidHistory")
    if (
      !current.indexCorrupt &&
      (current.id !== plan.remote.id ||
        current.hash !== plan.remote.hash ||
        current.indexExists !== plan.remote.indexExists ||
        current.indexEtag !== plan.remote.indexEtag)
    )
      throw syncConflict()
    await assertCurrent(plan)
    const verified = new Set(current.id ? [current.id] : [])
    let remoteId = current.id!
    let localHash = plan.localHash
    let cleanupComplete = true
    if (
      direction === "upload" &&
      !options.forceSnapshot &&
      !current.indexCorrupt &&
      current.index
    ) {
      const retained = await coveredHistory(
        backend,
        current.index,
        current,
        localHash,
        verified
      )
      if (retained) {
        await assertRemovableSnapshots(
          backend,
          current.index,
          retained,
          current,
          verified
        )
        await assertCurrent(plan)
        return {
          session: plan.session,
          restored: false,
          cleanupComplete: await settleHistory(
            backend,
            current.index,
            retained,
            current.indexEtag
          ),
          duplicate: true,
        }
      }
    }
    if (direction === "upload") {
      const id = crypto.randomUUID()
      const file = `oh-my-tab-snapshot-${id}.zip`
      const change = current.backup
        ? compareBackupContent(
            {
              config: current.backup.config,
              image: current.backup.image
                ? await contentHash(null, current.backup.image)
                : null,
            },
            {
              config: plan.localBackup.config,
              image: plan.localBackup.image
                ? await contentHash(null, plan.localBackup.image)
                : null,
            }
          )
        : null
      const uploadedAt = Date.now()
      const snapshot: SyncSnapshot = {
        id,
        file,
        deviceId: plan.session.deviceId,
        ...(options.forceSnapshot ? { manual: true } : {}),
        uploadedAt,
        name: defaultSnapshotName(uploadedAt),
        hash: plan.localHash,
        change,
      }
      const all = [snapshot, ...(current.index?.snapshots ?? [])]
      verified.add(id)
      await verifyDuplicateSurvivors(backend, all, current, verified)
      const index = retainedIndex(
        current.index ?? {
          version: REMOTE_INDEX_VERSION,
          snapshotLimit: plan.session.snapshotLimit,
          snapshots: [],
          garbage: [],
        },
        markSnapshots(all, current),
        plan.session.snapshotLimit
      )
      await assertRemovableSnapshots(
        backend,
        current.index,
        index,
        current,
        verified
      )
      await assertCurrent(plan)
      indexWriteCondition(backend, current.indexEtag, current.indexExists)
      await backend.put(
        file,
        plan.localBlob,
        backend.capabilities.conditionalWrites
          ? { ifNoneMatch: true }
          : undefined
      )
      // The index is the commit point: a failed conditional PUT publishes
      // nothing and keeps committed snapshots. A corrupt index file still
      // exists remotely, so overwrite it conditionally by its ETag.
      try {
        await assertCurrent(plan)
        await putIndex(backend, index, current.indexEtag, current.indexExists)
      } catch (error) {
        // The PUT may have committed before failing; check the index before
        // deleting this attempt's snapshot.
        try {
          const observed = await remoteState(
            backend,
            plan.session.snapshotLimit
          )
          if (
            observed.index &&
            !observed.index.snapshots.some((item) => item.id === id)
          ) {
            await backend.delete(file)
          }
        } catch {
          /* Leave uncertain uploads intact. */
        }
        throw error
      }
      remoteId = id
      cleanupComplete = await cleanHistory(backend, index)
    } else if (direction === "download") {
      if (!current.backup) throw syncError("noRemoteBackup")
      const selected = options.snapshotId
        ? syncPlanSnapshots(plan).find(
            (snapshot) => snapshot.id === options.snapshotId
          )
        : undefined
      if (options.snapshotId && !selected) throw syncConflict()
      let backup = current.backup
      localHash = current.hash!
      if (selected && selected.id !== current.id) {
        const contents = await readIndexedSnapshot(backend, selected)
        if (contents.status === "newer") throw contents.error
        if (contents.status === "unreadable") throw contents.error
        if (contents.status !== "ok")
          throw syncError(
            contents.status === "legacy"
              ? "legacySnapshotError"
              : "invalidHistory"
          )
        backup = contents.backup
        localHash = contents.hash
        current.corrupt = current.corrupt.filter((id) => id !== selected.id)
        current.legacy = current.legacy.filter((id) => id !== selected.id)
        const snapshots = [
          { ...selected, state: undefined },
          ...current.index!.snapshots.filter(
            (snapshot) => snapshot.id !== selected.id
          ),
        ]
        verified.add(selected.id)
        await verifyDuplicateSurvivors(backend, snapshots, current, verified)
        const index = retainedIndex(
          current.index!,
          markSnapshots(snapshots, current)
        )
        await assertRemovableSnapshots(
          backend,
          current.index,
          index,
          current,
          verified
        )
        await assertCurrent(plan)
        await putIndex(backend, index, current.indexEtag, true)
        cleanupComplete = await cleanHistory(backend, index)
        remoteId = selected.id
      }
      await restoreBackup(backup, plan.revision)
      if (current.index && (!selected || selected.id === current.id))
        cleanupComplete = await cleanHistory(backend, current.index)
    } else if (current.index) {
      await verifyDuplicateSurvivors(
        backend,
        current.index.snapshots,
        current,
        verified
      )
      const retained = retainedIndex(
        current.index,
        markSnapshots(current.index.snapshots, current)
      )
      await assertRemovableSnapshots(
        backend,
        current.index,
        retained,
        current,
        verified
      )
      await assertCurrent(plan)
      cleanupComplete = await settleHistory(
        backend,
        current.index,
        retained,
        current.indexEtag
      )
      // The baseline mirrors what the next remoteState will pick as remote
      // head: the first snapshot that was verified readable — settled head
      // when it is readable, the fallback otherwise.
      remoteId =
        retained.snapshots.find(
          (snapshot) =>
            !current.corrupt.includes(snapshot.id) &&
            !current.legacy.includes(snapshot.id)
        )?.id ?? remoteId
    }
    const session = {
      ...plan.session,
      baseline: { localHash, remoteId },
      lastSyncAt: Date.now(),
      connectedAt: Date.now(),
    }
    await plan.store.write(session, plan.raw)
    return { session, restored: direction === "download", cleanupComplete }
  })
}
