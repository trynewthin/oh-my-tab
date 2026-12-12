import { afterEach, expect, test, vi } from "vitest"
import { subscribeThemeChange } from "@/components/effects/theme-observer"

afterEach(() => vi.unstubAllGlobals())

test("shares root theme observation until the last independent subscription ends", () => {
  const observe = vi.fn()
  const disconnect = vi.fn()
  let notify: () => void
  vi.stubGlobal("document", { documentElement: {} })
  vi.stubGlobal(
    "MutationObserver",
    class {
      observe = observe
      disconnect = disconnect
      constructor(callback: () => void) {
        notify = callback
      }
    }
  )
  const refresh = vi.fn()
  const a = subscribeThemeChange(refresh)
  const b = subscribeThemeChange(refresh)
  expect(observe).toHaveBeenCalledExactlyOnceWith(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  })
  notify!()
  expect(refresh).toHaveBeenCalledTimes(2)
  a()
  a()
  notify!()
  expect(refresh).toHaveBeenCalledTimes(3)
  expect(disconnect).not.toHaveBeenCalled()
  b()
  expect(disconnect).toHaveBeenCalledOnce()
  subscribeThemeChange(refresh)()
  expect(observe).toHaveBeenCalledTimes(2)
  expect(disconnect).toHaveBeenCalledTimes(2)
})
