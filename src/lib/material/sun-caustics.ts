import { z } from "zod"
import { clamp, surfaceColorModes } from "@/lib/material/surface-math"

export const sunCausticsPresets = [
  "sunlit-pool",
  "crystal-prism",
  "deep-tide",
  "still-glass",
  "custom",
] as const

export const sunCausticsRanges = {
  scale: { min: 0.6, max: 1.6, step: 0.05 },
  sharpness: { min: 0.5, max: 1.6, step: 0.05 },
  dispersion: { min: 0, max: 1, step: 0.05 },
  speed: { min: 0, max: 2, step: 0.1 },
  intensity: { min: 0.5, max: 1.5, step: 0.05 },
}

const presets = {
  "sunlit-pool": {
    colorMode: "harmony",
    scale: 1,
    sharpness: 1,
    dispersion: 0.7,
    speed: 0.9,
    intensity: 1,
  },
  "crystal-prism": {
    colorMode: "vivid",
    scale: 0.8,
    sharpness: 1.4,
    dispersion: 1,
    speed: 0.75,
    intensity: 1.2,
  },
  "deep-tide": {
    colorMode: "harmony",
    scale: 1.35,
    sharpness: 0.75,
    dispersion: 0.55,
    speed: 0.5,
    intensity: 0.9,
  },
  "still-glass": {
    colorMode: "mono",
    scale: 1.1,
    sharpness: 0.9,
    dispersion: 0.25,
    speed: 0.35,
    intensity: 0.8,
  },
} as const

export const DEFAULT_SUN_CAUSTICS = {
  preset: "sunlit-pool",
  ...presets["sunlit-pool"],
} as const

function settingRange(key: keyof typeof sunCausticsRanges) {
  const { min, max } = sunCausticsRanges[key]
  return z
    .number()
    .transform((value) => clamp(value, min, max))
    .default(DEFAULT_SUN_CAUSTICS[key])
}

export const sunCausticsSettingsSchema = z.object({
  preset: z.enum(sunCausticsPresets).default(DEFAULT_SUN_CAUSTICS.preset),
  colorMode: z.enum(surfaceColorModes).default(DEFAULT_SUN_CAUSTICS.colorMode),
  scale: settingRange("scale"),
  sharpness: settingRange("sharpness"),
  dispersion: settingRange("dispersion"),
  speed: settingRange("speed"),
  intensity: settingRange("intensity"),
})

export type SunCausticsSettings = z.output<typeof sunCausticsSettingsSchema>

export function sanitizeSunCausticsSettings(raw: unknown): SunCausticsSettings {
  return (
    sunCausticsSettingsSchema.safeParse(raw).data ?? { ...DEFAULT_SUN_CAUSTICS }
  )
}

export function applySunCausticsPreset(
  current: SunCausticsSettings,
  preset: SunCausticsSettings["preset"]
): SunCausticsSettings {
  return preset === "custom"
    ? { ...current, preset }
    : { ...presets[preset], preset }
}

export function matchSunCausticsPreset(
  settings: SunCausticsSettings
): SunCausticsSettings["preset"] {
  return (
    sunCausticsPresets.find(
      (preset) =>
        preset !== "custom" &&
        Object.entries(presets[preset]).every(([key, value]) => {
          const current =
            settings[key as keyof Omit<SunCausticsSettings, "preset">]
          return typeof current === "number" && typeof value === "number"
            ? Math.abs(current - value) < 1e-8
            : current === value
        })
    ) ?? "custom"
  )
}
