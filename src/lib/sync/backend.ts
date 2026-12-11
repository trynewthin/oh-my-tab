import type { SyncIndex } from "./history"

export type RemoteFile = {
  blob: Blob
  etag: string | null
  lastModified: number | null
}

export type BackendCapabilities = {
  // If-Match / If-None-Match conditional writes; required for safe
  // multi-writer concurrency. Backends without it run in single-writer
  // semantics and the UI must surface that.
  conditionalWrites: boolean
  // Whether the backend can list files under a prefix; used to garbage
  // collect orphaned snapshot files not referenced by the index.
  listing: boolean
  maxFileBytes: number
}

export type IndexMigration = {
  snapshotLimit: number
  convert(blob: Blob): Promise<{ blob: Blob; sourceHash: string; hash: string }>
  putIndex(
    index: SyncIndex,
    etag: string | null,
    exists: boolean
  ): Promise<void>
  cleanup(index: SyncIndex): Promise<boolean>
}

export interface SyncBackend {
  readonly id: string
  readonly capabilities: BackendCapabilities
  // Optional compatibility reader for providers with an older on-disk format.
  migrateIndex?(migration: IndexMigration): Promise<RemoteFile | null>
  // Adapters can reject provider-specific validators before files are staged.
  validateWriteValidator?(validator: string | null): void
  get(path: string, maxBytes?: number): Promise<RemoteFile | null>
  // ifMatch requires the resource to exist with that validator, and
  // ifNoneMatch requires it to be absent. Returns the new validator when
  // available. Throws SyncConflictError when the
  // precondition fails.
  put(
    path: string,
    blob: Blob,
    condition?: { ifMatch?: string; ifNoneMatch?: true }
  ): Promise<string | null>
  // A missing resource is a no-op. Throws SyncConflictError when ifMatch
  // is given and the current etag differs.
  delete(path: string, condition?: { ifMatch?: string }): Promise<void>
  list?(prefix: string): Promise<string[]>
}

export class SyncConflictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SyncConflictError"
  }
}

export function syncLockKey(backendId: string) {
  return backendId === "webdav" ? "omt-webdav" : `omt-sync:${backendId}`
}
