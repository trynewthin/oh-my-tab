import { readEntries, subscribeStorage, writeEntries } from "@/lib/storage"
import {
  isSyncProviderId,
  type RemoteProviderId,
  type SyncProviderId,
} from "@/lib/sync/providers"
import { webdavSyncProvider } from "./backends/webdav/settings"
import { notConnectedError, syncError } from "./errors"
import type { SyncConnection } from "./types"

export const SYNC_PROVIDER_KEY = "omt.sync-provider"

const remoteProviders: Record<
  RemoteProviderId,
  {
    storageKey: string
    open(): Promise<SyncConnection | null>
    notConnected?(): Error
  }
> = {
  webdav: webdavSyncProvider,
}

const syncSettingsKeys = new Set([
  SYNC_PROVIDER_KEY,
  ...Object.values(remoteProviders).map(({ storageKey }) => storageKey),
])

async function readSyncProvider(): Promise<SyncProviderId> {
  const value = (await readEntries([SYNC_PROVIDER_KEY]))[SYNC_PROVIDER_KEY]
  return isSyncProviderId(value) ? value : "local"
}

export function subscribeSyncSettings(listener: () => void) {
  return subscribeStorage((keys) => {
    if (keys.some((key) => syncSettingsKeys.has(key))) listener()
  })
}

export function saveSyncProvider(provider: SyncProviderId) {
  return writeEntries({ [SYNC_PROVIDER_KEY]: provider })
}

async function openSyncConnection(provider: SyncProviderId) {
  return provider === "local" ? null : remoteProviders[provider].open()
}

export async function readSyncSettings() {
  const provider = await readSyncProvider()
  const connection = await openSyncConnection(provider)
  return { provider, identity: connection?.identity ?? null }
}

export async function checkSyncConnection(expectedIdentity?: string) {
  const provider = await readSyncProvider()
  const connection = await openSyncConnection(provider)
  if (!connection) return false
  if (expectedIdentity && connection.identity !== expectedIdentity) return false
  await connection.check()
  return (
    (await connection.store.read())?.raw === connection.expectedRaw &&
    (await readSyncProvider()) === provider
  )
}

export async function activeSyncContext(expectedIdentity?: string) {
  const provider = await readSyncProvider()
  if (provider === "local") throw notConnectedError()
  const registration = remoteProviders[provider]
  const connection = await registration.open()
  if (!connection) throw registration.notConnected?.() ?? notConnectedError()
  if (expectedIdentity && connection.identity !== expectedIdentity)
    throw syncError("connectionChanged")
  const { backend, store, expectedRaw } = connection
  return {
    backend,
    expectedRaw,
    store: {
      read: async () =>
        (await readSyncProvider()) === provider ? store.read() : null,
      write: async (...args: Parameters<typeof store.write>) => {
        if ((await readSyncProvider()) !== provider)
          throw syncError("connectionChanged")
        await store.write(...args)
      },
    },
  }
}
