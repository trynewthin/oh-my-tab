export const surfaceColorModes = ["harmony", "mono", "vivid"] as const
export type SurfaceColorMode = (typeof surfaceColorModes)[number]
export type SurfaceRgb = { r: number; g: number; b: number }
export type SurfacePalette = ReturnType<typeof buildSurfacePalette>

export function parseSurfaceHex(hex: string): SurfaceRgb | undefined {
  const clean = hex.trim().replace(/^#/, "")
  if (!/^(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(clean)) return
  const full =
    clean.length <= 4
      ? [...clean].map((digit) => digit + digit).join("")
      : clean
  const rgb = Number.parseInt(full.slice(0, 6), 16)
  return { r: (rgb >> 16) & 255, g: (rgb >> 8) & 255, b: rgb & 255 }
}

export type SurfaceFrame = {
  width: number
  height: number
  coverage: number
  rowOffsetPx: number
  seed: number
  time?: number
  visibility: number
}

export const surfaceHiddenThreshold = 0.001

export function rgbToHsl(r: number, g: number, b: number) {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0,
    s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0)
        break
      case g:
        h = (b - r) / d + 2
        break
      case b:
        h = (r - g) / d + 4
        break
    }
    h *= 60
  }
  return { h, s, l }
}

export function hslToRgb(h: number, s: number, l: number): SurfaceRgb {
  h = ((h % 360) + 360) % 360
  s = Math.max(0, Math.min(1, s))
  l = Math.max(0, Math.min(1, l))
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let r: number, g: number, b: number
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  }
}

export function buildSurfacePalette(
  color: string | SurfaceRgb,
  isDark: boolean,
  mode: SurfaceColorMode
) {
  const raw =
    typeof color === "string"
      ? (parseSurfaceHex(color) ?? { r: 59, g: 130, b: 246 })
      : color
  const hsl = rgbToHsl(raw.r, raw.g, raw.b)
  const chroma = Math.max(raw.r, raw.g, raw.b) - Math.min(raw.r, raw.g, raw.b)
  const neutral = hsl.s < 0.14 || chroma < 24
  const vividBoost = mode === "vivid" ? 0.12 : 0
  const hueShift = mode === "mono" ? 0 : mode === "vivid" ? 30 : 22

  if (neutral) {
    // Architectural silver / graphite guard
    const h = 220
    const s = 0.06
    if (isDark) {
      return {
        base: hslToRgb(h, s, 0.58),
        accent: hslToRgb(h, s, 0.74),
        bright: hslToRgb(h, 0.04, 0.92),
        deep: hslToRgb(h, s, 0.38),
        wash: hslToRgb(h, s, 0.5),
        isDark,
        neutral,
      }
    }
    return {
      base: hslToRgb(h, s, 0.46),
      accent: hslToRgb(h, s, 0.36),
      bright: hslToRgb(h, 0.05, 0.66),
      deep: hslToRgb(h, s, 0.3),
      wash: hslToRgb(h, s, 0.56),
      isDark,
      neutral,
    }
  }

  const baseS = Math.min(0.95, Math.max(0.45, hsl.s + vividBoost))
  // Yellow/green perceptual lightness protection on white
  const isWarmBright = hsl.h > 40 && hsl.h < 90
  const shiftDir = hsl.h > 180 && hsl.h < 300 ? -1 : 1
  const h2 = hsl.h + shiftDir * hueShift

  if (isDark) {
    const baseL = Math.max(0.54, Math.min(0.72, hsl.l < 0.45 ? 0.6 : hsl.l))
    return {
      base: hslToRgb(hsl.h, baseS, baseL),
      accent: hslToRgb(
        h2,
        Math.min(0.96, baseS * 0.95),
        Math.min(0.78, baseL + 0.08)
      ),
      bright: hslToRgb(
        hsl.h + shiftDir * (hueShift * 0.5),
        Math.min(0.92, baseS * 0.78),
        0.88
      ),
      deep: hslToRgb(
        hsl.h - shiftDir * (hueShift * 0.4),
        Math.min(0.92, baseS * 0.9),
        0.38
      ),
      wash: hslToRgb(hsl.h, baseS * 0.85, 0.48),
      isDark,
      neutral,
    }
  }
  const targetL = isWarmBright
    ? 0.44
    : Math.max(0.38, Math.min(0.54, hsl.l > 0.65 ? 0.48 : hsl.l))
  return {
    base: hslToRgb(hsl.h, Math.min(0.92, baseS), targetL),
    accent: hslToRgb(
      h2,
      Math.min(0.92, baseS * 0.92),
      Math.max(0.36, targetL - 0.03)
    ),
    bright: hslToRgb(
      hsl.h + shiftDir * (hueShift * 0.4),
      Math.min(0.95, baseS * 0.88),
      Math.min(0.74, targetL + 0.18)
    ),
    deep: hslToRgb(
      hsl.h,
      Math.min(0.9, baseS * 0.95),
      Math.max(0.28, targetL - 0.12)
    ),
    wash: hslToRgb(
      hsl.h,
      Math.min(0.88, baseS * 0.85),
      Math.min(0.68, targetL + 0.14)
    ),
    isDark,
    neutral,
  }
}

export function surfaceSeed(str: string) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) % 10000
}

export function hash2i(ix: number, iy: number, seed: number) {
  let h =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 668265263) +
    Math.imul(seed, 1442695041)
  h = (h ^ (h >>> 13)) >>> 0
  h = Math.imul(h, 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function smooth5(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10)
}
export function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v
}
export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}
export function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

export function valueNoise2D(x: number, y: number, seed: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y)
  const fx = smooth5(x - ix),
    fy = smooth5(y - iy)
  const a = hash2i(ix, iy, seed)
  const b = hash2i(ix + 1, iy, seed)
  const c = hash2i(ix, iy + 1, seed)
  const d = hash2i(ix + 1, iy + 1, seed)
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy)
}

export function fbm2D(x: number, y: number, seed: number, t: number) {
  // Organic time-evolving heightfield via slow rotated-phase advection
  const n1 = valueNoise2D(x + t * 0.14, y - t * 0.09, seed)
  const n2 = valueNoise2D(
    x * 1.97 - t * 0.11 + 17.3,
    y * 1.97 + t * 0.13 + 9.1,
    seed + 31
  )
  const n3 = valueNoise2D(
    x * 3.85 + t * 0.08 + 41.7,
    y * 3.85 - t * 0.07 + 23.4,
    seed + 79
  )
  return n1 * 0.56 + n2 * 0.3 + n3 * 0.14
}

export function coverageMask(x: number, w: number, cov: number) {
  if (cov <= 0) return 0
  if (cov >= 99) return 1
  const u = x / Math.max(1, w)
  const start = clamp(1 - cov / 100 - 0.1, -0.05, 0.85)
  const end = clamp(1 - cov / 100 + 0.42, start + 0.25, 1.0)
  return smoothstep(start, end, u)
}
