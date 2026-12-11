import type { TopoContourSettings } from "@/lib/material/topo-contour"
import {
  clamp,
  fbm2D,
  lerp,
  smoothstep,
  surfaceHiddenThreshold,
  valueNoise2D,
  type SurfaceFrame,
  type SurfacePalette,
} from "@/lib/material/surface-math"

const maxGridSamples = 3600

export function topoGridGeometry({
  width,
  height,
  rowOffsetPx,
}: Pick<SurfaceFrame, "width" | "height" | "rowOffsetPx">) {
  let step = Math.max(
    5,
    Math.floor(Math.sqrt((width * height) / maxGridSamples))
  )
  // Pad to the world lattice so adjacent surfaces interpolate the same rows.
  const dimensions = () => {
    const top = Math.floor(rowOffsetPx / step) * step
    return {
      top,
      cols: Math.ceil(width / step) + 1,
      rows: Math.ceil((height + rowOffsetPx - top) / step) + 1,
    }
  }
  let grid = dimensions()
  while (grid.cols * grid.rows > maxGridSamples) {
    step++
    grid = dimensions()
  }
  return { ...grid, step, y: grid.top - rowOffsetPx }
}

export function createTopoHeightSampler(
  frame: SurfaceFrame,
  params: TopoContourSettings
) {
  const { seed, width, coverage, visibility, rowOffsetPx } = frame
  const time = ((frame.time ?? 1.8) * 0.75 * params.speed) / 0.7
  const freq = 0.0145 / params.scale
  const relief = lerp(0.72, 1, smoothstep(0, 1, visibility))
  const start = clamp(1 - coverage / 100 - 0.18, -0.1, 0.72)
  return (x: number, y: number) => {
    if (visibility <= surfaceHiddenThreshold || coverage <= 0) return 0
    const qx = x * freq
    const qy = (y + rowOffsetPx) * freq
    const warpX =
      valueNoise2D(
        qx * 0.9 + time * 0.12 + 3.1,
        qy * 0.9 - time * 0.08 + 7.4,
        seed + 5
      ) - 0.5
    const warpY =
      valueNoise2D(
        qx * 0.9 - time * 0.09 + 11.2,
        qy * 0.9 + time * 0.11 + 2.8,
        seed + 13
      ) - 0.5
    const elevation = fbm2D(qx + warpX * 0.75, qy + warpY * 0.75, seed, time)
    if (coverage >= 99) return (elevation * 0.95 + 0.08) * relief
    const slope = smoothstep(start, 1.02, x / Math.max(1, width))
    return (
      (elevation * (0.28 + 0.76 * slope) + slope * 0.24 - (1 - slope) * 0.26) *
      relief
    )
  }
}

export function fillTopoWash(
  grid: Float32Array,
  pixels: Uint8ClampedArray,
  palette: SurfacePalette,
  contrast: number
) {
  for (let i = 0; i < grid.length; i++) {
    const low = smoothstep(0.36, 0.58, grid[i])
    const high = smoothstep(0.6, 0.86, grid[i])
    const alpha =
      low * (palette.isDark ? 0.085 : 0.07) +
      high * (palette.isDark ? 0.12 : 0.1)
    const color = high > 0.35 ? palette.accent : palette.wash
    const p = i * 4
    pixels[p] = color.r
    pixels[p + 1] = color.g
    pixels[p + 2] = color.b
    pixels[p + 3] = clamp(Math.round(alpha * contrast * 255), 0, 200)
  }
}

export function topoContourLevel(
  index: number,
  count: number,
  palette: SurfacePalette,
  contrast: number
) {
  const fraction = index / (count - 1)
  const major = index % 2 === 1 || index === count - 1
  const color =
    major && index >= count - 2
      ? palette.isDark
        ? palette.bright
        : palette.accent
      : palette.base
  const alpha = palette.isDark
    ? major
      ? 0.48 + fraction * 0.3
      : 0.19 + fraction * 0.15
    : major
      ? 0.46 + fraction * 0.28
      : 0.18 + fraction * 0.14
  return {
    elevation: lerp(0.26, 0.84, fraction),
    width: major ? 1.35 : 0.78,
    color,
    alpha: Math.min(0.92, alpha * contrast),
  }
}

export function forEachTopoSegment(
  grid: Float32Array,
  geometry: ReturnType<typeof topoGridGeometry>,
  iso: number,
  segment: (x1: number, y1: number, x2: number, y2: number) => void
) {
  const { rows, cols, step, y } = geometry
  for (let gy = 0; gy < rows - 1; gy++) {
    const y0 = y + gy * step
    const y1 = y0 + step
    for (let gx = 0; gx < cols - 1; gx++) {
      const i = gy * cols + gx
      const a = grid[i]
      const b = grid[i + 1]
      const c = grid[i + cols + 1]
      const d = grid[i + cols]
      const code =
        (a >= iso ? 8 : 0) |
        (b >= iso ? 4 : 0) |
        (c >= iso ? 2 : 0) |
        (d >= iso ? 1 : 0)
      if (code === 0 || code === 15) continue

      const x0 = gx * step
      const x1 = x0 + step
      const topX = x0 + clamp((iso - a) / (b - a || 1e-6), 0, 1) * step
      const rightY = y0 + clamp((iso - b) / (c - b || 1e-6), 0, 1) * step
      const bottomX = x0 + clamp((iso - d) / (c - d || 1e-6), 0, 1) * step
      const leftY = y0 + clamp((iso - a) / (d - a || 1e-6), 0, 1) * step

      switch (code) {
        case 1:
        case 14:
          segment(x0, leftY, bottomX, y1)
          break
        case 2:
        case 13:
          segment(bottomX, y1, x1, rightY)
          break
        case 3:
        case 12:
          segment(x0, leftY, x1, rightY)
          break
        case 4:
        case 11:
          segment(topX, y0, x1, rightY)
          break
        case 6:
        case 9:
          segment(topX, y0, bottomX, y1)
          break
        case 7:
        case 8:
          segment(x0, leftY, topX, y0)
          break
        case 5:
        case 10: {
          const centerAbove = (a + b + c + d) * 0.25 >= iso
          if (centerAbove === (code === 5)) {
            segment(x0, leftY, topX, y0)
            segment(bottomX, y1, x1, rightY)
          } else {
            segment(x0, leftY, bottomX, y1)
            segment(topX, y0, x1, rightY)
          }
          break
        }
      }
    }
  }
}
