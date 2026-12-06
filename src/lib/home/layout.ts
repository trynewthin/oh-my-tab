import { z } from "zod"
import {
  clampGridScale,
  DEFAULT_GRID_SCALE,
  DEFAULT_NARROW_GRID_COLUMNS,
  DEFAULT_WIDE_GRID_COLUMNS,
  isGridComponentColumnCount,
  type GridComponentColumnCount,
} from "@/lib/grid/grid-layout"
import {
  defaultTraditionalTopSpacing,
  isTraditionalTopSpacing,
  type TraditionalTopSpacing,
} from "@/lib/home-top-spacing"

const gridColumns = z.custom<GridComponentColumnCount>(
  isGridComponentColumnCount
)

export const layoutFields = {
  layoutMode: z.enum(["traditional", "free"]),
  wideGridColumns: gridColumns,
  narrowGridColumns: gridColumns,
  gridScale: z.number().refine((value) => clampGridScale(value) !== null),
  traditionalTopSpacing: z.custom<TraditionalTopSpacing>(
    isTraditionalTopSpacing
  ),
}

export type HomeLayoutMode = z.infer<typeof layoutFields.layoutMode>

export function clampNarrowGridColumns(
  narrow: GridComponentColumnCount,
  wide: GridComponentColumnCount
) {
  return Math.min(narrow, wide) as GridComponentColumnCount
}

export function sanitizeLayout(
  saved: Partial<Record<keyof typeof layoutFields, unknown>> | null
) {
  const wideGridColumns = isGridComponentColumnCount(saved?.wideGridColumns)
    ? saved.wideGridColumns
    : DEFAULT_WIDE_GRID_COLUMNS
  const narrow = isGridComponentColumnCount(saved?.narrowGridColumns)
    ? saved.narrowGridColumns
    : DEFAULT_NARROW_GRID_COLUMNS
  const layoutMode: HomeLayoutMode =
    saved?.layoutMode === "free" ? "free" : "traditional"
  return {
    layoutMode,
    wideGridColumns,
    narrowGridColumns: clampNarrowGridColumns(narrow, wideGridColumns),
    gridScale: clampGridScale(saved?.gridScale) ?? DEFAULT_GRID_SCALE,
    traditionalTopSpacing: isTraditionalTopSpacing(saved?.traditionalTopSpacing)
      ? saved.traditionalTopSpacing
      : defaultTraditionalTopSpacing,
  }
}
