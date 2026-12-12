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
