import type { BurningV2Settings } from "@/lib/material/burning-v2"

type Rgb = readonly [number, number, number]
type Hsl = { h: number; s: number; l: number }

const fallbackColor: Rgb = [52, 120, 246]
const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value))
const lerp = (from: number, to: number, mix: number) => from + (to - from) * mix
const wrap = (value: number, period: number) =>
  ((value % period) + period) % period
const smooth = (value: number) => value * value * (3 - 2 * value)
const lerpHue = (from: number, to: number, mix: number) =>
  wrap(from + (wrap(to - from + 180, 360) - 180) * mix, 360)

export function parseBurningV2Color(color: string): Rgb | undefined {
  const hex = color.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1]
  if (hex) {
    const expanded = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex
    const value = Number.parseInt(expanded, 16)
    return [value >> 16, (value >> 8) & 255, value & 255]
  }

  const channels = color.trim().match(/^rgba?\(\s*(.*?)\s*\)$/i)?.[1]
  if (!channels) return undefined
  const parts = channels.includes(",")
    ? channels.split(/\s*,\s*/)
    : channels.split(/\s*\/\s*/)
  if (!channels.includes(",")) {
    const rgb = parts[0].split(/\s+/)
    if (rgb.length !== 3 || parts.length > 2) return undefined
    parts.splice(0, 1, ...rgb)
  }
  const channel = /^[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?%?$/i
  if (
    parts.length < 3 ||
    parts.length > 4 ||
    !parts.every((part) => channel.test(part))
  )
    return undefined
  const byte = (part: string) =>
    clamp(
      part.endsWith("%") ? (Number.parseFloat(part) / 100) * 255 : Number(part),
      0,
      255
    )
  // The item color provides hue. The flame calculates opacity from heat and age.
  return [byte(parts[0]), byte(parts[1]), byte(parts[2])]
}

function rgbToHsl([red, green, blue]: Rgb): Hsl {
  const r = red / 255
  const g = green / 255
  const b = blue / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  const l = (max + min) / 2
  if (delta === 0) return { h: 0, s: 0, l }
  const segment =
    max === r
      ? (g - b) / delta
      : max === g
        ? 2 + (b - r) / delta
        : 4 + (r - g) / delta
  return {
    h: wrap(segment * 60, 360),
    s: delta / (1 - Math.abs(2 * l - 1)),
    l,
  }
}

function arcaneHues(hue: number): [number, number] {
  if (hue >= 175 && hue < 265)
    return [clamp(hue + 31, 235, 267), clamp(hue - 27, 171, 196)]
  if (hue >= 70 && hue < 175)
    return [clamp(hue + 28, 151, 174), clamp(hue - 24, 72, 132)]
  if (hue >= 265 && hue < 345)
    return [clamp(hue - 6, 275, 311), clamp(hue + 65, 350, 382)]
  const warmHue = hue > 345 ? hue - 360 : hue
  return [clamp(warmHue - 20, -19, 5), clamp(warmHue + 35, 39, 53)]
}

export function buildBurningV2Ramp(
  color: string | Rgb,
  mode: BurningV2Settings["colorMode"],
  dark: boolean
): Hsl[] {
  const base = rgbToHsl(
    typeof color === "string"
      ? (parseBurningV2Color(color) ?? fallbackColor)
      : color
  )
  if (base.s < 0.12 && mode !== "warm") {
    const lightness = dark
      ? [0.22, 0.31, 0.42, 0.54, 0.67, 0.82]
      : [0.78, 0.67, 0.56, 0.46, 0.36, 0.26]
    return lightness.map((l, index) => ({
      h: base.s > 0 ? base.h : 220,
      s: Math.max(base.s, 0.08) * lerp(1, 0.5, index / 5),
      l,
    }))
  }

  if (mode === "warm") {
    const warmth = [2, 10, 20, 30, 41, 50]
    const warmLightness = dark
      ? [0.34, 0.44, 0.52, 0.58, 0.67, 0.78]
      : [0.64, 0.55, 0.52, 0.53, 0.56, 0.63]
    const warmSaturation = dark
      ? [0.68, 0.78, 0.86, 0.94, 0.97, 0.98]
      : [0.8, 0.78, 0.86, 0.94, 0.96, 0.98]
    return warmLightness.map((l, index) => ({
      h: warmth[index],
      s: warmSaturation[index],
      l,
    }))
  }

  const lBase = clamp(base.l, 0.29, 0.63)
  const lightness = dark
    ? [0.24, 0.32, 0.42, 0.52, 0.64, 0.76]
    : [0.76, 0.65, 0.57, 0.51, 0.48, 0.46]
  const saturationFloor = mode === "arcane" ? 0.65 : 0.57
  const saturation = clamp(base.s, saturationFloor, 0.96)
  const hueSpan = mode === "arcane" ? 1 : mode === "thermal" ? 0.26 : 0
  const [cold, hot] = arcaneHues(base.h)
  return lightness.map((l, index) => {
    const heat = index / 5
    return {
      h: lerpHue(
        lerpHue(base.h, cold, hueSpan),
        lerpHue(base.h, hot, hueSpan),
        heat
      ),
      s: clamp(
        saturation * (dark ? lerp(0.92, 0.9, heat) : lerp(0.8, 1.35, heat))
      ),
      l: clamp(l + (lBase - 0.46) * (dark ? 0.3 : 0.23)),
    }
  })
}

const crispStops = [0.16, 0.34, 0.54, 0.74, 0.89]

function cssColor({ h, s, l }: Hsl) {
  return `hsl(${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`
}

export function createBurningV2ColorScale(
  ramp: Hsl[],
  finish: BurningV2Settings["finish"]
) {
  if (finish === "crisp") {
    const colors = ramp.map(cssColor)
    return (heat: number) => {
      const band = crispStops.findIndex((stop) => heat < stop)
      return colors[band < 0 ? colors.length - 1 : band]
    }
  }

  // Cache the interpolated color strings at canvas color precision.
  const maxIndex = 255
  const colors = Array.from({ length: maxIndex + 1 }, (_, index) => {
    const position = (index / maxIndex) * (ramp.length - 1)
    const from = ramp[Math.floor(position)]
    const to = ramp[Math.ceil(position)]
    const mix = position % 1
    return cssColor({
      h: lerpHue(from.h, to.h, mix),
      s: lerp(from.s, to.s, mix),
      l: lerp(from.l, to.l, mix),
    })
  })
  return (heat: number) => colors[Math.round(clamp(heat) * maxIndex)]
}

function randomAt(seed: number, x: number, y: number) {
  let hash = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

function noise(seed: number, x: number, y: number) {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const dx = smooth(x - i)
  const dy = smooth(y - j)
  return lerp(
    lerp(randomAt(seed, i, j), randomAt(seed, i + 1, j), dx),
    lerp(randomAt(seed, i, j + 1), randomAt(seed, i + 1, j + 1), dx),
    dy
  )
}

type BurningV2Frame = {
  width: number
  height: number
  seed: number
  params: BurningV2Settings
  time?: number
  rowOffsetPx?: number
  coverage?: number
  visibility?: number
}

export type BurningV2Cell = {
  x: number
  y: number
  size: number
  heat: number
  alpha: number
  ember: boolean
}

function sampleDriftingEmber(
  seed: number,
  lane: number,
  time: number,
  density: number
) {
  const rate = 0.39 + randomAt(seed, lane, 83) * 0.31
  const clock = time * rate + randomAt(seed, lane, 43) * 11
  const cycle = Math.floor(clock)
  const age = clock - cycle
  if (randomAt(seed, lane, cycle) >= density) return
  const origin = lane + randomAt(seed ^ 231, lane, cycle) * 0.84
  const flicker = 0.75 + noise(seed, origin * 6, time * 7) * 0.25
  return {
    age,
    elapsed: age / rate,
    origin,
    travel: age * lerp(0.12, 0.29, randomAt(seed ^ 115, lane, cycle)),
    sway: Math.sin(age * 5 + origin * 6) * 0.14,
    alpha: smooth(clamp(age / 0.12)) * (1 - age) ** 1.4 * flicker,
  }
}

export function forEachBurningV2Cell(
  {
    width,
    height,
    seed,
    params,
    time,
    rowOffsetPx = 0,
    coverage = 65,
    visibility = 1,
  }: BurningV2Frame,
  draw: (cell: BurningV2Cell) => void
) {
  if (width <= 0 || height <= 0 || visibility <= 0 || coverage <= 0) return
  const reveal = clamp(visibility)
  const revealAlpha = 0.25 + reveal * 0.75
  const {
    direction,
    cellSize,
    intensity: power,
    speed,
    embers,
    thermal: heat,
    preset,
    finish,
  } = params
  const intensity = power / 100
  const thermal = heat / 100
  const soft = finish === "soft"
  const rightIn = direction === "right-in"
  const fullSquare =
    coverage >= 99 &&
    Math.max(width, height) <= 88 &&
    Math.min(width, height) >= Math.max(width, height) * 0.82
  const step = cellSize + 1
  const cellScale = 5 / cellSize
  const t = (time ?? 2.7) * speed
  const offset = -wrap(rowOffsetPx, step)
  const flowOffset = rightIn ? 0 : rowOffsetPx
  const flowPosition = (distance: number) =>
    (distance - flowOffset) / step / (cellScale * 1.45)
  const depth = (rightIn ? width : height) * clamp(coverage / 100)
  const coreDepth = fullSquare ? 0.22 : 0.22 + thermal * 0.12
  const smolderBias =
    preset === "slow-embers"
      ? 0.65
      : preset === "luminous-wave"
        ? 0.16
        : soft
          ? smooth(clamp((45 - power) / 45)) * 0.45
          : 0

  const baseReach = 0.24 + intensity * 0.25
  const crestReach = 0.44 + intensity * 0.36
  const reachScale = reveal * (fullSquare ? 1.16 : 1) * (1 - smolderBias * 0.39)
  const maxDistance =
    depth * clamp((baseReach + crestReach + 0.085) * reachScale)
  const tongueReach = (u: number, uPhys: number, vPhys: number, phase = t) => {
    const driftV = rightIn ? u * (0.75 + intensity * 1.05) : 0
    const swayAmp = (0.28 + intensity * 1.55) * clamp(u, 0, 1.1) ** 1.32
    const sway = Math.sin(vPhys * 0.33 - u * 5.6 + phase * 1.25) * swayAmp
    const v = vPhys + driftV + sway
    const flow = uPhys * 0.08 - phase * (0.7 + intensity * 0.44)
    const rawT1 = noise(seed, flow, v * 0.23)
    const rawT2 = noise(seed ^ 371, flow * 1.46 + 7, v * 0.39 + 11)
    const ridged1 = 1 - Math.abs(rawT1 * 2 - 1)
    const tongueCrest = ridged1 ** 1.35 * 0.66 + rawT2 ** 1.45 * 0.34
    const outer = smooth(clamp((u - 0.33) / 0.58))
    const outerCarve =
      outer *
      smooth(clamp((noise(seed ^ 791, flow * 2.3, v * 0.47) - 0.51) / 0.44)) *
      0.38
    const tipFlicker =
      outer *
      (noise(seed ^ 163, flow * 1.8 - phase * 1.8, v * 0.65) - 0.5) *
      0.17
    const reach = baseReach + tongueCrest * crestReach - outerCarve + tipFlicker
    const withdrawal =
      1 - (1 - reveal) * (0.17 + Math.sin(vPhys * 0.37 + phase) * 0.16)
    return reach * withdrawal * reachScale
  }

  const rightOrigin = width - cellSize
  const bottomOrigin = height - cellSize
  const yStart =
    !rightIn && rowOffsetPx === 0
      ? bottomOrigin - Math.floor((height - cellSize) / step) * step
      : offset
  const startX = rightIn
    ? Math.max(
        rightOrigin - Math.ceil(rightOrigin / step) * step,
        rightOrigin - Math.ceil(maxDistance / step) * step
      )
    : 0
  // The vertical lattice is shared even when a row starts inside a cell.
  for (let y = yStart; y < height; y += step) {
    const centerY = y + cellSize / 2
    const rowV = (centerY + rowOffsetPx) / step / cellScale
    const bottomDistance = Math.max(0, height - centerY)
    if (!rightIn && bottomDistance > maxDistance) continue
    for (let x = startX; x < width; x += step) {
      const centerX = x + cellSize / 2
      const distance = rightIn ? Math.max(0, width - centerX) : bottomDistance
      if (distance > maxDistance) continue
      const u = distance / depth
      const uPhys = flowPosition(distance)
      const vPhys = rightIn ? rowV : centerX / step / cellScale
      const reach = tongueReach(u, uPhys, vPhys)
      if (u >= reach) continue

      const body = 1 - u / reach
      const coreGradient = (1 - clamp(u / coreDepth)) ** 2.15
      const corePocket = smooth(
        clamp(
          (noise(seed ^ 623, uPhys * 0.27 - t * 1.2, vPhys * 0.52) - 0.2) / 0.66
        )
      )
      const core = coreGradient * corePocket
      const detail = noise(seed ^ 819, uPhys * 0.35 - t * 1.4, vPhys * 0.74)
      const heatLevel = clamp(
        body * (0.57 + thermal * 0.21) +
          core * (0.29 + thermal * 0.38) +
          (detail - 0.45) * 0.24 -
          smolderBias * 0.13
      )
      const edge = smooth(clamp(body / (soft ? 0.56 : 0.4)))
      const opacity = lerp(
        0.1 + intensity * 0.04,
        0.72 + thermal * 0.17 + intensity * 0.07,
        smooth(clamp(body / 0.7))
      )
      draw({
        x,
        y,
        size: soft ? cellSize * lerp(0.61, 1, edge) : cellSize,
        heat: heatLevel,
        alpha:
          opacity * (1 - smolderBias * 0.32 * (1 - coreGradient)) * revealAlpha,
        ember: false,
      })
    }
  }

  if (embers === 0 || reveal < 0.14) return
  const lanePitch = step * 6
  const vOffset = rightIn ? rowOffsetPx : 0
  const tangent = rightIn ? height : width
  const firstLane = Math.floor(vOffset / lanePitch) - 1
  const lastLane = Math.ceil((vOffset + tangent) / lanePitch) + 1
  for (let lane = firstLane; lane < lastLane; lane++) {
    const ember = sampleDriftingEmber(
      seed ^ 413,
      lane,
      t + flowOffset / (step * 4),
      embers / 100
    )
    if (!ember) continue
    const origin = ember.origin * lanePitch
    const fromV = origin / step / cellScale
    // Sample the front at birth so its later motion cannot pull the ember back.
    const birthPhase = t - ember.elapsed
    const nearFront = tongueReach(
      0.48,
      flowPosition(depth * 0.48),
      fromV,
      birthPhase
    )
    const frontier = tongueReach(
      nearFront,
      flowPosition(depth * nearFront),
      fromV,
      birthPhase
    )
    const distance = depth * (frontier + ember.travel * reveal)
    if (distance >= depth) continue
    const cross =
      origin + (ember.sway - (rightIn ? ember.age * 0.32 : 0)) * lanePitch
    const x = rightIn
      ? rightOrigin - Math.round((distance - cellSize / 2) / step) * step
      : Math.floor(cross / step) * step
    const y = rightIn
      ? Math.floor(cross / step) * step - rowOffsetPx
      : rowOffsetPx === 0
        ? bottomOrigin - Math.round((distance - cellSize / 2) / step) * step
        : Math.floor((height - distance + rowOffsetPx) / step) * step -
          rowOffsetPx
    if (x + cellSize <= 0 || x >= width || y + cellSize <= 0 || y >= height)
      continue
    draw({
      x,
      y,
      size: soft
        ? cellSize * lerp(0.76, 0.43, ember.age)
        : cellSize - Number(ember.age > 0.61),
      heat: lerp(0.72 + thermal * 0.22, 0.06, ember.age),
      alpha: ember.alpha * (0.47 + intensity * 0.37) * revealAlpha,
      ember: true,
    })
  }
}
