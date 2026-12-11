import { afterEach, expect, test, vi } from "vitest"
import { createTopoContourCanvas } from "@/components/effects/topo-contour-canvas"
import { createSunCausticsCanvas } from "@/components/effects/sun-caustics-canvas"
import { DEFAULT_TOPO_CONTOUR } from "@/lib/material/topo-contour"
import { DEFAULT_SUN_CAUSTICS } from "@/lib/material/sun-caustics"
import {
  createBurningSampler,
  createBurningTexture,
  textureSeed,
} from "@/components/effects/burning-texture"
import {
  isDocumentHidden,
  subscribeVisibilityMotion,
} from "@/lib/visibility-motion"
import {
  setHomeBurningFramesPaused,
  subscribeBurningFrame,
} from "@/components/effects/burning-clock"

const color = "#4ade80"
const seed = textureSeed("effect-contract")
const columns = 12
const frames: ReadonlyArray<readonly [number | undefined, number, number]> = [
  [undefined, 1, 1],
  [0.126, 1, 1],
  [2.5, 0.505, 0.8],
  [4.125, 0.05, 0],
  [8, 0, 1],
]

function readAlpha(fill: string) {
  const match = fill.match(/ ([\d.e-]+)%/)
  return match ? Math.min(1, Number(match[1]) / 100) : 0
}

test.each([0, 0.5, 1])("burning samples match CSS at fill %s", (fill) => {
  const css = createBurningTexture(color, seed, columns, fill)
  const sample = createBurningSampler(seed, columns, fill)
  for (const args of frames)
    for (const y of [0, 3, 10])
      for (let x = 0; x < columns; x++)
        expect(sample(x, y, ...args)).toEqual({
          alpha: readAlpha(css(x, y, ...args)),
          dx: 0,
          dy: 0,
          scale: 1,
        })
})

function stubEnvironment() {
  const motion = Object.assign(new EventTarget(), { matches: false })
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible",
  })
  vi.stubGlobal("document", page)
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), { matchMedia: () => motion })
  )
  return { motion, page }
}

afterEach(() => {
  setHomeBurningFramesPaused(false)
  vi.unstubAllGlobals()
})

test("subscribes to visibility and motion changes and releases both listeners", () => {
  const { motion, page } = stubEnvironment()
  const listener = vi.fn(() => [isDocumentHidden(), motion.matches])
  const unsubscribe = subscribeVisibilityMotion(listener)

  expect(listener).not.toHaveBeenCalled()
  page.visibilityState = "hidden"
  page.dispatchEvent(new Event("visibilitychange"))
  motion.matches = true
  motion.dispatchEvent(new Event("change"))
  expect(listener.mock.results.map(({ value }) => value)).toEqual([
    [true, false],
    [true, true],
  ])

  unsubscribe()
  page.dispatchEvent(new Event("visibilitychange"))
  motion.dispatchEvent(new Event("change"))
  expect(listener).toHaveBeenCalledTimes(2)
})

test("home pause follows the explicit scope before the element fallback", () => {
  stubEnvironment()
  setHomeBurningFramesPaused(true)
  const ancestor = { closest: vi.fn(() => ({})) } as unknown as Element
  const home = vi.fn()
  const preview = vi.fn()
  const legacy = vi.fn()
  const stops = [
    subscribeBurningFrame(home, undefined, { scope: "home" }),
    subscribeBurningFrame(preview, undefined, {
      scope: "preview",
      element: ancestor,
    }),
    subscribeBurningFrame(legacy, undefined, { element: ancestor }),
  ]
  try {
    expect(home).toHaveBeenCalledExactlyOnceWith(undefined)
    expect(preview).toHaveBeenCalledExactlyOnceWith(expect.any(Number))
    expect(legacy).toHaveBeenCalledExactlyOnceWith(undefined)
    expect(ancestor.closest).toHaveBeenCalledOnce()
  } finally {
    stops.forEach((stop) => stop())
  }
})

test.each([
  {
    id: "topo-contour",
    create: (canvas: HTMLCanvasElement) => {
      const renderer = createTopoContourCanvas(canvas, 17)!
      return {
        paint: renderer.paint,
        update: (
          frame: Omit<Parameters<typeof renderer.update>[0], "params">
        ) => renderer.update({ ...frame, params: DEFAULT_TOPO_CONTOUR }),
      }
    },
  },
  {
    id: "sun-caustics",
    create: (canvas: HTMLCanvasElement) => {
      const renderer = createSunCausticsCanvas(canvas, 17)!
      return {
        paint: renderer.paint,
        update: (
          frame: Omit<Parameters<typeof renderer.update>[0], "params">
        ) => renderer.update({ ...frame, params: DEFAULT_SUN_CAUSTICS }),
      }
    },
  },
])("$id clears its painted canvas at zero visibility", ({ create }) => {
  const context = {
    createImageData: (width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    }),
    clearRect: vi.fn(),
    setTransform: vi.fn(),
    putImageData: vi.fn(),
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
  }
  const createCanvas = () =>
    ({
      width: 0,
      height: 0,
      getContext: () => context,
    }) as unknown as HTMLCanvasElement
  vi.stubGlobal("window", { devicePixelRatio: 2 })
  vi.stubGlobal("document", { createElement: createCanvas })
  const canvas = createCanvas()
  const renderer = create(canvas)
  renderer.update({
    width: 140,
    height: 48,
    rowOffsetPx: 0,
    color: "#0088ff",
    coverage: 100,
    dark: false,
  })
  renderer.paint(undefined, 1)
  expect(context.drawImage).toHaveBeenCalledOnce()
  renderer.paint(undefined, 0)
  expect(context.clearRect).toHaveBeenLastCalledWith(0, 0, 280, 96)
  expect(context.clearRect).toHaveBeenCalledTimes(2)
  expect(context.drawImage).toHaveBeenCalledOnce()
})
