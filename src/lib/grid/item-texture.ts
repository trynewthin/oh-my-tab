import { homeMaterialSchema } from "@/lib/material/registry"

const textureSchema = homeMaterialSchema.optional()

export function validTexture(value: unknown) {
  if (value === undefined) return true
  const parsed = textureSchema.safeParse(value)
  return parsed.success && parsed.data === value
}

// Backups reject unknown materials. Local recovery can keep the item and
// discard just its unreadable override.
export function normalizeItemTextures(
  value: unknown,
  tolerant = false
): unknown {
  if (!value || typeof value !== "object" || !("kind" in value)) return value
  function normalize(entry: unknown) {
    if (!entry || typeof entry !== "object" || !("texture" in entry))
      return entry
    const parsed = textureSchema.safeParse(entry.texture)
    if (!parsed.success && tolerant) {
      const copy = { ...entry }
      Reflect.deleteProperty(copy, "texture")
      return copy
    }
    return parsed.success && parsed.data !== entry.texture
      ? { ...entry, texture: parsed.data }
      : entry
  }
  if (value.kind === "folder" && "tabs" in value && Array.isArray(value.tabs))
    return normalize({ ...value, tabs: value.tabs.map(normalize) })
  if (value.kind === "tab" || value.kind === "todo") return normalize(value)
  return value
}
