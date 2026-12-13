import { legacyCardFrame } from "@/lib/appearance/card-frame"
import { migrateWebdavSettings } from "./webdav-settings"
import { STORAGE_VERSION } from "@/lib/data/version"
import { appendMigrationReport } from "@/lib/migrations/report"
import {
  DATA_KEYS,
  DEVICE_KEYS,
  readEntries,
  writeEntries,
  chromeStorage,
  blobToDataUrl,
  allEntries,
} from "@/lib/storage"
import { sanitizeHomeSettings } from "@/lib/home"
import { sanitizePersisted } from "@/lib/grid/persisted"
import { validSharedGarden } from "@/lib/garden/shared-garden"
import { i18n } from "@/i18n"
import { extractInlineDataUrlImage } from "@/lib/data/codec"
import { encodeEnvelope, inspectEnvelope } from "@/lib/data/envelope"
import { DataError } from "@/lib/data/errors"
import { PERSIST_KEYS } from "@/lib/data/keys"
import { ConfigMigrationError } from "@/lib/migrations/pipeline"
import { localizeMigrationError } from "@/lib/migrations/v2"
import {
  migrateGardenState,
  migrateGridState,
  migrateHomeState,
  migrateSearchEnginesState,
  record,
} from "@/lib/migrations/steps/v1-to-v5"

const MARKER = "omt.migrations"

function migrationReason(error: unknown): string {
  if (error instanceof ConfigMigrationError)
    return localizeMigrationError(error).message
  return error instanceof Error ? error.message : "unreadable"
}

export class StoredMigrationError extends Error {
  readonly stage: string

  constructor(stage: string, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause)
    super(`[migration: ${stage}] ${detail}`, { cause })
    this.stage = stage
  }
}

export async function migrateStoredData() {
  await navigator.locks.request("omt-migrations", async () => {
    let stage = "readEntries"
    try {
      const keys = [...DATA_KEYS, ...DEVICE_KEYS, MARKER]
      const current = await readEntries(keys)
      stage = MARKER
      const completed = current[MARKER] === STORAGE_VERSION
      const report: { key: string; reason: string; partial?: boolean }[] = []
      const failed = new Set<string>()
      const marker = current[MARKER]
      if (typeof marker === "number" && marker > STORAGE_VERSION) {
        await appendMigrationReport([
          { key: MARKER, reason: "newer-client", partial: true },
        ])
        return
      }
      const updates: Record<string, unknown> = {}
      const source = { ...current }
      const legacyKeys: string[] = []
      if (!completed) {
        for (const key of [...DATA_KEYS, ...DEVICE_KEYS]) {
          stage = `localStorage: ${key}`
          const old = localStorage.getItem(key)
          if (old === null) continue
          legacyKeys.push(key)
          if (source[key] === undefined) {
            let value = old
            if (key === "omt.sync-provider") {
              value =
                old === "local" || old === "webdav" ? old : JSON.parse(old)
              if (value !== "local" && value !== "webdav")
                throw new Error(i18n.t("core.hydrate.readFailed"))
            } else JSON.parse(old)
            source[key] = value
            updates[key] = value
          }
        }
        stage = "omt.webdav"
        const webdav = migrateWebdavSettings(source["omt.webdav"])
        if (webdav !== current["omt.webdav"]) updates["omt.webdav"] = webdav
      }
      const states = new Map<string, Record<string, unknown>>()
      for (const key of PERSIST_KEYS) {
        stage = key
        // 单个条目无法迁移时保留原始数据，其他条目可继续转换。
        try {
          const envelope = inspectEnvelope(source[key], STORAGE_VERSION, {
            strict: false,
            legacyUnversioned: true,
          })
          if (envelope.status === "missing") continue
          if (envelope.status !== "ok")
            throw new Error(i18n.t("core.hydrate.readFailed"))
          const { state: rawState, version } = envelope
          if (
            !rawState ||
            typeof rawState !== "object" ||
            Array.isArray(rawState)
          )
            throw new Error(i18n.t("core.hydrate.readFailed"))
          if (version > STORAGE_VERSION) {
            report.push({ key, reason: "newer-version", partial: true })
            continue
          }
          let state = record(rawState)
          if (key === "omt.home-settings" && state.cardFrame === undefined) {
            const theme = inspectEnvelope(
              source["omt.theme-mode"],
              STORAGE_VERSION,
              { legacyUnversioned: true }
            )
            state = {
              ...state,
              cardFrame: legacyCardFrame(
                theme.status === "ok" ? record(theme.state) : {}
              ),
            }
          }
          // A current home record only needs the new defaults. Don't run
          // legacy onboarding, asset or garden conversions for this update.
          if (version === STORAGE_VERSION) {
            if (state !== rawState) updates[key] = encodeEnvelope(state)
            continue
          }
          if (key === "omt.home-settings")
            state = { ...sanitizeHomeSettings(migrateHomeState(state)) }
          if (key === "omt.tab-grid") state = migrateGridState(state)
          if (key === "omt.search-engines")
            state = migrateSearchEnginesState(state)
          if (key === "omt.privacy")
            state = {
              suggestions: version === 0 ? false : state.suggestions === true,
              icons: state.icons === true,
              browserSearch: state.browserSearch !== false,
            }
          states.set(key, state)
        } catch (error) {
          failed.add(key)
          report.push({
            key,
            reason: migrationReason(error),
          })
        }
      }
      if (
        source["omt.onboarding"] == null &&
        DATA_KEYS.some((key) => states.has(key))
      )
        states.set("omt.onboarding", { seen: true })
      // The marker covers legacy import, not later writes from older clients.
      if (completed && states.size === 0) {
        if (report.length) await appendMigrationReport(report)
        if (Object.keys(updates).length) {
          stage = "commit"
          await writeEntries(updates, true, current)
        }
        return
      }
      let grid = states.get("omt.tab-grid")
      const garden = states.get("omt.garden")
      stage = "omt.garden / omt.tab-grid"
      if (grid || garden || source["omt.garden"] == null) {
        try {
          // 花园与网格联动迁移前必须确认花园版本可写。
          const currentGarden = inspectEnvelope(
            source["omt.garden"],
            STORAGE_VERSION,
            {
              legacyUnversioned: true,
            }
          )
          if (
            currentGarden.status !== "missing" &&
            currentGarden.status !== "ok"
          )
            throw new Error(i18n.t("core.hydrate.readFailed"))
          const next = migrateGardenState(
            grid ?? { items: [] },
            garden ??
              (currentGarden.status === "ok" ? currentGarden.state : undefined),
            Date.now()
          )
          if (!validSharedGarden(next.garden))
            throw new Error(i18n.t("core.hydrate.readFailed"))
          states.set("omt.garden", next.garden)
          if (grid) grid = next.grid
        } catch (error) {
          // Same rule as the grid: never commit an unsanitized migrated
          // garden — leave the original record for the tolerant reader.
          states.delete("omt.garden")
          failed.add("omt.garden")
          report.push({
            key: "omt.garden",
            reason: migrationReason(error),
          })
        }
      }
      if (grid)
        try {
          states.set("omt.tab-grid", { ...sanitizePersisted(grid) })
        } catch (error) {
          // Do not commit an unsanitized migrated grid: leave the original
          // record for the tolerant reader.
          states.delete("omt.tab-grid")
          failed.add("omt.tab-grid")
          report.push({
            key: "omt.tab-grid",
            reason: migrationReason(error),
          })
        }
      const home = states.get("omt.home-settings")
      stage = "omt.home-settings: backgroundImage"
      if (home) {
        try {
          const blob = extractInlineDataUrlImage(home.backgroundImage)
          if (blob) {
            const id = `asset:${crypto.randomUUID()}`
            updates[id] = {
              createdAt: Date.now(),
              value: chromeStorage() ? await blobToDataUrl(blob) : blob,
            }
            home.backgroundImage = id
          }
        } catch (error) {
          report.push({
            key: "omt.home-settings",
            reason:
              error instanceof DataError
                ? i18n.t("core.storage.invalidImage")
                : error instanceof Error
                  ? error.message
                  : "unreadable",
            partial: true,
          })
        }
      }
      for (const [key, state] of states) updates[key] = encodeEnvelope(state)
      // Old assets lack the metadata wrapper; wrap them before getAsset drops
      // support for the old shape. Bytes are not re-encoded.
      stage = "assets"
      if (!completed) {
        const entries = await allEntries()
        for (const [key, value] of Object.entries(entries)) {
          if (!key.startsWith("asset:") || record(value).value !== undefined)
            continue
          updates[key] = { createdAt: Date.now(), value }
        }
      }
      stage = "commit"
      if (report.length) await appendMigrationReport(report)
      if (Object.keys(updates).length)
        await writeEntries(updates, true, current)
      // Cleanup follows a successful commit; an interrupted retry reuses the
      // committed entries.
      stage = "localStorage cleanup"
      for (const key of legacyKeys)
        if (!failed.has(key)) localStorage.removeItem(key)
      if (!completed)
        await writeEntries({ [MARKER]: STORAGE_VERSION }, false, {
          [MARKER]: current[MARKER],
        })
    } catch (cause) {
      throw new StoredMigrationError(stage, cause)
    }
  })
}
