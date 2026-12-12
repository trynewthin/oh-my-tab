import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import {
  setHomeBurningFramesPaused,
  subscribeBurningFrame,
} from "@/components/effects/burning-clock"
import {
  setStackRowHidden,
  subscribeVisibleEffectFrame,
} from "@/components/effects/stack-visibility"

let frameId = 0
let frames: Map<number, FrameRequestCallback>
let media: EventTarget & { matches: boolean }
let page: EventTarget & { visibilityState: DocumentVisibilityState }
let cleanup: (() => void)[]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] })
  frameId = 0
  frames = new Map()
  cleanup = []
  media = Object.assign(new EventTarget(), { matches: false })
  page = Object.assign(new EventTarget(), {
    visibilityState: "visible" as const,
  })
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), { matchMedia: () => media })
  )
  vi.stubGlobal("document", page)
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback: FrameRequestCallback) => {
      const id = ++frameId
      frames.set(id, callback)
      return id
    })
  )
  vi.stubGlobal(
    "cancelAnimationFrame",
    vi.fn((id: number) => frames.delete(id))
  )
})

afterEach(() => {
  cleanup.forEach((stop) => stop())
  setHomeBurningFramesPaused(false)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function nextFrame() {
  vi.advanceTimersByTime(1000 / 60)
  const pending = [...frames]
  for (const [id, callback] of pending) {
    if (frames.delete(id)) callback(performance.now())
  }
}

describe("shared effect clock", () => {
  test("holds home paints while settings previews stay animated and resumes after close", () => {
    const homeElement = { closest: () => ({}) } as unknown as HTMLElement
    const home = vi.fn()
    const preview = vi.fn()
    cleanup.push(
      subscribeBurningFrame(home, undefined, { element: homeElement })
    )
    const stopPreview = subscribeBurningFrame(preview, undefined, {
      smooth: true,
    })
    cleanup.push(stopPreview)

    setHomeBurningFramesPaused(true)
    for (let index = 0; index < 10; index++) nextFrame()
    expect(home).toHaveBeenCalledTimes(1)
    expect(preview).toHaveBeenCalledTimes(11)

    stopPreview()
    expect(frames.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
    setHomeBurningFramesPaused(false)
    vi.advanceTimersByTime(100)
    expect(home.mock.calls.length).toBeGreaterThan(1)
  })

  test("keeps smooth motion running during inactivity while throttling other effects", () => {
    const regular = vi.fn()
    const smooth = vi.fn()
    cleanup.push(subscribeBurningFrame(regular))
    const stopSmooth = subscribeBurningFrame(smooth, undefined, {
      smooth: true,
    })
    cleanup.push(stopSmooth)
    for (let index = 0; index < 240; index++) nextFrame()
    expect(smooth).toHaveBeenCalledTimes(241)
    expect(regular.mock.calls.length).toBeLessThan(80)
    expect(regular.mock.calls.length).toBeGreaterThan(40)

    stopSmooth()
    expect(frames.size).toBe(0)
    const previous = regular.mock.calls.length
    vi.advanceTimersByTime(500)
    expect(regular.mock.calls.length - previous).toBe(4)
    expect(smooth).toHaveBeenCalledTimes(241)
  })

  test("pauses hidden and reduced-motion frames and resumes the shared loop", () => {
    const paint = vi.fn()
    cleanup.push(subscribeBurningFrame(paint, undefined, { smooth: true }))
    nextFrame()
    page.visibilityState = "hidden"
    page.dispatchEvent(new Event("visibilitychange"))
    expect(frames.size).toBe(0)
    const count = paint.mock.calls.length
    vi.advanceTimersByTime(1000)
    expect(paint).toHaveBeenCalledTimes(count)

    page.visibilityState = "visible"
    page.dispatchEvent(new Event("visibilitychange"))
    expect(frames.size).toBe(1)
    media.matches = true
    media.dispatchEvent(new Event("change"))
    expect(paint.mock.lastCall).toEqual([undefined])
    expect(frames.size).toBe(0)
    media.matches = false
    media.dispatchEvent(new Event("change"))
    expect(typeof paint.mock.lastCall![0]).toBe("number")
    expect(frames.size).toBe(1)
  })

  test("does not schedule another frame when the last subscriber finishes inside paint", () => {
    let finish = false
    const paint = vi.fn(() => {
      if (finish) stop()
    })
    const stop = subscribeBurningFrame(paint, undefined, { smooth: true })
    cleanup.push(stop)
    finish = true
    nextFrame()
    expect(paint).toHaveBeenCalledTimes(2)
    expect(frames.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })
})

test("keeps absolute deadlines and one shared sample through slow paints", () => {
  const first = vi.fn(() => vi.advanceTimersByTime(8))
  const second = vi.fn()
  cleanup.push(subscribeBurningFrame(first), subscribeBurningFrame(second))
  vi.advanceTimersByTime(770)
  expect(first.mock.calls).toEqual(second.mock.calls)
  expect(first.mock.calls.length).toBeGreaterThan(28)
  expect(first.mock.calls.length).toBeLessThanOrEqual(32)
})

test("avoids catch-up bursts after a long task", () => {
  let stalled = false
  const paint = vi.fn(() => {
    if (stalled) vi.advanceTimersByTime(300)
  })
  cleanup.push(subscribeBurningFrame(paint))
  stalled = true
  vi.advanceTimersByTime(34)
  stalled = false
  vi.advanceTimersByTime(20)
  expect(paint).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(15)
  expect(paint).toHaveBeenCalledTimes(3)
})

test("inert stack rows leave the clock and rejoin on the current folder phase", () => {
  const row = Object.assign(new EventTarget(), { inert: true }) as HTMLElement
  const element = { closest: () => row } as unknown as Element
  const paint = vi.fn()
  const adjacent = vi.fn()
  cleanup.push(subscribeVisibleEffectFrame(element, paint, { scope: "home" }))
  expect(vi.getTimerCount()).toBe(0)
  expect(paint).not.toHaveBeenCalled()
  const stop = subscribeBurningFrame(adjacent)
  cleanup.push(stop)
  vi.advanceTimersByTime(80)
  setStackRowHidden(row, false)
  expect(paint.mock.lastCall).toEqual(adjacent.mock.lastCall)
  vi.advanceTimersByTime(100)
  expect(paint).toHaveBeenCalledTimes(4)
  setStackRowHidden(row, true)
  stop()
  expect(vi.getTimerCount()).toBe(0)
  vi.advanceTimersByTime(200)
  expect(paint).toHaveBeenCalledTimes(4)
})
