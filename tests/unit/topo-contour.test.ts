import { expect, test } from "vitest"
import {
  DEFAULT_TOPO_CONTOUR,
  applyTopoContourPreset,
  matchTopoContourPreset,
  sanitizeTopoContourSettings,
  topoContourPresets,
  topoContourSettingsSchema,
} from "@/lib/material/topo-contour"
import {
  createTopoHeightSampler,
  forEachTopoSegment,
  topoGridGeometry,
} from "@/lib/material/topo-contour-engine"
import {
  buildSurfacePalette,
  rgbToHsl,
  surfaceSeed,
} from "@/lib/material/surface-math"

test("validates settings and recovers defaults for malformed saved values", () => {
  expect(topoContourSettingsSchema.parse({})).toEqual(DEFAULT_TOPO_CONTOUR)
  expect(
    topoContourSettingsSchema.parse({ density: 14, scale: 0.1, speed: 0 })
  ).toMatchObject({ density: 11, scale: 0.6, speed: 0 })
  expect(
    topoContourSettingsSchema.safeParse({ shading: "solid" }).success
  ).toBe(false)
  expect(sanitizeTopoContourSettings({ colorMode: "invalid" })).toEqual(
    DEFAULT_TOPO_CONTOUR
  )
})

test("matches four distinct presets and recognizes edited settings", () => {
  for (const preset of topoContourPresets) {
    const settings = applyTopoContourPreset(DEFAULT_TOPO_CONTOUR, preset)
    expect(settings.preset).toBe(preset)
    if (preset !== "custom")
      expect(matchTopoContourPreset(settings)).toBe(preset)
  }
  const glacial = applyTopoContourPreset(DEFAULT_TOPO_CONTOUR, "glacial-ridge")
  expect(glacial.speed).toBe(0.45)
  expect(matchTopoContourPreset({ ...glacial, shading: "lines" })).toBe(
    "custom"
  )
  expect(matchTopoContourPreset({ ...glacial, preset: "custom" })).toBe(
    "glacial-ridge"
  )
})

test("calibrates warm, very dark and neutral accent colors to both themes", () => {
  const lightness = ({ r, g, b }: { r: number; g: number; b: number }) =>
    rgbToHsl(r, g, b).l
  for (const color of ["#9297a5", "#000", "#fff", "#121212"]) {
    const light = buildSurfacePalette(color, false, "vivid")
    const dark = buildSurfacePalette(color, true, "harmony")
    expect(light.neutral).toBe(true)
    expect(dark.neutral).toBe(true)
    expect(lightness(dark.base)).toBeGreaterThan(lightness(light.base))
  }
  expect(
    lightness(buildSurfacePalette("#ffee20", false, "harmony").base)
  ).toBeCloseTo(0.44, 2)
  expect(
    lightness(buildSurfacePalette("#010027", true, "harmony").base)
  ).toBeGreaterThan(0.54)
  expect(buildSurfacePalette("#08f", true, "harmony")).toEqual(
    buildSurfacePalette("#0088ff", true, "harmony")
  )
})

const frame = {
  width: 330,
  height: 50,
  coverage: 65,
  rowOffsetPx: 0,
  seed: surfaceSeed("folder"),
  time: 8,
  visibility: 1,
}

test("anchors the terrain and lattice in world coordinates across rows", () => {
  const upper = createTopoHeightSampler(frame, DEFAULT_TOPO_CONTOUR)
  const lowerFrame = { ...frame, rowOffsetPx: 54 }
  const lower = createTopoHeightSampler(lowerFrame, DEFAULT_TOPO_CONTOUR)
  expect(lower(280, 3)).toBe(upper(280, 57))
  const geometry = topoGridGeometry(lowerFrame)
  expect(geometry.step).toBe(5)
  expect((geometry.y + lowerFrame.rowOffsetPx) % geometry.step).toBe(0)
  const large = topoGridGeometry({ width: 3840, height: 2160, rowOffsetPx: 0 })
  expect(large.rows * large.cols).toBeLessThanOrEqual(3600)
})

test("coverage lowers the terrain to close contour lines and zero visibility removes relief", () => {
  const local = createTopoHeightSampler(frame, DEFAULT_TOPO_CONTOUR)
  const full = createTopoHeightSampler(
    { ...frame, coverage: 100 },
    DEFAULT_TOPO_CONTOUR
  )
  expect(local(0, 10)).toBeLessThan(0.26)
  expect(full(0, 10)).toBeGreaterThan(local(0, 10))
  const hidden = createTopoHeightSampler(
    { ...frame, visibility: 0 },
    DEFAULT_TOPO_CONTOUR
  )
  expect(hidden(frame.width, 18)).toBe(0)
})

test("interpolates contour segments between lattice vertices", () => {
  const geometry = { cols: 2, rows: 2, step: 5, top: 0, y: 0 }
  const segments: number[][] = []
  forEachTopoSegment(
    new Float32Array([0, 1, 0, 1]),
    geometry,
    0.4,
    (...segment) => segments.push(segment)
  )
  expect(segments).toEqual([[2, 0, 2, 5]])
})
