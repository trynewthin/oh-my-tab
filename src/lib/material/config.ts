import { z } from "zod"
import {
  materialRegistry,
  type MaterialConfig,
  type MaterialConfigs,
  type MaterialParams,
  type MaterialTarget,
  type TunableMaterialStyle,
} from "./registry"

// Zod strips retired slot parameters, including particles (v5) and star-trails.
export const materialOverridesSchema = z.object({
  burning: materialRegistry.burning.schema.shape.amplitude.optional(),
  "burning-v2": materialRegistry["burning-v2"].schema.optional(),
  "topo-contour": materialRegistry["topo-contour"].schema.optional(),
  "sun-caustics": materialRegistry["sun-caustics"].schema.optional(),
  "fair-isle": materialRegistry["fair-isle"].schema.optional(),
  "liquid-glass": materialRegistry["liquid-glass"].schema.optional(),
})
export type MaterialOverrides = z.output<typeof materialOverridesSchema>

export type InheritedMaterials = {
  burningAmplitude: number
  burningV2: MaterialParams<"burning-v2">
  topoContour?: MaterialParams<"topo-contour">
  sunCaustics?: MaterialParams<"sun-caustics">
  fairIsle: MaterialParams<"fair-isle">
  liquidGlass: MaterialParams<"liquid-glass">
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
    "topo-contour": {
      id: "topo-contour",
      params:
        overrides?.["topo-contour"] ??
        inherited?.topoContour ??
        materialRegistry["topo-contour"].defaults,
    },
    "sun-caustics": {
      id: "sun-caustics",
      params:
        overrides?.["sun-caustics"] ??
        inherited?.sunCaustics ??
        materialRegistry["sun-caustics"].defaults,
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
      return { [config.id]: config.params.amplitude }
    case "burning-v2":
    case "topo-contour":
    case "sun-caustics":
    case "fair-isle":
    case "liquid-glass":
      return { [config.id]: config.params }
    case "none":
      return {}
  }
}

function sameMaterialValue(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number")
    return Math.abs(a - b) < 1e-6
  if (Array.isArray(a) && Array.isArray(b))
    return (
      a.length === b.length &&
      a.every((entry, index) => sameMaterialValue(entry, b[index]))
    )
  if (a && b && typeof a === "object" && typeof b === "object") {
    const left = a as Record<string, unknown>
    const right = b as Record<string, unknown>
    const keys = Object.keys(right)
    return keys.every((key) => sameMaterialValue(left[key], right[key]))
  }
  return a === b
}

export function isMaterialCustomized(
  style: TunableMaterialStyle,
  inherited: InheritedMaterials
) {
  switch (style) {
    case "burning":
      return !sameMaterialValue(
        inherited.burningAmplitude,
        materialRegistry.burning.defaults.amplitude
      )
    case "burning-v2":
      return !sameMaterialValue(
        inherited.burningV2,
        materialRegistry["burning-v2"].defaults
      )
    case "topo-contour":
      return !sameMaterialValue(
        inherited.topoContour ?? materialRegistry["topo-contour"].defaults,
        materialRegistry["topo-contour"].defaults
      )
    case "sun-caustics":
      return !sameMaterialValue(
        inherited.sunCaustics ?? materialRegistry["sun-caustics"].defaults,
        materialRegistry["sun-caustics"].defaults
      )
    case "liquid-glass":
      return !sameMaterialValue(
        inherited.liquidGlass,
        materialRegistry["liquid-glass"].defaults
      )
    case "fair-isle":
      return !sameMaterialValue(
        inherited.fairIsle,
        materialRegistry["fair-isle"].defaults
      )
  }
}
