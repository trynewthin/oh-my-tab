import { describe, expect, test } from "vitest"
import {
  clampGridScale,
  ensureLayoutColumns,
  GRID_CELL_SIZE,
  GRID_COLUMNS,
  GRID_COMPONENT_COLUMNS,
  GRID_GAP,
  gridOccupancyBox,
  gridTrackWidth,
  MIN_COMFORTABLE_GRID_SCALE,
  placeItems,
  resolveGridGeometry,
  resolveChromeScale,
} from "@/lib/grid/grid-layout"
import type { GridItem, TemplateItem } from "@/lib/grid/types"

const template = (id: string, size: TemplateItem["size"]): TemplateItem => ({
  id,
  kind: "template",
  name: id,
  color: "#8a90a0",
  size,
})

describe("grid unit occupancy", () => {
  test("1×1 tiles pack side by side on the unit grid", () => {
    const placed = placeItems(
      [template("a", "small"), template("b", "small")],
      8,
      {}
    )
    expect(placed.a).toEqual({ x: 0, y: 0, width: 1, height: 1 })
    expect(placed.b).toEqual({ x: 1, y: 0, width: 1, height: 1 })
  })

  test("2×2 and 4×1 occupy integer multiples of the unit square", () => {
    const placed = placeItems(
      [template("square", "medium"), template("bar", "wide")],
      8,
      {}
    )
    expect(placed.square).toEqual({ x: 0, y: 0, width: 2, height: 2 })
    expect(placed.bar).toEqual({ x: 2, y: 0, width: 4, height: 1 })
  })
})

describe("responsive component width", () => {
  test("minimal search uses 12 columns when available and shrinks to the grid", () => {
    const minimal: GridItem = {
      id: "minimal-search",
      kind: "search-minimal",
      name: "search",
      size: "small",
      color: "#6c8bd4",
    }
    expect(placeItems([minimal], 20, {})).toMatchObject({
      "minimal-search": { width: 12, height: 1 },
    })
    expect(placeItems([minimal], 8, {})).toMatchObject({
      "minimal-search": { width: 8, height: 1 },
    })
  })
})

describe("grid metrics", () => {
  test("cell size matches home grid geometry", () => {
    expect(gridOccupancyBox(1280, 4, 1)).toEqual({
      width: 4 * (GRID_CELL_SIZE + GRID_GAP) - GRID_GAP,
      height: GRID_CELL_SIZE,
    })
    expect(gridTrackWidth(16)).toBe(1192)
  })

  test("the wide layout scales to 80 percent before switching", () => {
    const wideTrackWidth = gridTrackWidth(16)
    const comfortable = resolveGridGeometry(
      wideTrackWidth * MIN_COMFORTABLE_GRID_SCALE,
      4,
      2
    )
    expect(comfortable.componentColumns).toBe(4)
    expect(comfortable.scale).toBeCloseTo(MIN_COMFORTABLE_GRID_SCALE)

    const switched = resolveGridGeometry(
      wideTrackWidth * MIN_COMFORTABLE_GRID_SCALE - 1,
      4,
      2
    )
    expect(switched.componentColumns).toBe(2)
    expect(switched.metrics.columns).toBe(8)
    expect(switched.scale).toBe(1)
  })

  test("configured column counts drive wide and narrow layouts", () => {
    const wide = resolveGridGeometry(1200, 5, 3)
    expect(wide.componentColumns).toBe(5)
    expect(wide.metrics.columns).toBe(20)

    const narrow = resolveGridGeometry(1190, 5, 3)
    expect(narrow.componentColumns).toBe(3)
    expect(narrow.metrics.columns).toBe(12)
    expect(narrow.trackWidth).toBe(890)

    const tiny = resolveGridGeometry(320, 5, 3)
    expect(tiny.componentColumns).toBe(2)
    expect(tiny.visualWidth).toBeCloseTo(320)
    expect(tiny.scale).toBeCloseTo(320 / 588)
  })

  test("defaults use four wide columns and two narrow columns", () => {
    const wide = resolveGridGeometry(1000)
    expect(wide.metrics.columns).toBe(16)
    expect(wide.trackWidth).toBe(1192)
    expect(wide.scale).toBeCloseTo(1000 / 1192)
    expect(wide.userScale).toBe(1)
    expect(wide.fitScale).toBeCloseTo(1000 / 1192)

    const narrow = resolveGridGeometry(900)
    expect(narrow.metrics.columns).toBe(8)
    expect(narrow.trackWidth).toBe(588)
    expect(narrow.scale).toBe(1)
  })

  test("caps zoom without reducing the selected columns or compounding shrinkage", () => {
    const wideTrackWidth = gridTrackWidth(16)
    const scaled = resolveGridGeometry(
      wideTrackWidth * MIN_COMFORTABLE_GRID_SCALE,
      4,
      2,
      1.5
    )
    expect(scaled.fitScale).toBeCloseTo(MIN_COMFORTABLE_GRID_SCALE)
    expect(scaled.userScale).toBe(1.5)
    expect(scaled.componentColumns).toBe(4)
    expect(scaled.scale).toBeCloseTo(MIN_COMFORTABLE_GRID_SCALE)
    expect(resolveGridGeometry(500, 4, 2, 0.7).scale).toBeCloseTo(0.7)
    expect(resolveGridGeometry(342, 4, 2, 0.7).scale).toBeCloseTo(342 / 588)
    expect(resolveGridGeometry(0, 4, 2, 1.5).scale).toBe(1.5)

    const shrunk = resolveGridGeometry(3600, 4, 2, 0.6)
    expect(shrunk.fitScale).toBe(1)
    expect(shrunk.scale).toBeCloseTo(0.6)
    expect(shrunk.visualWidth).toBeCloseTo(gridTrackWidth(16) * 0.6)
  })

  test("a requested reduction can keep the wide layout on a laptop", () => {
    const reduced = resolveGridGeometry(1184, 6, 2, 0.6)
    expect(reduced.componentColumns).toBe(6)
    expect(reduced.scale).toBeCloseTo(0.6)
    expect(reduced.visualWidth).toBeCloseTo(1077.6)
    expect(reduced.widthLimit).toBeCloseTo(1184 / 1796)
    expect(resolveGridGeometry(1184, 6, 2, 1).componentColumns).toBe(2)
    expect(resolveGridGeometry(0).widthLimit).toBeNull()
  })

  test.each([
    [0.58, 844, 1],
    [1, 2160, 1],
    [1.5, 1080, 1.2],
    [2, 1440, 1.5],
    [1.8, 2160, 1.5],
  ])("chrome at %i scale and %ipx height", (scale, height, expected) => {
    expect(resolveChromeScale(scale, height)).toBeCloseTo(expected)
  })

  test("compact screens keep one or two columns below 640px", () => {
    expect(resolveGridGeometry(320, 5, 1).componentColumns).toBe(1)
    expect(resolveGridGeometry(342).componentColumns).toBe(2)
    expect(resolveGridGeometry(639, 8, 4).componentColumns).toBe(2)
    expect(resolveGridGeometry(640, 8, 4).componentColumns).toBe(4)
  })

  test.each([1280, 2560, 3440, 3840])(
    "fits all zoom steps at %ipx",
    (viewport) => {
      const width = viewport - 96
      for (const columns of GRID_COMPONENT_COLUMNS) {
        for (let step = 6; step <= 20; step++) {
          const grid = resolveGridGeometry(width, columns, 2, step / 10)
          const fits =
            width / gridTrackWidth(columns * 4) >= Math.min(0.8, step / 10)
          expect(grid.componentColumns).toBe(
            fits ? columns : Math.min(2, columns)
          )
          expect(grid.visualWidth).toBeLessThanOrEqual(width)
          expect(grid.visualWidth).toBeCloseTo(
            Math.min(width, (grid.trackWidth * step) / 10)
          )
        }
      }
    }
  )

  test("keeps a 4K-wide container at scale 1 and 16 columns by default", () => {
    const wide = resolveGridGeometry(3600)
    expect(wide.metrics.columns).toBe(16)
    expect(wide.fitScale).toBe(1)
    expect(wide.scale).toBe(1)
    expect(wide.visualWidth).toBe(gridTrackWidth(16))
  })

  test("accepts 60 to 200 percent in 10 percent steps", () => {
    expect(clampGridScale(0.6)).toBeCloseTo(0.6)
    expect(clampGridScale(1)).toBe(1)
    expect(clampGridScale(2)).toBe(2)
    expect(clampGridScale(0.5)).toBeNull()
    expect(clampGridScale(2.1)).toBeNull()
    expect(clampGridScale(1.15)).toBeNull()
  })

  test("supports up to ten component columns", () => {
    expect(GRID_COMPONENT_COLUMNS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(GRID_COLUMNS).toEqual(
      GRID_COMPONENT_COLUMNS.map((columns) => columns * 4)
    )

    const wide = resolveGridGeometry(4000, 8, 4)
    expect(wide.componentColumns).toBe(8)
    expect(wide.metrics.columns).toBe(32)

    const wideTrackWidth = gridTrackWidth(32)
    const switched = resolveGridGeometry(
      wideTrackWidth * MIN_COMFORTABLE_GRID_SCALE - 1,
      8,
      4
    )
    expect(switched.componentColumns).toBe(4)
    expect(switched.metrics.columns).toBe(16)
  })
})

describe("layout column derivation", () => {
  test("derives a new column count without moving the source layout", () => {
    const items = [template("a", "medium"), template("b", "wide")]
    const source = {
      a: { x: 4, y: 1 },
      b: { x: 0, y: 0 },
    }
    const next = ensureLayoutColumns({ items, layouts: { 24: source } }, 32)
    expect(next).not.toBeNull()
    expect(next?.layouts[24]).toEqual(source)
    expect(next?.layouts[32]).toEqual({
      b: { x: 0, y: 0 },
      a: { x: 4, y: 0 },
    })
    expect(next?.lastLayoutColumns).toBe(32)
  })
})
