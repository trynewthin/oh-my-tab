import { storageMessage } from "@/lib/storage-messages"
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
  try {
    const image = extractInlineDataUrlImage(value)
    if (image) return image
  } catch (error) {
    invalidImage(error)
  }
  throw new Error(storageMessage("missingAsset"))
}
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ""
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return `data:${blob.type};base64,${btoa(binary)}`
}
export function dataUrlToBlob(value: string): Blob {
  try {
    return decodeBase64DataUrl(value)
  } catch (error) {
    invalidImage(error)
  }
}

function invalidImage(error: unknown): never {
  if (error instanceof DataError)
    throw new Error(storageMessage("invalidImage"))
  throw error
}
