import { readMigratedWebdavSettings } from "@/lib/migrations/webdav-settings"
import { syncLockKey } from "@/lib/sync/backend"
import type { SyncConnection, SyncSession, SyncStore } from "../../types"
import { webdavBackend } from "./backend"
import { i18n } from "@/i18n"
import { subscribeStorage, writeEntries } from "@/lib/storage"
import { validSnapshotLimit } from "@/lib/sync/model"
import { normalizeWebdav, testWebdav, type WebdavConnection } from "./client"

export const WEBDAV_KEY = "omt.webdav"
export type SavedWebdav = WebdavConnection &
  SyncSession & {
    version: 2
    status: "connected"
  }
export function parseWebdavSettings(raw: unknown): {
  connection: WebdavConnection
  saved: SavedWebdav | null
} | null {
  if (raw == null) return null
  if (typeof raw !== "string")
    throw new Error(i18n.t("settings.data.loadFailed"))
  const value = JSON.parse(raw)
  if (
    !value ||
    value.version !== 2 ||
    !["draft", "connected"].includes(value.status) ||
    typeof value.password !== "string" ||
    typeof value.url !== "string" ||
    typeof value.username !== "string"
  )
    throw new Error(i18n.t("settings.data.loadFailed"))
  const connection = {
    ...normalizeWebdav(value),
    password: value.password,
  }
  if (value.status === "draft") return { connection, saved: null }
  if (
    typeof value.deviceId !== "string" ||
    !validSnapshotLimit(value.snapshotLimit) ||
    !Number.isFinite(value.connectedAt)
  )
    throw new Error(i18n.t("settings.data.loadFailed"))
  const saved: SavedWebdav = {
    ...connection,
    version: 2,
    status: "connected",
    deviceId: value.deviceId,
    snapshotLimit: value.snapshotLimit,
    connectedAt: value.connectedAt,
  }
  if (
    typeof value.baseline?.localHash === "string" &&
    typeof value.baseline?.remoteId === "string"
  )
    saved.baseline = value.baseline
  if (Number.isFinite(value.lastSyncAt)) saved.lastSyncAt = value.lastSyncAt
  return { connection, saved }
}
export async function readWebdavSettings() {
  const raw = await readMigratedWebdavSettings()
  return { raw, ...parseWebdavSettings(raw) }
}
export async function saveWebdavSettings(
  connection: WebdavConnection,
  snapshotLimit: number
) {
  if (!validSnapshotLimit(snapshotLimit))
    throw new Error(i18n.t("settings.webdav.invalidSnapshotLimit"))
  return navigator.locks.request(syncLockKey("webdav"), async () => {
    const previous = await readWebdavSettings()
    await testWebdav(connection)
    const normalized = {
      ...normalizeWebdav(connection),
      password: connection.password,
    }
    const same =
      previous.saved?.url === normalized.url &&
      previous.saved?.username === normalized.username
    const saved: SavedWebdav = {
      ...normalized,
      version: 2,
      status: "connected",
      deviceId: previous.saved?.deviceId ?? crypto.randomUUID(),
      snapshotLimit,
      connectedAt: Date.now(),
      ...(same
        ? {
            baseline: previous.saved?.baseline,
            lastSyncAt: previous.saved?.lastSyncAt,
          }
        : {}),
    }
    await writeEntries({ [WEBDAV_KEY]: JSON.stringify(saved) }, true, {
      [WEBDAV_KEY]: previous.raw,
    })
    return saved
  })
}
export async function removeWebdavSettings() {
  await navigator.locks.request(syncLockKey("webdav"), () =>
    writeEntries({ [WEBDAV_KEY]: null })
  )
}

export function subscribeWebdavSettings(listener: () => void) {
  return subscribeStorage((keys) => {
    if (keys.includes(WEBDAV_KEY)) listener()
  })
}

const syncStore: SyncStore<SyncSession> = {
  read: async () => {
    const { saved, raw } = await readWebdavSettings()
    if (!saved || typeof raw !== "string") return null
    const { deviceId, snapshotLimit, connectedAt, baseline, lastSyncAt } = saved
    return {
      session: { deviceId, snapshotLimit, connectedAt, baseline, lastSyncAt },
      raw,
    }
  },
  write: (session, expectedRaw) => {
    const saved = parseWebdavSettings(expectedRaw)?.saved
    return writeEntries(
      {
        [WEBDAV_KEY]: JSON.stringify({ ...saved, ...session }),
      },
      true,
      { [WEBDAV_KEY]: expectedRaw }
    )
  },
}

async function openWebdavSync(): Promise<SyncConnection | null> {
  const { saved, raw } = await readWebdavSettings()
  if (!saved || typeof raw !== "string") return null
  return {
    backend: webdavBackend(saved),
    store: syncStore,
    expectedRaw: raw,
    identity: JSON.stringify([saved.url, saved.username, saved.deviceId]),
    check: () => testWebdav(saved),
  }
}

export const webdavSyncProvider = {
  storageKey: WEBDAV_KEY,
  open: openWebdavSync,
  notConnected: () => new Error(i18n.t("settings.webdav.notConnected")),
}
