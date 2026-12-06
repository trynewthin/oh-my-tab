import { storageErrorMessage } from "@/application/storage-messages"
import { flushStorage } from "@/lib/storage"
import { workspaceClient } from "@/lib/data/service-client"
export { workspaceClient as workspace } from "@/lib/data/service-client"
import { DataError } from "@/lib/data/errors"
import { i18n } from "@/i18n"

// Localization is an application concern, not part of the data contract.
export function dataError(error: unknown): Error {
  if (!(error instanceof DataError))
    return error instanceof Error ? error : new Error(String(error))
  return new Error(
    storageErrorMessage(error) ??
      i18n.t("settings.errors.invalidContentOrSettings"),
    { cause: error }
  )
}

export const isWorkspaceConflict = (error: unknown) =>
  error instanceof DataError && error.code === "CONFLICT"

export async function workspaceRevision() {
  await flushStorage()
  return (await workspaceClient.readSections([])).revision
}
