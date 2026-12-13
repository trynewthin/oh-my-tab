import { createCatalogComponent } from "@/application/grid/catalog"
import { expect, test } from "vitest"
import { createFolderItem, createTabItem } from "@/lib/grid/factory"
import { resizeHandleGeometry, resolveResizeSize } from "@/lib/grid/resize"
import { resizeItem } from "@/lib/grid/operations"
import { placeItems, positionsOnly } from "@/lib/grid/grid-layout"
import { validGridItem } from "@/lib/grid/validation"

test("tab resizing snaps at midpoint and keeps the current size on ties", () => {
  const tab = createTabItem({ name: "Tab", url: "https://example.com" })
  expect(resolveResizeSize(tab, 8, 4, 1.49)).toBe("small")
  expect(resolveResizeSize(tab, 8, 4, 1.5)).toBe("small")
  expect(resolveResizeSize(tab, 8, 4, 1.51)).toBe("medium")
  expect(resolveResizeSize({ ...tab, size: "medium" }, 8, 4, 1.5)).toBe(
    "medium"
  )
})

test.each([
  [1, "square-small"],
  [2, "square-medium"],
  [4, "square-large"],
] as const)("tab resizing reaches a square with side %s", (side, size) => {
  const tab = createTabItem({ name: "Tab", url: "https://example.com" })
  expect(resolveResizeSize(tab, 8, side, side)).toBe(size)
  expect(resolveResizeSize({ ...tab, size }, 8, 4, 1)).toBe("small")
  expect(resolveResizeSize({ ...tab, size }, 8, 4, 2)).toBe("medium")
})

test("folder resizing follows both axes and excludes sizes wider than the grid", () => {
  const folder = createFolderItem({ name: "Folder" })
  expect(resolveResizeSize(folder, 8, 8, 4)).toBe("wide")
  expect(resolveResizeSize(folder, 8, 4, 8)).toBe("tall")
  expect(resolveResizeSize(folder, 8, 8, 8)).toBe("wide-tall")
  expect(resolveResizeSize(folder, 4, 8, 8)).toBe("tall")
  expect(resolveResizeSize(folder, 8, -10, -10)).toBe("large")
})

test("folder 4x2 remains readable but cannot be selected by resizing", () => {
  const folder = createFolderItem({ name: "Folder" })
  const legacy = { ...folder, size: "small" as const }
  expect(validGridItem(legacy)).toBe(true)
  expect(resizeItem([folder], folder.id, "small")).toEqual([folder])
  expect(resolveResizeSize(legacy, 8, 4, 2)).toBe("large")
})

test("drag resizing holds its current size near a boundary to avoid flickering", () => {
  const tab = createTabItem({ name: "Tab", url: "https://example.com" })
  expect(
    resolveResizeSize(tab, 8, 4, 1.6, {
      currentSize: "small",
      hysteresis: 0.12,
    })
  ).toBe("small")
  expect(
    resolveResizeSize(tab, 8, 4, 1.65, {
      currentSize: "small",
      hysteresis: 0.12,
    })
  ).toBe("medium")
  expect(
    resolveResizeSize(tab, 8, 4, 1.4, {
      currentSize: "medium",
      hysteresis: 0.12,
    })
  ).toBe("medium")
  expect(
    resolveResizeSize(tab, 8, 4, 1.35, {
      currentSize: "medium",
      hysteresis: 0.12,
    })
  ).toBe("small")
})

test("resizing pushes neighboring tiles without losing contents or overlapping placements", () => {
  const folder = createFolderItem({ name: "Folder" })
  const tab = createTabItem({ name: "Tab", url: "https://example.com" })
  const positions = { [folder.id]: { x: 0, y: 0 }, [tab.id]: { x: 4, y: 0 } }
  const items = resizeItem([folder, tab], folder.id, "wide")
  const placements = placeItems(
    items,
    8,
    positions,
    {
      id: folder.id,
      position: positions[folder.id],
    },
    [folder.id]
  )
  expect(placements[folder.id]).toMatchObject({
    x: 0,
    y: 0,
    width: 8,
    height: 4,
  })
  expect(placements[tab.id].y).toBeGreaterThanOrEqual(4)
  expect(items[0]).toEqual({ ...folder, size: "wide" })
  expect(items[1]).toEqual(tab)
  expect(placeItems(items, 8, positionsOnly(placements))).toEqual(placements)
})

test("todo rejects retired smaller sizes while preserving its tasks", () => {
  const item = {
    ...createCatalogComponent("todo"),
    tasks: [{ id: "task", text: "KEEP", done: true }],
  }
  const [resized] = resizeItem([item], item.id, "small")
  expect(resized).toEqual(item)
})

test("canvas resizing preserves off-canvas artwork and expands its drawing area", () => {
  const item = createCatalogComponent("dot-canvas", "wide")
  if (item.kind !== "dot-canvas") throw new Error("Expected canvas")
  item.pixels[47] = "#123456"
  const [small] = resizeItem([item], item.id, "large")
  expect(small).toMatchObject({
    size: "large",
    pixelColumns: 48,
    pixels: item.pixels,
  })
  const [tall] = resizeItem([small], item.id, "tall")
  if (tall.kind !== "dot-canvas") throw new Error("Expected canvas")
  expect(tall.pixelColumns).toBe(48)
  expect(tall.pixels).toHaveLength(48 * 48)
  expect(tall.pixels[47]).toBe("#123456")
})

test("folder column widths and cell heights survive reflow and preset restoration", () => {
  const folder = createFolderItem({
    name: "Folder",
    tabs: [{ id: "a", name: "Keep", url: "https://example.com" }],
  })
  const size = resolveResizeSize(folder, 16, 11.3, 6.7)
  expect(size).toEqual({ width: 12, height: 7 })
  const [custom] = resizeItem([folder], folder.id, size)
  expect(custom).toEqual({ ...folder, size: "wide", span: size })
  expect(validGridItem(JSON.parse(JSON.stringify(custom)))).toBe(true)
  expect(placeItems([custom], 8, {})[folder.id]).toMatchObject({
    width: 8,
    height: 7,
  })
  expect(resolveResizeSize(custom, 8, 8, 9)).toEqual({ width: 12, height: 9 })
  expect(resolveResizeSize(custom, 16, 10.1, 7, { hysteresis: 0.12 })).toBe(
    size
  )
  expect(resolveResizeSize(custom, 16, 12, 8)).toEqual({ width: 12, height: 8 })
  expect(resizeItem([custom], folder.id, "large")).toEqual([folder])
})

test("invalid dimensions never become grid placements", () => {
  const folder = createFolderItem({ name: "Folder" })
  const tab = createTabItem({ name: "Tab", url: "https://example.com" })
  for (const span of [
    { width: -1, height: 6 },
    { width: 7, height: 6 },
    { width: 8.5, height: 4 },
    { width: 300, height: 5 },
    { width: 8, height: Infinity },
  ]) {
    expect(validGridItem({ ...folder, span })).toBe(false)
    expect(resizeItem([folder], folder.id, span)).toEqual([folder])
  }
  expect(resizeItem([tab], tab.id, { width: 7, height: 5 })).toEqual([tab])
  expect(resolveResizeSize(folder, 16, 300, 92)).toEqual({
    width: 16,
    height: 40,
  })
})

test("folder width snaps to whole columns without changing vertical precision", () => {
  const folder = createFolderItem({ name: "Folder" })
  expect(resolveResizeSize(folder, 16, 5, 4)).toBe("large")
  expect(resolveResizeSize(folder, 16, 6, 4)).toBe("large")
  expect(resolveResizeSize(folder, 16, 6.1, 4, { hysteresis: 0.12 })).toBe(
    "large"
  )
  expect(resolveResizeSize(folder, 16, 6.2, 4, { hysteresis: 0.12 })).toBe(
    "wide"
  )
  expect(resolveResizeSize(folder, 16, 7, 5)).toEqual({ width: 8, height: 5 })
  expect(resolveResizeSize(folder, 16, 5, 6)).toEqual({ width: 4, height: 6 })
  expect(resolveResizeSize(folder, 16, 10.6, 5)).toEqual({
    width: 12,
    height: 5,
  })
})

test("resize handle geometry hugs both squircle and circular corners at a fixed 6px inset", () => {
  expect(resizeHandleGeometry(0, true)).toEqual({
    size: 28,
    path: "M 22 6 V 22 H 6",
  })
  expect(resizeHandleGeometry(0, false)).toEqual({
    size: 28,
    path: "M 22 6 V 22 H 6",
  })

  for (const [squircle, radii] of [
    [true, [16, 32, 48]],
    [false, [10, 16, 32]],
  ] as const) {
    const n = squircle ? 4 : 2
    for (const r of radii) {
      const { size, path } = resizeHandleGeometry(r, squircle)
      const pairs = [...path.matchAll(/[ML]\s+([\d.]+)\s+([\d.]+)/g)].map(
        (m) => [Number(m[1]), Number(m[2])]
      )
      expect(pairs.length).toBeGreaterThan(20)
      const mid = pairs[Math.floor(pairs.length / 2)]
      const outerCornerDiag = r * (1 - 2 ** (-1 / n)) * Math.SQRT2
      const handleDiag = Math.hypot(size - mid[0], size - mid[1])
      expect(handleDiag - outerCornerDiag).toBeCloseTo(6, 1)
    }
  }
})
