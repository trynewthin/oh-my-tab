import { expect, test, type Locator } from "@playwright/test"

async function changes(surface: Locator) {
  return surface.evaluate(
    (element) =>
      new Promise<number>((resolve) => {
        const canvas = element.querySelector("canvas")
        if (canvas) {
          const before = canvas.toDataURL()
          setTimeout(() => resolve(canvas.toDataURL() === before ? 0 : 1), 200)
          return
        }
        let count = 0
        const observer = new MutationObserver((records) => {
          count += records.length
        })
        observer.observe(element, {
          subtree: true,
          attributes: true,
          attributeFilter: ["style"],
        })
        setTimeout(() => {
          observer.disconnect()
          resolve(count)
        }, 200)
      })
  )
}

for (const effectStyle of [
  "burning",
  "burning-v2",
  "topo-contour",
  "sun-caustics",
] as const) {
  test(`${effectStyle} pauses clipped cards and resumes after scrolling and reduced motion`, async ({
    page,
  }) => {
    await page.addInitScript((effectStyle) => {
      localStorage.setItem(
        "omt.onboarding",
        JSON.stringify({ state: { seen: true }, version: 0 })
      )
      localStorage.setItem(
        "omt.home-settings",
        JSON.stringify({
          state: {
            topComponent: "none",
            tabTexture: effectStyle,
            transitionsEnabled: false,
          },
          version: 0,
        })
      )
      localStorage.setItem(
        "omt.tab-grid",
        JSON.stringify({
          state: {
            items: Array.from({ length: 60 }, (_, i) => ({
              id: `perf-${i}`,
              kind: "tab",
              name: `Performance ${i}`,
              url: "https://example.com",
              size: "medium",
              color: "#3478f6",
              dynamicEffect: true,
            })),
            layouts: {},
          },
          version: 0,
        })
      )
    }, effectStyle)
    await page.goto("/")
    const first = page.locator(
      '[data-grid-item-id="perf-0"] [data-effect-style]'
    )
    const last = page.locator(
      '[data-grid-item-id="perf-59"] [data-effect-style]'
    )
    const texture =
      effectStyle === "burning"
        ? "[data-burn-cell]"
        : `[data-${effectStyle}-canvas]`
    await expect(first.locator(texture).first()).toBeAttached()
    await expect(last.locator(texture).first()).toBeAttached()
    await expect.poll(() => changes(first)).toBeGreaterThan(0)
    await expect.poll(() => changes(last)).toBe(0)
    await page.waitForTimeout(1700)
    const frames = await first.locator("canvas").evaluate(
      (node) =>
        new Promise<number>((resolve) => {
          const context = (node as HTMLCanvasElement).getContext("2d")!
          const original = context.clearRect
          let count = 0
          context.clearRect = function (...args) {
            count++
            original.apply(this, args)
          }
          setTimeout(() => {
            context.clearRect = original
            resolve(count)
          }, 1000)
        })
    )
    expect(frames).toBeGreaterThan(0)
    expect(frames).toBeLessThanOrEqual(9)
    await last.scrollIntoViewIfNeeded()
    await expect.poll(() => changes(last)).toBeGreaterThan(0)
    await expect.poll(() => changes(first)).toBe(0)
    await first.scrollIntoViewIfNeeded()
    await expect.poll(() => changes(first)).toBeGreaterThan(0)
    await expect.poll(() => changes(last)).toBe(0)
    await page.getByRole("button", { name: "打开设置", exact: true }).click()
    const backdrop = page.locator(".app-window-backdrop")
    await expect
      .poll(() =>
        backdrop.evaluate((element) => {
          const style = getComputedStyle(element, "::before")
          return { maskImage: style.maskImage, blur: style.backdropFilter }
        })
      )
      .toEqual({ maskImage: "none", blur: "blur(24px)" })
    await expect.poll(() => changes(first)).toBe(0)
    await page.getByRole("button", { name: "关闭", exact: true }).click()
    await expect.poll(() => changes(first)).toBeGreaterThan(0)
    await page.emulateMedia({ reducedMotion: "reduce" })
    await expect.poll(() => changes(first)).toBe(0)
    await page.emulateMedia({ reducedMotion: "no-preference" })
    await expect.poll(() => changes(first)).toBeGreaterThan(0)
  })
}

for (const tabTexture of ["sun-caustics", "burning-v2", "topo-contour"]) {
  test(`${tabTexture} pauses inert folder rows inside the intersection margin`, async ({
    page,
  }) => {
    await page.addInitScript((tabTexture) => {
      const save = (key: string, state: object) =>
        localStorage.setItem(
          "omt." + key,
          JSON.stringify({ state, version: 0 })
        )
      save("onboarding", { seen: true })
      save("home-settings", { tabTexture, transitionsEnabled: false })
      save("tab-grid", {
        items: [
          {
            id: "folder",
            kind: "folder",
            name: "资料",
            size: "large",
            color: "#9297a5",
            dynamicEffect: true,
            tabs: Array.from({ length: 5 }, (_, i) => ({
              id: String(i),
              name: "Tab " + i,
              url: "https://example.com/" + i,
            })),
          },
        ],
        layouts: {},
      })
    }, tabTexture)
    await page.goto("/")
    const region = page.getByRole("region", { name: "资料内的标签" })
    const rows = region.locator("[data-stack-row]")
    const first = rows.first()
    const last = rows.last()
    await expect(last.locator(`[data-${tabTexture}-canvas]`)).toBeAttached()
    await expect(last).toHaveJSProperty("inert", true)
    await expect.poll(() => changes(first)).toBe(1)
    await expect.poll(() => changes(last)).toBe(0)
    await region.press("End")
    await expect(first).toHaveJSProperty("inert", true)
    await expect.poll(() => changes(last)).toBe(1)
    await expect.poll(() => changes(first)).toBe(0)
    await region.press("Home")
    await expect.poll(() => changes(first)).toBe(1)
    await expect.poll(() => changes(last)).toBe(0)
  })
}
