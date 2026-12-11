import { i18n } from "@/i18n"
import { MAX_BACKUP_BYTES } from "@/lib/backup-codec"
import { migrateRemoteHistory } from "@/lib/migrations/webdav-history"
import { SyncConflictError, type SyncBackend } from "@/lib/sync/backend"
import { INDEX_FILE, MAX_INDEX_BYTES } from "@/lib/sync/history"
import {
  checkWebdavResponse,
  fetchRemoteBackup,
  requestWebdav,
  type WebdavConnection,
} from "./client"

const WEAK_ETAG_DELAY = 1100
const WEAK_ETAG_ATTEMPTS = 3

function isWeak(etag: string | null) {
  return etag?.startsWith("W/") ?? false
}

function requireStrongEtag(etag: string | null) {
  if (!etag || isWeak(etag))
    throw new Error(i18n.t("settings.webdav.weakEtagServer"))
}

async function checkWriteResponse(response: Response) {
  if (response.status === 412) {
    await response.body?.cancel().catch(() => {})
    throw new SyncConflictError(i18n.t("settings.webdav.conflict"))
  }
  checkWebdavResponse(response)
  await response.body?.cancel()
}

export function webdavBackend(connection: WebdavConnection): SyncBackend {
  const fetchFile = (path: string, maxBytes?: number) =>
    fetchRemoteBackup(connection, path, maxBytes)

  // Apache can emit a weak validator for recently modified files.
  // Re-read the body and validator together so the validator always matches the body.
  async function readIndex(maxBytes = MAX_INDEX_BYTES) {
    for (let attempt = 1; ; attempt++) {
      const file = await fetchFile(INDEX_FILE, maxBytes)
      if (!file || !isWeak(file.etag) || attempt === WEAK_ETAG_ATTEMPTS)
        return file
      await new Promise((resolve) => setTimeout(resolve, WEAK_ETAG_DELAY))
    }
  }

  const backend: SyncBackend = {
    id: "webdav",
    capabilities: {
      conditionalWrites: true,
      listing: false,
      maxFileBytes: MAX_BACKUP_BYTES,
    },
    get: (path, maxBytes) => {
      if (path === INDEX_FILE) return readIndex(maxBytes)
      return fetchFile(path, maxBytes).catch(() => {
        throw new Error(i18n.t("settings.webdav.networkFailed"))
      })
    },
    validateWriteValidator: requireStrongEtag,
    migrateIndex: async (migration) => {
      const file = await migrateRemoteHistory({
        ...migration,
        fetch: fetchFile,
        requireValidator: requireStrongEtag,
        putSnapshot: async (path, body) => {
          await backend.put(path, body, { ifNoneMatch: true })
        },
        removeSource: (path, etag) => backend.delete(path, { ifMatch: etag! }),
      })
      if (file && isWeak(file.etag)) return (await readIndex()) ?? file
      return file
    },
    put: async (path, blob, condition) => {
      const headers: Record<string, string> = {}
      if (blob.type) headers["Content-Type"] = blob.type
      if (condition?.ifMatch !== undefined) {
        requireStrongEtag(condition.ifMatch)
        headers["If-Match"] = condition.ifMatch
      }
      if (condition?.ifNoneMatch) headers["If-None-Match"] = "*"
      const response = await requestWebdav(connection, "PUT", {
        file: path,
        headers,
        body: blob,
      })
      await checkWriteResponse(response)
      return response.headers.get("ETag")
    },
    delete: async (path, condition) => {
      const headers: Record<string, string> = {}
      if (condition?.ifMatch !== undefined) {
        requireStrongEtag(condition.ifMatch)
        headers["If-Match"] = condition.ifMatch
      }
      const response = await requestWebdav(connection, "DELETE", {
        file: path,
        headers,
      })
      if (response.status === 404) {
        await response.body?.cancel()
        return
      }
      await checkWriteResponse(response)
    },
  }
  return backend
}
