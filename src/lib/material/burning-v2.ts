import { z } from "zod"

export const burningV2Presets = [
  "pixel-hearth",
  "luminous-wave",
  "arcane-dual",
  "slow-embers",
  "classic-bonfire",
] as const
export const burningV2ColorModes = [
  "thermal",
  "arcane",
  "warm",
  "mono",
] as const
export const burningV2Finishes = ["crisp", "soft"] as const
export const burningV2Directions = ["right-in", "bottom-up"] as const

export const burningV2Ranges = {
  cellSize: { min: 4, max: 8, step: 1 },
  intensity: { min: 0, max: 100, step: 1 },
  speed: { min: 0.2, max: 2, step: 0.1 },
  embers: { min: 0, max: 100, step: 1 },
  thermal: { min: 0, max: 100, step: 1 },
}

export const DEFAULT_BURNING_V2 = {
  preset: "pixel-hearth",
  direction: "right-in",
  cellSize: 5,
  intensity: 70,
  speed: 1,
  embers: 64,
  thermal: 72,
  colorMode: "thermal",
  finish: "crisp",
} as const

function settingRange(key: keyof typeof burningV2Ranges) {
  const { min, max, step } = burningV2Ranges[key]
  const scale = 1 / step
  return z
    .number()
    .transform(
      (value) => Math.round(Math.min(max, Math.max(min, value)) * scale) / scale
    )
    .default(DEFAULT_BURNING_V2[key])
}

export const burningV2SettingsSchema = z.object({
  preset: z
    .enum([...burningV2Presets, "custom"])
    .default(DEFAULT_BURNING_V2.preset),
  colorMode: z.enum(burningV2ColorModes).default(DEFAULT_BURNING_V2.colorMode),
  finish: z.enum(burningV2Finishes).default(DEFAULT_BURNING_V2.finish),
  direction: z.enum(burningV2Directions).default(DEFAULT_BURNING_V2.direction),
  cellSize: settingRange("cellSize"),
  intensity: settingRange("intensity"),
  speed: settingRange("speed"),
  embers: settingRange("embers"),
  thermal: settingRange("thermal"),
})

export type BurningV2Settings = z.output<typeof burningV2SettingsSchema>
type BurningV2Preset = (typeof burningV2Presets)[number]

export const burningV2PresetConfigs = {
  "pixel-hearth": {
    cellSize: DEFAULT_BURNING_V2.cellSize,
    intensity: DEFAULT_BURNING_V2.intensity,
    speed: DEFAULT_BURNING_V2.speed,
    embers: DEFAULT_BURNING_V2.embers,
    thermal: DEFAULT_BURNING_V2.thermal,
    colorMode: DEFAULT_BURNING_V2.colorMode,
    finish: DEFAULT_BURNING_V2.finish,
  },
  "luminous-wave": {
    cellSize: 4,
    intensity: 56,
    speed: 0.7,
    embers: 46,
    thermal: 64,
    colorMode: "thermal",
    finish: "soft",
  },
  "arcane-dual": {
    cellSize: 6,
    intensity: 76,
    speed: 1.1,
    embers: 70,
    thermal: 78,
    colorMode: "arcane",
    finish: "crisp",
  },
  "slow-embers": {
    cellSize: 5,
    intensity: 36,
    speed: 0.5,
    embers: 84,
    thermal: 66,
    colorMode: "thermal",
    finish: "soft",
  },
  "classic-bonfire": {
    cellSize: 5,
    intensity: 78,
    speed: 1.2,
    embers: 74,
    thermal: 80,
    colorMode: "warm",
    finish: "crisp",
  },
} satisfies Record<
  BurningV2Preset,
  Omit<BurningV2Settings, "preset" | "direction">
>

export function sanitizeBurningV2Settings(raw: unknown): BurningV2Settings {
  return (
    burningV2SettingsSchema.safeParse(raw).data ?? { ...DEFAULT_BURNING_V2 }
  )
}

export function applyBurningV2Preset(
  current: BurningV2Settings,
  preset: BurningV2Settings["preset"]
): BurningV2Settings {
  return preset === "custom"
    ? { ...current, preset }
    : {
        ...burningV2PresetConfigs[preset],
        direction: current.direction,
        preset,
      }
}
