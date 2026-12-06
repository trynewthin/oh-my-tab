import { DataError } from "@/lib/data/errors"

const MAX_IMAGE_BYTES = 50 * 1024 * 1024

// 固定对象键的顺序，保留数组顺序及原有哈希格式。
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        )
      : item
  )
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes))
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

export function isImageMimeType(type: unknown): type is string {
  return type === "image/png" || type === "image/jpeg" || type === "image/webp"
}

// 旧备份容器允许空图片条目，写入工作区时须拒绝。
export function validateImageBlob(
  blob: Blob,
  maxBytes = MAX_IMAGE_BYTES,
  { allowEmpty = false } = {}
): boolean {
  return (
    blob instanceof Blob &&
    (allowEmpty || blob.size > 0) &&
    blob.size <= maxBytes &&
    isImageMimeType(blob.type)
  )
}

export function decodeBase64DataUrl(dataUrl: string): Blob {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl)
  if (!match) throw new DataError("VALIDATION", { reason: "invalidImage" })
  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0))
  return new Blob([bytes], { type: match[1] })
}

export function decodeDataUrlImage(dataUrl: string): Blob {
  if (!/^data:image\//i.test(dataUrl))
    throw new DataError("VALIDATION", { reason: "invalidImage" })
  return decodeBase64DataUrl(dataUrl)
}

// 旧存储同时包含内联图片与资源引用。只解码原本使用内联格式的值。
export function extractInlineDataUrlImage(value: unknown): Blob | undefined {
  if (typeof value === "string" && value.startsWith("data:image/"))
    return decodeDataUrlImage(value)
}
