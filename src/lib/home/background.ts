import { z } from "zod"
import {
  isBackgroundPaletteId,
  type BackgroundPaletteId,
} from "@/lib/appearance/background-palette-model"

export const backgroundFields = {
  backgroundType: z.enum(["solid", "image"]),
  backgroundImage: z.string().nullable(),
  backgroundPalette: z.custom<BackgroundPaletteId>(isBackgroundPaletteId),
}

export type BackgroundType = z.infer<typeof backgroundFields.backgroundType>

const defaults = {
  backgroundType: "solid" as BackgroundType,
  backgroundPalette: "gray" as BackgroundPaletteId,
}

export function sanitizeBackground(
  saved: Partial<Record<keyof typeof backgroundFields, unknown>> | null
) {
  return {
    backgroundType:
      saved?.backgroundType === "image" ? "image" : defaults.backgroundType,
    backgroundImage:
      typeof saved?.backgroundImage === "string" ? saved.backgroundImage : null,
    backgroundPalette: isBackgroundPaletteId(saved?.backgroundPalette)
      ? saved.backgroundPalette
      : defaults.backgroundPalette,
  }
}
