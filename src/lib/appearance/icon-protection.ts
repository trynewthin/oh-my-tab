import { z } from "zod"
import { colorLuminance } from "@/lib/appearance/icon-color"

export const iconProtectionEffects = ["outline", "blur"] as const
export const iconProtectionSchema = z.strictObject({
  enabled: z.boolean(),
  effect: z.enum(iconProtectionEffects),
  intensity: z.number().int().min(1).max(100),
})
export type IconProtection = z.infer<typeof iconProtectionSchema>
export const defaultIconProtection: Readonly<IconProtection> = {
  enabled: true,
  effect: "outline",
  intensity: 100,
}

export type IconBackground = {
  color?: string
  endColor?: string
  themed: boolean
}

export function iconEdgeFilter(
  edge: number,
  background: IconBackground,
  protection: IconProtection
) {
  if (!protection.enabled) return undefined
  function strength(base: number) {
    const contrast =
      (Math.max(edge, base) + 0.05) / (Math.min(edge, base) + 0.05)
    return Math.max(0, Math.min(1, (3 - contrast) / 1.7))
  }
  // Materials expose both the tint and the underlying themed card. An
  // achromatic logo can disappear against the latter even with a gray tint.
  const tintStrength = Math.max(
    background.color ? strength(colorLuminance(background.color)) : 0,
    background.endColor ? strength(colorLuminance(background.endColor)) : 0
  )
  const light = background.themed
    ? Math.max(tintStrength, strength(1))
    : tintStrength
  const dark = background.themed
    ? Math.max(tintStrength, strength(0.01))
    : tintStrength
  if (!light && !dark) return undefined

  const tint = (opacity: number) => {
    const alpha = (protection.intensity / 100) * opacity
    return edge < 0.18
      ? `light-dark(rgb(255 255 255 / ${0.86 * light * alpha}), rgb(255 255 255 / ${0.7 * dark * alpha}))`
      : `light-dark(rgb(0 0 0 / ${0.62 * light * alpha}), rgb(0 0 0 / ${0.76 * dark * alpha}))`
  }
  if (protection.effect === "blur") {
    // Increasing radii soften the silhouette without blurring the source pixels.
    return [
      `drop-shadow(0 0 clamp(1px, 4cqw, 3px) ${tint(0.62)})`,
      `drop-shadow(0 0 clamp(2px, 8cqw, 6px) ${tint(0.38)})`,
      `drop-shadow(0 0 clamp(3px, 15cqw, 10px) ${tint(0.2)})`,
    ].join(" ")
  }
  const color = tint(1)
  return `drop-shadow(0 0 0.75px ${color}) drop-shadow(0 0.4px 0.65px ${color})`
}
