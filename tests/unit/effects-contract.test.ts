import { afterEach, expect, test, vi } from "vitest"
import {
  createBurningSampler,
  createBurningTexture,
  textureSeed,
} from "@/components/effects/burning-texture"
import {
  createParticleCell,
  createParticleSampler,
} from "@/components/effects/particle-texture"
import {
  isDocumentHidden,
  subscribeVisibilityMotion,
} from "@/lib/environment/visibility-motion"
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

test.each([0, 0.5, 1])("particle samples match CSS at fill %s", (fill) => {
  for (const y of [0, 3, 10])
    for (let x = 0; x < columns; x++) {
      const css = createParticleCell(color, seed, x, y, columns, fill)
      const sample = createParticleSampler(seed, x, y, columns, fill)
      for (const args of frames) {
        const { backgroundColor, transform } = css(...args, null)
        const values = transform.match(
          /translate\(([-\d.e]+)px, ([-\d.e]+)px\) scale\(([-\d.e]+)\)/
        )
        expect(sample(...args)).toEqual({
          alpha: readAlpha(backgroundColor),
          dx: Number(values?.[1] ?? 0),
          dy: Number(values?.[2] ?? 0),
          scale: Number(values?.[3] ?? 0),
        })
      }
    }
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
