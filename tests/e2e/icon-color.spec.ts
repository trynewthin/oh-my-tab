import { openCardStyle } from "../helpers/settings"
import { expect, test, type Page } from "@playwright/test"
import sharp from "sharp"
import { readStoredState, readStoredValue } from "../helpers/storage"

async function start(page: Page) {
  await page.addInitScript(() => {
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.tab-grid": { items: [], layouts: {} },
      "omt.privacy": { icons: true },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  })
  await page.goto("/")
  await page.getByRole("button", { name: "更多操作", exact: true }).click()
  await page.getByRole("button", { name: "添加标签", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "配置标签", exact: true })
  await dialog.getByLabel("名称", { exact: true }).fill("取色测试")
  return dialog
}

function png(color: string) {
  return sharp({
    create: { width: 16, height: 16, channels: 4, background: color },
  })
    .png()
    .toBuffer()
}
async function savedColor(page: Page) {
  const state = await readStoredState<{ items: { color: string }[] }>(
    page,
    "omt.tab-grid"
  )
  return state.items[0]?.color
}

test("debounces preview, ignores stale icons and protects an unfinished HEX edit", async ({
  page,
}) => {
  const requests: string[] = []
  const slow = Promise.withResolvers<void>()
  const editing = Promise.withResolvers<void>()
  await page.route("**/__favicon?*", async (route) => {
    const origin = new URL(route.request().url()).searchParams.get("origin")!
    requests.push(origin)
    if (origin === "https://slow.test") await slow.promise
    if (origin === "https://editing.test") await editing.promise
    await route.fulfill({
      contentType: "image/png",
      body: await png(origin === "https://fast.test" ? "#ff0000" : "#1db954"),
    })
  })
  const dialog = await start(page)
  const url = dialog.getByLabel("网址", { exact: true })
  const picker = dialog.getByRole("button", { name: "选择背景颜色" })
  const swatch = picker.locator("span").first()
  await url.fill("https://discard.test")
  await url.fill("not a url")
  await page.waitForTimeout(400)
  expect(requests).toEqual([])
  await url.fill("slow.test")
  await expect.poll(() => requests).toEqual(["https://slow.test"])
  await url.fill("fast.test")
  await expect(swatch).toHaveCSS("background-color", "rgb(221, 96, 81)")
  await url.fill("fast.test/path")
  await expect(swatch).toHaveCSS("background-color", "rgb(221, 96, 81)", {
    timeout: 200,
  })
  slow.resolve()
  await expect
    .poll(() =>
      readStoredValue(page, "cache:favicon:https://slow.test/favicon.ico")
    )
    .toBeTruthy()
  await expect(swatch).toHaveCSS("background-color", "rgb(221, 96, 81)")
  await url.fill("editing.test")
  await picker.click()
  const hex = page.getByLabel("背景颜色十六进制值")
  await hex.fill("#123")
  editing.resolve()
  await expect(dialog.locator("[data-tab-icon] img")).toBeVisible()
  await expect(hex).toBeFocused()
  await expect(hex).toHaveValue("#123")
  await hex.pressSequentially("abc")
  await hex.press("Enter")
  await expect(picker).toContainText("#123ABC")
  await dialog.getByLabel("名称", { exact: true }).click()
  await dialog.getByRole("button", { name: "确认添加" }).click()
  await expect.poll(() => savedColor(page)).toBe("#123abc")
  expect(requests).toEqual([
    "https://slow.test",
    "https://fast.test",
    "https://editing.test",
  ])
})

test("custom uploads and text icons follow the draft mode and editing is explicit", async ({
  page,
}, testInfo) => {
  const requests: string[] = []
  await page.route("**/__favicon?*", async (route) => {
    requests.push(route.request().url())
    await route.abort()
  })
  const dialog = await start(page)
  const picker = dialog.getByRole("button", { name: "选择背景颜色" })
  const swatch = picker.locator("span").first()
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "red.png",
    mimeType: "image/png",
    buffer: await png("#ff0000"),
  })
  await page.getByRole("button", { name: "确认裁剪" }).click()
  await expect(swatch).not.toHaveCSS("background-color", "rgb(108, 139, 212)")
  const uploadColor = await swatch.evaluate(
    (el) => getComputedStyle(el).backgroundColor
  )
  expect(uploadColor).toMatch(/^rgb\(22\d, 9\d, 8\d\)$/)
  await dialog.getByRole("button", { name: "文字图标" }).click()
  const text = page.getByRole("dialog", { name: "文字图标", exact: true })
  await text.getByPlaceholder("例如：文").fill("A")
  await text.getByRole("button", { name: "创建", exact: true }).click()
  await expect(swatch).not.toHaveCSS("background-color", uploadColor)
  await expect(dialog.locator("[data-tab-icon] img")).toBeVisible()
  await expect(swatch).toHaveCSS("background-color", "rgb(146, 151, 165)")
  await dialog.getByLabel("网址", { exact: true }).fill("custom.test")
  await picker.click()
  await page.getByRole("button", { name: "蓝色", exact: true }).click()
  await page.keyboard.press("Escape")
  await expect(picker).toContainText("#3478F6")
  await dialog.getByRole("button", { name: "确认添加" }).click()
  await expect.poll(() => savedColor(page)).toBe("#3478f6")
  await page.getByRole("link", { name: "取色测试" }).click({ button: "right" })
  await page.getByRole("menuitem", { name: "编辑", exact: true }).click()
  const editor = page.getByRole("dialog", { name: "编辑标签" })
  await expect(
    editor.getByRole("button", { name: "选择背景颜色" })
  ).toContainText("#3478F6")
  await editor.getByRole("button", { name: "从图标取色" }).click()
  await expect.poll(() => savedColor(page)).toBe("#9297a5")
  const colorText = editor
    .getByRole("button", { name: "选择背景颜色" })
    .locator("span")
    .last()
  expect(
    await colorText.evaluate((el) => el.scrollWidth <= el.clientWidth)
  ).toBe(true)
  await editor.screenshot({ path: testInfo.outputPath("edit.png") })
  expect(requests).toEqual([])
})

test("persisted favicon feeds creation and popup without another download", async ({
  page,
}) => {
  let count = 0
  await page.route("**/__favicon?*", async (route) => {
    count++
    await route.fulfill({
      contentType: "image/png",
      body: await png("#1db954"),
    })
  })
  const dialog = await start(page)
  await dialog.getByLabel("网址", { exact: true }).fill("cached.test")
  const swatch = dialog
    .getByRole("button", { name: "选择背景颜色" })
    .locator("span")
    .first()
  await expect(swatch).toHaveCSS("background-color", "rgb(70, 171, 94)")
  await dialog.getByRole("button", { name: "选择背景颜色" }).click()
  await page.getByRole("button", { name: "蓝色", exact: true }).click()
  await page.getByRole("button", { name: "跟随图标", exact: true }).click()
  await expect(swatch).toHaveCSS("background-color", "rgb(70, 171, 94)")
  await page.reload()
  await page.getByRole("button", { name: "更多操作", exact: true }).click()
  await page.getByRole("button", { name: "添加标签", exact: true }).click()
  await dialog.getByLabel("网址", { exact: true }).fill("cached.test/path")
  await expect(swatch).toHaveCSS("background-color", "rgb(70, 171, 94)")
  await page.addInitScript(() =>
    Object.defineProperty(window, "chrome", {
      value: {
        tabs: {
          query: async () => [
            { title: "Cache", url: "https://cached.test/page" },
          ],
        },
      },
    })
  )
  await page.goto("/popup.html")
  await page
    .getByLabel("名称", { exact: true })
    .pressSequentially(" bookmark", { delay: 40 })
  await page.getByRole("button", { name: "添加", exact: true }).click()
  await expect.poll(() => savedColor(page)).toBe("#46ab5e")
  expect(count).toBe(1)
})

test("saving a pending preview never waits for or writes back the result", async ({
  page,
}) => {
  const delayed = Promise.withResolvers<void>()
  await page.route("**/__favicon?*", async (route) => {
    await delayed.promise
    await route.fulfill({
      contentType: "image/png",
      body: await png("#ff0000"),
    })
  })
  const dialog = await start(page)
  const request = page.waitForRequest("**/__favicon?*")
  await dialog.getByLabel("网址", { exact: true }).fill("late.test")
  await request
  await dialog.getByRole("button", { name: "确认添加" }).click()
  await expect.poll(() => savedColor(page)).toBe("#6c8bd4")
  delayed.resolve()
  await expect(
    page.getByRole("link", { name: "取色测试" }).locator("img")
  ).toBeVisible()
  expect(await savedColor(page)).toBe("#6c8bd4")
})

test("icon outline on matching surfaces", async ({ page }, testInfo) => {
  const colors = [
    "#ff0000",
    "#1db954",
    "#ffdd00",
    "#003399",
    "#000000",
    "#ffffff",
  ]
  const textures = ["burning-v2", "burning", "sun-caustics", "topo-contour"]
  const icons = await Promise.all(
    colors.map(async (color) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112" width="112" height="112"><path fill="${color}" fill-rule="evenodd" d="M56 0a56 56 0 1 1 0 112A56 56 0 1 1 56 0M43 29v54L85 56Z"/></svg>`
      return (
        "data:image/webp;base64," +
        (
          await sharp(Buffer.from(svg)).webp({ lossless: true }).toBuffer()
        ).toString("base64")
      )
    })
  )
  const items = colors.flatMap((color, i) =>
    textures.map((texture) => ({
      id: texture + i,
      kind: "tab",
      size: "small",
      url: "https://image.test/" + i,
      name: texture + " " + color,
      color,
      texture,
      icon: icons[i],
    }))
  )
  await page.addInitScript((items) => {
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.tab-grid": { items, layouts: {} },
      "omt.theme-mode": { theme: "system" },
      "omt.home-settings": {
        iconProtection: "outline",
        tabEffectCoverage: 100,
        transitionsEnabled: false,
      },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  }, items)
  await page.goto("/")
  const grid = page.locator("[data-tab-grid-track]")
  const iconsOnGrid = grid.locator("[data-tab-icon] > span")
  await expect(iconsOnGrid).toHaveCount(24)
  await expect
    .poll(() =>
      iconsOnGrid.evaluateAll((nodes) =>
        nodes.every((node) =>
          getComputedStyle(node).filter.includes("drop-shadow")
        )
      )
    )
    .toBe(true)
  await expect(iconsOnGrid.first()).toHaveCSS("width", "28px")
  await expect(grid.locator("[data-tab-icon]").first()).toHaveCSS(
    "overflow",
    "visible"
  )
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" })
    await expect(page.locator("html")).toHaveCSS("color-scheme", theme)
    await page.waitForTimeout(600)
    await grid.screenshot({ path: testInfo.outputPath(theme + ".png") })
    const off = await page.addStyleTag({
      content: "[data-tab-icon] > span {filter:none!important}",
    })
    await grid.screenshot({ path: testInfo.outputPath(theme + "-without.png") })
    await off.evaluate((el) => el.remove())
  }
})

test("neutral extraction keeps monochrome logos visible on the themed card", async ({
  page,
}) => {
  const icons = await Promise.all(
    ["#ffffff", "#000000"].map(
      async (background) =>
        "data:image/webp;base64," +
        (
          await sharp({
            create: { width: 16, height: 16, channels: 4, background },
          })
            .webp({ lossless: true })
            .toBuffer()
        ).toString("base64")
    )
  )
  await page.addInitScript((icons) => {
    const items = icons.map((icon, index) => ({
      id: "mono-" + index,
      kind: "tab",
      name: "Mono " + index,
      url: "https://mono.test/" + index,
      icon,
      color: "#9297a5",
      size: "small",
      texture: "topo-contour",
    }))
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.tab-grid": { items, layouts: {} },
      "omt.theme-mode": { theme: "system" },
      "omt.home-settings": { iconProtection: "outline" },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  }, icons)
  await page.goto("/")
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme })
    await expect(page.locator("html")).toHaveCSS("color-scheme", theme)
    const logo = page
      .locator("[data-tab-icon] > span")
      .nth(theme === "light" ? 0 : 1)
    await expect(logo).toHaveCSS(
      "filter",
      theme === "light" ? /0\.62\)/ : /0\.7\)/
    )
  }
})

test("solid backgrounds protect matching edges and respect custom icon settings", async ({
  page,
}, testInfo) => {
  const icon =
    "data:image/webp;base64," +
    (
      await sharp({
        create: { width: 32, height: 32, channels: 4, background: "#ffffff" },
      })
        .webp({ lossless: true })
        .toBuffer()
    ).toString("base64")
  await page.addInitScript((icon) => {
    const items = ["#ffffff", "#000000"].map((color, index) => ({
      id: "solid-" + index,
      kind: "tab",
      name: color,
      url: "https://solid.test/" + index,
      icon,
      color,
      size: "small",
      texture: "none",
    }))
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.tab-grid": { items, layouts: {} },
      "omt.home-settings": {
        iconProtection: "outline",
        tabAppearance: {
          backgroundMode: "solid",
          iconRadius: 25,
          iconOpacity: 78,
          iconScale: 125,
          iconFit: "cover",
        },
      },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  }, icon)
  await page.goto("/")
  const grid = page.locator("[data-tab-grid-track]")
  const iconBox = grid.locator("[data-tab-icon]")
  await expect(iconBox.first().locator("span")).toHaveCSS(
    "filter",
    /drop-shadow/
  )
  await expect(iconBox.last().locator("span")).toHaveCSS("filter", "none")
  await expect(iconBox.first()).toHaveCSS("width", "35px")
  await expect(iconBox.first().locator("span")).toHaveCSS("opacity", "0.78")
  await expect(iconBox.first().locator("img")).toHaveCSS("border-radius", "25%")
  await expect(iconBox.first().locator("img")).toHaveCSS("object-fit", "cover")
  await grid.screenshot({ path: testInfo.outputPath("solid.png") })
})

test("icon effects default to blur, switch by tab and remember off", async ({
  page,
}, testInfo) => {
  const icon =
    "data:image/webp;base64," +
    (
      await sharp({
        create: { width: 64, height: 64, channels: 4, background: "#ffffff" },
      })
        .webp({ lossless: true })
        .toBuffer()
    ).toString("base64")
  await page.addInitScript((icon) => {
    const items = ["square-small", "small", "square-large", "medium"].map(
      (size, index) => ({
        kind: "tab",
        id: "icon-" + index,
        name: "Icon " + index,
        url: "https://example.com/" + index,
        icon,
        size,
        color: index === 3 ? "#000000" : "#ffffff",
        texture: "none",
      })
    )
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.tab-grid": { items, layouts: {} },
      "omt.home-settings": {
        tabAppearance: { backgroundMode: "solid" },
        squareTabAppearance: { backgroundMode: "solid" },
      },
    })) {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
    }
  }, icon)
  await page.goto("/")
  const iconBox = (index: number) =>
    page.locator(`[data-grid-item-id="icon-${index}"] [data-tab-icon]`)
  const blur = (index: number) => iconBox(index).locator("[data-icon-blur]")
  await expect(blur(1)).toHaveCSS("backdrop-filter", /blur/)
  await expect(blur(3)).toHaveCount(0)
  await expect(iconBox(1).locator("img")).toHaveCSS("filter", "none")
  const small = await blur(1).boundingBox()
  const large = await blur(2).boundingBox()
  expect(large!.width).toBeGreaterThan(small!.width)
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const section = dialog.getByRole("region", { name: "图标效果", exact: true })
  const tab = (name: string) => section.getByRole("tab", { name, exact: true })
  const open = async () => {
    await page.getByRole("button", { name: "打开设置", exact: true }).click()
    await openCardStyle(dialog, "通用")
    await section.scrollIntoViewIfNeeded()
  }
  await open()
  await expect(section.getByRole("switch")).toHaveCount(0)
  await expect(section.getByRole("slider")).toHaveCount(0)
  await expect(section.getByRole("tab")).toHaveCount(3)
  await expect(tab("渐进模糊")).toHaveAttribute("aria-selected", "true")
  await expect(section.locator("[data-icon-blur]")).toHaveCount(3)
  await section.screenshot({
    path: testInfo.outputPath("blur.png"),
    animations: "disabled",
  })
  await tab("描边").click()
  await expect(blur(1)).toHaveCount(0)
  await expect(iconBox(1).locator("span")).toHaveCSS("filter", /drop-shadow/)
  await expect(iconBox(3).locator("span")).toHaveCSS("filter", "none")
  await section.screenshot({
    path: testInfo.outputPath("outline.png"),
    animations: "disabled",
  })
  await tab("关闭").click()
  await expect(iconBox(1).locator("span")).toHaveCSS("filter", "none")
  await expect(blur(1)).toHaveCount(0)
  await section.screenshot({
    path: testInfo.outputPath("off.png"),
    animations: "disabled",
  })
  const saved = async () =>
    (
      await readStoredState<{ iconProtection: unknown }>(
        page,
        "omt.home-settings"
      )
    ).iconProtection
  await expect.poll(saved).toBe("off")
  await page.reload()
  await open()
  await expect(tab("关闭")).toHaveAttribute("aria-selected", "true")
  await tab("渐进模糊").click()
  await expect.poll(saved).toBe("blur")
  await expect(blur(0)).toHaveCSS("mask-image", /radial-gradient/)
  await page.setViewportSize({ width: 375, height: 740 })
  await section.scrollIntoViewIfNeeded()
  await section.screenshot({
    path: testInfo.outputPath("mobile.png"),
    animations: "disabled",
  })
})
