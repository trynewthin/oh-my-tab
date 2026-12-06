export type TextureSample = {
  alpha: number
  dx: number
  dy: number
  scale: number
}

export const textureFill = (color: string, strength: number) =>
  `color-mix(in srgb, ${color} ${strength}%, transparent)`
