import { expect, test } from "@playwright/test"
import { openCardStyle } from "../helpers/settings"

const scenes = [
  ["通用", "general", 5],
  ["1×1 标签", "square-small", 7],
  ["2×2 标签", "square-medium", 5],
  ["4×1 标签", "small", 8],
  ["4×2 标签", "medium", 3],
  ["4×4 标签", "square-large", 3],
  ["文件夹", "folders", 7],
] as const

test("each card preview has its own motion and a static reduced-motion composition", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
    localStorage.setItem(
      "omt.tab-grid",
      JSON.stringify({ state: { items: [], layouts: {} }, version: 0 })
    )
  })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const stage = dialog.locator("[data-appearance-preview]")
  const getMotion = () =>
    stage.evaluate((el) =>
      el
        .getAnimations({ subtree: true })
        .filter(
          (a): a is CSSAnimation =>
            a instanceof CSSAnimation && a.animationName.startsWith("preview-")
        )
        .map((a) => a.animationName)
    )
  const sampleAt = (time: number) =>
    stage.evaluate((el, time) => {
      for (const animation of el.getAnimations({ subtree: true })) {
        if (
          animation instanceof CSSAnimation &&
          animation.animationName.startsWith("preview-")
        ) {
          animation.pause()
          animation.currentTime = time
        }
      }
      return [...el.querySelectorAll("[data-appearance-preview-size]")].map(
        (node) => {
          const { x, y, width, height } = node.getBoundingClientRect()
          return [x, y, width, height].map((n) => Math.round(n * 10) / 10)
        }
      )
    }, time)
  for (const [name, id, count] of scenes) {
    await openCardStyle(dialog, name)
    await expect(stage.locator(`[data-card-scene="${id}"]`)).toHaveCount(1)
    await expect(stage.locator("[data-appearance-preview-size]")).toHaveCount(
      count
    )
    await expect.poll(getMotion).not.toHaveLength(0)
    if (id === "small") {
      const start = await sampleAt(800)
      const next = await sampleAt(1300)
      expect(next[1][1]).toBeGreaterThan(start[1][1])
      expect(next[5][1]).toBeLessThan(start[5][1])
    }
    if (id === "folders") {
      const inside = stage.locator(".album-right")
      await dialog
        .getByRole("tablist", { name: "阴影", exact: true })
        .getByRole("tab", { name: "大", exact: true })
        .click()
      await sampleAt(0)
      await expect(inside).toHaveCSS("opacity", "0")
      await expect(stage.locator(".album-cover .folder-glass")).not.toHaveCSS(
        "box-shadow",
        "none"
      )
      await stage.screenshot({
        path: testInfo.outputPath("folders-closed.png"),
      })
      await sampleAt(4100)
      await expect(inside).toHaveCSS("opacity", "1")
      await stage.screenshot({ path: testInfo.outputPath("folders-open.png") })
    }
    const later = await sampleAt(4500)
    expect(await sampleAt(2100)).not.toEqual(later)
    await expect
      .poll(() =>
        stage
          .locator("img")
          .evaluateAll((images) =>
            images.every((node) => (node as HTMLImageElement).naturalWidth > 0)
          )
      )
      .toBe(true)
    await stage.screenshot({ path: testInfo.outputPath(id + ".png") })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await expect.poll(getMotion).toHaveLength(0)
    await page.setViewportSize({ width: 375, height: 740 })
    await page.evaluate(() => document.documentElement.classList.add("dark"))
    await expect(
      stage.locator("[data-appearance-preview-size]:visible")
    ).toHaveCount(id === "small" ? 4 : count)
    await expect
      .poll(() =>
        stage.evaluate((el) => {
          const frame = el.getBoundingClientRect()
          const cards = Array.from(
            el.querySelectorAll("[data-appearance-preview-size]")
          )
          return cards
            .filter((card) => card.getClientRects().length)
            .every((card) => {
              const rect = card.getBoundingClientRect()
              return (
                rect.width > 0 &&
                rect.height > 0 &&
                rect.left >= frame.left - 1 &&
                rect.right <= frame.right + 1 &&
                rect.top >= frame.top - 1 &&
                rect.bottom <= frame.bottom + 1
              )
            })
        })
      )
      .toBe(true)
    await stage.screenshot({ path: testInfo.outputPath(id + "-mobile.png") })
    await page.evaluate(() => document.documentElement.classList.remove("dark"))
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.emulateMedia({ reducedMotion: "no-preference" })
  }
})
