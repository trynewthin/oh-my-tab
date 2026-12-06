import { textureFill, type TextureSample } from "./texture-sample"

export function textureSeed(value: string) {
  let hash = 2166136261
  for (const character of value)
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  return hash >>> 0
}

function randomAt(seed: number, x: number, y: number) {
  let hash = seed ^ Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263)
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177)
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}

function flowingNoise(seed: number, x: number, y: number) {
  const row = Math.floor(y)
  const fraction = y - row
  const blend = fraction * fraction * (3 - 2 * fraction)
  return (
    randomAt(seed, x, row) * (1 - blend) + randomAt(seed, x, row + 1) * blend
  )
}

function burningRow(
  seed: number,
  y: number,
  columns: number,
  time?: number,
  visibility = 1,
  amplitude = 1,
  fill = 0
) {
  if (visibility <= 0) return () => null
  const moving = time !== undefined && amplitude > 0
  const phase = moving ? time * 1.5 : 0
  const edgeNoise = moving
    ? flowingNoise(seed, 0, y + phase * 0.45)
    : randomAt(seed, 0, y)
  const baseEdge = moving
    ? columns * (0.385 + (edgeNoise - 0.5) * 0.33 * amplitude)
    : Math.floor(columns * (0.385 + (edgeNoise - 0.5) * 0.33 * amplitude))
  const settledEdge = (baseEdge + 4) * (1 - fill) - 4
  const recession = 1 - visibility
  const edge =
    settledEdge +
    recession * (columns + 5 - settledEdge) +
    recession * Math.sin(y * 0.7 + phase) * 2
  return (x: number) => {
    const distance = x - edge
    if (distance < -3) return null
    const noise = moving
      ? flowingNoise(seed, x + 11, y + 7 + phase)
      : randomAt(seed, x + 11, y + 7)
    const ember = distance < 0 && distance >= -3 && noise > 0.78
    const visible = distance >= 0 ? distance > 2 || noise > 0.18 : ember
    if (!visible) return null
    const coverage = moving
      ? ember
        ? Math.min(1, (noise - 0.78) / 0.15)
        : Math.min(1, Math.max(0, distance + 0.5))
      : 1
    return (
      (ember
        ? 12 + noise * 15
        : 12 + (x / Math.max(1, columns - 1)) * 24 + noise * 12) *
      coverage *
      (0.25 + visibility * 0.75)
    )
  }
}

export function burningCell(
  color: string,
  seed: number,
  x: number,
  y: number,
  columns: number,
  time?: number,
  visibility = 1,
  amplitude = 1,
  fill = 0
) {
  const strength = burningRow(
    seed,
    y,
    columns,
    time,
    visibility,
    amplitude,
    fill
  )(x)
  return strength === null ? "transparent" : textureFill(color, strength)
}

function createBurningStrength(seed: number, columns: number, fill: number) {
  const rows = new Map<number, ReturnType<typeof burningRow>>()
  let previousTime: number | undefined
  let previousVisibility: number | undefined
  let previousAmplitude: number | undefined
  return (
    x: number,
    y: number,
    time: number | undefined,
    visibility: number,
    amplitude: number
  ) => {
    if (
      time !== previousTime ||
      visibility !== previousVisibility ||
      amplitude !== previousAmplitude
    ) {
      rows.clear()
      previousTime = time
      previousVisibility = visibility
      previousAmplitude = amplitude
    }
    let row = rows.get(y)
    if (!row) {
      row = burningRow(seed, y, columns, time, visibility, amplitude, fill)
      rows.set(y, row)
    }
    return row(x)
  }
}

export function createBurningTexture(
  color: string,
  seed: number,
  columns: number,
  fill = 0
) {
  const sample = createBurningStrength(seed, columns, fill)
  return (...args: Parameters<typeof sample>) => {
    const strength = sample(...args)
    return strength === null ? "transparent" : textureFill(color, strength)
  }
}

export function createBurningSampler(seed: number, columns: number, fill = 0) {
  const sample = createBurningStrength(seed, columns, fill)
  return (
    x: number,
    y: number,
    time: number | undefined,
    visibility: number,
    amplitude: number
  ): TextureSample => ({
    alpha: Math.min(1, (sample(x, y, time, visibility, amplitude) ?? 0) / 100),
    dx: 0,
    dy: 0,
    scale: 1,
  })
}
