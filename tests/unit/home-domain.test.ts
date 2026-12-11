import {
  placeQuickControl,
  defaultHomeSettings,
  HOME_SETTING_KEYS,
  pickHomeSettings,
  sanitizeHomeSettings,
  sanitizeLayout,
  applyMaterialPreference,
  addQuickSiteControl,
  addQuickSystemControl,
  removeQuickControl,
  updateQuickSiteControl,
  resetSquareTabStyle,
  resetTabStyle,
  defaultQuickBar,
  MAX_QUICK_CONTROLS_PER_SIDE,
} from "@/lib/home"
import { describe, expect, it } from "vitest"
import { workspace } from "@/application/workspace"
import { homeFields, homeSchema } from "@/lib/data/config"
import { DEFAULT_BURNING_V2 } from "@/lib/material/burning-v2"
import { flushStorage } from "@/lib/storage"
import {
  DEFAULT_SQUARE_TAB_APPEARANCE,
  DEFAULT_TAB_APPEARANCE,
} from "@/lib/appearance/tab-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

describe("home domain", () => {
  it("derives the projection keys from the config schema", () => {
    const state = useHomeSettingsStore.getInitialState()
    const picked = pickHomeSettings(state)
    expect(HOME_SETTING_KEYS).toEqual(Object.keys(homeFields.shape))
    expect(Object.keys(picked)).toEqual(HOME_SETTING_KEYS)
    expect(picked).toEqual(defaultHomeSettings())
    expect(picked).not.toHaveProperty("setBackgroundType")
    expect(picked).not.toHaveProperty("resetTabStyle")
    expect(homeSchema.parse(picked)).toEqual(picked)
  })

  it("clamps narrow layout columns during hydration and preserves legacy radii", () => {
    expect(
      sanitizeLayout({ wideGridColumns: 2, narrowGridColumns: 8 })
    ).toMatchObject({
      wideGridColumns: 2,
      narrowGridColumns: 2,
    })
    expect(
      sanitizeLayout({ wideGridColumns: 1, narrowGridColumns: "8" })
        .narrowGridColumns
    ).toBe(1)
    const home = sanitizeHomeSettings({ folderRadius: 30 })
    expect(home.folderRadius).toBe(30)
    expect(home.tabAppearance.radius).toBe(30)
    expect(home.squareTabAppearance.radius).toBe(30)
  })

  it("adds, normalizes, reorders, edits and removes quick controls without mutating the input", () => {
    const initial = defaultQuickBar()
    expect(
      addQuickSiteControl(initial, "left", "site", " ", "example.com")
    ).toBeNull()
    const withSite = addQuickSiteControl(
      initial,
      "left",
      "site",
      " Example ",
      "example.com"
    )!
    const withSystem = addQuickSystemControl(
      withSite,
      "right",
      "system",
      "open-settings"
    )!
    const moved = placeQuickControl(withSystem, "site", "right", 0)
    expect(moved.right[0]).toEqual({
      id: "site",
      kind: "site",
      name: "Example",
      url: "https://example.com/",
    })
    const edited = updateQuickSiteControl(
      moved,
      "site",
      "Docs",
      "docs.example.com"
    )!
    expect(edited.right[0]).toMatchObject({
      name: "Docs",
      url: "https://docs.example.com/",
    })
    expect(
      removeQuickControl(edited, "site").right.map(({ id }) => id)
    ).toEqual(["default-settings", "system"])
    expect(initial).toEqual(defaultQuickBar())
  })

  it("caps quick controls on each side", () => {
    const initial = defaultQuickBar()
    const right = Array.from(
      { length: MAX_QUICK_CONTROLS_PER_SIDE },
      (_, index) => ({
        id: `system-${index}`,
        kind: "system" as const,
        action: "open-settings" as const,
      })
    )
    const full = { ...initial, right }
    expect(
      addQuickSiteControl(full, "right", "extra", "Example", "example.com")
    ).toEqual(full)
    expect(placeQuickControl(full, initial.left[0].id, "right", 0)).toBe(full)
  })

  it("clamps amplitude and keeps unchanged Fair Isle arrays by reference", () => {
    const home = defaultHomeSettings()
    expect(
      applyMaterialPreference(home, {
        id: "burning",
        params: { amplitude: 9 },
      })
    ).toEqual({ burningAmplitude: 2 })
    expect(
      applyMaterialPreference(home, {
        id: "burning",
        params: { amplitude: NaN },
      })
    ).toBeNull()
    const result = applyMaterialPreference(home, {
      id: "fair-isle",
      params: { ...home.fairIsle, bands: 7 },
    })
    expect(result?.fairIsle?.bands).toBe(7)
    expect(result?.fairIsle?.motifs).toBe(home.fairIsle.motifs)
    expect(result?.fairIsle?.colors).toBe(home.fairIsle.colors)
    expect(home.fairIsle.bands).toBe(5)
  })

  it("persists and resets Pixel burn V2 independently of the legacy amplitude", async () => {
    const initial = defaultHomeSettings()
    const { burningV2: defaultBurningV2, ...legacy } = initial
    expect(defaultBurningV2).toEqual(DEFAULT_BURNING_V2)
    expect(sanitizeHomeSettings(homeSchema.parse(legacy)).burningV2).toEqual(
      DEFAULT_BURNING_V2
    )

    await workspace.initialize()
    const store = useHomeSettingsStore
    await store.projection.rehydrate()
    const amplitude = store.getState().burningAmplitude
    const custom = {
      ...DEFAULT_BURNING_V2,
      preset: "custom",
      direction: "bottom-up",
      thermal: 55,
    } as const
    store.getState().setMaterialPreference({ id: "burning-v2", params: custom })
    await flushStorage()
    expect((await workspace.readSections(["home"])).data.home).toMatchObject({
      burningV2: custom,
      burningAmplitude: amplitude,
    })
    await store.projection.rehydrate()
    expect(store.getState().burningV2).toEqual(custom)

    store
      .getState()
      .setMaterialPreference({ id: "burning-v2", params: DEFAULT_BURNING_V2 })
    await flushStorage()
    expect((await workspace.readSections(["home"])).data.home).toMatchObject({
      burningV2: DEFAULT_BURNING_V2,
      burningAmplitude: amplitude,
    })
  })

  it("resets each tab style independently while retaining shared and icon radii", () => {
    const defaults = defaultHomeSettings()
    const home = {
      ...defaults,
      tabAppearance: {
        ...defaults.tabAppearance,
        radius: 30,
        iconRadius: 12,
        gap: 44,
      },
      squareTabAppearance: {
        ...defaults.squareTabAppearance,
        radius: 30,
        iconRadius: 20,
        gap: 34,
      },
    }
    expect(resetTabStyle(home)).toEqual({
      tabAppearance: { ...DEFAULT_TAB_APPEARANCE, radius: 30, iconRadius: 12 },
      folderRadius: 30,
      squareTabAppearance: home.squareTabAppearance,
      tabTexture: defaults.tabTexture,
      tabEffectCoverage: defaults.tabEffectCoverage,
    })
    expect(resetSquareTabStyle(home)).toEqual({
      squareTabAppearance: {
        ...DEFAULT_SQUARE_TAB_APPEARANCE,
        radius: 30,
        iconRadius: 20,
      },
      squareTabTexture: defaults.squareTabTexture,
      squareTabEffectCoverage: defaults.squareTabEffectCoverage,
    })
  })

  it("commits each reset as a single projected state update", async () => {
    await workspace.initialize()
    const store = useHomeSettingsStore
    await store.projection.rehydrate()
    store.projection.update({
      tabAppearance: {
        ...store.getState().tabAppearance,
        gap: 44,
        iconRadius: 12,
      },
      squareTabAppearance: {
        ...store.getState().squareTabAppearance,
        gap: 34,
        iconRadius: 20,
      },
      tabTexture: "topo-contour",
      squareTabTexture: "topo-contour",
      tabEffectCoverage: 90,
      squareTabEffectCoverage: 85,
    })
    await flushStorage()
    const seen: ReturnType<typeof pickHomeSettings>[] = []
    const unsubscribe = store.subscribe((state) =>
      seen.push(pickHomeSettings(state))
    )
    try {
      store.getState().resetTabStyle()
      store.getState().resetSquareTabStyle()
      await flushStorage()
      expect(seen).toHaveLength(2)
      expect(seen[0]).toMatchObject({
        tabAppearance: { gap: DEFAULT_TAB_APPEARANCE.gap, iconRadius: 12 },
        tabTexture: "burning",
        tabEffectCoverage: 65,
        squareTabEffectCoverage: 85,
      })
      expect(seen[1]).toMatchObject({
        squareTabAppearance: {
          gap: DEFAULT_SQUARE_TAB_APPEARANCE.gap,
          iconRadius: 20,
        },
        squareTabTexture: "burning",
        squareTabEffectCoverage: 65,
      })
      expect((await workspace.readSections(["home"])).data.home).toEqual(
        seen[1]
      )
    } finally {
      unsubscribe()
    }
  })
})

it("defaults missing new material settings and persists both independently", async () => {
  const { topoContour, sunCaustics, ...legacy } = defaultHomeSettings()
  const parsed = homeSchema.parse(legacy)
  expect(sanitizeHomeSettings(parsed)).toMatchObject({
    topoContour,
    sunCaustics,
  })

  await workspace.initialize()
  const store = useHomeSettingsStore
  await store.projection.rehydrate()
  const contour = { ...topoContour, preset: "custom" as const, density: 10 }
  const caustics = {
    ...sunCaustics,
    preset: "custom" as const,
    dispersion: 0.25,
  }
  const amplitude = store.getState().burningAmplitude
  store
    .getState()
    .setMaterialPreference({ id: "topo-contour", params: contour })
  store
    .getState()
    .setMaterialPreference({ id: "sun-caustics", params: caustics })
  await flushStorage()
  await store.projection.rehydrate()
  const expected = {
    topoContour: contour,
    sunCaustics: caustics,
    burningAmplitude: amplitude,
  }
  expect(store.getState()).toMatchObject(expected)
  expect((await workspace.readSections(["home"])).data.home).toMatchObject(
    expected
  )
})
