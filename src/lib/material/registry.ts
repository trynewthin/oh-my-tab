import { z } from "zod"
import {
  DEFAULT_TOPO_CONTOUR,
  topoContourSettingsSchema,
} from "@/lib/material/topo-contour"
import {
  DEFAULT_SUN_CAUSTICS,
  sunCausticsSettingsSchema,
} from "@/lib/material/sun-caustics"
import {
  burningV2SettingsSchema,
  DEFAULT_BURNING_V2,
} from "@/lib/material/burning-v2"
import {
  defaultFairIsleSettings,
  fairIsleSettingsSchema,
} from "@/lib/material/fair-isle-settings"
import {
  defaultLiquidGlass,
  liquidGlassSchema,
} from "@/lib/material/liquid-glass"
import {
  DEFAULT_STAR_TRAIL_SPEED,
  MAX_STAR_TRAIL_SPEED,
  MIN_STAR_TRAIL_SPEED,
} from "@/lib/material/star-trails"

export const materialPlacements = ["background", "card", "control"] as const
export type MaterialPlacement = (typeof materialPlacements)[number]
export type MaterialScope = "settings" | "preview"
export type MaterialTarget = {
  scope: MaterialScope
  placement: MaterialPlacement
}

export const materialAmplitudeRange = { min: 0, max: 2, step: 0.1 }
export const materialAmplitudeSchema = z
  .number()
  .min(materialAmplitudeRange.min)
  .max(materialAmplitudeRange.max)
export function clampMaterialAmplitude(value: number) {
  return Math.min(
    materialAmplitudeRange.max,
    Math.max(materialAmplitudeRange.min, value)
  )
}
const amplitudeParams = z.object({ amplitude: materialAmplitudeSchema })
const amplitudeDefaults = { amplitude: 1 }

export const starTrailModes = ["dynamic", "static"] as const
export const starTrailSpeedRange = {
  min: MIN_STAR_TRAIL_SPEED,
  max: MAX_STAR_TRAIL_SPEED,
  step: 0.1,
}
const starTrailParams = z.object({
  speed: z.number().min(starTrailSpeedRange.min).max(starTrailSpeedRange.max),
  mode: z.enum(starTrailModes),
})
export type StarTrailSettings = z.output<typeof starTrailParams>

const background = ["background"] as const
const backgroundAndCard = ["background", "card"] as const
const cardAndControl = ["card", "control"] as const

export const materialRegistry = {
  burning: {
    labelKey: "settings.effects.burning",
    placements: { settings: materialPlacements, preview: background },
    schema: amplitudeParams,
    defaults: amplitudeDefaults,
    range: materialAmplitudeRange,
    rangeLabelKey: "settings.material.burningAmplitude",
  },
  "burning-v2": {
    labelKey: "settings.effects.burningV2",
    placements: { settings: materialPlacements, preview: background },
    schema: burningV2SettingsSchema,
    defaults: DEFAULT_BURNING_V2,
  },
  "topo-contour": {
    labelKey: "settings.effects.topoContour",
    placements: { settings: materialPlacements, preview: background },
    schema: topoContourSettingsSchema,
    defaults: DEFAULT_TOPO_CONTOUR,
  },
  "sun-caustics": {
    labelKey: "settings.effects.sunCaustics",
    placements: { settings: materialPlacements, preview: background },
    schema: sunCausticsSettingsSchema,
    defaults: DEFAULT_SUN_CAUSTICS,
  },
  "star-trails": {
    labelKey: "settings.effects.starTrails",
    placements: { settings: backgroundAndCard, preview: background },
    schema: starTrailParams,
    defaults: {
      mode: "static",
      speed: DEFAULT_STAR_TRAIL_SPEED,
    } satisfies StarTrailSettings,
    range: starTrailSpeedRange,
    rangeLabelKey: "settings.material.runningSpeed",
  },
  "fair-isle": {
    labelKey: "settings.effects.fairIsle",
    placements: { settings: backgroundAndCard, preview: background },
    schema: fairIsleSettingsSchema,
    defaults: defaultFairIsleSettings,
  },
  "liquid-glass": {
    labelKey: "settings.effects.liquidGlass",
    placements: { settings: cardAndControl, preview: cardAndControl },
    schema: liquidGlassSchema,
    defaults: defaultLiquidGlass,
    basicFields: [
      "finish",
      "clarity",
      "tint",
      "sheen",
      "sheenIntensity",
    ] as const,
  },
  none: {
    labelKey: "settings.effects.none",
    placements: { settings: materialPlacements, preview: materialPlacements },
    schema: z.object({}),
    defaults: {},
  },
}

export type MaterialStyle = keyof typeof materialRegistry
export const materialStyles = Object.keys(materialRegistry) as MaterialStyle[]
export const homeMaterialStyles = [
  "burning",
  "burning-v2",
  "topo-contour",
  "sun-caustics",
  "none",
] as const satisfies readonly MaterialStyle[]
export function normalizeMaterialStyle(value: unknown) {
  return value === "particles" ? "topo-contour" : value
}

export const homeMaterialSchema = z.preprocess(
  normalizeMaterialStyle,
  z.enum(homeMaterialStyles)
)
export type HomeMaterial = z.output<typeof homeMaterialSchema>

export type MaterialParams<Id extends MaterialStyle> = z.output<
  (typeof materialRegistry)[Id]["schema"]
>
export type MaterialConfigs = {
  [Id in MaterialStyle]: { id: Id; params: MaterialParams<Id> }
}
export type MaterialConfig = MaterialConfigs[MaterialStyle]

export function supportsMaterial(
  id: MaterialStyle,
  { scope, placement }: MaterialTarget
) {
  const placements: readonly MaterialPlacement[] =
    materialRegistry[id].placements[scope]
  return placements.includes(placement)
}

const allGlassFields = liquidGlassSchema.keyof().options

export function editableGlassFields(
  target: MaterialTarget
): readonly (keyof MaterialParams<"liquid-glass">)[] {
  const definition = materialRegistry["liquid-glass"]
  return target.scope === "settings" && target.placement === "control"
    ? definition.basicFields
    : allGlassFields
}
