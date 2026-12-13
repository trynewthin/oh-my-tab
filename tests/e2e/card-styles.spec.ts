import { expect, test } from "@playwright/test"
import { openCardStyle } from "../helpers/settings"
import { readStoredState } from "../helpers/storage"

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("omt.onboarding")) return
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
    const items = [
      "small",
      "medium",
      "square-small",
      "square-medium",
      "square-large",
    ].map((size) => ({
      kind: "tab",
      size,
      name: size,
      id: size,
      url: "https://example.com/hidden?key=private",
      color: "#2450d3",
    }))
    localStorage.setItem(
      "omt.tab-grid",
      JSON.stringify({ state: { items, layouts: {} }, version: 0 })
    )
  })
  await page.goto("/")
})

test("card style submenu edits only the chosen size and resets individual options", async ({
  page,
}, testInfo) => {
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const pane = dialog.locator("[data-settings-content]")
  await openCardStyle(dialog, "通用")
  await expect(pane.locator("[data-appearance-preview-size]")).toHaveCount(5)
  await page.screenshot({
    path: testInfo.outputPath("general.png"),
    animations: "disabled",
  })
  const help = pane.getByRole("button", { name: "通用卡片样式说明" })
  const copy = page.getByText(/各尺寸默认跟随通用设置/)
  await expect(copy).toHaveCount(0)
  await help.click()
  await expect(copy).toBeVisible()
  await page.screenshot({
    path: testInfo.outputPath("general-help.png"),
    animations: "disabled",
  })
  await page.keyboard.press("Escape")
  await expect(copy).toBeHidden()
  await openCardStyle(dialog, "4×4 标签")
  await expect(
    pane.locator('[data-appearance-preview-size="square-large"]')
  ).toHaveCount(3)
  await pane.getByRole("tab", { name: "海报", exact: true }).click()
  const hero = page.locator('[data-grid-item-id="square-large"]')
  await expect(hero.locator("[data-tab-host]")).toHaveText("example.com")
  await expect(hero.locator("[data-tab-text]")).toHaveCSS("font-size", "28px")
  await pane
    .getByRole("slider", { name: "字号", exact: true })
    .press("ArrowRight")
  await expect(hero.locator("[data-tab-text]")).toHaveCSS("font-size", "29px")
  await page.screenshot({
    path: testInfo.outputPath("poster.png"),
    animations: "disabled",
  })
  await openCardStyle(dialog, "2×2 标签")
  await pane.getByRole("tab", { name: "仅图标", exact: true }).click()
  await expect(
    page.locator('[data-grid-item-id="square-medium"] [data-tab-text]')
  ).toHaveCount(0)
  await openCardStyle(dialog, "1×1 标签")
  await expect(pane.getByRole("slider", { name: "字号" })).toHaveCount(0)
  await pane.getByRole("slider", { name: "图标缩放", exact: true }).press("End")
  await openCardStyle(dialog, "4×2 标签")
  await pane.getByRole("tab", { name: "带域名", exact: true }).click()
  await openCardStyle(dialog, "4×1 标签")
  await pane.getByRole("tab", { name: "靠左", exact: true }).click()
  await pane.getByRole("button", { name: "选择背景样式", exact: true }).click()
  await page.getByRole("radio", { name: "等高地貌", exact: true }).click()
  await page.keyboard.press("Escape")
  await openCardStyle(dialog, "通用")
  await pane
    .getByRole("tablist", { name: "阴影" })
    .getByRole("tab", { name: "中", exact: true })
    .click()
  await expect(hero.locator("[data-tab-surface]")).toHaveAttribute(
    "data-tab-shadow",
    "medium"
  )
  const styles = async () =>
    (
      await readStoredState<{ tabSizeStyles: Record<string, unknown> }>(
        page,
        "omt.home-settings"
      )
    ).tabSizeStyles
  await expect.poll(styles).toEqual({
    "square-large": { layout: "poster", fontSize: 29 },
    "square-medium": { display: "icon" },
    "square-small": { iconScale: 150 },
    medium: { layout: "headline" },
    small: { layout: "inline", texture: "topo-contour" },
  })
  await page.reload()
  await expect(hero.locator("[data-tab-text]")).toHaveCSS("font-size", "29px")
  await expect(
    page.locator('[data-grid-item-id="medium"] [data-tab-host]')
  ).toHaveText("example.com")
  await expect(
    page.locator('[data-grid-item-id="small"] [data-effect-style]')
  ).toHaveAttribute("data-effect-style", "topo-contour")
  const input = page.getByRole("combobox", { name: "对话输入" })
  await input.fill("square-large")
  const match = page.getByRole("option", { name: "square-large", exact: true })
  await expect(match.locator("[data-tab-text]")).toBeVisible()
  await expect(match.locator("[data-tab-host]")).toHaveCount(0)
  await input.press("Escape")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  await openCardStyle(dialog, "4×4 标签")
  await pane.getByRole("button", { name: "重置「字号」" }).click()
  await expect(hero.locator("[data-tab-text]")).toHaveCSS("font-size", "28px")
  await pane.getByRole("button", { name: "重置此尺寸", exact: true }).click()
  await page.getByRole("button", { name: "确认重置", exact: true }).click()
  await expect.poll(styles).not.toHaveProperty("square-large")
  await expect.poll(styles).toHaveProperty("square-medium", { display: "icon" })
  await expect(hero.locator("[data-tab-host]")).toHaveCount(0)
})

test("a narrow screen opens card style children inside the category menu", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await dialog.getByRole("button", { name: "设置分类", exact: true }).click()
  const navigation = page.getByRole("navigation", { name: "设置分类" })
  await openCardStyle(navigation, "通用")
  const help = dialog
    .locator("header")
    .getByRole("button", { name: "通用卡片样式说明" })
  await help.click()
  await expect(page.getByText(/各尺寸默认跟随通用设置/)).toBeVisible()
  await page.keyboard.press("Escape")
  await dialog.getByRole("button", { name: "设置分类", exact: true }).click()
  await openCardStyle(navigation, "4×4 标签")
  await expect(navigation).not.toBeVisible()
  await dialog.getByRole("tab", { name: "海报", exact: true }).click()
  await expect(dialog.locator("[data-tab-host]")).toHaveCount(3)
  await page.screenshot({
    path: testInfo.outputPath("mobile.png"),
    animations: "disabled",
  })
  const reset = dialog
    .locator("header")
    .getByRole("button", { name: "重置此尺寸", exact: true })
  await expect(reset).toBeVisible()
  await reset.click()
  await page.getByRole("button", { name: "确认重置", exact: true }).click()
  await expect(dialog.locator("[data-tab-host]")).toHaveCount(0)
  await dialog.getByRole("button", { name: "设置分类", exact: true }).click()
  await expect(
    navigation.getByRole("button", { name: "4×4 标签" })
  ).toHaveAttribute("aria-current", "page")
  await expect(
    navigation.getByRole("button", { name: "4×4 标签" })
  ).toBeInViewport()
  await page.screenshot({
    path: testInfo.outputPath("menu.png"),
    animations: "disabled",
  })
  await openCardStyle(navigation, "文件夹")
  await expect(dialog.getByLabel("文件夹纹理", { exact: true })).toBeVisible()
  await page.screenshot({
    path: testInfo.outputPath("folders-mobile.png"),
    animations: "disabled",
  })
})

test("all card styles share a titled settings panel and a right-aligned reset", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const pane = dialog.locator("[data-settings-content]")
  for (const [name, title, action] of [
    ["通用", "通用卡片样式", "重置通用样式"],
    ...["1×1", "2×2", "4×1", "4×2", "4×4"].map((mark) => [
      mark + " 标签",
      mark + " 标签样式",
      "重置此尺寸",
    ]),
    ["文件夹", "文件夹样式", "重置样式"],
  ]) {
    await openCardStyle(dialog, name)
    const heading = pane.getByRole("heading", { name: title, exact: true })
    await expect(heading).toBeVisible()
    const section = pane.getByRole("region", { name: title, exact: true })
    await expect(section.locator("[data-settings-panel]")).toHaveCount(1)
    await expect(section.locator("[data-settings-panel] > p")).toHaveCount(0)
    const button = section.getByRole("button", { name: action, exact: true })
    await expect(button).toBeVisible()
    const h = (await heading.boundingBox())!,
      b = (await button.boundingBox())!
    expect(b.x).toBeGreaterThan(h.x + h.width)
    expect(Math.abs(b.y + b.height / 2 - (h.y + h.height / 2))).toBeLessThan(2)
  }
  await page.screenshot({
    path: testInfo.outputPath("folder-settings.png"),
    animations: "disabled",
  })
})

test("card previews stay in place while only their controls scroll", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1100, height: 570 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const preview = dialog.locator("[data-appearance-preview]")
  const settings = dialog.getByRole("region", {
    name: "卡片样式设置",
    exact: true,
  })
  const content = dialog.locator("[data-application-content]")
  for (const name of [
    "通用",
    "1×1 标签",
    "2×2 标签",
    "4×1 标签",
    "4×2 标签",
    "4×4 标签",
    "文件夹",
  ]) {
    await openCardStyle(dialog, name)
    await expect(settings).toBeVisible()
    await expect(preview).toBeInViewport({ ratio: 1 })
    const first = (await preview.boundingBox())!
    await settings.evaluate((node) => {
      node.scrollTop = node.scrollHeight
    })
    if (name === "通用") {
      await expect
        .poll(() => settings.evaluate((node) => node.scrollTop))
        .toBeGreaterThan(0)
      const effects = settings.getByRole("region", {
        name: "图标效果",
        exact: true,
      })
      await expect(
        effects.locator("img,svg[data-icon-protection-preview]")
      ).toHaveCount(0)
      await effects.getByRole("tab", { name: "关闭", exact: true }).click()
      await expect(preview.locator("[data-icon-blur]")).toHaveCount(0)
      await effects.getByRole("tab", { name: "渐进模糊", exact: true }).click()
      await expect(preview.locator("[data-icon-blur]")).toHaveCount(5)
      await page.screenshot({
        path: testInfo.outputPath("scrolled-general.png"),
        animations: "disabled",
      })
    }
    expect((await preview.boundingBox())!.y).toBeCloseTo(first.y, 0)
    expect(await content.evaluate((node) => node.scrollTop)).toBe(0)
  }
  await openCardStyle(dialog, "通用")
  await page.setViewportSize({ width: 390, height: 630 })
  await expect(preview).toBeInViewport({ ratio: 1 })
  const first = (await preview.boundingBox())!
  await settings.evaluate((node) => {
    node.scrollTop = node.scrollHeight
  })
  await expect(
    settings.getByRole("tab", { name: "渐进模糊", exact: true })
  ).toBeInViewport()
  expect((await preview.boundingBox())!.y).toBeCloseTo(first.y, 0)
  expect(await content.evaluate((node) => node.scrollTop)).toBe(0)
  await page.screenshot({
    path: testInfo.outputPath("scrolled-mobile.png"),
    animations: "disabled",
  })
})
