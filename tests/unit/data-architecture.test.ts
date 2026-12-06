import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { prepareData } from "@/application/hydrate"
import { i18n } from "@/i18n"
import {
  collectProtectedAssetIds,
  collectUnreferencedAssetIds,
} from "@/lib/data/asset-gc"
import {
  commandSections,
  resetSections,
  workspaceCommandMetadata,
  workspaceCommandSchema,
} from "@/lib/data/commands"
import { defaultConfig } from "@/lib/data/config"
import {
  DexieEntryRepository,
  EntryDatabase,
} from "@/lib/data/dexie-repository"
import { encodeEnvelope } from "@/lib/data/envelope"
import { DataError } from "@/lib/data/errors"
import {
  assertRequest,
  hashRequestPayload,
  RequestReceipts,
} from "@/lib/data/idempotency"
import { documentKeys, REVISION_KEY } from "@/lib/data/keys"
import {
  clearStorageData,
  initializeLegacyStorage,
} from "@/lib/data/legacy-cutover"
import { cacheDeletionPlan } from "@/lib/data/maintenance"
import type { Entries } from "@/lib/data/repository"
import { WorkspaceService } from "@/lib/data/workspace"
import { createWriteCoordinator } from "@/lib/data/write-coordinator"
import {
  clearAllData,
  flushStorage,
  repository as startupRepository,
} from "@/lib/storage"
import { useToastStore } from "@/stores/toast-store"

describe("transactional data invariants", () => {
  let database: EntryDatabase
  let repository: DexieEntryRepository
  beforeEach(() => {
    database = new EntryDatabase(`architecture-${crypto.randomUUID()}`)
    repository = new DexieEntryRepository(database)
  })
  afterEach(async () => {
    vi.restoreAllMocks()
    await database.delete()
  })

  it("replays a receipt after the revision changes and rejects a different payload", async () => {
    const receipts = new RequestReceipts(repository)
    const request = {
      requestId: "same-id",
      issuedAt: Date.now(),
      expectedRevision: undefined,
    }
    const payload = { ...request, theme: "dark" }
    const prepare = vi.fn(() => ({
      updates: { [documentKeys.theme]: encodeEnvelope({ theme: "dark" }) },
    }))
    const hash = await hashRequestPayload(payload)
    const committed = await receipts.commitRequest(request, hash, prepare, [
      documentKeys.theme,
    ])
    expect((await repository.read())[REVISION_KEY]).toBe(committed.revision)
    expect(await receipts.commitRequest(request, hash, prepare)).toEqual(
      committed
    )
    await expect(
      receipts.commitRequest(
        request,
        await hashRequestPayload({ ...payload, theme: "light" }),
        prepare
      )
    ).rejects.toMatchObject({
      code: "VALIDATION",
      details: { reason: "reusedRequestId" },
    })
    expect(prepare).toHaveBeenCalledOnce()
  })

  it("prunes expired receipts and throttles the next cleanup for an hour", async () => {
    const day = 24 * 60 * 60 * 1000
    const now = Date.now()
    const clock = vi.spyOn(Date, "now").mockReturnValue(now)
    const receipts = new RequestReceipts(repository)
    await repository.mutate(() => ({
      updates: {
        "receipt:expired": { issuedAt: now - day - 1 },
        "receipt:boundary": { issuedAt: now - day },
        "cache:unrelated": { issuedAt: now - day - 1 },
      },
      result: undefined,
    }))
    expect(() =>
      assertRequest({ requestId: "expired", issuedAt: now - day - 1 })
    ).toThrow(/VALIDATION/)
    await receipts.pruneRequests()
    expect(Object.keys(await repository.read()).sort()).toEqual([
      "cache:unrelated",
      "receipt:boundary",
    ])
    clock.mockReturnValue(now + 1)
    await receipts.pruneRequests()
    expect((await repository.read())["receipt:boundary"]).toBeDefined()
    clock.mockReturnValue(now + 3_600_000)
    await receipts.pruneRequests()
    expect(await repository.read()).toEqual({
      "cache:unrelated": { issuedAt: now - day - 1 },
    })
  })

  it.each(["archived", "rescued by reset", "unreferenced"] as const)(
    "shares active and archived background protection across cleanup and reset (%s)",
    async (scenario) => {
      const workspace = new WorkspaceService(repository)
      await workspace.initialize()
      const background = "asset:active"
      const archived = "asset:archived"
      const home = {
        ...defaultConfig().home,
        backgroundImage: background,
        ...(scenario === "rescued by reset" ? { extraField: true } : {}),
      }
      await repository.mutate(() => ({
        updates: {
          [documentKeys.home]: encodeEnvelope(home),
          "rescue:omt.home-settings": encodeEnvelope({
            backgroundImage: scenario === "archived" ? background : archived,
          }),
          "rescue:omt.theme-mode": "broken theme envelope",
          "rescue:older-home": JSON.stringify({
            state: { backgroundImage: archived },
          }),
          [background]: { createdAt: 1 },
          [archived]: { createdAt: 1 },
          "asset:orphan": { createdAt: 1 },
          "cache:icon": {},
        },
        result: undefined,
      }))
      const current = await repository.read()
      expect(collectProtectedAssetIds(current)).toEqual(
        new Set([background, archived])
      )
      expect(cacheDeletionPlan(current).remove).toEqual([
        "asset:orphan",
        "cache:icon",
      ])

      await workspace.execute({
        requestId: crypto.randomUUID(),
        issuedAt: Date.now(),
        expectedRevision: (await workspace.read()).revision,
        command: { type: "workspace.reset", categories: ["background"] },
      })
      expect((await workspace.read()).config.home.backgroundImage).toBeNull()
      const afterReset = await repository.read()
      expect(Object.hasOwn(afterReset, background)).toBe(
        scenario !== "unreferenced"
      )
      expect(cacheDeletionPlan(afterReset).remove).toEqual([
        "asset:orphan",
        "cache:icon",
      ])
    }
  )

  it("retains assets when a rescue reference cannot be inspected", () => {
    const entries = {
      [documentKeys.home]: encodeEnvelope({ backgroundImage: null }),
      "rescue:omt.home-settings": "broken envelope",
      "asset:old": { createdAt: 1 },
      "cache:icon": {},
    }
    expect(collectProtectedAssetIds(entries)).toBeUndefined()
    expect(cacheDeletionPlan(entries).remove).toEqual(["cache:icon"])
  })

  it.each([documentKeys.grid, "data:image/png;base64,AP8="])(
    "rejects non-asset background patches while safely resetting a persisted %s reference",
    async (backgroundImage) => {
      const workspace = new WorkspaceService(repository)
      await workspace.initialize()
      const execute = async (
        command: Parameters<typeof workspace.execute>[0]["command"]
      ) =>
        workspace.execute({
          requestId: crypto.randomUUID(),
          issuedAt: Date.now(),
          expectedRevision: (await workspace.read()).revision,
          command,
        })
      const gridBefore = (await repository.read())[documentKeys.grid]
      expect(gridBefore).toBeDefined()
      await expect(
        execute({ type: "settings.patch", patch: { backgroundImage } })
      ).rejects.toMatchObject({ code: "VALIDATION" })

      await repository.mutate(() => ({
        updates: {
          [documentKeys.home]: encodeEnvelope({
            ...defaultConfig().home,
            backgroundImage,
          }),
          "rescue:older-home": encodeEnvelope({ backgroundImage }),
        },
        result: undefined,
      }))
      const current = await repository.read()
      expect(collectProtectedAssetIds(current)).toEqual(new Set())
      expect(collectUnreferencedAssetIds(current, [backgroundImage])).toEqual(
        []
      )
      await execute({ type: "workspace.reset", categories: ["background"] })
      expect((await workspace.read()).config.home.backgroundImage).toBeNull()
      expect((await repository.read())[documentKeys.grid]).toEqual(gridBefore)
    }
  )

  describe("extension storage clear", () => {
    let source: Entries
    const remove = vi.fn(async (keys: string[]) => {
      for (const key of keys) delete source[key]
    })

    beforeEach(async () => {
      source = {
        [REVISION_KEY]: "legacy-revision",
        [documentKeys.home]: encodeEnvelope(defaultConfig().home),
      }
      remove.mockClear()
      vi.stubGlobal("location", { protocol: "chrome-extension:" })
      vi.stubGlobal("chrome", {
        storage: {
          local: {
            get: async (keys: string[] | null) =>
              keys
                ? Object.fromEntries(keys.map((key) => [key, source[key]]))
                : { ...source },
            remove,
          },
        },
      })
      await initializeLegacyStorage(repository)
    })

    afterEach(() => vi.unstubAllGlobals())

    it("preserves both stores on Dexie rollback and still detects external legacy edits", async () => {
      const before = { ...source }
      const failure = new Error("Dexie clear failed")
      vi.spyOn(database.appRecords, "clear").mockRejectedValueOnce(failure)
      const onReset = vi.fn()
      await expect(clearStorageData(repository, onReset)).rejects.toBe(failure)
      expect(remove).not.toHaveBeenCalled()
      expect(onReset).not.toHaveBeenCalled()
      expect(source).toEqual(before)
      expect(await repository.read()).toEqual(before)
      await expect(initializeLegacyStorage(repository)).resolves.toBeUndefined()

      source[documentKeys.home] = encodeEnvelope({
        ...defaultConfig().home,
        text: "EXTERNAL",
      })
      await expect(initializeLegacyStorage(repository)).rejects.toMatchObject({
        code: "LEGACY_CHANGED",
      })
      expect(await repository.read()).toEqual(before)
    })

    it.each([false, true])(
      "resumes a clear when legacy removal took effect (%s)",
      async (removed) => {
        const onReset = vi.fn()
        remove.mockImplementationOnce(async (keys) => {
          if (removed) for (const key of keys) delete source[key]
          throw new Error("interrupted chrome storage removal")
        })
        await expect(clearStorageData(repository, onReset)).rejects.toThrow(
          "interrupted"
        )
        expect(await repository.read()).toEqual({})
        expect(onReset).not.toHaveBeenCalled()
        await expect(
          initializeLegacyStorage(repository)
        ).resolves.toBeUndefined()
        expect(source).toEqual({})
        expect(await repository.read()).toEqual({})
        expect(await repository.readLegacyClearCheckpoint()).toBeUndefined()
      }
    )

    it("preserves externally edited legacy data while a clear is pending", async () => {
      remove.mockRejectedValueOnce(new Error("interrupted"))
      await expect(clearStorageData(repository, vi.fn())).rejects.toThrow(
        "interrupted"
      )
      source[documentKeys.home] = encodeEnvelope({
        ...defaultConfig().home,
        text: "EXTERNAL",
      })
      const changed = { ...source }
      await expect(initializeLegacyStorage(repository)).rejects.toMatchObject({
        code: "LEGACY_CHANGED",
      })
      expect(remove).toHaveBeenCalledOnce()
      expect(source).toEqual(changed)
      expect(await repository.read()).toEqual({})
    })
  })
})

it("covers every command and reset category in the command schema", () => {
  expect(["workspace.reset", ...Object.keys(commandSections)].sort()).toEqual(
    workspaceCommandSchema.options
      .map((option) => option.shape.type.value)
      .sort()
  )
  const categories =
    workspaceCommandSchema.options[0].shape.categories.element.options
  expect(
    Object.fromEntries(
      categories.map((category) => [category, resetSections([category])])
    )
  ).toEqual({
    preferences: ["home", "theme", "search"],
    background: ["home"],
    bookmarks: ["grid"],
    garden: ["garden"],
  })
  expect(
    workspaceCommandMetadata({ type: "workspace.reset", categories })
  ).toEqual({
    sections: ["home", "theme", "search", "grid", "garden"],
    clearsBackgroundAsset: true,
  })
  expect(
    workspaceCommandMetadata({
      type: "settings.patch",
      patch: { backgroundImage: "asset:requested" },
    })
  ).toEqual({ sections: ["home"], referencedAssetId: "asset:requested" })
})

describe("write coordination", () => {
  it("isolates throwing subscribers and error handlers from queued writes", async () => {
    const coordinator = createWriteCoordinator()
    const error = new Error("write failed")
    const operation = async () => {
      throw error
    }
    const throws = () => {
      throw new Error("listener failed")
    }
    coordinator.subscribeStorageErrors(throws)
    const onError = vi.fn()
    coordinator.subscribeStorageErrors(onError)

    const first = coordinator.enqueueWrite(operation)
    const second = coordinator.enqueueWrite(operation, throws)
    const third = coordinator.enqueueWrite(async () => "written")
    await expect(first).rejects.toBe(error)
    await expect(second).rejects.toBe(error)
    await expect(third).resolves.toBe("written")
    expect(onError).toHaveBeenCalledExactlyOnceWith({
      code: "WRITE_FAILED",
      error,
    })
    await expect(coordinator.drainWrites()).rejects.toBe(error)
    await expect(coordinator.drainWrites()).resolves.toBeUndefined()
  })

  it("drains registered producers and serializes all queued writes", async () => {
    const coordinator = createWriteCoordinator()
    const steps: string[] = []
    let releaseFirst = () => {}
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve
    })
    const first = coordinator.enqueueWrite(async () => {
      steps.push("first started")
      await firstGate
      steps.push("first ended")
    })
    const unregister = coordinator.registerWriteDrain(async () => {
      await coordinator.enqueueWrite(async () => {
        steps.push("producer ended")
      })
    })
    const second = coordinator.enqueueWrite(async () => {
      steps.push("second ended")
    })
    const drained = coordinator.drainWrites().then(() => steps.push("drained"))
    releaseFirst()
    await Promise.all([first, second, drained])
    unregister()
    await coordinator.drainWrites()
    expect(steps).toEqual([
      "first started",
      "first ended",
      "second ended",
      "producer ended",
      "drained",
    ])
  })

  it("delivers reset hooks and typed write errors, then drains the failure once", async () => {
    const coordinator = createWriteCoordinator()
    const onReset = vi.fn()
    const onError = vi.fn()
    const stopReset = coordinator.registerStorageReset(onReset)
    const stopErrors = coordinator.subscribeStorageErrors(onError)
    const error = new DataError("LEGACY_CHANGED")

    await expect(
      coordinator.enqueueWrite(async () => {
        throw error
      })
    ).rejects.toBe(error)
    await expect(coordinator.drainWrites()).rejects.toBe(error)
    await expect(coordinator.drainWrites()).resolves.toBeUndefined()
    coordinator.emitStorageError(error)
    const genericError = new Error("disk full")
    coordinator.emitStorageError(genericError)
    expect(onError.mock.calls).toEqual([
      [{ code: "LEGACY_CHANGED", error }],
      [{ code: "WRITE_FAILED", error: genericError }],
    ])
    stopErrors()
    coordinator.emitStorageError(new Error("ignored"))
    expect(onError).toHaveBeenCalledTimes(2)

    coordinator.notifyStorageReset()
    stopReset()
    coordinator.notifyStorageReset()
    expect(onReset).toHaveBeenCalledOnce()
  })
})

it("bridges a storage conflict to the localized DOM event during startup", async () => {
  await clearAllData()
  useToastStore.setState({ messages: [] })
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), {
      location: { hostname: "localhost", origin: "http://localhost:5173" },
    })
  )
  vi.stubGlobal("document", new EventTarget())
  const onError = vi.fn<(event: CustomEvent<string>) => void>()
  const listener = (event: Event) => onError(event as CustomEvent<string>)
  window.addEventListener("omt-storage-error", listener)
  const failure = vi
    .spyOn(startupRepository, "mutate")
    .mockRejectedValueOnce(new DataError("CONFLICT"))
  try {
    await expect(prepareData()).rejects.toThrow(
      i18n.t("core.storage.staleWrite")
    )
    expect(onError).toHaveBeenCalledOnce()
    expect(onError.mock.calls[0][0].detail).toBe(
      i18n.t("core.storage.staleWrite")
    )
    expect(useToastStore.getState().messages).toEqual([
      expect.objectContaining({
        kind: "error",
        message: i18n.t("core.storage.staleWrite"),
      }),
    ])
  } finally {
    failure.mockRestore()
    window.removeEventListener("omt-storage-error", listener)
    await flushStorage().catch(() => {})
    useToastStore.setState({ messages: [] })
    vi.unstubAllGlobals()
  }
})
