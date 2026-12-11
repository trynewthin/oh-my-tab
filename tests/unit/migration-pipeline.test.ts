import { beforeEach, describe, expect, it } from "vitest"
import { CONFIG_VERSION, STORAGE_VERSION } from "@/lib/data/version"
import { configSchema } from "@/lib/data/config"
import {
  canonicalJson,
  decodeDataUrlImage,
  extractInlineDataUrlImage,
  sha256Hex,
  validateImageBlob,
} from "@/lib/data/codec"
import { encodeEnvelope, inspectEnvelope } from "@/lib/data/envelope"
import {
  ConfigMigrationError,
  runConfigMigrations,
  validateMigrationSteps,
  type ConfigMigrationStep,
} from "@/lib/migrations/pipeline"
import { createConfigMigrationSteps } from "@/lib/migrations/steps/v1-to-v5"
import { migrateConfig } from "@/lib/migrations/v2"
import { migrateStoredData } from "@/lib/migrations/storage"
import { localWorkspace } from "@/lib/data/local-workspace"
import {
  clearAllData,
  DATA_KEYS,
  flushStorage,
  readEntries,
  writeEntries,
} from "@/lib/storage"
import { useLocaleStore } from "@/stores/locale-store"
import { legacyLocalStorage } from "./setup"
import v1 from "../fixtures/migrations/v1-config.json"
import v2 from "../fixtures/migrations/v2-config.json"
import v3 from "../fixtures/migrations/v3-config.json"
import v4 from "../fixtures/migrations/v4-config.json"
import v5 from "../fixtures/migrations/v5-config.json"
import v6 from "../fixtures/migrations/v6-future-config.json"

const steps = createConfigMigrationSteps(1_700_000_000_000)

describe("configuration migration pipeline", () => {
  it("requires one contiguous chain from the oldest supported version", () => {
    expect(() => validateMigrationSteps(steps, CONFIG_VERSION)).not.toThrow()
    expect(() =>
      validateMigrationSteps(steps.slice(1), CONFIG_VERSION)
    ).toThrow()
    expect(() =>
      validateMigrationSteps([steps[0], ...steps.slice(2)], CONFIG_VERSION)
    ).toThrow()
    expect(() => validateMigrationSteps(steps, CONFIG_VERSION + 1)).toThrow()
    expect(() => validateMigrationSteps(steps, CONFIG_VERSION - 1)).toThrow()
    for (const to of [1, 3])
      expect(() =>
        validateMigrationSteps([{ ...steps[0], to }, ...steps.slice(1)], 5)
      ).toThrow()
    expect(() =>
      validateMigrationSteps(
        [steps[0], { ...steps[1], to: steps[0].from }, ...steps.slice(2)],
        CONFIG_VERSION
      )
    ).toThrow()
  })

  it("runs synthetic v5 to v7 steps in order from either starting point", () => {
    const calls: unknown[] = []
    const next: ConfigMigrationStep[] = [
      {
        from: 5,
        to: 6,
        description: "Add a synthetic field",
        migrate(doc) {
          calls.push(doc.version)
          return { ...doc, sample: 2 }
        },
      },
      {
        from: 6,
        to: 7,
        description: "Extend the synthetic field",
        migrate(doc) {
          calls.push(doc.version)
          return { ...doc, sample: Number(doc.sample) + 10 }
        },
      },
    ]
    const options = { targetVersion: 7, steps: [...steps, ...next] }
    expect(runConfigMigrations(v5, options)).toEqual({
      ...v5,
      version: 7,
      sample: 12,
    })
    expect(calls).toEqual([5, 6])
    calls.length = 0
    expect(runConfigMigrations({ ...v6, sample: 7 }, options)).toEqual({
      ...v6,
      version: 7,
      sample: 17,
    })
    expect(calls).toEqual([6])
  })

  it.each([v1, v2, v3, v4, v5])(
    "migrates frozen v$version fixtures to valid version 5 without changing the source",
    (fixture) => {
      const original = structuredClone(fixture)
      const result = runConfigMigrations(fixture, { steps })
      expect(CONFIG_VERSION).toBe(5)
      expect(result.version).toBe(CONFIG_VERSION)
      expect(configSchema.safeParse(result)).toMatchObject({ success: true })
      expect(fixture).toEqual(original)
    }
  )

  it("preserves historical settings, artwork, garden history and layouts", () => {
    const migrated = (fixture: unknown) =>
      configSchema.parse(runConfigMigrations(fixture, { steps }))
    const oldest = migrated(v1)
    expect(oldest.home).toMatchObject({
      tabTexture: "topo-contour",
      transitionsEnabled: true,
      backgroundType: "solid",
    })
    expect(oldest.search.openInNewTab).toBe(true)
    expect(oldest.garden).toMatchObject({
      points: 10,
      lastCheckIn: "2023-11-14",
      album: [{ appearance: "classic", seed: 3487918080 }],
    })
    expect(oldest.grid.items.map((item) => item.id)).toEqual(["pot-v1"])
    expect(oldest.grid.layouts).toEqual({ 16: { "pot-v1": { x: 0, y: 0 } } })
    const art = migrated(v2).grid.items[0]
    if (art.kind !== "dot-canvas") throw new Error("Expected canvas")
    expect(art.pixels).toHaveLength(576)
    expect(art.pixels[96]).toBe("#123456")
    expect(art.pixels[479]).toBe("#abcdef")
    const shortcuts = migrated(v3)
    expect(shortcuts.home.quickBar).toEqual(v3.home.quickBar)
    expect(shortcuts.home.tabAppearance).toMatchObject({
      paddingX: 12,
      paddingY: 12,
      fontSize: 14,
    })
    expect(shortcuts.search.openInNewTab).toBe(false)
    const countdowns = migrated(v4)
    expect(countdowns.garden.album[0].appearance).toBe("varied")
    expect(countdowns.grid.items).toMatchObject([
      { id: "events-v4", size: "wide", event: { title: "First" } },
      { id: "events-v4:countdown:1", size: "wide", event: { title: "Second" } },
    ])
    expect(countdowns.grid.layouts).toEqual({
      16: { "events-v4": { x: 2, y: 3 } },
    })
  })

  it("copies current configurations without running historical steps", () => {
    const result = runConfigMigrations(v5, { steps: [] })
    expect(result).not.toBe(v5)
    expect(result.home).toBe(v5.home)
    expect(result).toEqual(v5)
  })

  it("distinguishes future formats from invalid versions", () => {
    expect(() => runConfigMigrations(v6, { steps })).toThrow(
      ConfigMigrationError
    )
    expect(() => runConfigMigrations(v6, { steps })).toThrow(
      expect.objectContaining({ code: "UNSUPPORTED_VERSION" })
    )
    for (const invalid of [
      null,
      [],
      "5",
      {},
      ...[0, -1, 1.5, "5"].map((version) => ({ version })),
    ])
      expect(() => runConfigMigrations(invalid, { steps })).toThrow(
        expect.objectContaining({ code: "INVALID_CONFIG" })
      )
  })
})

describe("startup storage migration", () => {
  beforeEach(async () => {
    legacyLocalStorage.clear()
    await clearAllData()
  })

  it("preserves a future marker and leaves missing workspace sections unwritten", async () => {
    const marker = "omt.migrations"
    const theme = encodeEnvelope({ theme: "dark", future: true }, 6)
    await writeEntries({ [marker]: 6, "omt.theme-mode": theme })
    const keys = [marker, ...DATA_KEYS]
    const before = await readEntries(keys)

    await migrateStoredData()
    expect(await localWorkspace.initialize()).toEqual([])
    expect(await readEntries(keys)).toEqual(before)
  })

  it("matches backup migration's onboarding default for the v1 fixture", async () => {
    legacyLocalStorage.set("omt.home-settings", encodeEnvelope(v1.home, 1))
    legacyLocalStorage.set("omt.theme-mode", encodeEnvelope(v1.theme, 1))
    legacyLocalStorage.set("omt.search-engines", encodeEnvelope(v1.search, 1))
    legacyLocalStorage.set("omt.tab-grid", encodeEnvelope(v1.grid, 1))
    const migrated = configSchema.parse(migrateConfig(v1))
    expect(migrated.onboarding.seen).toBe(true)

    await migrateStoredData()
    await localWorkspace.initialize()
    expect((await localWorkspace.readSections(["onboarding"])).data).toEqual({
      onboarding: migrated.onboarding,
    })
  })

  it("leaves onboarding unseen on an empty install", async () => {
    await migrateStoredData()
    await localWorkspace.initialize()
    expect((await localWorkspace.readSections(["onboarding"])).data).toEqual({
      onboarding: { seen: false },
    })
  })

  it("blocks locale store writes to a future envelope", async () => {
    const key = "omt.locale"
    const future = encodeEnvelope({ preference: "en", future: true }, 6)
    await writeEntries({ [key]: future })
    await useLocaleStore.persist.rehydrate()

    useLocaleStore.getState().setPreference("system")
    await expect(flushStorage()).rejects.toMatchObject({
      code: "UNSUPPORTED_VERSION",
      details: { key },
    })
    expect(await readEntries([key])).toEqual({ [key]: future })
  })
})

describe("storage envelope", () => {
  const state = { theme: "dark" }
  it("round-trips stored values and handles missing records", () => {
    expect(inspectEnvelope(null)).toEqual({ status: "missing" })
    expect(inspectEnvelope(undefined)).toEqual({ status: "missing" })
    expect(inspectEnvelope(encodeEnvelope(state))).toEqual({
      status: "ok",
      version: STORAGE_VERSION,
      state,
    })
    expect(inspectEnvelope(encodeEnvelope(state, 0))).toMatchObject({
      status: "ok",
      version: 0,
    })
    const unversioned = JSON.stringify({ state })
    expect(inspectEnvelope(unversioned)).toEqual({ status: "invalid" })
    expect(
      inspectEnvelope(unversioned, STORAGE_VERSION, { legacyUnversioned: true })
    ).toMatchObject({
      status: "ok",
      version: 0,
    })
  })

  it.each([
    "{broken",
    "null",
    "[]",
    42,
    encodeEnvelope(state, -1),
    encodeEnvelope(state, 0.5),
    ...[-1, 0.5, null, "5"].map((minReadVersion) =>
      JSON.stringify({ version: STORAGE_VERSION, minReadVersion, state })
    ),
  ])("rejects invalid envelopes (%j)", (raw) => {
    expect(inspectEnvelope(raw)).toEqual({ status: "invalid" })
  })

  it("honors future writers and minimum reader versions", () => {
    const version = STORAGE_VERSION + 1
    const future = encodeEnvelope(state, version)
    const guard = JSON.stringify({
      state,
      version: STORAGE_VERSION,
      minReadVersion: version,
    })
    expect(inspectEnvelope(future)).toEqual({
      status: "unsupported-version",
      version,
    })
    expect(inspectEnvelope(future, STORAGE_VERSION, { strict: false })).toEqual(
      {
        status: "ok",
        version,
        state,
      }
    )
    expect(inspectEnvelope(guard, STORAGE_VERSION, { strict: false })).toEqual({
      status: "unsupported-version",
      version: STORAGE_VERSION,
      minReadVersion: version,
    })
  })
})

describe("data codecs", () => {
  it("canonicalizes object keys while preserving array order", () => {
    const a = { z: [{ b: 2, a: 1 }, 3], a: null }
    const b = { a: null, z: [{ a: 1, b: 2 }, 3] }
    expect(canonicalJson(a)).toBe(canonicalJson(b))
    expect(canonicalJson(a)).toBe('{"a":null,"z":[{"a":1,"b":2},3]}')
    expect(canonicalJson({ ...b, z: [...b.z].reverse() })).not.toBe(
      canonicalJson(b)
    )
  })

  it("hashes only the bytes in the supplied view", async () => {
    const bytes = new TextEncoder().encode("_abc_")
    expect(await sha256Hex(bytes.subarray(1, 4))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    )
  })

  it("decodes inline images losslessly and checks their MIME and size", async () => {
    const dataUrl = "data:image/png;base64,AP8="
    const image = decodeDataUrlImage(dataUrl)
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(
      Uint8Array.of(0, 255)
    )
    expect(image.type).toBe("image/png")
    expect(validateImageBlob(image)).toBe(true)
    expect(validateImageBlob(image, 1)).toBe(false)
    expect(validateImageBlob(new Blob([], { type: "image/png" }))).toBe(false)
    expect(validateImageBlob(new Blob(["x"], { type: "text/plain" }))).toBe(
      false
    )
    expect(extractInlineDataUrlImage(dataUrl)).toEqual(image)
    expect(extractInlineDataUrlImage("asset:123")).toBeUndefined()
    expect(() => decodeDataUrlImage("data:text/plain;base64,WA==")).toThrow()
    expect(() => decodeDataUrlImage("data:image/png;base64,!!!")).toThrow()
  })
})
