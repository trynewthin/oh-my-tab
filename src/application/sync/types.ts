import type { Backup } from "@/application/backup"
import type { SyncBackend } from "@/lib/sync/backend"
import type { SyncIndex, SyncSnapshot } from "@/lib/sync/history"
import type {
  ChangeSummary,
  SyncBaseline,
  SyncDirection,
} from "@/lib/sync/model"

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

export type RemoteState = {
  index: SyncIndex | null
  indexExists: boolean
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

export type SnapshotStatus = "ok" | "legacy" | "corrupt" | "unsupported-version"
export type MarkedSnapshot = SyncSnapshot & { state?: SnapshotStatus }

export type SyncHistory<S extends SyncSession = SyncSession> = {
  backend: SyncBackend
  session: S
  store: SyncStore<S>
  raw: string
  index: SyncIndex | null
  indexCorrupt: boolean
  etag: string | null
  snapshots: MarkedSnapshot[]
}

export type SyncContext<S extends SyncSession = SyncSession> = {
  backend: SyncBackend
  store: SyncStore<S>
  expectedRaw?: string
}

export type SyncConnection = SyncContext & {
  expectedRaw: string
  identity: string
  check(): Promise<void>
}
