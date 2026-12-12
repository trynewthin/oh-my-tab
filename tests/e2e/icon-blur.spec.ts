import { expect, test } from "@playwright/test"
import sharp from "sharp"

test("icon blur fades radially across the whole box, including transparent artwork", async ({
  page,
}, testInfo) => {
  const icon =
    "data:image/webp;base64," +
    (
      await sharp(
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><path fill="#202936" fill-rule="evenodd" d="M60 0a60 60 0 1 0 0 120A60 60 0 1 0 60 0M34 23v18c-12 24 1 38 16 39l-1 39h22l-1-39c15-1 28-15 16-39V23L72 29H48Z"/></svg>'
        )
      )
        .webp({ lossless: true })
        .toBuffer()
    ).toString("base64")
  await page.addInitScript((icon) => {
    const items = [
      "small",
      "medium",
      "square-medium",
      "square-large",
      "square-small",
    ].map((size, index) => ({
      id: "test" + index,
      kind: "tab",
      name: "Test",
      url: "https://example.com/" + index,
      color: "#5247be",
      icon,
      size,
    }))
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.theme-mode": { theme: "dark" },
      "omt.home-settings": {
        tabEffectCoverage: 100,
        squareTabEffectCoverage: 100,
        transitionsEnabled: false,
        tabAppearance: { iconScale: 125 },
        squareTabAppearance: { iconScale: 125 },
      },
      "omt.tab-grid": { items, layouts: {} },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  }, icon)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const tile = page.locator('[data-grid-item-id="test1"]')
  const mask = tile.locator("[data-icon-blur]")
  await expect(mask).toBeAttached()
  await expect(mask).toHaveCSS("mask-image", /radial-gradient/)
  const grid = page.locator("[data-tab-grid-track]")
  await expect(grid.locator("[data-icon-blur]")).toHaveCount(5)
  await grid.screenshot({ path: testInfo.outputPath("texture.png") })
  // Stripes make the blur measurable independently of the material's palette.
  // The icon's transparent center must be blurred just as much as its rim.
  await page.addStyleTag({
    content:
      '[data-tab-background-layer="background"]{background:repeating-linear-gradient(to right,#7671d0 0 4px, #21184e 4px 8px)} [data-tab-background-transform]{visibility:hidden}',
  })
  const tileBox = (await tile.boundingBox())!
  const iconBox = (await tile.locator("[data-tab-icon]").boundingBox())!
  const cx = iconBox.x - tileBox.x + iconBox.width / 2
  const cy = iconBox.y - tileBox.y + iconBox.height / 2
  expect(iconBox.width).toBeCloseTo(60)
  const capture = async (file: string) =>
    sharp(
      await tile.screenshot({
        path: testInfo.outputPath(file),
        scale: "css",
      })
    )
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
  const blurred = await capture("stripes.png")
  await page.addStyleTag({ content: "[data-icon-blur]{display:none}" })
  const clear = await capture("clear.png")
  const meanChange = (from: number, to: number) => {
    const { width, height, channels } = clear.info
    let delta = 0
    let count = 0
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
        if (d < from || d >= to) continue
        const i = (y * width + x) * channels
        delta += Math.abs(blurred.data[i] - clear.data[i])
        count++
      }
    return delta / count
  }
  const central = meanChange(0, 6)
  const near = meanChange(31, 33)
  const middle = meanChange(35, 37)
  const outer = meanChange(39, 41)
  expect(central).toBeGreaterThan(20)
  expect(near).toBeGreaterThan(middle + 3)
  expect(middle).toBeGreaterThan(outer + 2)
  expect(outer).toBeLessThan(6)
  expect(meanChange(43, 49)).toBeLessThan(1)
})
