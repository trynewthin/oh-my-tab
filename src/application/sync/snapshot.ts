import { readBackupContents, type Backup } from "@/application/backup"
import { i18n } from "@/i18n"
import { CONFIG_VERSION } from "@/lib/data-version"
import { DataError } from "@/lib/data/errors"
import { ConfigMigrationError } from "@/lib/migrations/pipeline"
import type { SyncBackend } from "@/lib/sync/backend"
import type { SyncSnapshot } from "@/lib/sync/history"
import { contentHash } from "@/lib/sync/model"

type SnapshotRead =
  | { status: "ok"; backup: Backup; hash: string }
  | { status: "legacy" }
  | { status: "newer"; error: ConfigMigrationError | DataError }
  | { status: "corrupt" }
  | { status: "unreadable"; error: Error }

export async function readIndexedSnapshot(
  backend: SyncBackend,
  snapshot: SyncSnapshot
): Promise<SnapshotRead> {
  // Distinguish verified-corrupt (missing file, bad contents) from
  // unreadable (the fetch itself failed): only the former may lose its
  // slot; the latter leaves this snapshot's state undetermined.
  let file
  try {
    file = await backend.get(snapshot.file)
  } catch (error) {
    return {
      status: "unreadable",
      error:
        error instanceof Error
          ? error
          : new Error(i18n.t("settings.sync.remoteReadFailed")),
    }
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
