import { z } from "zod"
import {
  materialRegistry,
  type MaterialConfig,
  type MaterialConfigs,
  type MaterialParams,
  type MaterialTarget,
  type StarTrailSettings,
} from "./registry"

// Settings appearance keeps its existing flat intensity values and slot keys.
export const materialOverridesSchema = z.object({
  burning: materialRegistry.burning.schema.shape.amplitude.optional(),
  "burning-v2": materialRegistry["burning-v2"].schema.optional(),
  particles: materialRegistry.particles.schema.shape.amplitude.optional(),
  "star-trails": materialRegistry["star-trails"].schema.optional(),
  "fair-isle": materialRegistry["fair-isle"].schema.optional(),
  "liquid-glass": materialRegistry["liquid-glass"].schema.optional(),
})
export type MaterialOverrides = z.output<typeof materialOverridesSchema>

export type InheritedMaterials = {
  burningAmplitude: number
  burningV2: MaterialParams<"burning-v2">
  fairIsle: MaterialParams<"fair-isle">
  liquidGlass: MaterialParams<"liquid-glass">
}

export const previewStarTrailDefaults: StarTrailSettings = {
  ...materialRegistry["star-trails"].defaults,
  mode: "dynamic",
}

export function resolveMaterials(
  target: MaterialTarget,
  inherited?: InheritedMaterials,
  overrides?: MaterialOverrides
): MaterialConfigs {
  const useHomeAmplitude =
    target.scope !== "settings" || target.placement !== "control"
  const amplitude = useHomeAmplitude ? inherited?.burningAmplitude : undefined

  return {
    burning: {
      id: "burning",
      params: {
        amplitude:
          overrides?.burning ??
          amplitude ??
          materialRegistry.burning.defaults.amplitude,
      },
    },
    "burning-v2": {
      id: "burning-v2",
      params:
        overrides?.["burning-v2"] ??
        inherited?.burningV2 ??
        materialRegistry["burning-v2"].defaults,
    },
    particles: {
      id: "particles",
      params: {
        amplitude:
          overrides?.particles ??
          amplitude ??
          materialRegistry.particles.defaults.amplitude,
      },
    },
    "star-trails": {
      id: "star-trails",
      params:
        overrides?.["star-trails"] ??
        (target.scope === "preview"
          ? previewStarTrailDefaults
          : materialRegistry["star-trails"].defaults),
    },
    "fair-isle": {
      id: "fair-isle",
      params:
        overrides?.["fair-isle"] ??
        inherited?.fairIsle ??
        materialRegistry["fair-isle"].defaults,
    },
    "liquid-glass": {
      id: "liquid-glass",
      params:
        overrides?.["liquid-glass"] ??
        inherited?.liquidGlass ??
        materialRegistry["liquid-glass"].defaults,
    },
    none: { id: "none", params: materialRegistry.none.defaults },
  }
}

export function materialOverride(config: MaterialConfig): MaterialOverrides {
  switch (config.id) {
    case "burning":
    case "particles":
      return { [config.id]: config.params.amplitude }
    case "burning-v2":
    case "star-trails":
    case "fair-isle":
    case "liquid-glass":
      return { [config.id]: config.params }
    case "none":
      return {}
  }
}
