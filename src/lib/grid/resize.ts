import {
  getItemResizeOptions,
  getComponentSize,
  folderSizeForSpan,
  FOLDER_MIN_SPAN,
  GRID_UNITS_PER_COLUMN,
  FOLDER_MAX_SPAN,
  type GridItemSize,
} from "./registry"
import type { GridItem, FolderSpan } from "./types"

export type ResizeSize = GridItemSize | FolderSpan

export function currentResizeSize(item: GridItem): ResizeSize {
  return item.kind === "folder" ? (item.span ?? item.size) : item.size
}

function resizeFolder(
  current: ResizeSize,
  columns: number,
  width: number,
  height: number,
  hysteresis: number
): ResizeSize {
  const previous =
    typeof current === "object" ? current : getComponentSize("folder", current)
  if (!previous || !Number.isFinite(width) || !Number.isFinite(height))
    return current
  const snap = (value: number, start: number, max: number, step: number) => {
    const result =
      Math.abs(value - start) <= step / 2 + hysteresis
        ? start
        : Math.round(value / step) * step
    return Math.max(
      FOLDER_MIN_SPAN,
      Math.min(Math.floor(max / step) * step, result)
    )
  }
  const visibleWidth = Math.min(columns, previous.width)
  const nextWidth = snap(
    width,
    visibleWidth,
    Math.min(columns, FOLDER_MAX_SPAN),
    GRID_UNITS_PER_COLUMN
  )
  const span = {
    width: nextWidth === visibleWidth ? previous.width : nextWidth,
    height: snap(height, previous.height, FOLDER_MAX_SPAN, 1),
  }
  if (span.width === previous.width && span.height === previous.height)
    return current
  const size = folderSizeForSpan(span)
  const preset = getComponentSize("folder", size)
  return preset?.width === span.width && preset.height === span.height
    ? size
    : span
}

export function resolveResizeSize(
  item: GridItem,
  columns: number,
  width: number,
  height: number,
  {
    currentSize = currentResizeSize(item),
    hysteresis = 0,
  }: {
    currentSize?: ResizeSize
    hysteresis?: number
  } = {}
): ResizeSize {
  if (item.kind === "folder")
    return resizeFolder(currentSize, columns, width, height, hysteresis)
  const options = getItemResizeOptions(item)
  let result = currentSize
  let distance = Infinity
  for (const option of options) {
    if (option.width > columns) continue
    const next = (option.width - width) ** 2 + (option.height - height) ** 2
    if (
      next < distance ||
      (next === distance && option.value === currentSize)
    ) {
      result = option.value
      distance = next
    }
  }
  if (hysteresis <= 0 || result === currentSize) return result
  const current = options.find((option) => option.value === currentSize)
  const target = options.find((option) => option.value === result)
  if (current && target && current.width <= columns && current !== target) {
    const currentDistance =
      (current.width - width) ** 2 + (current.height - height) ** 2
    const margin =
      2 *
      hysteresis *
      Math.hypot(current.width - target.width, current.height - target.height)
    if (currentDistance - distance <= margin) return currentSize
  }
  return result
}

const HANDLE_INSET = 6
const HANDLE_SEGMENTS = 24

/**
 * Generates an SVG path for the bottom-right resize handle that stays parallel
 * to the tile's actual corner curve (superellipse(2) / n=4 when squircle is
 * supported, circular arc / n=2 otherwise) at a fixed inset from the outer edge.
 */
export function resizeHandleGeometry(
  corner: number,
  squircle: boolean
): { size: number; path: string } {
  const inset = HANDLE_INSET
  const arm = squircle
    ? Math.max(16, Math.min(24, corner * 0.55))
    : Math.max(16, Math.min(28, corner + 6))
  const size = Math.max(28, Math.ceil(arm + inset + 6))
  const edge = size - inset
  const start = edge - arm

  if (corner <= inset) {
    return {
      size,
      path: `M ${edge} ${start} V ${edge} H ${start}`,
    }
  }

  const n = squircle ? 4 : 2
  const cx = size - corner
  const cy = size - corner
  const point = (t: number): [number, number] => {
    const c = Math.cos(t)
    const s = Math.sin(t)
    const u = c ** (2 / n)
    const v = s ** (2 / n)
    const gx = c ** ((2 * (n - 1)) / n)
    const gy = s ** ((2 * (n - 1)) / n)
    const len = Math.hypot(gx, gy) || 1
    return [
      cx + corner * u - (inset * gx) / len,
      cy + corner * v - (inset * gy) / len,
    ]
  }

  let t0 = 0
  if (cy < start) {
    let lo = 0
    let hi = Math.PI / 4
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2
      if (point(mid)[1] < start) lo = mid
      else hi = mid
    }
    t0 = hi
  }
  const t1 = Math.PI / 2 - t0

  const commands: string[] = []
  if (cy > start + 0.1) {
    commands.push(`M ${edge.toFixed(2)} ${start.toFixed(2)}`)
  }
  for (let i = 0; i <= HANDLE_SEGMENTS; i++) {
    const [x, y] = point(t0 + ((t1 - t0) * i) / HANDLE_SEGMENTS)
    commands.push(
      `${commands.length === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`
    )
  }
  if (cx > start + 0.1) {
    commands.push(`L ${start.toFixed(2)} ${edge.toFixed(2)}`)
  }

  return { size, path: commands.join(" ") }
}
