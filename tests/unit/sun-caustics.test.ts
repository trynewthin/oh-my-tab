import { expect, test } from "vitest"
import {
  DEFAULT_SUN_CAUSTICS,
  applySunCausticsPreset,
  matchSunCausticsPreset,
  sanitizeSunCausticsSettings,
  sunCausticsPresets,
  sunCausticsSettingsSchema,
} from "@/lib/material/sun-caustics"
import {
  causticBufferGeometry,
  createCausticBuffers,
  createCausticSampler,
} from "@/lib/material/sun-caustics-engine"
import {
  buildSurfacePalette,
  coverageMask,
  rgbToHsl,
  surfaceSeed,
} from "@/lib/material/surface-math"

test("validates settings, clamps ranges and sanitizes invalid input", () => {
  expect(sunCausticsSettingsSchema.parse({})).toEqual(DEFAULT_SUN_CAUSTICS)
  expect(
    sunCausticsSettingsSchema.parse({ speed: 3, dispersion: -2 })
  ).toMatchObject({ speed: 2, dispersion: 0 })
  expect(sunCausticsSettingsSchema.safeParse({ scale: "large" }).success).toBe(
    false
  )
  expect(sanitizeSunCausticsSettings(null)).toEqual(DEFAULT_SUN_CAUSTICS)
})

test("matches presets after a parameter is restored and preserves fractional preset speeds", () => {
  for (const preset of sunCausticsPresets) {
    const settings = applySunCausticsPreset(DEFAULT_SUN_CAUSTICS, preset)
    expect(settings.preset).toBe(preset)
    if (preset !== "custom")
      expect(matchSunCausticsPreset(settings)).toBe(preset)
  }
  const prism = applySunCausticsPreset(DEFAULT_SUN_CAUSTICS, "crystal-prism")
  expect(prism.speed).toBe(0.75)
  expect(matchSunCausticsPreset({ ...prism, dispersion: 0.6 })).toBe("custom")
  expect(matchSunCausticsPreset({ ...prism, preset: "custom" })).toBe(
    "crystal-prism"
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
const light = buildSurfacePalette("#097ad5", false, "harmony")

function sample(
  x: number,
  y: number,
  surface = frame,
  palette = light,
  params = DEFAULT_SUN_CAUSTICS as import("@/lib/material/sun-caustics").SunCausticsSettings
) {
  const pixel = new Uint8ClampedArray(4)
  createCausticSampler(surface, palette, params, 10)(x, y, pixel, 0)
  return Array.from(pixel)
}

test("uses continuous world coordinates and limits large buffers", () => {
  const lower = { ...frame, rowOffsetPx: 54 }
  expect(sample(280, 2, lower)).toEqual(sample(280, 56))
  const a = causticBufferGeometry(frame)
  const b = causticBufferGeometry(lower)
  expect(a.step).toBeCloseTo(1 / 0.65)
  expect((lower.rowOffsetPx + b.y - a.y) / a.step).toBeCloseTo(35)
  const large = causticBufferGeometry({
    width: 3840,
    height: 2160,
    rowOffsetPx: 0,
  })
  expect(large.cols * large.rows).toBeLessThanOrEqual(26000)
})

test("fades naturally with coverage and clears alpha when hidden", () => {
  expect(coverageMask(145, 330, 65)).toBeGreaterThan(0)
  expect(coverageMask(145, 330, 65)).toBeLessThan(1)
  expect(sample(0, 18)[3]).toBe(0)
  expect(sample(320, 18)[3]).toBeGreaterThan(0)
  expect(sample(320, 18, { ...frame, visibility: 0 })[3]).toBe(0)
  expect(sample(320, 18, { ...frame, coverage: 0 })[3]).toBe(0)
  expect(sample(320, 18, { ...frame, visibility: 0.5 })[3]).toBeLessThan(
    sample(320, 18)[3]
  )
  expect(
    sample(320, 18, frame, light, { ...DEFAULT_SUN_CAUSTICS, dispersion: 0 })
  ).not.toEqual(sample(320, 18))
})

test("renders distinct light refractions and charcoal highlights across the palette", () => {
  for (const hex of ["#9297a5", "#ffed00", "#02002a", "#7ac"]) {
    const day = buildSurfacePalette(hex, false, "vivid")
    const night = buildSurfacePalette(hex, true, "vivid")
    expect(day.neutral).toBe(hex === "#9297a5")
    expect(rgbToHsl(day.base.r, day.base.g, day.base.b).l).toBeLessThan(0.55)
    expect(
      rgbToHsl(night.base.r, night.base.g, night.base.b).l
    ).toBeGreaterThan(0.53)
    expect(sample(320, 18, frame, day)).not.toEqual(
      sample(320, 18, frame, night)
    )
  }
})

test("reuses separate Worley arrays without carrying over old feature points", () => {
  const buffers = createCausticBuffers()
  createCausticSampler(frame, light, DEFAULT_SUN_CAUSTICS, 100, buffers)
  const primary = buffers.primary.points
  const secondary = buffers.secondary.points
  expect(primary).toBeInstanceOf(Float32Array)
  expect(secondary).toBeInstanceOf(Float32Array)
  expect(primary).not.toBe(secondary)
  const next = { ...frame, rowOffsetPx: 54, time: 14.7 }
  const reused = createCausticSampler(
    next,
    light,
    DEFAULT_SUN_CAUSTICS,
    10,
    buffers
  )
  expect(buffers.primary.points).toBe(primary)
  expect(buffers.secondary.points).toBe(secondary)
  const pixel = new Uint8ClampedArray(4)
  for (const x of [184, 235, 285, 329]) {
    reused(x, 13, pixel, 0)
    expect(Array.from(pixel)).toEqual(sample(x, 13, next))
  }
})
