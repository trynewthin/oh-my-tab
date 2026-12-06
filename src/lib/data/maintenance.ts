import { collectUnreferencedAssetIds } from "@/lib/data/asset-gc"
import { isAssetKey } from "@/lib/data/keys"
import type { Entries } from "@/lib/data/repository"

const CACHE_ASSET_GRACE_PERIOD = 24 * 60 * 60 * 1000

export function cacheDeletionPlan(entries: Entries) {
  const expiry = Date.now() - CACHE_ASSET_GRACE_PERIOD
  const expiredAssets = Object.keys(entries).filter((key) => {
    if (!isAssetKey(key)) return false
    const createdAt = (entries[key] as { createdAt?: number } | null)?.createdAt
    return typeof createdAt === "number" && createdAt < expiry
  })
  const unreferenced = new Set(
    collectUnreferencedAssetIds(entries, expiredAssets)
  )
  return {
    updates: {},
    remove: Object.keys(entries).filter(
      (key) => key.startsWith("cache:") || unreferenced.has(key)
    ),
  }
}
