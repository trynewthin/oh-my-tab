import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate"
import { i18n } from "@/i18n"
import { isImageMimeType, sha256Hex, validateImageBlob } from "@/lib/data/codec"
import { DataError } from "@/lib/data/errors"

export { sha256Hex as sha256 } from "@/lib/data/codec"

export const MAX_BACKUP_BYTES = 64 * 1024 * 1024
const MAX_JSON_BYTES = 8 * 1024 * 1024
const BACKUP_FORMAT_VERSION = 2
export type DecodedBackup = { config: unknown; image?: Blob }
export async function encodeBackup(
  config: unknown,
  blob?: Blob
): Promise<Blob> {
  const files: Record<string, Uint8Array> = {}
  let image: { path: string; type: string; sha256: string } | undefined
  if (blob) {
    if (!validateImageBlob(blob, undefined, { allowEmpty: true }))
      throw new Error(i18n.t("settings.errors.invalidImageOrSize"))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    image = {
      path: "assets/background",
      type: blob.type,
      sha256: await sha256Hex(bytes),
    }
    files[image.path] = bytes
  }
  files["manifest.json"] = strToU8(
    JSON.stringify({
      format: "oh-my-tab",
      version: BACKUP_FORMAT_VERSION,
      config,
      configSha256: await sha256Hex(strToU8(JSON.stringify(config))),
      image,
    })
  )
  if (
    files["manifest.json"].length > MAX_JSON_BYTES ||
    Object.values(files).reduce((sum, bytes) => sum + bytes.length, 0) >
      MAX_BACKUP_BYTES - 4096
  )
    throw new Error(i18n.t("settings.errors.backupSizeLimit"))
  // Store entries verbatim: the original image bytes are never re-encoded.
  return new Blob([new Uint8Array(zipSync(files, { level: 0 }))], {
    type: "application/zip",
  })
}
export async function decodeBackup(file: Blob): Promise<DecodedBackup> {
  if (!file.size || file.size > MAX_BACKUP_BYTES)
    throw new Error(i18n.t("settings.errors.backupFileSizeLimit"))
  const bytes = new Uint8Array(await file.arrayBuffer())
  let total = 0
  let count = 0
  let invalidStructure = false
  const names = new Set<string>()
  const files = unzipSync(bytes, {
    filter: (entry) => {
      total += entry.originalSize
      count++
      const duplicate = names.has(entry.name)
      const isManifest = entry.name === "manifest.json"
      const readableManifest =
        isManifest && !duplicate && entry.originalSize <= MAX_JSON_BYTES
      const invalidEntry =
        count > 2 ||
        duplicate ||
        total > MAX_BACKUP_BYTES ||
        !(readableManifest || entry.name === "assets/background")
      invalidStructure ||= invalidEntry
      names.add(entry.name)
      // 先识别容器版本，未来版本可能使用不同的文件结构。
      return readableManifest || !invalidEntry
    },
  })
  const manifest = files["manifest.json"]
    ? JSON.parse(strFromU8(files["manifest.json"]))
    : undefined
  if (
    manifest?.format === "oh-my-tab" &&
    typeof manifest.version === "number" &&
    manifest.version > BACKUP_FORMAT_VERSION
  )
    throw new DataError(
      "UNSUPPORTED_VERSION",
      { version: manifest.version },
      i18n.t("settings.errors.unsupportedBackupVersion")
    )
  if (invalidStructure)
    throw new Error(i18n.t("settings.errors.invalidBackupStructure"))
  if (!files["manifest.json"])
    throw new Error(i18n.t("settings.errors.missingManifest"))
  if (
    manifest?.format !== "oh-my-tab" ||
    manifest.version !== BACKUP_FORMAT_VERSION
  )
    throw new Error(i18n.t("settings.errors.unsupportedBackupVersion"))
  const config = manifest.config
  if (
    config === undefined ||
    (await sha256Hex(strToU8(JSON.stringify(config)))) !== manifest.configSha256
  )
    throw new Error(i18n.t("settings.errors.checksumFailed"))
  if (!manifest.image) {
    if (files["assets/background"])
      throw new Error(i18n.t("settings.errors.unreferencedImage"))
    return { config }
  }
  const image = manifest.image
  if (image.path !== "assets/background" || !isImageMimeType(image.type))
    throw new Error(i18n.t("settings.errors.invalidImageType"))
  const data = files[image.path]
  if (!data) throw new Error(i18n.t("settings.errors.missingImage"))
  const blob = new Blob([new Uint8Array(data)], { type: image.type })
  if (
    !validateImageBlob(blob, undefined, { allowEmpty: true }) ||
    (await sha256Hex(data)) !== image.sha256
  )
    throw new Error(i18n.t("settings.errors.missingImage"))
  return { config, image: blob }
}
