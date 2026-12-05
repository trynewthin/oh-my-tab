import { z } from "zod"
import {
  materialOverridesSchema,
  type MaterialOverrides,
} from "@/lib/material/config"
import {
  materialStyles,
  supportsMaterial,
  type MaterialTarget,
  type MaterialStyle,
} from "@/lib/material/registry"

export const uiRadiusOptions = ["none", "small", "medium", "large"] as const
export const uiDepthOptions = ["none", "subtle", "medium", "strong"] as const

export type UiRadius = (typeof uiRadiusOptions)[number]
export type UiDepth = (typeof uiDepthOptions)[number]

export const defaultUiAppearance = "medium"
export const defaultSettingsPanelOpacity = 65
export const maxSettingsPanelBlur = 32
export const settingsPanelMaterial = "settings-panel"

export const uiAppearanceOverridesSchema = z.object({
  radius: z.enum(uiRadiusOptions).optional(),
  border: z.enum(uiDepthOptions).optional(),
  shadow: z.enum(uiDepthOptions).optional(),
})

export type UiAppearanceOverrides = z.infer<typeof uiAppearanceOverridesSchema>

export const settingsMaterialTargets = {
  background: { scope: "settings", placement: "background" },
  sidebar: { scope: "settings", placement: "card" },
  control: { scope: "settings", placement: "control" },
} as const satisfies Record<string, MaterialTarget>

function materialFor(slot: keyof typeof settingsMaterialTargets) {
  return z
    .enum(materialStyles)
    .refine((style) => supportsMaterial(style, settingsMaterialTargets[slot]))
    .optional()
}

export const backgroundMaskLimits = { strength: 100, blur: 32 } as const

const backgroundMaskSchema = z.object({
  strength: z.number().int().min(0).max(backgroundMaskLimits.strength),
  blur: z.number().int().min(0).max(backgroundMaskLimits.blur),
})

export type SettingsBackgroundMask = z.infer<typeof backgroundMaskSchema>

export function resolveSettingsBackgroundMask(
  material: MaterialStyle,
  mask?: SettingsBackgroundMask
): SettingsBackgroundMask {
  return mask ?? { strength: material === "fair-isle" ? 60 : 0, blur: 0 }
}

export type SettingsMaterialParameters = MaterialOverrides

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

export type SettingsAppearance = z.infer<typeof settingsAppearanceSchema>
export type SettingsMaterialSlot = keyof NonNullable<
  SettingsAppearance["materialParameters"]
>

export const resetSettingsMaterialsPatch: SettingsAppearance = {
  backgroundMaterial: undefined,
  backgroundMask: undefined,
  sidebarMaterial: undefined,
  controlMaterial: undefined,
  panelOpacity: undefined,
  panelBlur: undefined,
  panelTitleBackground: undefined,
  materialParameters: undefined,
}

export function hasSettingsPanelOverrides(
  appearance?: SettingsAppearance
): boolean {
  if (!appearance) return false
  return (
    (appearance.panelOpacity !== undefined &&
      appearance.panelOpacity !== defaultSettingsPanelOpacity) ||
    (appearance.panelBlur ?? 0) > 0 ||
    Boolean(appearance.panelTitleBackground)
  )
}

export function hasSettingsMaterialOverrides(
  appearance?: SettingsAppearance
): boolean {
  if (!appearance) return false
  if (
    (appearance.backgroundMaterial !== undefined &&
      appearance.backgroundMaterial !== "none") ||
    (appearance.sidebarMaterial !== undefined &&
      appearance.sidebarMaterial !== "none") ||
    (appearance.controlMaterial !== undefined &&
      appearance.controlMaterial !== "none") ||
    appearance.backgroundMask !== undefined ||
    hasSettingsPanelOverrides(appearance)
  )
    return true
  return Boolean(
    appearance.materialParameters &&
    Object.values(appearance.materialParameters).some(
      (slot) =>
        slot !== undefined &&
        Object.values(slot).some((value) => value !== undefined)
    )
  )
}

export function patchSettingsMaterialParameters(
  current: SettingsAppearance["materialParameters"],
  slot: SettingsMaterialSlot,
  patch: SettingsMaterialParameters
): SettingsAppearance["materialParameters"] {
  const merged = { ...current?.[slot], ...patch }
  const cleanedSlot = Object.fromEntries(
    Object.entries(merged).filter(([, value]) => value !== undefined)
  ) as SettingsMaterialParameters
  const next: NonNullable<SettingsAppearance["materialParameters"]> = {
    ...current,
  }
  if (Object.keys(cleanedSlot).length > 0) next[slot] = cleanedSlot
  else delete next[slot]
  const cleaned = Object.fromEntries(
    Object.entries(next).filter(
      ([, params]) =>
        params !== undefined &&
        Object.values(params).some((value) => value !== undefined)
    )
  ) as NonNullable<SettingsAppearance["materialParameters"]>
  return Object.keys(cleaned).length > 0 ? cleaned : undefined
}

export function uiAppearanceAttributes(appearance?: UiAppearanceOverrides) {
  return {
    "data-ui-radius": appearance?.radius,
    "data-ui-border": appearance?.border,
    "data-ui-shadow": appearance?.shadow,
  }
}
