import { expect, test } from "vitest"
import { themeSchema } from "@/lib/data/config"
import { materialOverride, resolveMaterials } from "@/lib/material/config"
import {
  applyPreviewChoice,
  materialPreviewPresets,
  previewChoice,
  previewChoices,
} from "@/lib/material/preview"
import {
  editableGlassFields,
  materialPlacements,
  materialRegistry,
  materialStyles,
  supportsMaterial,
} from "@/lib/material/registry"
import { useHomeSettingsStore } from "@/stores/home-settings-store"

test("all material presets use supported preview choices", () => {
  for (const id of materialStyles) {
    const scene = materialPreviewPresets[id]
    for (const placement of materialPlacements) {
      expect(previewChoices(placement)).toContain(
        previewChoice(scene, placement)
      )
    }
    expect(
      materialRegistry[id].schema.safeParse(materialRegistry[id].defaults)
        .success
    ).toBe(true)
  }

  const glass = materialPreviewPresets["liquid-glass"]
  expect(glass.background).toEqual({
    kind: "wallpaper",
    asset: "glass-backdrop",
  })
  expect(applyPreviewChoice(glass, "control", "glass-backdrop")).toBe(glass)
  expect(applyPreviewChoice(glass, "card", "fair-isle")).toBe(glass)
  expect(applyPreviewChoice(glass, "background", "none").background).toEqual({
    kind: "material",
    material: "none",
  })
  expect(
    themeSchema.safeParse({
      theme: "dark",
      settingsAppearance: { backgroundMaterial: "glass-backdrop" },
    }).success
  ).toBe(false)
})

test("material resolution preserves legacy overrides, inherited values and zero intensity", () => {
  const stored = themeSchema.parse({
    theme: "dark",
    settingsAppearance: {
      sidebarMaterial: "fair-isle",
      controlMaterial: "burning",
      materialParameters: { control: { burning: 0 } },
    },
  })
  const target = { scope: "settings", placement: "control" } as const
  const preview = { scope: "preview", placement: "background" } as const
  const inherited = {
    burningAmplitude: 1.5,
    burningV2: { ...materialRegistry["burning-v2"].defaults, intensity: 83 },
    sunCaustics: { ...materialRegistry["sun-caustics"].defaults, speed: 0 },
    fairIsle: { ...materialRegistry["fair-isle"].defaults, stitchSize: 12 },
    liquidGlass: { ...materialRegistry["liquid-glass"].defaults, clarity: 91 },
  }
  const control = resolveMaterials(
    target,
    inherited,
    stored.settingsAppearance?.materialParameters?.control
  )
  expect(control.burning.params.amplitude).toBe(0)
  expect(control["burning-v2"].params).toEqual(inherited.burningV2)
  const override = materialOverride(control["burning-v2"])
  expect(override).toEqual({ "burning-v2": inherited.burningV2 })
  const fromTheme = themeSchema.parse({
    theme: "light",
    settingsAppearance: {
      backgroundMaterial: "burning-v2",
      materialParameters: { background: override },
    },
  })
  expect(
    resolveMaterials(
      preview,
      undefined,
      fromTheme.settingsAppearance?.materialParameters?.background
    )["burning-v2"].params
  ).toEqual(inherited.burningV2)
  expect(control["topo-contour"].params).toEqual(
    materialRegistry["topo-contour"].defaults
  )
  expect(control["sun-caustics"].params).toEqual(inherited.sunCaustics)
  const topo = { ...control["topo-contour"].params, density: 10 }
  expect(
    resolveMaterials(target, inherited, { "topo-contour": topo })[
      "topo-contour"
    ].params
  ).toEqual(topo)
  expect(control["liquid-glass"].params.clarity).toBe(91)
  expect(materialOverride(control.burning)).toEqual({ burning: 0 })

  const displayed = resolveMaterials(preview, inherited, {
    "star-trails": { speed: 0, mode: "static" },
  })
  expect(displayed.burning.params.amplitude).toBe(1.5)
  expect(displayed["fair-isle"].params.stitchSize).toBe(12)
  expect(materialOverride(displayed["star-trails"])).toEqual({
    "star-trails": { speed: 0, mode: "static" },
  })
  expect(resolveMaterials(preview)["star-trails"].params.mode).toBe("dynamic")
  expect(resolveMaterials(target)["star-trails"].params.mode).toBe("static")
  expect(editableGlassFields(target)).not.toContain("refraction")
  expect(editableGlassFields(preview)).toContain("refraction")
  expect(
    supportsMaterial("fair-isle", { scope: "settings", placement: "card" })
  ).toBe(true)
  expect(
    supportsMaterial("fair-isle", { scope: "preview", placement: "card" })
  ).toBe(false)
})

test("setMaterialPreference clamps amplitudes and preserves unchanged fairIsle arrays", () => {
  const store = useHomeSettingsStore
  const initialFairIsle = store.getState().fairIsle
  const initialBurningV2 = store.getState().burningV2

  store.getState().setMaterialPreference({
    id: "burning",
    params: { amplitude: 99 },
  })
  expect(store.getState().burningAmplitude).toBe(
    materialRegistry.burning.range.max
  )

  store.getState().setMaterialPreference({
    id: "burning",
    params: { amplitude: Number.NaN },
  })
  expect(store.getState().burningAmplitude).toBe(
    materialRegistry.burning.range.max
  )

  expect(store.getState().burningV2).toBe(initialBurningV2)
  store.getState().setMaterialPreference({
    id: "burning-v2",
    params: { ...initialBurningV2, speed: 1.47, intensity: 98 },
  })
  expect(store.getState().burningV2).toEqual({
    ...initialBurningV2,
    speed: 1.5,
    intensity: 98,
  })
  expect(store.getState().burningAmplitude).toBe(
    materialRegistry.burning.range.max
  )

  store.getState().setMaterialPreference({
    id: "liquid-glass",
    params: { ...materialRegistry["liquid-glass"].defaults, clarity: 72 },
  })
  expect(store.getState().liquidGlass.clarity).toBe(72)

  store.getState().setMaterialPreference({
    id: "fair-isle",
    params: { ...initialFairIsle, stitchSize: 10 },
  })
  expect(store.getState().fairIsle.stitchSize).toBe(10)
  expect(store.getState().fairIsle.motifs).toBe(initialFairIsle.motifs)
  expect(store.getState().fairIsle.colors).toBe(initialFairIsle.colors)
})
