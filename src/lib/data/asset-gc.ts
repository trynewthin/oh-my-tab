import { inspectEnvelope } from "@/lib/data/envelope"
import { documentKeys, isAssetKey } from "@/lib/data/keys"
import type { Entries } from "@/lib/data/repository"

// 背景引用来自当前文档与救援副本，无法读取时保留候选资源。
function backgroundReference(raw: unknown) {
  const envelope = inspectEnvelope(raw, undefined, {
    strict: false,
    legacyUnversioned: true,
  })
  if (envelope.status === "missing") return { readable: true }
  if (envelope.status !== "ok") return { readable: false }
  const id = (envelope.state as { backgroundImage?: unknown } | null)
    ?.backgroundImage
  return { readable: true, id }
}

export function collectProtectedAssetIds(
  entries: Entries,
  pendingRescue: Entries = {}
): Set<string> | undefined {
  const active = backgroundReference(entries[documentKeys.home])
  if (active.id !== null && typeof active.id !== "string") return undefined

  const protectedIds = new Set<string>()
  if (isAssetKey(active.id)) protectedIds.add(active.id)
  // 同时检查原有与即将写入的救援副本，避免覆盖时删除其引用。
  for (const source of [entries, pendingRescue]) {
    for (const [key, raw] of Object.entries(source)) {
      if (!key.startsWith("rescue:")) continue
      const reference = backgroundReference(raw)
      // 只有背景文档的救援副本可能含有无法解析的背景引用。
      if (!reference.readable && key === `rescue:${documentKeys.home}`)
        return undefined
      if (isAssetKey(reference.id)) protectedIds.add(reference.id)
    }
  }
  return protectedIds
}

export function collectUnreferencedAssetIds(
  entries: Entries,
  candidates: readonly string[],
  pendingRescue?: Entries
): string[] {
  const protectedIds = collectProtectedAssetIds(entries, pendingRescue)
  return protectedIds
    ? candidates.filter((id) => isAssetKey(id) && !protectedIds.has(id))
    : []
}
