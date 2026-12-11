import { z } from "zod"
import { clamp, surfaceColorModes } from "@/lib/material/surface-math"

export const topoContourPresets = [
  "swiss-map",
  "glacial-ridge",
  "editorial-ink",
  "nocturne-radar",
  "custom",
] as const
export const topoContourShadings = ["terrace", "lines"] as const

export const topoContourRanges = {
  scale: { min: 0.6, max: 1.6, step: 0.05 },
  density: { min: 4, max: 11, step: 1 },
  speed: { min: 0, max: 2, step: 0.1 },
  contrast: { min: 0.5, max: 1.5, step: 0.05 },
}

const presets = {
  "swiss-map": {
    colorMode: "harmony",
    shading: "terrace",
    scale: 1,
    density: 7,
    speed: 0.7,
    contrast: 1,
  },
  "glacial-ridge": {
    colorMode: "vivid",
    shading: "terrace",
    scale: 1.25,
    density: 6,
    speed: 0.45,
    contrast: 1.15,
  },
  "editorial-ink": {
    colorMode: "mono",
    shading: "lines",
    scale: 0.9,
    density: 8,
    speed: 0.3,
    contrast: 0.95,
  },
  "nocturne-radar": {
    colorMode: "harmony",
    shading: "terrace",
    scale: 0.8,
    density: 9,
    speed: 1.4,
    contrast: 1.25,
  },
} as const

export const DEFAULT_TOPO_CONTOUR = {
  preset: "swiss-map",
  ...presets["swiss-map"],
} as const

function settingRange(key: keyof typeof topoContourRanges) {
  const { min, max } = topoContourRanges[key]
  return z
    .number()
    .transform((value) =>
      key === "density"
        ? Math.round(clamp(value, min, max))
        : clamp(value, min, max)
    )
    .default(DEFAULT_TOPO_CONTOUR[key])
}

export const topoContourSettingsSchema = z.object({
  preset: z.enum(topoContourPresets).default(DEFAULT_TOPO_CONTOUR.preset),
  colorMode: z.enum(surfaceColorModes).default(DEFAULT_TOPO_CONTOUR.colorMode),
  shading: z.enum(topoContourShadings).default(DEFAULT_TOPO_CONTOUR.shading),
  scale: settingRange("scale"),
  density: settingRange("density"),
  speed: settingRange("speed"),
  contrast: settingRange("contrast"),
})

export type TopoContourSettings = z.output<typeof topoContourSettingsSchema>

export function sanitizeTopoContourSettings(raw: unknown): TopoContourSettings {
  return (
    topoContourSettingsSchema.safeParse(raw).data ?? { ...DEFAULT_TOPO_CONTOUR }
  )
}

export function applyTopoContourPreset(
  current: TopoContourSettings,
  preset: TopoContourSettings["preset"]
): TopoContourSettings {
  return preset === "custom"
    ? { ...current, preset }
    : { ...presets[preset], preset }
}

export function matchTopoContourPreset(
  settings: TopoContourSettings
): TopoContourSettings["preset"] {
  return (
    topoContourPresets.find(
      (preset) =>
        preset !== "custom" &&
        Object.entries(presets[preset]).every(([key, value]) => {
          const current =
            settings[key as keyof Omit<TopoContourSettings, "preset">]
          return typeof current === "number" && typeof value === "number"
            ? Math.abs(current - value) < 1e-8
            : current === value
        })
    ) ?? "custom"
  )
}
