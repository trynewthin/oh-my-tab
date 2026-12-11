import { z } from "zod"
import {
  sanitizeTopoContourSettings,
  topoContourSettingsSchema,
} from "@/lib/material/topo-contour"
import {
  sanitizeSunCausticsSettings,
  sunCausticsSettingsSchema,
} from "@/lib/material/sun-caustics"
import {
  burningV2SettingsSchema,
  sanitizeBurningV2Settings,
} from "@/lib/material/burning-v2"
import {
  sanitizeFairIsleSettings,
  type FairIsleSettings,
} from "@/lib/material/fair-isle-settings"
import {
  clampMaterialAmplitude,
  materialAmplitudeSchema,
  materialRegistry,
  type MaterialConfigs,
} from "@/lib/material/registry"
import {
  defaultPopupAppearance,
  popupAppearanceSchema,
} from "@/lib/appearance/popup-appearance"

export const materialFields = {
  burningAmplitude: materialAmplitudeSchema,
  burningV2: burningV2SettingsSchema.optional(),
  topoContour: topoContourSettingsSchema.optional(),
  sunCaustics: sunCausticsSettingsSchema.optional(),
  fairIsle: materialRegistry["fair-isle"].schema.optional(),
  liquidGlass: materialRegistry["liquid-glass"].schema.optional(),
  transitionsEnabled: z.boolean(),
  popupAppearance: popupAppearanceSchema.optional(),
}

export function sanitizeMaterialSettings(
  saved: Partial<Record<keyof typeof materialFields, unknown>> | null
) {
  return {
    burningAmplitude:
      typeof saved?.burningAmplitude === "number" &&
      Number.isFinite(saved.burningAmplitude)
        ? clampMaterialAmplitude(saved.burningAmplitude)
        : materialRegistry.burning.defaults.amplitude,
    burningV2: sanitizeBurningV2Settings(saved?.burningV2),
    topoContour: sanitizeTopoContourSettings(saved?.topoContour),
    sunCaustics: sanitizeSunCausticsSettings(saved?.sunCaustics),
    fairIsle: sanitizeFairIsleSettings(saved?.fairIsle),
    liquidGlass:
      materialRegistry["liquid-glass"].schema.safeParse(saved?.liquidGlass)
        .data ?? materialRegistry["liquid-glass"].defaults,
    transitionsEnabled: saved?.transitionsEnabled === true,
    popupAppearance: popupAppearanceSchema.safeParse(saved?.popupAppearance)
      .data ?? { ...defaultPopupAppearance },
  }
}

export type MaterialPreference = MaterialConfigs[
  | "burning"
  | "burning-v2"
  | "topo-contour"
  | "sun-caustics"
  | "fair-isle"
  | "liquid-glass"]

export function applyMaterialPreference(
  state: { fairIsle: FairIsleSettings },
  config: MaterialPreference
) {
  switch (config.id) {
    case "burning":
      return Number.isFinite(config.params.amplitude)
        ? { burningAmplitude: clampMaterialAmplitude(config.params.amplitude) }
        : null
    case "burning-v2": {
      const parsed = burningV2SettingsSchema.safeParse(config.params)
      return parsed.success ? { burningV2: parsed.data } : null
    }
    case "topo-contour": {
      const parsed = topoContourSettingsSchema.safeParse(config.params)
      return parsed.success ? { topoContour: parsed.data } : null
    }
    case "sun-caustics": {
      const parsed = sunCausticsSettingsSchema.safeParse(config.params)
      return parsed.success ? { sunCaustics: parsed.data } : null
    }
    case "liquid-glass": {
      const parsed = materialRegistry[config.id].schema.safeParse(config.params)
      return parsed.success ? { liquidGlass: parsed.data } : null
    }
    case "fair-isle": {
      const parsed = materialRegistry[config.id].schema.safeParse(config.params)
      if (!parsed.success) return null
      const { motifs, colors } = state.fairIsle
      return {
        fairIsle: {
          ...parsed.data,
          motifs: config.params.motifs === motifs ? motifs : parsed.data.motifs,
          colors: config.params.colors === colors ? colors : parsed.data.colors,
        },
      }
    }
  }
}
