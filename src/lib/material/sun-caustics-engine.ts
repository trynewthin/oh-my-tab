import type { SunCausticsSettings } from "@/lib/material/sun-caustics"
import {
  clamp,
  coverageMask,
  hash2i,
  lerp,
  smoothstep,
  surfaceHiddenThreshold,
  type SurfaceFrame,
  type SurfacePalette,
} from "@/lib/material/surface-math"

const maxSamples = 26000

export function causticBufferGeometry({
  width,
  height,
  rowOffsetPx,
}: Pick<SurfaceFrame, "width" | "height" | "rowOffsetPx">) {
  let step = Math.max(1 / 0.65, Math.sqrt((width * height) / maxSamples))
  // Add samples above and below the clip so interpolation follows the same
  // world lattice at the start of every row.
  const dimensions = () => {
    const y = Math.floor(rowOffsetPx / step) * step - rowOffsetPx - step / 2
    return {
      cols: Math.ceil(width / step),
      rows: Math.ceil((height - y) / step) + 1,
      y,
    }
  }
  let buffer = dimensions()
  while (buffer.cols * buffer.rows > maxSamples) {
    step *= 1.02
    buffer = dimensions()
  }
  return { ...buffer, step }
}

type LayerBuffer = { points?: Float32Array }
export function createCausticBuffers(): {
  primary: LayerBuffer
  secondary: LayerBuffer
} {
  return { primary: {}, secondary: {} }
}

type WorleySample = { edge: number; dist: number }

function createWorleyLayer(
  buffer: LayerBuffer,
  seed: number,
  time: number,
  cell: number,
  shiftX: number,
  shiftY: number,
  bounds: { width: number; top: number; bottom: number }
) {
  const firstX = Math.floor(shiftX) - 1
  const firstY = Math.floor(bounds.top / cell + shiftY) - 1
  const cols = Math.floor(bounds.width / cell + shiftX) + 2 - firstX
  const rows = Math.floor(bounds.bottom / cell + shiftY) + 2 - firstY
  const length = cols * rows * 2
  if (!buffer.points || buffer.points.length < length) {
    // Fractional scrolling of the lattice can add a cell on either axis.
    buffer.points = new Float32Array((cols + 1) * (rows + 1) * 2)
  }
  const points = buffer.points
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = firstX + col
      const y = firstY + row
      const h1 = hash2i(x, y, seed)
      const h2 = hash2i(x, y, seed + 47)
      const speed = 0.65 + hash2i(x, y, seed + 97) * 0.65
      const index = (row * cols + col) * 2
      points[index] = x + 0.5 + 0.37 * Math.sin(time * speed + h1 * 6.2831)
      points[index + 1] =
        y + 0.5 + 0.37 * Math.cos(time * speed * 0.87 + h2 * 6.2831)
    }
  }

  const result: WorleySample = { edge: 0, dist: 0 }
  return (px: number, py: number) => {
    const x = px / cell + shiftX
    const y = py / cell + shiftY
    const col = Math.floor(x) - firstX
    const row = Math.floor(y) - firstY
    let first = 99
    let second = 99
    for (let oy = -1; oy <= 1; oy++) {
      const start = ((row + oy) * cols + col - 1) * 2
      for (let i = start; i < start + 6; i += 2) {
        const dx = points[i] - x
        const dy = points[i + 1] - y
        const distance = dx * dx + dy * dy
        if (distance < first) {
          second = first
          first = distance
        } else if (distance < second) {
          second = distance
        }
      }
    }
    result.dist = Math.sqrt(first)
    result.edge = Math.sqrt(second) - result.dist
    return result
  }
}

export function createCausticSampler(
  frame: SurfaceFrame,
  palette: SurfacePalette,
  params: SunCausticsSettings,
  padding = 0,
  buffers = createCausticBuffers()
) {
  const time = (frame.time ?? 2.4) * (params.speed / 0.9) * 0.9
  const cell = 30 * params.scale
  const sharpness = 6.2 + params.sharpness * 4.2
  const secondWeight = params.dispersion / 0.7
  const { seed, width, height, coverage, rowOffsetPx, visibility } = frame
  const opacity = smoothstep(0, 1, visibility)
  const bounds = {
    width: width + padding,
    top: rowOffsetPx - padding,
    bottom: rowOffsetPx + height + padding,
  }
  const primary = createWorleyLayer(
    buffers.primary,
    seed,
    time,
    cell,
    time * 0.08,
    -time * 0.06,
    bounds
  )
  const secondary =
    secondWeight > 0
      ? createWorleyLayer(
          buffers.secondary,
          seed + 131,
          time * 0.82,
          cell * 1.42,
          -time * 0.05 + 4.3,
          time * 0.07 + 2.1,
          bounds
        )
      : undefined
  const { base, accent, bright, deep, isDark } = palette

  return (x: number, y: number, pixels: Uint8ClampedArray, index: number) => {
    const env = coverageMask(x, width, coverage)
    if (env <= 0.005 || visibility <= surfaceHiddenThreshold) {
      pixels[index + 3] = 0
      return
    }
    const wave = primary(x, y + rowOffsetPx)
    const second = secondary?.(x, y + rowOffsetPx)
    const r1 = Math.exp(-sharpness * wave.edge)
    const r2 = second
      ? Math.exp(-sharpness * 0.82 * second.edge) * secondWeight
      : 0
    const ridge = clamp(r1 * 0.72 + r2 * 0.52, 0, 1.35)
    const sparkle = Math.pow(
      clamp(r1 * r2 * 2.4 + Math.max(0, ridge - 0.65) * secondWeight, 0, 1),
      1.6
    )
    const basin = clamp(1 - wave.dist * 1.15, 0, 1)
    const mixAccent = clamp(r2 * (isDark ? 0.7 : 0.65), 0, 1)

    let red = lerp(base.r, accent.r, mixAccent)
    let green = lerp(base.g, accent.g, mixAccent)
    let blue = lerp(base.b, accent.b, mixAccent)
    let alpha
    if (isDark) {
      const highlight = clamp(sparkle * 0.9 + Math.pow(ridge, 2.4) * 0.45, 0, 1)
      red = lerp(red, bright.r, highlight)
      green = lerp(green, bright.g, highlight)
      blue = lerp(blue, bright.b, highlight)
      alpha = 0.05 + basin * 0.09 + ridge * 0.52 + sparkle * 0.34
    } else {
      const edge = (wave.edge - 0.11) * 14
      const shadow = Math.exp(-edge * edge) * 0.45
      const crest = Math.pow(clamp(ridge, 0, 1), 2.5) * 0.42 + sparkle * 0.35
      red = lerp(lerp(red, deep.r, shadow), 255, crest)
      green = lerp(lerp(green, deep.g, shadow), 255, crest)
      blue = lerp(lerp(blue, deep.b, shadow), 255, crest)
      alpha = 0.14 + basin * 0.1 + ridge * 0.44 + shadow * 0.16
    }
    pixels[index] = Math.round(red)
    pixels[index + 1] = Math.round(green)
    pixels[index + 2] = Math.round(blue)
    pixels[index + 3] = Math.round(
      clamp(alpha * env * params.intensity, 0, 0.92) * opacity * 255
    )
  }
}
