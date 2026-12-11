import { describe, expect, test } from "vitest"
import {
  applyBurningV2Preset,
  burningV2ColorModes,
  burningV2PresetConfigs,
  burningV2Presets,
  burningV2SettingsSchema,
  DEFAULT_BURNING_V2,
  sanitizeBurningV2Settings,
} from "@/lib/material/burning-v2"
import {
  buildBurningV2Ramp,
  createBurningV2ColorScale,
  forEachBurningV2Cell,
  parseBurningV2Color,
  type BurningV2Cell,
} from "@/lib/material/burning-v2-engine"

describe("Pixel burn V2 settings", () => {
  test("defaults missing settings and falls back for invalid values", () => {
    expect(burningV2SettingsSchema.parse({})).toEqual(DEFAULT_BURNING_V2)
    expect(sanitizeBurningV2Settings(undefined)).toEqual(DEFAULT_BURNING_V2)
    expect(sanitizeBurningV2Settings({ colorMode: "neon" })).toEqual(
      DEFAULT_BURNING_V2
    )
    expect(burningV2SettingsSchema.safeParse({ speed: Infinity }).success).toBe(
      false
    )
    expect(burningV2SettingsSchema.safeParse({ cellSize: "5" }).success).toBe(
      false
    )
  })

  test("clamps and quantizes each editable numeric parameter", () => {
    expect(
      sanitizeBurningV2Settings({
        cellSize: 9,
        intensity: -10,
        speed: 1.26,
        embers: 34.6,
        thermal: 123,
      })
    ).toEqual({
      ...DEFAULT_BURNING_V2,
      cellSize: 8,
      intensity: 0,
      speed: 1.3,
      embers: 35,
      thermal: 100,
    })
    expect(sanitizeBurningV2Settings({ speed: 0 }).speed).toBe(0.2)
    expect(sanitizeBurningV2Settings({ speed: 3 }).speed).toBe(2)
  })

  test("applies each preset without changing the burn direction", () => {
    const customized = {
      ...DEFAULT_BURNING_V2,
      direction: "bottom-up",
      preset: "custom",
      intensity: 0,
    } as const
    for (const preset of burningV2Presets) {
      expect(applyBurningV2Preset(customized, preset)).toEqual({
        ...burningV2PresetConfigs[preset],
        direction: "bottom-up",
        preset,
      })
    }
    expect(applyBurningV2Preset(customized, "custom")).toEqual(customized)
  })
})

describe("Pixel burn V2 color", () => {
  test("reads hex and rgb syntax and gives malformed colors the default ramp", () => {
    expect(parseBurningV2Color("#AbC")).toEqual([170, 187, 204])
    expect(parseBurningV2Color("#3b82f6")).toEqual([59, 130, 246])
    expect(parseBurningV2Color("rgb(255, 60, 0)")).toEqual([255, 60, 0])
    expect(parseBurningV2Color("rgba(255 60 0 / 40%)")).toEqual([255, 60, 0])
    expect(parseBurningV2Color("rgba(100%, 0%, 100%, 0.5)")).toEqual([
      255, 0, 255,
    ])
    expect(buildBurningV2Ramp("invalid", "thermal", true)).toEqual(
      buildBurningV2Ramp("#3478f6", "thermal", true)
    )
  })

  test.each(["#9297a5", "#000000", "#ffffff", "#555555"])(
    "preserves near-neutral saturation and grades lightness for %s",
    (color) => {
      for (const mode of ["thermal", "arcane", "mono"] as const) {
        const dark = buildBurningV2Ramp(color, mode, true)
        const light = buildBurningV2Ramp(color, mode, false)
        expect([...dark, ...light].every(({ s }) => s <= 0.1)).toBe(true)
        expect(dark[5].l - dark[0].l).toBeGreaterThan(0.5)
        expect(light[0].l - light[5].l).toBeGreaterThan(0.5)
      }
    }
  )

  test.each(["#fef08a", "#0f172a", "#32bb70", "#c45fd6"])(
    "keeps %s visible on both surfaces and distinguishes all four modes",
    (color) => {
      const lightRamps = burningV2ColorModes.map((mode) =>
        buildBurningV2Ramp(color, mode, false)
      )
      expect(new Set(lightRamps.map((ramp) => JSON.stringify(ramp))).size).toBe(
        4
      )
      for (const mode of burningV2ColorModes) {
        const light = buildBurningV2Ramp(color, mode, false)
        const dark = buildBurningV2Ramp(color, mode, true)
        expect(dark).toHaveLength(6)
        if (mode === "warm") {
          expect(light[5].l).toBeGreaterThan(0.55)
          expect(light[5].l).toBeLessThan(0.7)
        } else {
          expect(light[5].l).toBeLessThan(0.5)
        }
        expect(dark[5].l).toBeGreaterThan(0.65)
        expect(dark[5].l).toBeLessThan(0.86)
      }

      const thermal = lightRamps[0]
      const arcane = lightRamps[1]
      const span = (ramp: typeof arcane) => {
        const distance = Math.abs(ramp[5].h - ramp[0].h)
        return Math.min(distance, 360 - distance)
      }
      expect(span(arcane)).toBeGreaterThan(span(thermal) * 3)
    }
  )

  test("crisp uses six discrete steps and soft interpolates between them", () => {
    const ramp = buildBurningV2Ramp("#3478f6", "thermal", true)
    const crisp = createBurningV2ColorScale(ramp, "crisp")
    const soft = createBurningV2ColorScale(ramp, "soft")
    expect(new Set([0, 0.16, 0.34, 0.54, 0.74, 0.89].map(crisp)).size).toBe(6)
    expect(crisp(0.16)).toBe(crisp(0.33))
    expect(crisp(0.1599)).not.toBe(crisp(0.16))
    expect(soft(0.16)).not.toBe(soft(0.33))
  })
})

const defaultFrame = {
  width: 188,
  height: 124,
  seed: 26791,
  coverage: 85,
  params: DEFAULT_BURNING_V2,
}

function frame(
  options: Partial<Parameters<typeof forEachBurningV2Cell>[0]> = {}
) {
  const cells: BurningV2Cell[] = []
  forEachBurningV2Cell({ ...defaultFrame, ...options }, (cell) =>
    cells.push(cell)
  )
  return cells
}

describe("Pixel burn V2 frames", () => {
  test("has a deterministic still frame, animated variation and cooling embers", () => {
    const still = frame()
    expect(still).toEqual(frame({ time: undefined }))
    expect(still.length).toBeGreaterThan(0)
    const first = frame({ time: 4 })
    expect(first).toEqual(frame({ time: 4 }))
    expect(first).not.toEqual(frame({ time: 5 }))
    const embers = Array.from({ length: 12 }, (_, index) =>
      frame({
        time: index / 2,
        params: { ...DEFAULT_BURNING_V2, embers: 100 },
      }).filter((cell) => cell.ember)
    ).flat()
    expect(embers.some((ember) => ember.size === 4 && ember.heat < 0.4)).toBe(
      true
    )
    expect(embers.some((ember) => ember.size === 5 && ember.heat > 0.6)).toBe(
      true
    )
    expect(
      frame({ params: { ...DEFAULT_BURNING_V2, embers: 0 } }).some(
        (cell) => cell.ember
      )
    ).toBe(false)
  })

  test("withdraws towards the heat source and clears fully at zero visibility", () => {
    const full = frame()
    const partial = frame({ visibility: 0.35 })
    expect(frame({ visibility: 0 })).toEqual([])
    expect(partial.length).toBeLessThan(full.length)
    expect(partial.length).toBeGreaterThan(0)
    expect(Math.min(...partial.map((cell) => cell.x))).toBeGreaterThan(
      Math.min(...full.map((cell) => cell.x))
    )
    expect(Math.max(...partial.map((cell) => cell.alpha))).toBeLessThan(
      Math.max(...full.map((cell) => cell.alpha))
    )
  })

  test.each([undefined, 4])(
    "right-in slices share the lattice and flame with the full frame at time %s",
    (time) => {
      const start = 53.5
      const height = 45
      // Use a fractional pitch to split inside a cell and exercise physical offsets.
      const cropped = frame({ time, height, rowOffsetPx: start })
        .map((cell) => ({ ...cell, y: cell.y + start }))
        .filter(
          ({ y }) =>
            y + DEFAULT_BURNING_V2.cellSize > start && y < start + height
        )
      expect(cropped).toEqual(
        frame({ time }).filter(
          ({ y }) =>
            y + DEFAULT_BURNING_V2.cellSize > start && y < start + height
        )
      )
    }
  )

  test("switches the heat source from the right edge to the bottom edge", () => {
    const coverage = 50
    const right = frame({ coverage })
    const bottom = frame({
      coverage,
      params: { ...DEFAULT_BURNING_V2, direction: "bottom-up" },
    })
    expect(right.every((cell) => cell.x >= 88)).toBe(true)
    expect(bottom.every((cell) => cell.y >= 57)).toBe(true)
    expect(bottom.some((cell) => cell.x < 20 && cell.y >= 108)).toBe(true)
    expect(right.some((cell) => cell.y < 20 && cell.x >= 168)).toBe(true)
  })
})
