import {
  decodeBase64DataUrl,
  extractInlineDataUrlImage,
} from "@/lib/data/codec"
import { DataError } from "@/lib/data/errors"
import { readEntries, writeEntries } from "@/lib/data/storage-engine"

export async function putAsset(blob: Blob): Promise<string> {
  const id = `asset:${crypto.randomUUID()}`
  const value = blob
  await writeEntries({ [id]: { createdAt: Date.now(), value } })
  return id
}
export async function getAsset(id: string): Promise<Blob> {
  const record = (await readEntries([id]))[id]
  const value =
    record && typeof record === "object" && "value" in record
      ? record.value
      : undefined
  if (value instanceof Blob) return value
  const image = extractInlineDataUrlImage(value)
  if (image) return image
  throw new DataError("MISSING_ASSET", { id })
}
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ""
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return `data:${blob.type};base64,${btoa(binary)}`
}
export const dataUrlToBlob = decodeBase64DataUrl
