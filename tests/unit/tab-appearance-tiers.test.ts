import { describe, expect, it } from "vitest"
import { workspace } from "@/application/workspace"
import {
  defaultHomeSettings,
  DEFAULT_TAB_EFFECT_COVERAGE,
  pickHomeSettings,
} from "@/lib/home-settings"
import {
  DEFAULT_SQUARE_TAB_APPEARANCE,
  DEFAULT_TAB_APPEARANCE,
  sanitizeSquareTabAppearance,
  sanitizeTabAppearance,
} from "@/lib/tab-appearance"
import {
  tabCoverageLevel,
  tabCoverageValue,
  tabDensityLevel,
  tabDensityLevels,
  tabDensityPatch,
  tabDisplayMode,
  tabDisplayModes,
  tabDisplayPatch,
  tabIconShape,
  tabIconShapePatch,
  tabIconShapes,
  tabRadiusLevel,
  tabRadiusValue,
  tabShadowLevel,
} from "@/lib/tab-appearance-tiers"
import { tileAppearanceLevels } from "@/lib/tile-appearance"
import { flushStorage } from "@/lib/storage"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

describe("tab appearance tiers", () => {
  it("matches default strip and square appearances to out-of-the-box tiers", () => {
    expect(
      tabDisplayMode(DEFAULT_TAB_APPEARANCE, DEFAULT_SQUARE_TAB_APPEARANCE)
    ).toBe("both")
    expect(
      tabDensityLevel(DEFAULT_TAB_APPEARANCE, DEFAULT_SQUARE_TAB_APPEARANCE)
    ).toBe("standard")
    expect(
      tabIconShape(DEFAULT_TAB_APPEARANCE, DEFAULT_SQUARE_TAB_APPEARANCE)
    ).toBe("sharp")
    expect(
      tabCoverageLevel(DEFAULT_TAB_EFFECT_COVERAGE, DEFAULT_TAB_EFFECT_COVERAGE)
    ).toBe("medium")
    expect(tabRadiusLevel(DEFAULT_TAB_APPEARANCE.radius)).toBe("medium")
    expect(
      tabShadowLevel(DEFAULT_TAB_APPEARANCE, DEFAULT_SQUARE_TAB_APPEARANCE)
    ).toBe("none")
  })

  it("maps every tier patch cleanly while preserving strip horizontal and square vertical directions", () => {
    for (const mode of tabDisplayModes) {
      const patch = tabDisplayPatch(mode)
      const strip = sanitizeTabAppearance({
        ...DEFAULT_TAB_APPEARANCE,
        ...patch.strip,
      })
      const square = sanitizeSquareTabAppearance({
        ...DEFAULT_SQUARE_TAB_APPEARANCE,
        ...patch.square,
      })
      expect(tabDisplayMode(strip, square)).toBe(mode)
      expect(strip.direction).toBe("right")
      expect(square.direction).toBe("top")
      if (mode === "both") {
        expect(strip.justify).toBe(DEFAULT_TAB_APPEARANCE.justify)
        expect(strip.textAlign).toBe(DEFAULT_TAB_APPEARANCE.textAlign)
        expect(square.justify).toBe(DEFAULT_SQUARE_TAB_APPEARANCE.justify)
        expect(square.textAlign).toBe(DEFAULT_SQUARE_TAB_APPEARANCE.textAlign)
      } else {
        expect(strip.justify).toBe("center")
        expect(strip.align).toBe("center")
        expect(square.justify).toBe("center")
        expect(square.align).toBe("center")
      }
    }

    for (const level of tabDensityLevels) {
      const patch = tabDensityPatch(level)
      const strip = sanitizeTabAppearance({
        ...DEFAULT_TAB_APPEARANCE,
        ...patch.strip,
      })
      const square = sanitizeSquareTabAppearance({
        ...DEFAULT_SQUARE_TAB_APPEARANCE,
        ...patch.square,
      })
      expect(tabDensityLevel(strip, square)).toBe(level)
      expect(strip.direction).toBe("right")
      expect(square.direction).toBe("top")
      if (level === "standard") {
        expect(strip).toEqual(DEFAULT_TAB_APPEARANCE)
        expect(square).toEqual(DEFAULT_SQUARE_TAB_APPEARANCE)
      }
    }

    for (const shape of tabIconShapes) {
      const patch = tabIconShapePatch(shape)
      const strip = sanitizeTabAppearance({
        ...DEFAULT_TAB_APPEARANCE,
        ...patch.strip,
      })
      const square = sanitizeSquareTabAppearance({
        ...DEFAULT_SQUARE_TAB_APPEARANCE,
        ...patch.square,
      })
      expect(tabIconShape(strip, square)).toBe(shape)
      expect(strip.direction).toBe("right")
      expect(square.direction).toBe("top")
    }

    expect(tabCoverageValue("small")).toBe(40)
    expect(tabCoverageValue("medium")).toBe(65)
    expect(tabCoverageValue("large")).toBe(90)
    expect(tabCoverageLevel(40, 40)).toBe("small")
    expect(tabCoverageLevel(65, 65)).toBe("medium")
    expect(tabCoverageLevel(90, 90)).toBe("large")

    expect(tabRadiusValue("none")).toBe(0)
    expect(tabRadiusValue("small")).toBe(10)
    expect(tabRadiusValue("medium")).toBe(16)
    expect(tabRadiusValue("large")).toBe(24)
    for (const level of tileAppearanceLevels) {
      expect(tabRadiusLevel(tabRadiusValue(level))).toBe(level)
    }
  })

  it("returns null safely for non-tier legacy custom v5 values and diverged strip/square pairs", () => {
    const customStrip = {
      ...DEFAULT_TAB_APPEARANCE,
      paddingX: 17,
      iconRadius: 12,
      borderOpacity: 75,
      shadow: "small" as const,
    }
    const customSquare = {
      ...DEFAULT_SQUARE_TAB_APPEARANCE,
      paddingX: 9,
      iconRadius: 12,
      borderOpacity: 75,
      shadow: "large" as const,
    }
    const beforeStrip = structuredClone(customStrip)
    const beforeSquare = structuredClone(customSquare)

    expect(tabDensityLevel(customStrip, customSquare)).toBeNull()
    expect(tabIconShape(customStrip, customSquare)).toBeNull()
    expect(tabRadiusLevel(28)).toBeNull()
    expect(tabShadowLevel(customStrip, customSquare)).toBeNull()
    expect(tabCoverageLevel(43, 43)).toBeNull()
    expect(tabCoverageLevel(40, 90)).toBeNull()
    expect(
      tabDisplayMode(
        { ...DEFAULT_TAB_APPEARANCE, display: "icon" },
        { ...DEFAULT_SQUARE_TAB_APPEARANCE, display: "both" }
      )
    ).toBeNull()
    expect(
      tabIconShape(
        { ...DEFAULT_TAB_APPEARANCE, iconRadius: 0 },
        { ...DEFAULT_SQUARE_TAB_APPEARANCE, iconRadius: 24 }
      )
    ).toBeNull()

    // 只读判断不会修改已持久化的自定义配置。
    expect(customStrip).toEqual(beforeStrip)
    expect(customSquare).toEqual(beforeSquare)
  })

  it("applies unified tier updates and resets all tab styles including shared radius atomically", async () => {
    await workspace.initialize()
    const store = useHomeSettingsStore
    await store.projection.rehydrate()
    store.getState().setComponentRadius(28)
    await flushStorage()

    const seen: ReturnType<typeof pickHomeSettings>[] = []
    const unsubscribe = store.subscribe((state) =>
      seen.push(pickHomeSettings(state))
    )

    try {
      store.getState().applyUnifiedTabAppearance(tabDensityPatch("comfortable"))
      store.getState().applyUnifiedTabAppearance(tabIconShapePatch("circle"))
      store.getState().setUnifiedTabTexture("particles")
      store.getState().setUnifiedTabEffectCoverage(tabCoverageValue("large"))
      await flushStorage()

      expect(seen).toHaveLength(4)
      expect(seen[0].tabAppearance).toMatchObject({
        direction: "right",
        paddingX: 20,
        paddingY: 12,
        gap: 16,
        fontSize: 16,
        iconScale: 115,
        radius: 28,
      })
      expect(seen[0].squareTabAppearance).toMatchObject({
        direction: "top",
        paddingX: 12,
        paddingY: 12,
        gap: 8,
        fontSize: 16,
        iconScale: 115,
        radius: 28,
      })
      expect(seen[1].tabAppearance.iconRadius).toBe(50)
      expect(seen[1].squareTabAppearance.iconRadius).toBe(50)
      expect(seen[2].tabTexture).toBe("particles")
      expect(seen[2].squareTabTexture).toBe("particles")
      expect(seen[3].tabEffectCoverage).toBe(90)
      expect(seen[3].squareTabEffectCoverage).toBe(90)

      store.getState().resetAllTabStyles()
      await flushStorage()

      expect(seen).toHaveLength(5)
      const defaults = defaultHomeSettings()
      expect(seen[4]).toMatchObject({
        folderRadius: DEFAULT_TAB_APPEARANCE.radius,
        tabAppearance: DEFAULT_TAB_APPEARANCE,
        squareTabAppearance: DEFAULT_SQUARE_TAB_APPEARANCE,
        tabTexture: defaults.tabTexture,
        squareTabTexture: defaults.squareTabTexture,
        tabEffectCoverage: defaults.tabEffectCoverage,
        squareTabEffectCoverage: defaults.squareTabEffectCoverage,
      })
      expect((await workspace.readSections(["home"])).data.home).toEqual(
        seen[4]
      )
    } finally {
      unsubscribe()
    }
  })
})
