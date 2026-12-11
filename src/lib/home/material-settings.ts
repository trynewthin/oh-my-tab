import { z } from "zod"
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
  "burning" | "particles" | "fair-isle" | "liquid-glass"]

export function applyMaterialPreference(
  state: { fairIsle: FairIsleSettings },
  config: MaterialPreference
) {
  switch (config.id) {
    case "burning":
    case "particles":
      return Number.isFinite(config.params.amplitude)
        ? { burningAmplitude: clampMaterialAmplitude(config.params.amplitude) }
        : null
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
