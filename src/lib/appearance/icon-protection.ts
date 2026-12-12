import { z } from "zod"
import { colorLuminance } from "@/lib/appearance/icon-color"

export const iconProtectionEffects = ["off", "outline", "blur"] as const
export type IconEffect = (typeof iconProtectionEffects)[number]
export const defaultIconProtection: IconEffect = "blur"

const previousSettings = z.strictObject({
  enabled: z.boolean(),
  effect: z.enum(["outline", "blur"]),
  intensity: z.number().int().min(1).max(100),
})

export const iconProtectionSchema = z.union([
  z.enum(iconProtectionEffects),
  previousSettings.transform(({ enabled, effect, intensity }): IconEffect => {
    if (!enabled) return "off"
    // The previous release wrote this default even without a user selection.
    return effect === "outline" && intensity === 100
      ? defaultIconProtection
      : effect
  }),
])

export type IconBackground = {
  color?: string
  endColor?: string
  themed: boolean
  textured?: boolean
}

function contrastStrength(edge: number, base: number) {
  const contrast = (Math.max(edge, base) + 0.05) / (Math.min(edge, base) + 0.05)
  return Math.max(0, Math.min(1, (3 - contrast) / 1.7))
}

export function iconEdgeEffect(
  edge: number,
  background: IconBackground,
  mode: IconEffect
) {
  if (mode === "off") return
  const tintStrength = Math.max(
    background.color
      ? contrastStrength(edge, colorLuminance(background.color))
      : 0,
    background.endColor
      ? contrastStrength(edge, colorLuminance(background.endColor))
      : 0
  )
  const light = background.themed
    ? Math.max(tintStrength, contrastStrength(edge, 1))
    : tintStrength
  const dark = background.themed
    ? Math.max(tintStrength, contrastStrength(edge, 0.01))
    : tintStrength

  if (!light && !dark && !(mode === "blur" && background.textured)) return
  const tint = (alpha: number) =>
    edge < 0.18
      ? `light-dark(rgb(255 255 255 / ${0.86 * light * alpha}), rgb(255 255 255 / ${0.7 * dark * alpha}))`
      : `light-dark(rgb(0 0 0 / ${0.62 * light * alpha}), rgb(0 0 0 / ${0.76 * dark * alpha}))`
  if (mode === "outline") {
    const color = tint(1)
    return {
      mode,
      filter: `drop-shadow(0 0 0.75px ${color}) drop-shadow(0 0.4px 0.65px ${color})`,
    } as const
  }

  // A pattern needs smoothing even when its average tint has high contrast.
  const strength = (value: number) =>
    background.textured ? 0.65 + 0.35 * value : value
  return {
    mode,
    light: strength(light),
    dark: strength(dark),
    tint: tint(0.22),
  } as const
}
