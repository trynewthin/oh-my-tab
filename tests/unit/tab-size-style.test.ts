import { describe, expect, test } from "vitest"
import {
  configSchema,
  defaultConfig,
  homePatchSchema,
  patchHomeSettings,
} from "@/lib/data/config"
import {
  patchTabSizeStyle,
  resolveTabStyle,
  type TabSizeStyles,
} from "@/lib/appearance/tab-size-style"
import { defaultHomeSettings, sanitizeHomeSettings } from "@/lib/home"
import { getComponentSizeOptions } from "@/lib/grid/registry"
import { tabLayouts } from "@/lib/appearance/tab-size-style"

describe("tab size styles", () => {
  test("every registered size can customize its own style", () => {
    expect(new Set(Object.keys(tabLayouts))).toEqual(
      new Set(
        getComponentSizeOptions("tab", "editor").map((entry) => entry.value)
      )
    )
    const styles: TabSizeStyles = {
      small: { layout: "inline", display: "both" },
      medium: { layout: "headline", fontSize: 22, texture: "none" },
      "square-large": { layout: "poster", coverage: "large" },
      "square-medium": { fontFamily: "mono", shadow: "large" },
      "square-small": { iconScale: 130, iconShape: "circle" },
    }
    const config = defaultConfig()
    config.home.tabSizeStyles = styles
    const restored = configSchema.parse(JSON.parse(JSON.stringify(config)))
    expect(restored.home.tabSizeStyles).toEqual(styles)
    const edited = patchHomeSettings(
      restored.home,
      homePatchSchema.parse({ tabTexture: "none" })
    )
    expect(edited.tabSizeStyles).toEqual(styles)
    expect(sanitizeHomeSettings(edited).tabSizeStyles).toEqual(styles)
  })
  test("removing an override restores inheritance without copying sibling values", () => {
    const other = { medium: { fontSize: 20 } }
    const edited = patchTabSizeStyle(other, "square-large", {
      layout: "poster",
      texture: "none",
      fontSize: 33,
    })
    const home = defaultHomeSettings()
    const base = {
      appearance: { ...home.squareTabAppearance, fontFamily: "serif" as const },
      texture: home.squareTabTexture,
      coverage: 65,
    }
    expect(
      resolveTabStyle("square-large", base, edited["square-large"])
    ).toMatchObject({
      texture: "none",
      showHost: true,
      appearance: { fontSize: 33, fontFamily: "serif", justify: "between" },
    })
    const reset = patchTabSizeStyle(edited, "square-large", {
      texture: undefined,
    })
    expect(reset["square-large"]).toEqual({ layout: "poster", fontSize: 33 })
    expect(
      resolveTabStyle("square-large", base, reset["square-large"]).texture
    ).toEqual(home.squareTabTexture)
    expect(patchTabSizeStyle(reset, "square-large", null)).toEqual(other)
    expect(patchTabSizeStyle(other, "medium", { fontSize: undefined })).toEqual(
      {}
    )
  })
  test("legacy settings keep their strip and square defaults until customized", () => {
    const config = defaultConfig()
    const legacy = JSON.parse(JSON.stringify(config))
    delete legacy.home.tabSizeStyles
    legacy.home.squareTabAppearance.fontSize = 17
    const home = configSchema.parse(legacy).home
    expect(home.tabSizeStyles).toEqual({})
    const base = {
      appearance: home.squareTabAppearance,
      texture: home.squareTabTexture,
      coverage: 55,
    }
    expect(
      resolveTabStyle("square-large", base, home.tabSizeStyles["square-large"])
        .appearance.fontSize
    ).toBe(17)
    expect(
      resolveTabStyle("square-large", base, {
        display: "icon",
        layout: "poster",
      })
    ).toMatchObject({
      showHost: false,
      appearance: { display: "icon", justify: "center" },
    })
  })
  test.each([
    { invalid: { shadow: "large" } },
    { "square-small": { display: "text" } },
    { medium: { layout: "poster" } },
    { small: { fontSize: 38 } },
    { "square-medium": { texture: "unknown" } },
    { "square-large": { iconScale: -1 } },
    { "square-medium": { invalid: true } },
  ])(
    "invalid size overrides cannot enter a backup or patch: %j",
    (tabSizeStyles) => {
      const config = defaultConfig()
      expect(homePatchSchema.safeParse({ tabSizeStyles }).success).toBe(false)
      expect(
        configSchema.safeParse({
          ...config,
          home: { ...config.home, tabSizeStyles },
        }).success
      ).toBe(false)
    }
  )
})
