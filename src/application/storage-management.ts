import {
  workspace,
  workspaceRevision,
  dataError,
} from "@/application/workspace"
import {
  allEntries,
  clearAllData,
  editStoredEntries,
  flushStorage,
  putAsset,
} from "@/lib/storage"
import { localizeStorageError } from "@/application/storage-messages"
import { cacheDeletionPlan } from "@/lib/data/maintenance"
import { summarizeStorage, type StorageCategory } from "@/lib/storage-usage"

export { localizeStorageError } from "@/application/storage-messages"
export {
  clearMigrationReport,
  readMigrationReport,
} from "@/lib/migrations/report"

export async function flushStorageWrites() {
  await flushStorage().catch((error: unknown) => {
    throw localizeStorageError(error)
  })
}

export async function readStorageUsage() {
  await flushStorageWrites()
  return summarizeStorage(await allEntries())
}

export async function eraseLocalData() {
  await clearAllData().catch((error: unknown) => {
    throw localizeStorageError(error)
  })
}

export function storeBackgroundImage(blob: Blob) {
  return putAsset(blob).catch((error: unknown) => {
    throw localizeStorageError(error)
  })
}

export async function clearStorageCategories(categories: StorageCategory[]) {
  const business = categories.filter(
    (id): id is "preferences" | "background" | "bookmarks" | "garden" =>
      id === "preferences" ||
      id === "background" ||
      id === "bookmarks" ||
      id === "garden"
  )
  if (business.length) {
    try {
      await workspace.execute({
        command: { type: "workspace.reset", categories: business },
        expectedRevision: await workspaceRevision(),
        requestId: crypto.randomUUID(),
        issuedAt: Date.now(),
      })
    } catch (error) {
      throw dataError(error)
    }
  }
  if (
    !categories.some((category) =>
      ["icons", "unused-images", "webdav"].includes(category)
    )
  )
    return
  await editStoredEntries((entries) => {
    const plan = cacheDeletionPlan(entries)
    return {
      updates: categories.includes("webdav")
        ? { "omt.webdav": null, "omt.sync-provider": "local" }
        : {},
      remove: plan.remove.filter((key) =>
        key.startsWith("cache:")
          ? categories.includes("icons")
          : categories.includes("unused-images")
      ),
    }
  }).catch((error: unknown) => {
    throw localizeStorageError(error)
  })
}
