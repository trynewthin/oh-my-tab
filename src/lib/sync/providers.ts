export const SYNC_PROVIDERS = [
  { id: "local", remote: false },
  { id: "webdav", remote: true, label: "WebDAV" },
] as const

export type SyncProviderId = (typeof SYNC_PROVIDERS)[number]["id"]
export type RemoteProviderId = Exclude<SyncProviderId, "local">

export function isSyncProviderId(value: unknown): value is SyncProviderId {
  return SYNC_PROVIDERS.some((provider) => provider.id === value)
}
