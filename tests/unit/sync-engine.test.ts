import { assert, beforeEach, describe, expect, it } from "vitest"
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate"
import { clearAllData, flushStorage, storageRevision } from "@/lib/storage"
import { importConfig, type Config } from "@/application/config-transfer"
import { snapshot } from "../helpers/config-projection"
import { createBackup, readBackup } from "@/application/backup"
import { rehydrateData } from "@/application/hydrate"
import { encodeBackup } from "@/lib/backup-codec"
import { contentHash } from "@/lib/sync/model"
import {
  prepareSync,
  executeSync,
  deleteSnapshot,
  readSyncHistory,
  renameSnapshot,
  resetRemoteIndex,
  syncPlanSnapshots,
  type SyncSession,
  type SyncStore,
} from "@/application/sync/engine"
import { SyncConflictError, type SyncBackend } from "@/lib/sync/backend"
import {
  INDEX_FILE,
  parseRemoteIndex,
  REMOTE_INDEX_VERSION,
  type SyncIndex,
  type SyncSnapshot,
} from "@/lib/sync/history"
import futureConfig from "../fixtures/migrations/v6-future-config.json"

const initial = JSON.parse(JSON.stringify(snapshot())) as Config
initial.grid.items = []
initial.grid.layouts = {}
initial.garden.initialized = true
initial.garden.pointsUpdatedAt = 0

// The in-memory backend uses opaque revision tokens.
const files = new Map<string, { blob: Blob; etag: string }>()
let revision = 0
const backend: SyncBackend = {
  id: "fake",
  capabilities: {
    conditionalWrites: true,
    listing: true,
    maxFileBytes: 64 * 1024 * 1024,
  },
  get: async (path) => {
    const file = files.get(path)
    return file
      ? { blob: file.blob, etag: file.etag, lastModified: null }
      : null
  },
  put: async (path, blob, condition) => {
    const existing = files.get(path)
    if (condition?.ifNoneMatch && existing)
      throw new SyncConflictError("stale validator")
    if (condition?.ifMatch && condition.ifMatch !== existing?.etag)
      throw new SyncConflictError("stale validator")
    const etag = `W/opaque-revision:${++revision}`
    files.set(path, { blob, etag })
    return etag
  },
  delete: async (path) => {
    files.delete(path)
  },
  list: async (prefix) =>
    [...files.keys()].filter((name) => name.startsWith(prefix)),
}

type TestSession = SyncSession
let session: TestSession
let raw: string
const store: SyncStore<TestSession> = {
  read: async () => ({ session, raw }),
  write: async (next, expectedRaw) => {
    if (raw !== expectedRaw) throw new Error("stale session")
    session = next
    raw = JSON.stringify(next)
  },
}

async function seed(text: string) {
  const config = structuredClone(initial)
  config.home.text = text
  await importConfig(config, await storageRevision())
  await rehydrateData()
  await flushStorage()
}

async function makeSnapshot(manual = false) {
  const blob = await createBackup()
  const backup = await readBackup(blob)
  const hash = await contentHash(backup.config, backup.image)
  const id = crypto.randomUUID()
  const file = `oh-my-tab-snapshot-${id}.zip`
  await backend.put(file, blob, { ifNoneMatch: true })
  const snapshotEntry: SyncSnapshot = {
    id,
    file,
    deviceId: "other-device",
    ...(manual ? { manual: true } : {}),
    uploadedAt: Date.now(),
    name: `snapshot-${id.slice(0, 8)}`,
    hash,
    change: null,
  }
  return snapshotEntry
}

async function writeIndex(snapshots: SyncSnapshot[], snapshotLimit = 5) {
  const index: SyncIndex = {
    version: REMOTE_INDEX_VERSION,
    snapshotLimit,
    snapshots,
    garbage: [],
  }
  const existing = files.get("oh-my-tab-sync.json")
  await backend.put(
    "oh-my-tab-sync.json",
    new Blob([JSON.stringify(index)], { type: "application/json" }),
    existing ? { ifMatch: existing.etag } : { ifNoneMatch: true }
  )
}

async function readIndex() {
  return parseRemoteIndex(await files.get("oh-my-tab-sync.json")!.blob.text())
}

beforeEach(async () => {
  files.clear()
  revision = 0
  await flushStorage().catch(() => {})
  await clearAllData()
  await seed("INITIAL")
  session = {
    deviceId: "test-device",
    snapshotLimit: 5,
    connectedAt: Date.now(),
  }
  raw = JSON.stringify(session)
})

describe("readSyncHistory", () => {
  it("marks a corrupt snapshot instead of failing the history", async () => {
    const broken = await makeSnapshot(true)
    files.set(broken.file, { blob: new Blob(["garbage"]), etag: '"x1"' })
    const good = await makeSnapshot(true)
    await writeIndex([broken, good])
    const history = await readSyncHistory({ backend, store })
    expect(history.indexCorrupt).toBe(false)
    expect(history.snapshots[0].state).toBe("corrupt")
    expect(history.snapshots[1].state).toBeUndefined()
  })

  it("marks a missing snapshot file as corrupt", async () => {
    const missing = await makeSnapshot(true)
    const good = await makeSnapshot(true)
    files.delete(missing.file)
    await writeIndex([missing, good])
    const history = await readSyncHistory({ backend, store })
    expect(history.snapshots[0].state).toBe("corrupt")
    expect(history.snapshots[1].state).toBeUndefined()
  })

  it("reports indexCorrupt when the index is unparseable", async () => {
    await backend.put(
      "oh-my-tab-sync.json",
      new Blob(["{ not an index"]),
      undefined
    )
    const history = await readSyncHistory({ backend, store })
    expect(history.indexCorrupt).toBe(true)
    expect(history.snapshots).toEqual([])
  })
})

describe("remoteState fallback", () => {
  it("falls back to the first readable snapshot", async () => {
    const broken = await makeSnapshot(true)
    files.delete(broken.file)
    const good = await makeSnapshot(true)
    await writeIndex([broken, good])
    const plan = await prepareSync({ backend, store })
    expect(plan.remote.id).toBe(good.id)
    expect(plan.remote.corrupt).toEqual([broken.id])
  })

  it("reports no remote when every snapshot is unreadable", async () => {
    const broken = await makeSnapshot()
    files.delete(broken.file)
    await writeIndex([broken])
    const plan = await prepareSync({ backend, store })
    expect(plan.remote.id).toBeUndefined()
    expect(plan.remote.corrupt).toEqual([broken.id])
  })
})

describe("executeSync over a corrupt index", () => {
  it("uploads and rebuilds the index", async () => {
    files.set("oh-my-tab-sync.json", {
      blob: new Blob(["{ corrupted index"]),
      etag: '"corrupt-etag"',
    })
    const plan = await prepareSync({ backend, store })
    expect(plan.remote.indexCorrupt).toBe(true)
    const result = await executeSync(plan, "upload", { forceSnapshot: true })
    expect(result.restored).toBe(false)
    const index = parseRemoteIndex(
      await files.get("oh-my-tab-sync.json")!.blob.text()
    )
    expect(index.snapshots).toHaveLength(1)
    expect(index.snapshots[0].deviceId).toBe("test-device")
  })
})

describe("backend contracts", () => {
  it("updates an index using the backend's opaque validator", async () => {
    const head = await makeSnapshot()
    await writeIndex([head])
    const validator = files.get(INDEX_FILE)?.etag
    await seed("CHANGED")

    const plan = await prepareSync({ backend, store })
    await executeSync(plan, "upload")
    expect(files.get(INDEX_FILE)?.etag).not.toBe(validator)
    expect((await readIndex()).snapshots).toHaveLength(2)
  })

  it("keeps a failed migration distinct from a corrupt index", async () => {
    const error = new SyntaxError("Invalid snapshot contents")
    const migrating: SyncBackend = {
      ...backend,
      migrateIndex: async () => {
        throw error
      },
    }

    await expect(prepareSync({ backend: migrating, store })).rejects.toBe(error)
    expect(files.size).toBe(0)
  })

  it("propagates a competing index commit and removes only its staged ZIP", async () => {
    const head = await makeSnapshot()
    await writeIndex([head])
    await seed("CHANGED")

    const before = new Map(files)
    const conflicting: SyncBackend = {
      ...backend,
      put: async (path, blob, condition) => {
        if (path === INDEX_FILE) throw new SyncConflictError("competing writer")
        return backend.put(path, blob, condition)
      },
    }
    const plan = await prepareSync({ backend: conflicting, store })
    await expect(executeSync(plan, "upload")).rejects.toBeInstanceOf(
      SyncConflictError
    )
    expect(files).toEqual(before)
    expect(session.baseline).toBeUndefined()
  })
})

describe("future-version remote indexes", () => {
  async function writeFutureIndex() {
    const head = await makeSnapshot()
    await backend.put(
      "oh-my-tab-sync.json",
      new Blob([
        JSON.stringify({
          version: 5,
          snapshotLimit: 5,
          snapshots: [head],
          garbage: [],
        }),
      ])
    )
  }

  it("rejects a future index during preparation and explicit reset", async () => {
    await writeFutureIndex()
    const before = new Map(files)

    await expect(prepareSync({ backend, store })).rejects.toMatchObject({
      code: "UNSUPPORTED_VERSION",
    })
    await expect(resetRemoteIndex({ backend, store })).rejects.toMatchObject({
      code: "UNSUPPORTED_VERSION",
    })
    expect(files).toEqual(before)
  })

  it("rechecks the index before executing a prepared upload", async () => {
    const plan = await prepareSync({ backend, store })
    expect(plan.direction).toBe("upload")
    await writeFutureIndex()
    const before = new Map(files)

    await expect(executeSync(plan, "upload")).rejects.toMatchObject({
      code: "UNSUPPORTED_VERSION",
    })
    expect(files).toEqual(before)
  })

  it("rejects a future index seen after rereading a corrupt index", async () => {
    await writeFutureIndex()
    const before = new Map(files)
    let firstRead = true
    const changing: SyncBackend = {
      ...backend,
      get: async (path, maxBytes) => {
        if (path === "oh-my-tab-sync.json" && firstRead) {
          firstRead = false
          return {
            blob: new Blob(["{ corrupted index"]),
            etag: '"corrupt"',
            lastModified: null,
          }
        }
        return backend.get(path, maxBytes)
      },
    }

    await expect(
      prepareSync({ backend: changing, store })
    ).rejects.toMatchObject({ code: "UNSUPPORTED_VERSION" })
    expect(files).toEqual(before)
  })
})

describe("resetRemoteIndex", () => {
  it("resets an unparseable index to empty", async () => {
    files.set("oh-my-tab-sync.json", {
      blob: new Blob(["{ broken"]),
      etag: '"x"',
    })
    const result = await resetRemoteIndex({ backend, store })
    expect(result.reset).toBe(true)
    const index = parseRemoteIndex(
      await files.get("oh-my-tab-sync.json")!.blob.text()
    )
    expect(index.snapshots).toEqual([])
    expect(index.garbage).toEqual([])
  })

  it("refuses to reset a healthy index with snapshots", async () => {
    const snapshotEntry = await makeSnapshot()
    await writeIndex([snapshotEntry])
    await expect(resetRemoteIndex({ backend, store })).rejects.toThrow()
    expect(files.get("oh-my-tab-sync.json")).toBeTruthy()
  })

  it("resets when no index exists", async () => {
    const result = await resetRemoteIndex({ backend, store })
    expect(result.reset).toBe(true)
    expect(files.get("oh-my-tab-sync.json")).toBeTruthy()
  })
})

describe("resilience regressions", () => {
  it("treats a backend read failure as a corrupt snapshot, not a history abort", async () => {
    const broken = await makeSnapshot(true)
    const good = await makeSnapshot(true)
    await writeIndex([broken, good])
    const failing: SyncBackend = {
      ...backend,
      get: async (path, maxBytes) => {
        if (path === broken.file) throw new Error("500 boom")
        return backend.get(path, maxBytes)
      },
    }
    const history = await readSyncHistory({ backend: failing, store })
    expect(history.snapshots[0].state).toBe("corrupt")
    expect(history.snapshots[1].state).toBeUndefined()
  })

  it("drops the damaged duplicate, keeps the healthy copy and never persists state", async () => {
    const good = await makeSnapshot()
    const missingManual = await makeSnapshot(true)
    files.delete(missingManual.file)
    // Same content hash as `good`, but its file was never uploaded: a
    // damage-aware dedup must keep `good`, not the dead index entry.
    const dupId = crypto.randomUUID()
    const deadDuplicate = {
      ...good,
      id: dupId,
      file: `oh-my-tab-snapshot-${dupId}.zip`,
    }
    await writeIndex([missingManual, deadDuplicate, good])
    // Local changes force a real upload, so dedup runs over the index.
    await seed("CHANGED")
    const plan = await prepareSync({ backend, store })
    expect(plan.remote.corrupt).toEqual([missingManual.id, deadDuplicate.id])
    await executeSync(plan, "upload", { forceSnapshot: true })
    const indexText = await files.get("oh-my-tab-sync.json")!.blob.text()
    const index = parseRemoteIndex(indexText)
    expect(index.snapshots.some((s) => s.id === deadDuplicate.id)).toBe(false)
    expect(index.snapshots.some((s) => s.id === good.id)).toBe(true)
    expect(index.snapshots).toContainEqual(missingManual)
    // `state` is a read-time annotation; persisting it would flag a repaired
    // file as corrupt forever.
    expect(indexText).not.toContain('"state"')
  })

  it("refuses to reset the index when the connection changed mid-read", async () => {
    await expect(
      resetRemoteIndex({ backend, store, expectedRaw: "different-raw" })
    ).rejects.toThrow()
  })
})

describe("sync with damaged duplicates", () => {
  async function leadingDuplicate() {
    const deadDuplicate = await makeSnapshot()
    const good = await makeSnapshot()
    files.delete(deadDuplicate.file)
    return { deadDuplicate, good }
  }

  it.each(["rename", "delete"] as const)(
    "preserves the readable duplicate and its ZIP during history %s",
    async (edit) => {
      const { deadDuplicate, good } = await leadingDuplicate()
      await seed("OTHER")
      const other = await makeSnapshot()
      await writeIndex([good, { ...deadDuplicate, protected: true }, other])
      const history = await readSyncHistory({ backend, store })
      expect(history.snapshots).toEqual([good, other])

      const result =
        edit === "rename"
          ? await renameSnapshot(history, other.id, "Keep")
          : await deleteSnapshot(history, other.id)

      expect(result.cleanupComplete).toBe(true)
      expect((await readIndex()).snapshots).toEqual(
        edit === "rename"
          ? [good, { ...other, name: "Keep", protected: true }]
          : [good]
      )
      expect(files.has(good.file)).toBe(true)
      expect(files.has(other.file)).toBe(edit === "rename")
    }
  )

  it.each(["rename", "delete"] as const)(
    "aborts history %s before writing if a protected duplicate cannot be read",
    async (edit) => {
      const good = await makeSnapshot()
      const protectedCopy = { ...(await makeSnapshot()), protected: true }
      await seed("OTHER")
      const other = await makeSnapshot()
      await writeIndex([good, protectedCopy, other])
      const failing: SyncBackend = {
        ...backend,
        get: async (path, maxBytes) => {
          if (path === protectedCopy.file) throw new Error("500 boom")
          return backend.get(path, maxBytes)
        },
      }
      const history = await readSyncHistory({ backend: failing, store })
      expect(history.snapshots).toEqual([good, other])
      const before = new Map(files)
      const beforeRevision = revision

      await expect(
        edit === "rename"
          ? renameSnapshot(history, other.id, "Keep")
          : deleteSnapshot(history, other.id)
      ).rejects.toThrow("500 boom")

      expect(files).toEqual(before)
      expect(revision).toBe(beforeRevision)
    }
  )

  it("offers the verified head for download when a later protected duplicate is missing", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    await writeIndex([good, { ...deadDuplicate, protected: true }])
    await seed("LOCAL EDIT")
    const plan = await prepareSync({ backend, store })
    const snapshots = syncPlanSnapshots(plan)
    expect(snapshots).toEqual([good])

    const result = await executeSync(plan, "download", {
      snapshotId: snapshots[0].id,
    })

    expect(result.restored).toBe(true)
    expect(result.session.baseline?.remoteId).toBe(good.id)
    expect((await readBackup(await createBackup())).config.home.text).toBe(
      "INITIAL"
    )
  })

  it.each(["equal", "upload"] as const)(
    "preserves the readable copy during %s settlement",
    async (direction) => {
      const { deadDuplicate, good } = await leadingDuplicate()
      await writeIndex([deadDuplicate, good])
      const plan = await prepareSync({ backend, store })
      expect(plan.direction).toBe("equal")
      expect(plan.localHash).toBe(good.hash)
      expect(plan.remote.corrupt).toEqual([deadDuplicate.id])

      const result = await executeSync(plan, direction)

      expect(result.duplicate).toBe(direction === "upload" ? true : undefined)
      expect((await readIndex()).snapshots).toEqual([good])
      expect(files.has(good.file)).toBe(true)
      const indexText = await files.get("oh-my-tab-sync.json")!.blob.text()
      expect(indexText).not.toContain('"state"')
    }
  )

  it("shows the readable copy in the plan and preserves it when promoting an older snapshot", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    await seed("OLDER")
    const older = await makeSnapshot()
    await writeIndex([deadDuplicate, good, older])
    await seed("LOCAL EDIT")
    const plan = await prepareSync({ backend, store })
    expect(syncPlanSnapshots(plan)).toEqual([good, older])

    const result = await executeSync(plan, "download", { snapshotId: older.id })

    expect(result.restored).toBe(true)
    expect((await readIndex()).snapshots).toEqual([older, good])
    expect(files.has(good.file)).toBe(true)
    const restored = await readBackup(await createBackup())
    expect(restored.config.home.text).toBe("OLDER")
  })

  it("verifies the protected duplicate if it would replace the readable head", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    await writeIndex([good, { ...deadDuplicate, protected: true }])
    const plan = await prepareSync({ backend, store })
    expect(plan.remote.id).toBe(good.id)
    expect(plan.remote.corrupt).toEqual([])

    const result = await executeSync(plan, "upload")

    expect(result.duplicate).toBe(true)
    expect((await readIndex()).snapshots).toEqual([good])
    expect(files.has(good.file)).toBe(true)
  })

  it("keeps the readable head during equal settlement when a later protected copy is missing", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    await writeIndex([good, { ...deadDuplicate, protected: true }])
    const plan = await prepareSync({ backend, store })
    assert(plan.direction === "equal")
    expect(plan.remote.corrupt).toEqual([])

    await executeSync(plan, plan.direction)

    expect((await readIndex()).snapshots).toEqual([good])
    expect(files.has(good.file)).toBe(true)
  })

  it("keeps the protected winner at the head during equal settlement", async () => {
    const good = await makeSnapshot()
    const protectedCopy = {
      ...(await makeSnapshot()),
      name: "Keep this version",
      protected: true,
    }
    await seed("OLDER")
    const older = await makeSnapshot()
    await writeIndex([good, older, protectedCopy])
    await seed("INITIAL")
    const plan = await prepareSync({ backend, store })
    assert(plan.direction === "equal")

    const result = await executeSync(plan, plan.direction)

    expect((await readIndex()).snapshots).toEqual([protectedCopy, older])
    expect(result.session.baseline?.remoteId).toBe(protectedCopy.id)
    expect(files.has(protectedCopy.file)).toBe(true)
    expect(files.has(good.file)).toBe(false)
  })

  it("does not promote a historical copy into the slot of a damaged entry", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    await seed("REMOTE HEAD")
    const head = await makeSnapshot()
    await writeIndex([deadDuplicate, head, good])
    const plan = await prepareSync({ backend, store })
    assert(plan.direction === "equal")

    await executeSync(plan, plan.direction)

    expect((await readIndex()).snapshots).toEqual([head, good])
  })

  it("preserves the readable head during a history edit when a protected winner follows it", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    const protectedCopy = { ...good, protected: true }
    await seed("REMOTE HEAD")
    const head = await makeSnapshot()
    await writeIndex([deadDuplicate, head, protectedCopy])
    const history = await readSyncHistory({ backend, store })
    expect(history.snapshots).toEqual([head, protectedCopy])

    await renameSnapshot(history, head.id, "Keep head")

    expect((await readIndex()).snapshots).toEqual([
      { ...head, name: "Keep head", protected: true },
      protectedCopy,
    ])
  })

  it("keeps the next readable snapshot at the head after deleting the head", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    const protectedCopy = { ...good, protected: true }
    await seed("NEXT HEAD")
    const nextHead = await makeSnapshot()
    await seed("REMOTE HEAD")
    const head = await makeSnapshot()
    await writeIndex([head, deadDuplicate, nextHead, protectedCopy])
    const history = await readSyncHistory({ backend, store })

    await deleteSnapshot(history, head.id)

    expect((await readIndex()).snapshots).toEqual([nextHead, protectedCopy])
    expect((await prepareSync({ backend, store })).remote.id).toBe(nextHead.id)
    expect(files.has(nextHead.file)).toBe(true)
    expect(files.has(protectedCopy.file)).toBe(true)
    expect(files.has(head.file)).toBe(false)
  })

  it("keeps the readable head when promoting an older snapshot past a missing protected copy", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    await seed("OLDER")
    const older = await makeSnapshot()
    await writeIndex([good, { ...deadDuplicate, protected: true }, older])
    const plan = await prepareSync({ backend, store })
    expect(plan.remote.corrupt).toEqual([])

    const result = await executeSync(plan, "download", { snapshotId: older.id })

    expect(result.restored).toBe(true)
    expect((await readIndex()).snapshots).toEqual([older, good])
    expect(files.has(good.file)).toBe(true)
  })

  it.each(["fresh", "duplicate"] as const)(
    "keeps a readable historical copy of a different hash during %s upload",
    async (upload) => {
      const { deadDuplicate, good } = await leadingDuplicate()
      await seed("REMOTE HEAD")
      const head = await makeSnapshot()
      await writeIndex([head, good, { ...deadDuplicate, protected: true }])
      if (upload === "fresh") await seed("LOCAL EDIT")
      const plan = await prepareSync({ backend, store })
      expect(plan.localHash).not.toBe(good.hash)
      expect(plan.remote.corrupt).toEqual([])

      const result = await executeSync(plan, "upload")

      const { snapshots } = await readIndex()
      if (upload === "fresh") {
        expect(result.duplicate).toBeUndefined()
        expect(snapshots[0].hash).toBe(plan.localHash)
        expect(files.has(snapshots[0].file)).toBe(true)
        expect(snapshots.slice(1)).toEqual([head, good])
      } else {
        expect(result.duplicate).toBe(true)
        expect(snapshots).toEqual([head, good])
      }
      expect(files.has(good.file)).toBe(true)
    }
  )

  it.each(["fresh", "duplicate"] as const)(
    "leaves the remote untouched during %s upload if a historical survivor cannot be read",
    async (upload) => {
      const good = await makeSnapshot()
      const protectedCopy = { ...(await makeSnapshot()), protected: true }
      await seed("REMOTE HEAD")
      const head = await makeSnapshot()
      await writeIndex([head, good, protectedCopy])
      if (upload === "fresh") await seed("LOCAL EDIT")
      const before = new Map(files)
      const beforeRevision = revision
      const failing: SyncBackend = {
        ...backend,
        get: async (path, maxBytes) => {
          if (path === protectedCopy.file) throw new Error("500 boom")
          return backend.get(path, maxBytes)
        },
      }
      const plan = await prepareSync({ backend: failing, store })

      await expect(executeSync(plan, "upload")).rejects.toThrow("500 boom")
      expect(files).toEqual(before)
      expect(revision).toBe(beforeRevision)
    }
  )

  it("reads the duplicate survivor and pending removals without scanning retained history", async () => {
    const { deadDuplicate, good } = await leadingDuplicate()
    const redundant = await makeSnapshot()
    await seed("SINGLE COPY")
    const single = await makeSnapshot()
    await seed("REMOTE HEAD")
    const head = await makeSnapshot()
    await writeIndex([
      head,
      good,
      redundant,
      { ...deadDuplicate, protected: true },
      single,
    ])
    const reads: string[] = []
    const tracking: SyncBackend = {
      ...backend,
      get: async (path, maxBytes) => {
        if (path.endsWith(".zip")) reads.push(path)
        return backend.get(path, maxBytes)
      },
    }
    const plan = await prepareSync({ backend: tracking, store })
    assert(plan.direction === "equal")
    reads.length = 0

    await executeSync(plan, plan.direction)

    expect(reads).toEqual([
      head.file,
      deadDuplicate.file,
      good.file,
      redundant.file,
    ])
    expect((await readIndex()).snapshots).toEqual([head, good, single])
    expect(files.has(good.file)).toBe(true)
    expect(files.has(redundant.file)).toBe(false)
  })
})

describe("upload coverage from historical snapshots", () => {
  async function remoteHead() {
    await seed("REMOTE EDIT")
    const head = await makeSnapshot()
    await seed("INITIAL")
    return head
  }

  it.each([
    { status: "corrupt", protected: false },
    { status: "missing", protected: false },
    { status: "legacy", protected: true },
    { status: "corrupt", protected: true },
  ])(
    "uploads a readable replacement for a $status snapshot (protected=$protected)",
    async ({ status, protected: isProtected }) => {
      const older = { ...(await makeSnapshot()), protected: isProtected }
      const head = await remoteHead()
      if (status === "missing") files.delete(older.file)
      else {
        const blob =
          status === "legacy"
            ? await encodeBackup({
                ...(await readBackup(files.get(older.file)!.blob)).config,
                version: 1,
              })
            : new Blob(["broken backup"])
        files.set(older.file, { blob, etag: '"replaced"' })
      }
      await writeIndex([head, older])
      const plan = await prepareSync({ backend, store })
      expect(plan.localHash).toBe(older.hash)
      expect(plan.remote.id).toBe(head.id)
      expect(plan.remote.corrupt).toEqual([])
      expect(plan.remote.legacy).toEqual([])

      const result = await executeSync(plan, "upload")

      expect(result.duplicate).toBeUndefined()
      const index = await readIndex()
      const uploaded = index.snapshots[0]
      expect(uploaded).toMatchObject({
        hash: older.hash,
        deviceId: session.deviceId,
      })
      expect(index.snapshots).toEqual([uploaded, head])
      expect(files.has(older.file)).toBe(false)
      const backup = await readBackup(files.get(uploaded.file)!.blob)
      expect(backup.config.home.text).toBe("INITIAL")
    }
  )

  it("settles using read marks when a second historical copy covers the upload", async () => {
    const missing = { ...(await makeSnapshot()), protected: true }
    const readable = await makeSnapshot()
    const head = await remoteHead()
    files.delete(missing.file)
    await writeIndex([head, missing, readable])
    const plan = await prepareSync({ backend, store })

    const result = await executeSync(plan, "upload")

    expect(result.duplicate).toBe(true)
    expect((await readIndex()).snapshots).toEqual([head, readable])
    expect(files.has(readable.file)).toBe(true)
  })

  it("throws a network error and leaves the index and files intact when verification fails", async () => {
    const older = await makeSnapshot()
    const head = await remoteHead()
    await writeIndex([head, older])
    const before = new Map(files)
    const failing: SyncBackend = {
      ...backend,
      get: async (path, maxBytes) => {
        if (path === older.file) throw new Error("500 boom")
        return backend.get(path, maxBytes)
      },
    }
    const plan = await prepareSync({ backend: failing, store })

    await expect(executeSync(plan, "upload")).rejects.toThrow("500 boom")
    expect(files).toEqual(before)
  })

  it("uploads when the matching snapshot would be evicted by settlement", async () => {
    const older = await makeSnapshot()
    const head = await remoteHead()
    await writeIndex([head, older], 1)
    const plan = await prepareSync({ backend, store })
    expect(plan.session.snapshotLimit).toBe(5)

    const result = await executeSync(plan, "upload")

    expect(result.duplicate).toBeUndefined()
    const index = await readIndex()
    expect(index.snapshotLimit).toBe(plan.session.snapshotLimit)
    const uploaded = index.snapshots[0]
    expect(uploaded.hash).toBe(older.hash)
    expect(uploaded.id).not.toBe(older.id)
    expect(files.has(uploaded.file)).toBe(true)
    expect(files.has(older.file)).toBe(false)
  })

  it.each([
    { direction: "equal", protected: false },
    { direction: "equal", protected: true },
    { direction: "upload", protected: false },
  ] as const)(
    "keeps the readable fallback at limit 1 during $direction (protected=$protected)",
    async ({ direction, protected: isProtected }) => {
      const readable = await makeSnapshot()
      const missing = { ...(await remoteHead()), protected: isProtected }
      files.delete(missing.file)
      await writeIndex([missing, readable], 1)
      const plan = await prepareSync({ backend, store })
      expect(plan.remote.id).toBe(readable.id)
      assert(plan.direction === "equal")

      const result = await executeSync(
        plan,
        direction === "equal" ? plan.direction : direction
      )

      expect(result.duplicate).toBe(direction === "upload" ? true : undefined)
      const index = await readIndex()
      expect(index.snapshotLimit).toBe(1)
      expect(index.snapshots).toEqual(
        isProtected ? [missing, readable] : [readable]
      )
      expect(files.has(readable.file)).toBe(true)
      if (direction === "equal")
        expect(result.session.baseline?.remoteId).toBe(readable.id)
    }
  )
})

describe("future-version remote snapshots", () => {
  async function makeFutureSnapshot(futureManifest = false) {
    const snapshot = await makeSnapshot()
    let blob = await encodeBackup(futureConfig)
    if (futureManifest) {
      const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()))
      const manifest = JSON.parse(strFromU8(entries["manifest.json"]))
      blob = new Blob([
        zipSync({
          "assets/future": strToU8("future data"),
          "manifest.json": strToU8(JSON.stringify({ ...manifest, version: 3 })),
        }),
      ])
    }
    await backend.put(snapshot.file, blob)
    return { ...snapshot, hash: await contentHash(futureConfig) }
  }

  it("reports a future head as unsupported and leaves it intact", async () => {
    const future = await makeFutureSnapshot()
    const readable = await makeSnapshot()
    await writeIndex([future, readable])
    const before = new Map(files)

    const history = await readSyncHistory({ backend, store })
    expect(history.snapshots[0]).toMatchObject({
      id: future.id,
      state: "unsupported-version",
    })
    await expect(prepareSync({ backend, store })).rejects.toMatchObject({
      code: "UNSUPPORTED_VERSION",
    })
    expect(files).toEqual(before)
  })

  it.each([
    ["equal", false],
    ["upload", false],
    ["equal", true],
    ["upload", true],
  ] as const)(
    "protects a future snapshot from retention during %s (future manifest: %s)",
    async (direction, futureManifest) => {
      const head = await makeSnapshot()
      const future = await makeFutureSnapshot(futureManifest)
      session.snapshotLimit = 1
      raw = JSON.stringify(session)
      await writeIndex([head, future], 1)
      const before = new Map(files)
      const plan = await prepareSync({ backend, store })
      expect(plan.direction).toBe("equal")
      expect(plan.remote.id).toBe(head.id)

      await expect(
        executeSync(plan, direction, { forceSnapshot: direction === "upload" })
      ).rejects.toMatchObject({ code: "UNSUPPORTED_VERSION" })
      expect(await readIndex()).toMatchObject({ snapshots: [head, future] })
      expect(files).toEqual(before)
    }
  )
})

describe("indeterminate remote reads", () => {
  it("aborts prepareSync when a listed snapshot cannot be fetched", async () => {
    const head = await makeSnapshot()
    await writeIndex([head])
    const failing: SyncBackend = {
      ...backend,
      get: async (path, maxBytes) => {
        if (path === head.file) throw new Error("500 boom")
        return backend.get(path, maxBytes)
      },
    }
    // A transient fetch failure must not masquerade as corruption: syncing
    // against an indeterminate remote could overwrite a valid backup.
    await expect(prepareSync({ backend: failing, store })).rejects.toThrow()
    expect(files.get(head.file)).toBeTruthy()
  })

  it("ignores a state annotation persisted in the index", async () => {
    const entry = await makeSnapshot()
    const index = {
      version: REMOTE_INDEX_VERSION,
      snapshotLimit: 5,
      snapshots: [{ ...entry, state: "corrupt" }],
      garbage: [],
    }
    await backend.put(
      "oh-my-tab-sync.json",
      new Blob([JSON.stringify(index)]),
      { ifNoneMatch: true }
    )
    const plan = await prepareSync({ backend, store })
    expect(plan.remote.corrupt).toEqual([])
    expect(plan.remote.id).toBe(entry.id)
  })
})
