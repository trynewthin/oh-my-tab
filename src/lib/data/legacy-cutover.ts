import { appEnvironment } from "@/lib/app-environment"
import { sha256Hex } from "@/lib/data/codec"
import { DataError } from "@/lib/data/errors"
import { DATA_KEYS, REVISION_KEY } from "@/lib/data/keys"
import {
  chromeStorage,
  clearLegacyEntries,
  readLegacyEntries,
} from "@/lib/data/legacy-storage"
import type { Entries } from "@/lib/data/repository"
import { withWriteLock } from "@/lib/data/write-coordinator"
import { storageMessage } from "@/lib/storage-messages"

export const LEGACY_IMPORT_VERSION = 1

const legacySourceKeys = [REVISION_KEY, ...DATA_KEYS]

export function legacySourceHash(source: Entries) {
  const bytes = new TextEncoder().encode(
    JSON.stringify(legacySourceKeys.map((key) => source[key]))
  )
  return sha256Hex(bytes)
}

export type LegacyClearCheckpoint = { sourceHash?: string }

type CutoverRepository = {
  importLegacy(
    readSource: () => Promise<Entries>,
    sourceKind: string
  ): Promise<void>
  verifyLegacySource(source: Entries): Promise<void>
  clear(sourceKind: string, checkpoint: LegacyClearCheckpoint): Promise<void>
  readLegacyClearCheckpoint(): Promise<LegacyClearCheckpoint | undefined>
  finishLegacyClear(): Promise<void>
}

export async function verifyLegacySource(repository: CutoverRepository) {
  const chrome = chromeStorage()
  if (chrome)
    await repository.verifyLegacySource(
      await chrome.local.get(legacySourceKeys)
    )
}

async function completeLegacyClear(
  repository: CutoverRepository,
  checkpoint: LegacyClearCheckpoint
) {
  const chrome = chromeStorage()
  if (chrome) {
    const hash = await legacySourceHash(
      await chrome.local.get(legacySourceKeys)
    )
    // 重启时只接受清理前的快照或已清空的来源。
    if (hash !== checkpoint.sourceHash && hash !== (await legacySourceHash({})))
      throw new DataError("LEGACY_CHANGED")
  }
  await clearLegacyEntries()
  await verifyLegacySource(repository)
  await repository.finishLegacyClear()
}

export async function initializeLegacyStorage(repository: CutoverRepository) {
  const chrome = chromeStorage()
  if (appEnvironment.platform === "chromium-extension" && !chrome)
    throw new Error(storageMessage("permission"))
  await chrome?.local.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" })
  try {
    await withWriteLock(async () => {
      const checkpoint = await repository.readLegacyClearCheckpoint()
      if (checkpoint) {
        await completeLegacyClear(repository, checkpoint)
        return
      }
      await repository.importLegacy(
        readLegacyEntries,
        chrome ? "chrome" : "web"
      )
      await verifyLegacySource(repository)
    })
  } catch (error) {
    if (error instanceof DataError && error.code === "MIGRATION_BLOCKED")
      throw new Error(storageMessage("blocked"), { cause: error })
    if (error instanceof DataError && error.code === "LEGACY_CHANGED")
      throw new Error(storageMessage("legacyChanged"), { cause: error })
    throw error
  }
}

export async function clearStorageData(
  repository: CutoverRepository,
  notifyStorageReset: () => void
) {
  await withWriteLock(async () => {
    const chrome = chromeStorage()
    if (appEnvironment.platform === "chromium-extension" && !chrome)
      throw new Error(storageMessage("permission"))
    const checkpoint: LegacyClearCheckpoint = chrome
      ? {
          sourceHash: await legacySourceHash(
            await chrome.local.get(legacySourceKeys)
          ),
        }
      : {}
    await repository.clear(chrome ? "chrome" : "web", checkpoint)
    await completeLegacyClear(repository, checkpoint)
    notifyStorageReset()
  })
}
