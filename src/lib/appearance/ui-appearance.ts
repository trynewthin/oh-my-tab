import { z } from "zod"
import { materialOverridesSchema } from "@/lib/material/config"
import {
  materialStyles,
  normalizeMaterialStyle,
  supportsMaterial,
  type MaterialTarget,
} from "@/lib/material/registry"

export const uiRadiusOptions = ["none", "small", "medium", "large"] as const
export const uiDepthOptions = ["none", "subtle", "medium", "strong"] as const

export type UiRadius = (typeof uiRadiusOptions)[number]
export type UiDepth = (typeof uiDepthOptions)[number]

export const defaultUiAppearance = "medium"

export function supportsSquircle(): boolean {
  return (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("corner-shape", "squircle")
  )
}

/** 与 src/index.css 中 --ui-radius-tile 令牌保持一致的像素值，供 SVG 等需要数值圆角的渲染使用。 */
export function uiTileRadiusPx(radius: UiRadius, squircle?: boolean): number {
  const usesSquircle = squircle ?? supportsSquircle()
  if (usesSquircle) {
    switch (radius) {
      case "none":
        return 0
      case "small":
        return 16
      case "medium":
        return 32
      case "large":
        return 48
    }
  }
  switch (radius) {
    case "none":
      return 0
    case "small":
      return 10
    case "medium":
      return 16
    case "large":
      return 32
  }
}
export const defaultSettingsPanelOpacity = 65
export const maxSettingsPanelBlur = 32
const settingsPanelMaterial = "settings-panel"

const uiAppearanceOverridesSchema = z.object({
  radius: z.enum(uiRadiusOptions).optional(),
  border: z.enum(uiDepthOptions).optional(),
  shadow: z.enum(uiDepthOptions).optional(),
})

export type UiAppearanceOverrides = z.infer<typeof uiAppearanceOverridesSchema>

const settingsMaterialTargets = {
  background: { scope: "settings", placement: "background" },
  sidebar: { scope: "settings", placement: "card" },
  control: { scope: "settings", placement: "control" },
} as const satisfies Record<string, MaterialTarget>

function materialFor(slot: keyof typeof settingsMaterialTargets) {
  return z
    .preprocess(
      normalizeMaterialStyle,
      z
        .enum(materialStyles)
        .refine((style) =>
          supportsMaterial(style, settingsMaterialTargets[slot])
        )
    )
    .optional()
}

const backgroundMaskLimits = { strength: 100, blur: 32 } as const

const backgroundMaskSchema = z.object({
  strength: z.number().int().min(0).max(backgroundMaskLimits.strength),
  blur: z.number().int().min(0).max(backgroundMaskLimits.blur),
})

export const settingsAppearanceSchema = uiAppearanceOverridesSchema.extend({
  panelOpacity: z.number().int().min(0).max(100).optional(),
  panelBlur: z.number().int().min(0).max(maxSettingsPanelBlur).optional(),
  panelTitleBackground: z.boolean().optional(),
  backgroundMaterial: materialFor("background"),
  backgroundMask: backgroundMaskSchema.optional(),
  sidebarMaterial: z
    .union([z.literal(settingsPanelMaterial), materialFor("sidebar")])
    .optional(),
  controlMaterial: materialFor("control"),
  materialParameters: z
    .object({
      background: materialOverridesSchema.optional(),
      sidebar: materialOverridesSchema.optional(),
      control: materialOverridesSchema.optional(),
    })
    .optional(),
})
