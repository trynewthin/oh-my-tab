import { CONFIG_VERSION } from "@/lib/data-version"
import {
  migrateRemoteHistory,
  RemoteIndexError,
} from "@/lib/migrations/webdav-history"
import {
  parseRemoteIndex,
  REMOTE_INDEX_VERSION,
  type RemoteIndex,
  type WebdavSnapshot,
} from "@/lib/webdav-history"
export { parseRemoteIndex, type WebdavSnapshot } from "@/lib/webdav-history"
import { ConfigMigrationError } from "@/lib/migrations/pipeline"
import { DataError } from "@/lib/data/errors"
import { encodeBackup } from "@/lib/backup-codec"
import { i18n } from "@/i18n"
import {
  captureBackup,
  readBackupContents,
  restoreBackup,
  type Backup,
} from "@/application/backup"
import { workspaceRevision } from "@/application/workspace"
import type { SyncBackend } from "@/lib/sync/backend"
import {
  compareBackupContent,
  contentHash,
  syncDirection,
  stableJson,
  defaultWebdavSnapshotName,
  validWebdavSnapshotName,
  webdavSnapshotName,
  type ChangeSummary,
  type SyncBaseline,
  type SyncDirection,
} from "@/lib/webdav-sync"

const INDEX_FILE = "oh-my-tab-sync.json"
const MAX_INDEX_BYTES = 4 * 1024 * 1024
const MAX_SNAPSHOTS = 10000

// The backend-agnostic session persisted by the provider layer. Provider
// secrets (url, credentials) live on the concrete saved type, not here.
export type SyncSession = {
  deviceId: string
  snapshotLimit: number
  connectedAt: number
  baseline?: SyncBaseline
  lastSyncAt?: number
}

export type SyncStore<S extends SyncSession> = {
  read(): Promise<{ session: S; raw: string } | null>
  write(session: S, expectedRaw: string): Promise<void>
}

type RemoteState = {
  index: RemoteIndex | null
  indexEtag: string | null
  indexCorrupt: boolean
  backup: Backup | null
  hash?: string
  id?: string
  deviceId?: string
  uploadedAt?: number | null
  modifiedAt?: number | null
  large: boolean
  change: ChangeSummary | null
  corrupt: string[]
  legacy: string[]
}

export type SyncPlan<S extends SyncSession = SyncSession> = {
  backend: SyncBackend
  session: S
  store: SyncStore<S>
  raw: string
  revision: string | undefined
  localBlob: Blob
  localHash: string
  localBackup: Backup
  remote: RemoteState
  direction: SyncDirection
}

type SnapshotRead =
  | { status: "ok"; backup: Backup; hash: string }
  | { status: "legacy" }
  | { status: "newer"; error: ConfigMigrationError | DataError }
  | { status: "corrupt" }
  | { status: "unreadable" }

async function readIndexedSnapshot(
  backend: SyncBackend,
  snapshot: WebdavSnapshot
): Promise<SnapshotRead> {
  // Distinguish verified-corrupt (missing file, bad contents) from
  // unreadable (the fetch itself failed): only the former may lose its
  // slot; the latter leaves this snapshot's state undetermined.
  let file
  try {
    file = await backend.get(snapshot.file)
  } catch {
    return { status: "unreadable" }
  }
  if (!file) return { status: "corrupt" }
  let contents
  try {
    contents = await readBackupContents(file.blob)
  } catch (error) {
    if (
      (error instanceof ConfigMigrationError || error instanceof DataError) &&
      error.code === "UNSUPPORTED_VERSION"
    )
      return { status: "newer", error }
    return { status: "corrupt" }
  }
  // 未来版本已在配置迁移入口被拒绝。这里只识别仍可读取的旧版。
  const sourceVersion = (contents.sourceConfig as { version: number }).version
  if (sourceVersion < CONFIG_VERSION) return { status: "legacy" }
  const sourceHash = await contentHash(
    contents.sourceConfig,
    contents.backup.image
  )
  if (sourceHash !== snapshot.hash) return { status: "corrupt" }
  return {
    status: "ok",
    backup: contents.backup,
    hash: await contentHash(contents.backup.config, contents.backup.image),
  }
}

const WEAK_ETAG_DELAY = 1100
const WEAK_ETAG_ATTEMPTS = 3

// Some DAV servers (Apache httpd among them) answer with a weak "W/" ETag
// for a file modified within the last second. Weak validators cannot be used
// for conditional writes, so re-read once the freshness window has passed.
async function freshIndex(backend: SyncBackend) {
  for (let attempt = 0; ; attempt++) {
    const file = await backend.get(INDEX_FILE, MAX_INDEX_BYTES)
    if (
      !file ||
      !file.etag?.startsWith("W/") ||
      attempt === WEAK_ETAG_ATTEMPTS - 1
    )
      return file
    await new Promise((resolve) => setTimeout(resolve, WEAK_ETAG_DELAY))
  }
}

async function readCurrentIndex(backend: SyncBackend, snapshotLimit: number) {
  return migrateRemoteHistory({
    snapshotLimit,
    fetch: (file, maxBytes) => backend.get(file, maxBytes),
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
    putSnapshot: async (file, body) => {
      await backend.put(file, body, { ifNoneMatch: true })
    },
    cleanup: (index) => cleanHistory(backend, index),
    putIndex: (index, etag, exists) => putIndex(backend, index, etag, exists),
    removeSource: (file, etag) => backend.delete(file, { ifMatch: etag! }),
  })
}

async function remoteState(
  backend: SyncBackend,
  snapshotLimit: number
): Promise<RemoteState> {
  let indexFile
  try {
    indexFile = await readCurrentIndex(backend, snapshotLimit)
    if (indexFile?.etag?.startsWith("W/"))
      indexFile = (await freshIndex(backend)) ?? indexFile
  } catch (error) {
    if (error instanceof RemoteIndexError) {
      // Another device may have repaired the index between reads: if the
      // latest file parses, fall through to the normal path with it.
      const latest = await freshIndex(backend).catch(() => null)
      if (latest)
        try {
          parseRemoteIndex(await latest.blob.text())
          indexFile = latest
        } catch (error) {
          if (error instanceof DataError) throw error
          indexFile = undefined
        }
      if (!indexFile)
        return {
          index: null,
          indexEtag: latest?.etag ?? null,
          indexCorrupt: true,
          backup: null,
          large: false,
          change: null,
          corrupt: [],
          legacy: [],
        }
    } else throw error
  }
  if (!indexFile)
    return {
      index: null,
      indexEtag: null,
      indexCorrupt: false,
      backup: null,
      large: false,
      change: null,
      corrupt: [],
      legacy: [],
    }
  let index: RemoteIndex
  try {
    index = parseRemoteIndex(await indexFile.blob.text())
  } catch (error) {
    if (error instanceof DataError) throw error
    return {
      index: null,
      indexEtag: indexFile.etag,
      indexCorrupt: true,
      backup: null,
      large: false,
      change: null,
      corrupt: [],
      legacy: [],
    }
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
        indexEtag: indexFile.etag,
        indexCorrupt: false,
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
    if (read.status === "unreadable")
      throw new Error(i18n.t("settings.webdav.networkFailed"))
    if (read.status === "newer") throw read.error
    if (read.status === "legacy") legacy.push(snapshot.id)
    else corrupt.push(snapshot.id)
  }
  return {
    index,
    indexEtag: indexFile.etag,
    indexCorrupt: false,
    backup: null,
    large: false,
    change: null,
    corrupt,
    legacy,
  }
}

export async function prepareSync<S extends SyncSession>(options: {
  backend: SyncBackend
  store: SyncStore<S>
}): Promise<SyncPlan<S>> {
  const { backend, store } = options
  const current = await store.read()
  if (!current || typeof current.raw !== "string")
    throw new Error(i18n.t("settings.webdav.notConnected"))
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
    throw new Error(i18n.t("settings.webdav.dataChanged"))
  const current = await plan.store.read()
  if (!current || current.raw !== plan.raw)
    throw new Error(i18n.t("settings.webdav.connectionChanged"))
}

function condition(
  backend: SyncBackend,
  etag: string | null,
  exists: boolean
): { ifMatch?: string; ifNoneMatch?: true } {
  if (!backend.capabilities.conditionalWrites) return {}
  if (exists && (!etag || etag.startsWith("W/")))
    throw new Error(i18n.t("settings.webdav.weakEtagServer"))
  return exists ? { ifMatch: etag! } : { ifNoneMatch: true }
}

async function putIndex(
  backend: SyncBackend,
  index: RemoteIndex,
  etag: string | null,
  exists: boolean
) {
  const body = new Blob([JSON.stringify(index)], { type: "application/json" })
  if (index.snapshots.length > MAX_SNAPSHOTS || body.size > MAX_INDEX_BYTES)
    throw new Error(i18n.t("settings.webdav.historyFull"))
  await backend.put(INDEX_FILE, body, condition(backend, etag, exists))
}

async function cleanHistory(
  backend: SyncBackend,
  index: RemoteIndex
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
    const current = await freshIndex(backend)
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

const damaged = (snapshot: MarkedSnapshot) =>
  snapshot.state === "corrupt" || snapshot.state === "legacy"

function snapshotPriority(snapshot: MarkedSnapshot, verifiedId?: string) {
  if (snapshot.id === verifiedId) return 4
  return (damaged(snapshot) ? 0 : 2) + (snapshot.protected ? 1 : 0)
}

type SnapshotDamage = Pick<RemoteState, "corrupt" | "legacy"> & {
  unsupported?: string[]
}

function markSnapshots(
  snapshots: WebdavSnapshot[],
  current: SnapshotDamage
): MarkedSnapshot[] {
  const corrupt = new Set(current.corrupt)
  const legacy = new Set(current.legacy)
  const unsupported = new Set(current.unsupported)
  return snapshots.map((snapshot) => {
    if (corrupt.has(snapshot.id)) return { ...snapshot, state: "corrupt" }
    if (legacy.has(snapshot.id)) return { ...snapshot, state: "legacy" }
    if (unsupported.has(snapshot.id))
      return { ...snapshot, state: "unsupported-version" }
    return snapshot
  })
}

export function uniqueSnapshots(
  snapshots: MarkedSnapshot[],
  verifiedId?: string
) {
  const hashes = new Map<
    string,
    { first: MarkedSnapshot; winner: MarkedSnapshot }
  >()
  for (const snapshot of snapshots) {
    if (snapshot.manual || snapshot.state === "unsupported-version") continue
    const group = hashes.get(snapshot.hash)
    if (!group) hashes.set(snapshot.hash, { first: snapshot, winner: snapshot })
    else if (
      snapshotPriority(snapshot, verifiedId) >
      snapshotPriority(group.winner, verifiedId)
    ) {
      group.winner = snapshot
      // 保留内容最早的有效位置，损坏条目不提前历史版本。
      if (damaged(group.first) && !damaged(snapshot)) group.first = snapshot
    }
  }
  return snapshots.flatMap((snapshot) => {
    if (snapshot.manual || snapshot.state === "unsupported-version")
      return [snapshot]
    const group = hashes.get(snapshot.hash)!
    return group.first === snapshot ? [group.winner] : []
  })
}

async function verifySnapshot(
  backend: SyncBackend,
  snapshot: WebdavSnapshot,
  current: SnapshotDamage,
  verified: Set<string>,
  allowUnreadable = false
) {
  if (verified.has(snapshot.id)) return true
  if (
    current.corrupt.includes(snapshot.id) ||
    current.legacy.includes(snapshot.id) ||
    current.unsupported?.includes(snapshot.id)
  )
    return false
  const read = await readIndexedSnapshot(backend, snapshot)
  switch (read.status) {
    case "ok":
      verified.add(snapshot.id)
      return true
    case "corrupt":
      current.corrupt.push(snapshot.id)
      return false
    case "legacy":
      current.legacy.push(snapshot.id)
      return false
    case "newer":
      if (!allowUnreadable) throw read.error
      current.unsupported ??= []
      current.unsupported.push(snapshot.id)
      return false
    case "unreadable":
      if (!allowUnreadable)
        throw new Error(i18n.t("settings.webdav.networkFailed"))
      current.corrupt.push(snapshot.id)
      return false
  }
}

async function verifyDuplicateSurvivors(
  backend: SyncBackend,
  snapshots: WebdavSnapshot[],
  current: SnapshotDamage,
  verified: Set<string>,
  allowUnreadable = false
) {
  const groups = new Map<string, MarkedSnapshot[]>()
  for (const snapshot of markSnapshots(snapshots, current)) {
    if (snapshot.manual || snapshot.state === "unsupported-version") continue
    const group = groups.get(snapshot.hash)
    if (group) group.push(snapshot)
    else groups.set(snapshot.hash, [snapshot])
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const candidates = [...group].sort(
      (a, b) => snapshotPriority(b) - snapshotPriority(a)
    )
    for (const candidate of candidates) {
      if (damaged(candidate)) break
      if (
        !(await verifySnapshot(
          backend,
          candidate,
          current,
          verified,
          allowUnreadable
        ))
      )
        continue

      // 只从更早的可读副本继承位置。
      for (const earlier of group) {
        if (
          earlier === candidate ||
          (await verifySnapshot(
            backend,
            earlier,
            current,
            verified,
            allowUnreadable
          ))
        )
          break
      }
      break
    }
  }
}

function retainedIndex(
  index: RemoteIndex,
  snapshots: MarkedSnapshot[],
  snapshotLimit = index.snapshotLimit
): RemoteIndex {
  const unique = uniqueSnapshots(snapshots)
  let healthySlots = snapshotLimit
  // 保持索引顺序，损坏快照只占用健康快照用剩的名额。
  let damagedSlots =
    snapshotLimit -
    unique.filter((snapshot) => !snapshot.protected && !damaged(snapshot))
      .length
  const retained = unique.filter(
    (snapshot) =>
      snapshot.protected ||
      (damaged(snapshot) ? damagedSlots-- > 0 : healthySlots-- > 0)
  )
  const files = new Set(retained.map((snapshot) => snapshot.file))
  return {
    ...index,
    version: REMOTE_INDEX_VERSION,
    snapshotLimit,
    // `state` is a read-time annotation, not history: never persist it, or a
    // repaired file would stay flagged corrupt forever.
    snapshots: retained.map((snapshot) => {
      const { state, ...rest } = snapshot
      void state
      return rest
    }),
    garbage: [
      ...new Set([
        ...index.garbage,
        ...snapshots
          .filter((snapshot) => !files.has(snapshot.file))
          .map((snapshot) => snapshot.file),
      ]),
    ],
  }
}

// 去重和保留上限也可能淘汰尚未读取的历史条目。提交索引前确认这些文件可安全移除。
async function assertRemovableSnapshots(
  backend: SyncBackend,
  previous: RemoteIndex | null,
  next: RemoteIndex,
  current: SnapshotDamage = { corrupt: [], legacy: [], unsupported: [] },
  verified = new Set<string>()
) {
  if (!previous) return
  const retained = new Set(next.snapshots.map((snapshot) => snapshot.file))
  for (const snapshot of previous.snapshots) {
    if (!retained.has(snapshot.file))
      await verifySnapshot(backend, snapshot, current, verified)
  }
}

async function settleHistory(
  backend: SyncBackend,
  index: RemoteIndex,
  retained: RemoteIndex,
  etag: string | null
) {
  if (stableJson(retained) !== stableJson(index))
    await putIndex(backend, retained, etag, true)
  return cleanHistory(backend, retained)
}

async function coveredHistory(
  backend: SyncBackend,
  index: RemoteIndex,
  current: RemoteState,
  localHash: string,
  verified: Set<string>
): Promise<RemoteIndex | null> {
  if (
    current.hash !== localHash &&
    !index.snapshots.some((snapshot) => snapshot.hash === localHash)
  )
    return null

  await verifyDuplicateSurvivors(backend, index.snapshots, current, verified)
  const snapshots = markSnapshots(index.snapshots, current)
  const matchesLocal = (snapshot: WebdavSnapshot) =>
    snapshot.hash === localHash ||
    (snapshot.id === current.id && current.hash === localHash)
  const hasCoverage = (index: RemoteIndex) =>
    index.snapshots.some(
      (snapshot) => matchesLocal(snapshot) && verified.has(snapshot.id)
    )
  const retained = retainedIndex(index, snapshots)
  if (hasCoverage(retained)) return retained

  for (const snapshot of uniqueSnapshots(snapshots)) {
    if (matchesLocal(snapshot) && !damaged(snapshot))
      await verifySnapshot(backend, snapshot, current, verified)
  }

  const rechecked = retainedIndex(
    index,
    markSnapshots(index.snapshots, current)
  )
  return hasCoverage(rechecked) ? rechecked : null
}

export type SnapshotStatus = "ok" | "legacy" | "corrupt" | "unsupported-version"
export type MarkedSnapshot = WebdavSnapshot & { state?: SnapshotStatus }

export type SyncHistory<S extends SyncSession = SyncSession> = {
  backend: SyncBackend
  session: S
  store: SyncStore<S>
  raw: string
  index: RemoteIndex | null
  indexCorrupt: boolean
  etag: string | null
  snapshots: MarkedSnapshot[]
}

type HistoryOptions<S extends SyncSession> = Pick<
  SyncHistory<S>,
  "backend" | "store"
>

export async function readSyncHistory<S extends SyncSession>(
  options: HistoryOptions<S>
): Promise<SyncHistory<S>> {
  return (await readHistory(options)).history
}

async function readHistory<S extends SyncSession>(
  options: HistoryOptions<S>,
  mode: "view" | "edit" = "view"
): Promise<{ history: SyncHistory<S>; markedSnapshots: MarkedSnapshot[] }> {
  const { backend, store } = options
  const current = await store.read()
  if (!current || typeof current.raw !== "string")
    throw new Error(i18n.t("settings.webdav.notConnected"))
  const { session, raw } = current
  let file
  try {
    file = await readCurrentIndex(backend, session.snapshotLimit)
    if (file?.etag?.startsWith("W/")) file = (await freshIndex(backend)) ?? file
  } catch (error) {
    if (!(error instanceof RemoteIndexError)) throw error
    const history: SyncHistory<S> = {
      backend,
      session,
      store,
      raw,
      index: null,
      indexCorrupt: true,
      etag: null,
      snapshots: [],
    }
    return { history, markedSnapshots: [] }
  }
  let index: RemoteIndex | null = null
  let indexCorrupt = false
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
  if (!persisted || persisted.raw !== raw)
    throw new Error(i18n.t("settings.webdav.connectionChanged"))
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
  const result = await readHistory(history, mode)
  const { history: current } = result
  if (current.raw !== history.raw)
    throw new Error(i18n.t("settings.webdav.connectionChanged"))
  if (
    current.etag !== history.etag ||
    stableJson(current.snapshots) !== stableJson(history.snapshots)
  )
    throw new Error(i18n.t("settings.webdav.conflict"))
  return result
}

export async function renameSnapshot<S extends SyncSession>(
  history: SyncHistory<S>,
  snapshotId: string,
  value: string
) {
  const name = value.trim()
  if (!validWebdavSnapshotName(name))
    throw new Error(i18n.t("settings.webdav.invalidSnapshotName"))
  return navigator.locks.request("omt-webdav", async () => {
    const { history: current, markedSnapshots } = await currentHistory(
      history,
      "edit"
    )
    const target = current.snapshots.find(
      (snapshot) => snapshot.id === snapshotId
    )
    if (!target) throw new Error(i18n.t("settings.webdav.conflict"))
    if (name === webdavSnapshotName(target))
      return { history: current, changed: false, cleanupComplete: true }
    if (!current.index) throw new Error(i18n.t("settings.webdav.conflict"))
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
  return navigator.locks.request("omt-webdav", async () => {
    const { history: current } = await currentHistory(history)
    const target = current.snapshots.find(
      (snapshot) => snapshot.id === snapshotId
    )
    if (!target) throw new Error(i18n.t("settings.webdav.conflict"))
    if (target.state === "corrupt")
      throw new Error(i18n.t("settings.webdav.invalidHistory"))
    const revision = await workspaceRevision()
    if (!current.index) throw new Error(i18n.t("settings.webdav.conflict"))
    const contents = await readIndexedSnapshot(current.backend, target)
    if (contents.status === "newer") throw contents.error
    if (contents.status !== "ok")
      throw new Error(i18n.t("settings.webdav.invalidHistory"))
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
  return navigator.locks.request("omt-webdav", async () => {
    const { history: current, markedSnapshots } = await currentHistory(
      history,
      "edit"
    )
    const target = current.snapshots.find(
      (snapshot) => snapshot.id === snapshotId
    )
    if (!target) throw new Error(i18n.t("settings.webdav.conflict"))
    let cleanupComplete = true
    if (current.index) {
      const matchesTarget = (snapshot: WebdavSnapshot) =>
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

// The index exists but is unreadable or written by an unrecognized format:
// replace it with an empty index so sync can resume. Existing snapshot files
// become orphaned and are collected through the garbage list.
export async function resetRemoteIndex<S extends SyncSession>(options: {
  backend: SyncBackend
  store: SyncStore<S>
  // The raw settings the backend was built from; a different live value
  // means the connection changed between reads.
  expectedRaw?: string
}) {
  const { backend, store, expectedRaw } = options
  const current = await store.read()
  if (!current || typeof current.raw !== "string")
    throw new Error(i18n.t("settings.webdav.notConnected"))
  if (expectedRaw !== undefined && current.raw !== expectedRaw)
    throw new Error(i18n.t("settings.webdav.connectionChanged"))
  return navigator.locks.request("omt-webdav", async () => {
    const latest = await freshIndex(backend)
    // Refuse to wipe a healthy, non-empty index: that is real history, not
    // corruption.
    if (latest)
      try {
        const index = parseRemoteIndex(await latest.blob.text())
        if (index.snapshots.length || index.garbage.length)
          throw new Error(i18n.t("settings.webdav.conflict"))
        return { reset: false }
      } catch (error) {
        if (
          error instanceof DataError ||
          (error instanceof Error &&
            error.message === i18n.t("settings.webdav.conflict"))
        )
          throw error
      }
    const empty: RemoteIndex = {
      version: REMOTE_INDEX_VERSION,
      snapshotLimit: current.session.snapshotLimit,
      snapshots: [],
      garbage: [],
    }
    await putIndex(backend, empty, latest?.etag ?? null, !!latest)
    return { reset: true }
  })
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
  return navigator.locks.request("omt-webdav", async () => {
    const { backend } = plan
    await assertCurrent(plan)
    const current = await remoteState(backend, plan.session.snapshotLimit)
    if (current.indexCorrupt && direction !== "upload")
      throw new Error(i18n.t("settings.webdav.invalidHistory"))
    if (
      !current.indexCorrupt &&
      (current.id !== plan.remote.id ||
        current.hash !== plan.remote.hash ||
        current.indexEtag !== plan.remote.indexEtag)
    )
      throw new Error(i18n.t("settings.webdav.conflict"))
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
      const snapshot: WebdavSnapshot = {
        id,
        file,
        deviceId: plan.session.deviceId,
        ...(options.forceSnapshot ? { manual: true } : {}),
        uploadedAt,
        name: defaultWebdavSnapshotName(uploadedAt),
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
      await backend.put(file, plan.localBlob, { ifNoneMatch: true })
      // The index is the commit point: a failed conditional PUT publishes
      // nothing and keeps committed snapshots. A corrupt index file still
      // exists remotely, so overwrite it conditionally by its ETag.
      try {
        await assertCurrent(plan)
        await putIndex(
          backend,
          index,
          current.indexEtag,
          !!current.index || current.indexEtag !== null
        )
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
      if (!current.backup)
        throw new Error(i18n.t("settings.webdav.noRemoteBackup"))
      const selected = options.snapshotId
        ? syncPlanSnapshots(plan).find(
            (snapshot) => snapshot.id === options.snapshotId
          )
        : undefined
      if (options.snapshotId && !selected)
        throw new Error(i18n.t("settings.webdav.conflict"))
      let backup = current.backup
      localHash = current.hash!
      if (selected && selected.id !== current.id) {
        const contents = await readIndexedSnapshot(backend, selected)
        if (contents.status === "newer") throw contents.error
        if (contents.status === "unreadable")
          throw new Error(i18n.t("settings.webdav.networkFailed"))
        if (contents.status !== "ok")
          throw new Error(
            contents.status === "legacy"
              ? i18n.t("settings.webdav.legacySnapshotError")
              : i18n.t("settings.webdav.invalidHistory")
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
