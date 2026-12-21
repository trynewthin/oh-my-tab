import { afterEach, expect, test, vi } from "vitest"
import { createBurningCanvas } from "@/components/effects/burning-canvas"
import { burningCell } from "@/components/effects/burning-texture"
import {
  TEXTURE_CELL_SIZE,
  TEXTURE_STEP,
  textureGrid,
  type TextureGrid,
} from "@/components/effects/texture-grid"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

test("renders burning cells matching the sampler across resizes and clears when hidden", () => {
  vi.stubGlobal("window", { devicePixelRatio: 2 })
  const drawn: {
    x: number
    y: number
    w: number
    h: number
    alpha: number
    fillStyle: string
  }[] = []
  const context = {
    fillStyle: "",
    globalAlpha: 1,
    setTransform: vi.fn(),
    clearRect: vi.fn(() => {
      drawn.length = 0
    }),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
      drawn.push({
        x,
        y,
        w,
        h,
        alpha: context.globalAlpha,
        fillStyle: context.fillStyle,
      })
    }),
  }
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
  } as unknown as HTMLCanvasElement

  const seed = 183477
  const color = "#abcdef"
  const effect = createBurningCanvas(canvas, seed)!
  expect(effect).not.toBeNull()

  function expectTexture(geometry: TextureGrid) {
    const expected: { x: number; y: number; alpha: number }[] = []
    for (let y = 0; y < geometry.rows; y++) {
      for (let x = 0; x < geometry.columns; x++) {
        const fill = burningCell(color, seed, x, y, geometry.columns)
        const alpha = fill.match(/ ([\d.e-]+)%/)
        if (alpha) {
          expected.push({
            x: geometry.left + x * TEXTURE_STEP,
            y: geometry.top + y * TEXTURE_STEP,
            alpha: Number(alpha[1]) / 100,
          })
        }
      }
    }
    expect(drawn).toHaveLength(expected.length)
    drawn.forEach((cell, index) => {
      expect(cell.x).toBe(expected[index].x)
      expect(cell.y).toBe(expected[index].y)
      expect(cell.w).toBe(TEXTURE_CELL_SIZE)
      expect(cell.h).toBe(TEXTURE_CELL_SIZE)
      expect(cell.fillStyle).toBe(color)
      expect(cell.alpha).toBeCloseTo(expected[index].alpha)
    })
  }

  const initial = textureGrid(170, 44)
  effect.update({
    width: 170,
    height: 44,
    color,
    coverage: 65,
    textureRow: 0,
    amplitude: 1,
  })
  effect.paint(undefined, 1)
  expect(canvas.width).toBe(340)
  expect(canvas.height).toBe(88)
  expectTexture(initial)

  const resized = textureGrid(107, 55)
  effect.update({
    width: 107,
    height: 55,
    color,
    coverage: 65,
    textureRow: 0,
    amplitude: 1,
  })
  effect.paint(undefined, 1)
  expect(canvas.width).toBe(214)
  expect(canvas.height).toBe(110)
  expectTexture(resized)

  effect.paint(undefined, 0)
  expect(drawn).toHaveLength(0)
})
