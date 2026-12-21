import { expect, test } from "@playwright/test"
import sharp from "sharp"

const SURFACE = '[data-grid-item-id="flame"] [data-effect-style]'

// Parallel GPU captures can starve animation frames and make motion checks flaky.
test.describe.configure({ mode: "serial" })

type Layer = {
  data: Buffer
  width: number
  height: number
  channels: number
}

async function decode(buffer: Buffer): Promise<Layer> {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return {
    data,
    width: info.width,
    height: info.height,
    channels: info.channels,
  }
}

// Weight edge pixels by their colour contribution instead of counting every
// antialiased edge as a solid pixel on fractionally scaled grids.
function inkCoverage(layer: Layer) {
  let coverage = 0
  for (let i = 0; i < layer.data.length; i += layer.channels) {
    coverage +=
      (255 - Math.min(layer.data[i], layer.data[i + 1], layer.data[i + 2])) /
      255
  }
  return coverage / (layer.width * layer.height)
}

for (const width of [390, 1440]) {
  for (const deviceScaleFactor of [1, 2]) {
    test.describe(`${width}px at ${deviceScaleFactor}x`, () => {
      test.use({
        viewport: { width, height: 1000 },
        deviceScaleFactor,
        reducedMotion: "reduce",
      })
      test("burning canvas renders on 2d canvas, honors reduced motion, and resizes", async ({
        page,
      }) => {
        await page.route("https://**/*", (route) => route.abort())
        await page.addInitScript(() => {
          localStorage.setItem(
            "omt.onboarding",
            JSON.stringify({ state: { seen: true }, version: 0 })
          )
          localStorage.setItem(
            "omt.theme-mode",
            JSON.stringify({ state: { uiRadius: "none" }, version: 0 })
          )
          localStorage.setItem(
            "omt.home-settings",
            JSON.stringify({
              state: {
                topComponent: "none",
                effectStyle: "burning",
                transitionsEnabled: false,
              },
              version: 0,
            })
          )
          localStorage.setItem(
            "omt.tab-grid",
            JSON.stringify({
              state: {
                items: [
                  {
                    id: "flame",
                    kind: "tab",
                    name: "Flame",
                    url: "https://example.com",
                    size: "medium",
                    color: "#3478f6",
                    dynamicEffect: true,
                  },
                ],
                layouts: {},
              },
              version: 0,
            })
          )
        })
        await page.goto("/")
        const surface = page.locator(SURFACE)
        const canvas = surface.locator("canvas[data-burning-canvas]")

        const rasterBox = () =>
          surface.evaluate((element) => {
            const layer = element.querySelector<HTMLCanvasElement>(
              "canvas[data-burning-canvas]"
            )
            const region = element.firstElementChild as HTMLElement | null
            if (!layer || !region) return null
            const scale = Math.min(2, window.devicePixelRatio || 1)
            return {
              width: layer.width,
              height: layer.height,
              expectedWidth: Math.round(region.clientWidth * scale),
              expectedHeight: Math.round(region.clientHeight * scale),
            }
          })

        await expect(canvas).toBeVisible()
        await expect(surface.locator("[data-burn-cell]")).toHaveCount(0)
        await expect
          .poll(async () => {
            const box = await rasterBox()
            return (
              !!box &&
              box.width === box.expectedWidth &&
              box.height === box.expectedHeight
            )
          })
          .toBe(true)

        const rendered = await decode(await surface.screenshot())
        expect(inkCoverage(rendered)).toBeGreaterThan(0.01)

        // Leave enough time for animation frames to expose a reduced-motion failure.
        const still = await decode(await surface.screenshot())
        await page.waitForTimeout(400)
        const later = await decode(await surface.screenshot())
        let frozenDelta = 0
        for (let i = 0; i < still.data.length; i++) {
          const delta = Math.abs(still.data[i] - later.data[i])
          if (delta > frozenDelta) frozenDelta = delta
        }
        expect(frozenDelta).toBe(0)

        await page.emulateMedia({ reducedMotion: "no-preference" })
        await page.mouse.move(10, 10)
        await expect
          .poll(async () => {
            const first = await canvas.evaluate((element) =>
              (element as HTMLCanvasElement).toDataURL()
            )
            await page.waitForTimeout(250)
            const second = await canvas.evaluate((element) =>
              (element as HTMLCanvasElement).toDataURL()
            )
            return first !== second
          })
          .toBe(true)
        await page.emulateMedia({ reducedMotion: "reduce" })
        await expect
          .poll(async () => {
            const first = await canvas.evaluate((element) =>
              (element as HTMLCanvasElement).toDataURL()
            )
            await page.waitForTimeout(100)
            const second = await canvas.evaluate((element) =>
              (element as HTMLCanvasElement).toDataURL()
            )
            return first === second
          })
          .toBe(true)

        await page.setViewportSize({
          width: width === 1440 ? 1280 : width - 16,
          height: 1000,
        })
        await expect(canvas).toBeVisible()
        await expect
          .poll(async () => {
            const box = await rasterBox()
            return (
              !!box &&
              box.width === box.expectedWidth &&
              box.height === box.expectedHeight
            )
          })
          .toBe(true)
        const afterResize = await decode(await surface.screenshot())
        expect(inkCoverage(afterResize)).toBeGreaterThan(0.01)
      })
    })
  }
}
