import type { SyncBackend } from "@/lib/sync/backend"
import {
  REMOTE_INDEX_VERSION,
  type SyncIndex,
  type SyncSnapshot,
} from "@/lib/sync/history"
import { stableJson } from "@/lib/sync/model"
import { cleanHistory, putIndex } from "./remote-index"
import { readIndexedSnapshot } from "./snapshot"
import type { MarkedSnapshot, RemoteState } from "./types"

export const damaged = (snapshot: MarkedSnapshot) =>
  snapshot.state === "corrupt" || snapshot.state === "legacy"

function snapshotPriority(snapshot: MarkedSnapshot, verifiedId?: string) {
  if (snapshot.id === verifiedId) return 4
  return (damaged(snapshot) ? 0 : 2) + (snapshot.protected ? 1 : 0)
}

export type SnapshotDamage = Pick<RemoteState, "corrupt" | "legacy"> & {
  unsupported?: string[]
}

export function markSnapshots(
  snapshots: SyncSnapshot[],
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

export async function verifySnapshot(
  backend: SyncBackend,
  snapshot: SyncSnapshot,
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
      if (!allowUnreadable) throw read.error
      current.corrupt.push(snapshot.id)
      return false
  }
}

export async function verifyDuplicateSurvivors(
  backend: SyncBackend,
  snapshots: SyncSnapshot[],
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

export function retainedIndex(
  index: SyncIndex,
  snapshots: MarkedSnapshot[],
  snapshotLimit = index.snapshotLimit
): SyncIndex {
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
export async function assertRemovableSnapshots(
  backend: SyncBackend,
  previous: SyncIndex | null,
  next: SyncIndex,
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

export async function settleHistory(
  backend: SyncBackend,
  index: SyncIndex,
  retained: SyncIndex,
  etag: string | null
) {
  if (stableJson(retained) !== stableJson(index))
    await putIndex(backend, retained, etag, true)
  return cleanHistory(backend, retained)
}

export async function coveredHistory(
  backend: SyncBackend,
  index: SyncIndex,
  current: RemoteState,
  localHash: string,
  verified: Set<string>
): Promise<SyncIndex | null> {
  if (
    current.hash !== localHash &&
    !index.snapshots.some((snapshot) => snapshot.hash === localHash)
  )
    return null

  await verifyDuplicateSurvivors(backend, index.snapshots, current, verified)
  const snapshots = markSnapshots(index.snapshots, current)
  const matchesLocal = (snapshot: SyncSnapshot) =>
    snapshot.hash === localHash ||
    (snapshot.id === current.id && current.hash === localHash)
  const hasCoverage = (index: SyncIndex) =>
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
