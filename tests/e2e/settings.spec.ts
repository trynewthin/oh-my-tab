import {
  openCardStyle,
  openFolderSettings,
  openMaterialStyle,
  openStripTabSettings,
} from "../helpers/settings"
import { expect, test } from "@playwright/test"
import { readStoredState } from "../helpers/storage"

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
  })
})

test("apps are managed after search in settings instead of the home menus", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByRole("button", { name: "更多操作", exact: true }).click()
  await expect(
    page.getByRole("button", { name: "应用", exact: true })
  ).toHaveCount(0)
  await page.keyboard.press("Escape")
  await page
    .locator("[data-grid-scroll]")
    .click({ button: "right", position: { x: 4, y: 4 } })
  const menu = page.getByRole("menu")
  await expect(menu).toBeVisible()
  await expect(
    menu.getByRole("menuitem", { name: "应用", exact: true })
  ).toHaveCount(0)
  await menu.getByRole("menuitem", { name: "打开设置", exact: true }).click()

  const settings = page.getByRole("dialog", { name: "设置", exact: true })
  const general = settings.getByRole("group", { name: "常规", exact: true })
  await expect(general.getByRole("button")).toHaveText(["基础", "搜索", "应用"])
  await general.getByRole("button", { name: "应用", exact: true }).click()
  await expect(settings.getByText("便签", { exact: true })).toHaveCount(0)
  await settings.getByRole("button", { name: "打开组件", exact: true }).click()
  await expect(
    page.getByRole("dialog", { name: "组件", exact: true })
  ).toBeVisible()
})

test("custom search engines validate URLs and persist selection", async ({
  page,
}) => {
  await page.goto("/#/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await dialog.getByRole("button", { name: "搜索", exact: true }).click()
  await expect(
    dialog.getByRole("heading", { name: "搜索", exact: true })
  ).toBeVisible()
  const openInNewTab = dialog.getByRole("switch", {
    name: "搜索时跳转到新标签",
    exact: true,
  })
  await expect(openInNewTab).toBeChecked()
  await openInNewTab.uncheck()
  await dialog.getByRole("button", { name: "添加", exact: true }).click()
  const add = page.getByRole("dialog", { name: "添加搜索引擎", exact: true })
  await add.getByLabel("名称", { exact: true }).fill("Example Search")
  await add
    .getByLabel("搜索地址", { exact: true })
    .fill("javascript:alert('{query}')")
  await add.getByRole("button", { name: "保存", exact: true }).click()
  await expect(page.getByRole("alert")).toBeVisible()
  await add
    .getByLabel("搜索地址", { exact: true })
    .fill("http://127.0.0.1:4173/search?q={query}")
  await add.getByRole("button", { name: "保存", exact: true }).click()
  await dialog
    .getByRole("button", { name: "使用 Example Search", exact: true })
    .click()
  await dialog.getByRole("button", { name: "关闭", exact: true }).click()
  await expect
    .poll(async () => {
      const state = await readStoredState<{
        selectedId: string
        openInNewTab: boolean
        engines: { id: string; name: string }[]
      }>(page, "omt.search-engines")
      const engine = state.engines.find(
        (item) => item.name === "Example Search"
      )
      return {
        selected: engine?.id === state.selectedId,
        openInNewTab: state.openInNewTab,
      }
    })
    .toEqual({ selected: true, openInNewTab: false })
  await page.reload()
  await expect(
    page.getByRole("button", { name: "搜索引擎：Example Search", exact: true })
  ).toBeVisible()
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  await expect(openInNewTab).not.toBeChecked()
  await dialog.getByRole("button", { name: "关闭", exact: true }).click()
  const input = page.getByRole("combobox", { name: "对话输入" })
  await input.fill("same tab")
  await input.press("Enter")
  await page.waitForURL("**/search?q=same%20tab")
})

test("personalization persists theme color and home settings filter unsupported text", async ({
  page,
}) => {
  await page.goto("/#/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await dialog.getByRole("button", { name: "主页", exact: true }).click()
  await dialog
    .getByRole("group", { name: "个性化", exact: true })
    .getByRole("button", { name: "全局样式", exact: true })
    .click()
  const background = dialog.getByRole("group", {
    name: "当前背景",
    exact: true,
  })
  await expect(background).toHaveCount(0)
  await dialog.getByRole("button", { name: "选择主题色", exact: true }).click()
  await page.getByLabel("主题色", { exact: true }).fill("#a855f7")
  await page.keyboard.press("Escape")
  const globalRadius = dialog.getByRole("tablist", {
    name: "圆角",
    exact: true,
  })
  await expect(
    globalRadius.getByRole("tab", { name: "中", exact: true })
  ).toHaveAttribute("aria-selected", "true")
  await globalRadius.getByRole("tab", { name: "大", exact: true }).click()
  await openStripTabSettings(dialog)
  await expect(
    dialog
      .getByRole("tablist", { name: "圆角", exact: true })
      .getByRole("tab", { name: "中", exact: true })
  ).toHaveAttribute("aria-selected", "true")
  await dialog.getByRole("button", { name: "主页", exact: true }).click()
  await expect(
    dialog.getByRole("slider", { name: "主页组件圆角", exact: true })
  ).toHaveCount(0)
  await background.getByRole("button", { name: "纯色", exact: true }).click()
  await expect(
    dialog.getByRole("group", { name: "背景色", exact: true })
  ).toBeVisible()
  await dialog.getByLabel("点阵显示内容").click()
  await page.getByRole("option", { name: "字符", exact: true }).click()
  await dialog.getByLabel("显示字符").fill("HELLO中文 2026")
  await expect(dialog.getByLabel("显示字符")).toHaveValue("HELLO 2026")
  await expect
    .poll(async () => {
      const home = await readStoredState<{
        color: string
        text: string
      }>(page, "omt.home-settings")
      const theme = await readStoredState<{
        uiRadius: string
      }>(page, "omt.theme-mode")
      return {
        color: home.color,
        text: home.text,
        uiRadius: theme.uiRadius,
      }
    })
    .toEqual({
      color: "#a855f7",
      text: "HELLO 2026",
      uiRadius: "large",
    })
  await page.reload()
  await expect(
    page.getByRole("img", { name: "HELLO 2026", exact: true })
  ).toBeVisible()
  expect(
    (await readStoredState<{ color: string }>(page, "omt.home-settings")).color
  ).toBe("#a855f7")
})

test("personalization persists global burning controls", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await openMaterialStyle(dialog, "像素燃烧")
  const amplitude = dialog.getByRole("slider", { name: "燃烧幅度" })
  await expect(amplitude).toHaveValue("1")
  await amplitude.focus()
  await amplitude.press("End")
  await expect(amplitude).toHaveValue("2")
  await openStripTabSettings(dialog)
  const entrance = dialog.getByRole("switch", { name: "过渡效果" })
  await expect(entrance).not.toBeChecked()
  await entrance.click()
  await expect(entrance).toBeChecked()
  await expect
    .poll(async () => {
      const state = await readStoredState<{
        burningAmplitude: number
        transitionsEnabled: boolean
      }>(page, "omt.home-settings")
      return [state.burningAmplitude, state.transitionsEnabled]
    })
    .toEqual([2, true])
  await page.reload()
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  await openMaterialStyle(dialog, "像素燃烧")
  await expect(amplitude).toHaveValue("2")
  await openStripTabSettings(dialog)
  await expect(entrance).toBeChecked()
})

test("top-bar preview reflects browser search without adding active search controls", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.assign(window, { chrome: { search: { query: async () => {} } } })
  })
  await page.goto("/")
  const engineLabel = "搜索引擎：浏览器默认"
  await expect(
    page.getByRole("button", { name: engineLabel, exact: true })
  ).toBeVisible()
  const homeSearchRadius = await page
    .getByRole("button", { name: "搜索", exact: true })
    .evaluate((button) => getComputedStyle(button).borderRadius)
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await dialog.getByRole("button", { name: "主页", exact: true }).click()

  const preview = dialog.locator("[data-traditional-preview]")
  await expect(preview.locator(`[aria-label="${engineLabel}"]`)).toBeVisible()
  const previewSearch = preview.locator('button[aria-label="搜索"]')
  await expect(previewSearch).toBeDisabled()
  await expect(previewSearch).toHaveCSS("border-radius", homeSearchRadius)
  await expect(preview.getByRole("combobox")).toHaveCount(0)
  await expect(preview.locator("[data-tour]")).toHaveCount(0)
})

test("both top-bar search forms follow control appearance in the page and preview", async ({
  page,
}) => {
  await page.goto("/")
  const homeSearch = page.locator("main [data-home-search-control]")
  const defaultShadow = await homeSearch.evaluate(
    (element) => getComputedStyle(element).boxShadow
  )
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await dialog
    .getByRole("group", { name: "个性化", exact: true })
    .getByRole("button", { name: "全局样式", exact: true })
    .click()
  for (const name of ["圆角", "边框", "阴影"]) {
    await dialog
      .getByRole("tablist", { name, exact: true })
      .getByRole("tab", { name: "无", exact: true })
      .click()
  }
  await expect(homeSearch).not.toHaveCSS("box-shadow", defaultShadow)
  await dialog.getByRole("button", { name: "主页", exact: true }).click()
  const previewSearch = dialog.locator("[data-home-search-control]")
  const expectUnstyledSearch = async () => {
    for (const search of [homeSearch, previewSearch]) {
      await expect(search).toHaveCSS("border-radius", "0px")
      await expect(search).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)")
    }
  }
  await expectUnstyledSearch()
  await dialog.getByRole("combobox", { name: "搜索框样式" }).click()
  await page.getByRole("option", { name: "简约", exact: true }).click()
  await expect(previewSearch).toHaveAttribute("data-search-input-shell", "")
  await expectUnstyledSearch()

  const configuredShadow = await homeSearch.evaluate(
    (element) => getComputedStyle(element).boxShadow
  )
  for (const search of [
    page.locator('main [data-surface="home-search"]'),
    dialog.locator('[data-surface="home-search"]'),
  ]) {
    for (const label of ["更多操作", "打开设置"]) {
      const shortcut = search.locator(`button[aria-label="${label}"]`)
      await expect(shortcut).toHaveCSS("border-radius", "0px")
      await expect(shortcut).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)")
      await expect(shortcut).toHaveCSS("box-shadow", configuredShadow)
    }
  }
})

test("appearance previews use full-size samples and keep settings navigation available", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await openFolderSettings(dialog)

  const preview = dialog.locator("[data-appearance-preview]")
  const folderSamples = preview.locator(
    '[data-appearance-preview-size="large"]'
  )
  await expect(folderSamples).toHaveCount(1)
  await expect(
    preview.locator('[data-appearance-preview-size="wide"]').first()
  ).toHaveCSS("width", "588px")
  await expect(folderSamples.first()).toHaveCSS("width", "286px")
  await expect(folderSamples.first()).toHaveCSS("height", "286px")
  await expect(preview).toHaveCSS("overflow", "hidden")
  await expect(preview).toHaveAttribute("inert", "")
  await expect(preview.getByText("收藏", { exact: true })).toHaveCount(3)
  await expect(
    preview.getByRole("button", { name: "收藏", exact: true })
  ).toHaveCount(0)
  const folderShadow = dialog.getByRole("tablist", {
    name: "阴影",
    exact: true,
  })
  await folderShadow.getByRole("tab", { name: "无", exact: true }).click()
  await expect(preview.locator(".folder-glass").first()).toHaveCSS(
    "box-shadow",
    "none"
  )
  await folderShadow.getByRole("tab", { name: "大", exact: true }).click()
  await expect(preview.locator(".folder-glass").first()).not.toHaveCSS(
    "box-shadow",
    "none"
  )

  await openStripTabSettings(dialog)
  await expect(preview.locator("[data-appearance-preview-size]")).toHaveCount(5)
  await expect(
    preview.locator('[data-appearance-preview-size="medium"]')
  ).toHaveCSS("height", "135px")
  await expect(
    preview.locator('[data-appearance-preview-size="small"]')
  ).toHaveCount(1)
  await expect(
    preview.locator('[data-appearance-preview-size="square-medium"]')
  ).toHaveCSS("width", "135px")
  await expect(
    preview.locator('[data-appearance-preview-size="square-small"]')
  ).toHaveCSS("width", "59.5px")
  await dialog
    .getByRole("tablist", { name: "阴影", exact: true })
    .getByRole("tab", { name: "中", exact: true })
    .click()
  const stripSurface = preview.locator(
    '[data-appearance-preview-size="medium"] [data-tab-surface]'
  )
  const squareSurface = preview.locator(
    '[data-appearance-preview-size="square-medium"] [data-tab-surface]'
  )
  await expect(stripSurface).not.toHaveCSS("box-shadow", "none")
  await expect(squareSurface).not.toHaveCSS("box-shadow", "none")
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByRole("button", { name: "选择背景样式", exact: true })
  ).toBeVisible()
})

test("mobile settings uses full-screen application navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await expect
    .poll(async () => {
      const bounds = await dialog.boundingBox()
      return bounds
        ? [bounds.x, bounds.y, bounds.width, bounds.height].map(Math.round)
        : null
    })
    .toEqual([0, 0, 390, 844])
  await expect(
    dialog.locator("header").getByRole("button", { name: "添加", exact: true })
  ).toBeVisible()

  await dialog.getByRole("button", { name: "设置分类", exact: true }).click()
  const navigation = page.getByRole("navigation", { name: "设置分类" })
  await expect(navigation).toBeVisible()
  await openCardStyle(navigation, "4×4 标签")

  await expect(
    dialog.locator("header").getByText("4×4 标签", { exact: true })
  ).toBeVisible()
  await expect(navigation).not.toBeVisible()
  await expect(dialog).toBeVisible()
})

test("clicking the blurred backdrop closes an application", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await expect(dialog).toBeVisible()

  await page.mouse.click(10, 10)
  await expect(dialog).not.toBeVisible()
})

test("bookmark entrance settles into its saved static background", async ({
  page,
}) => {
  await page.clock.install()
  await page.addInitScript(() => {
    localStorage.setItem(
      "omt.home-settings",
      JSON.stringify({
        state: { transitionsEnabled: true, burningAmplitude: 1 },
        version: 0,
      })
    )
    localStorage.setItem(
      "omt.tab-grid",
      JSON.stringify({
        state: {
          items: [
            {
              id: "entry",
              kind: "tab",
              name: "入场",
              url: "https://example.com",
              size: "small",
              color: "#6c8bd4",
              dynamicEffect: false,
            },
          ],
          layouts: {},
        },
        version: 0,
      })
    )
  })
  await page.goto("/")
  const tile = page.locator('[data-grid-item-id="entry"]')
  await expect(tile.locator('[data-burning-entrance="running"]')).toHaveCount(1)
  await page.clock.runFor(1800)
  await expect(tile.locator('[data-burning-entrance="running"]')).toHaveCount(0)
  const canvas = tile.locator("canvas[data-burning-canvas]")
  const frame = () =>
    canvas.evaluate((node: HTMLCanvasElement) => ({
      dataUrl: node.toDataURL(),
      painted: node
        .getContext("2d")!
        .getImageData(0, 0, node.width, node.height)
        .data.some((value, index) => index % 4 === 3 && value > 0),
    }))
  const still = await frame()
  expect(still.painted).toBe(true)
  await page.clock.runFor(1000)
  expect((await frame()).dataUrl).toBe(still.dataUrl)
})

test("sidebar active indicator stays aligned with active route on dialog reopen", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await openMaterialStyle(dialog, "像素燃烧")

  await dialog.getByRole("button", { name: "关闭", exact: true }).click()
  await expect(dialog).not.toBeVisible()

  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  await expect(dialog).toBeVisible()
  // Wait for the dialog zoom-in open animation to settle.
  await page.waitForTimeout(350)

  const nav = dialog.locator("aside nav")
  const [indicator, current] = await Promise.all([
    nav
      .locator("[data-active-indicator]")
      .evaluate((el) => el.getBoundingClientRect().toJSON()),
    nav
      .locator('[aria-current="page"]')
      .evaluate((el) => el.getBoundingClientRect().toJSON()),
  ])

  expect(Math.abs(indicator.top - current.top)).toBeLessThanOrEqual(1)
  expect(Math.abs(indicator.left - current.left)).toBeLessThanOrEqual(1)
  expect(Math.abs(indicator.width - current.width)).toBeLessThanOrEqual(1)
  expect(Math.abs(indicator.height - current.height)).toBeLessThanOrEqual(1)
})

test("UI settings remain independent of card defaults and per-size overrides", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
    localStorage.setItem(
      "omt.home-settings",
      JSON.stringify({
        state: {
          folderRadius: 4,
          tabAppearance: { radius: 4 },
          squareTabAppearance: { radius: 4 },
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
              id: "tab-1",
              kind: "tab",
              name: "示例标签",
              url: "https://example.com",
              size: "small",
              color: "#6c8bd4",
              dynamicEffect: false,
            },
            {
              id: "folder-1",
              kind: "folder",
              name: "示例文件夹",
              size: "large",
              color: "#6c8bd4",
              tabs: [],
              dynamicEffect: false,
            },
            {
              id: "todo-1",
              kind: "todo",
              name: "待办",
              size: "large",
              color: "#6c8bd4",
              tasks: [],
              dynamicEffect: false,
            },
          ],
          layouts: {},
        },
        version: 0,
      })
    )
  })

  await page.goto("/")
  await expect(page.locator('[data-grid-item-id="tab-1"]')).toBeVisible()
  await expect(page.locator('[data-grid-item-id="folder-1"]')).toBeVisible()
  await expect(page.locator('[data-grid-item-id="todo-1"]')).toBeVisible()
  const readRadii = async () =>
    page.evaluate(() => {
      const tab = document.querySelector(
        '[data-grid-item-id="tab-1"] [data-tab-surface]'
      )
      const folder = document.querySelector(
        '[data-grid-item-id="folder-1"] [data-folder-border]'
      )
      const todo = document.querySelector('[data-grid-item-id="todo-1"]')
      return {
        tab: tab ? getComputedStyle(tab).borderRadius : null,
        folder: folder ? getComputedStyle(folder).borderRadius : null,
        todo: todo ? getComputedStyle(todo).borderRadius : null,
      }
    })

  // Obsolete pixel preferences do not replace the visible radius level.
  const medium = await readRadii()
  expect(medium.tab).not.toBeNull()
  expect(medium.tab).not.toBe("4px")
  expect(medium.tab).toBe(medium.folder)
  expect(medium.tab).toBe(medium.todo)

  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await dialog
    .getByRole("group", { name: "个性化", exact: true })
    .getByRole("button", { name: "全局样式", exact: true })
    .click()
  const globalRadius = dialog.getByRole("tablist", {
    name: "圆角",
    exact: true,
  })

  await expect(
    dialog.getByRole("heading", { name: "全局 UI 基础样式" })
  ).toBeVisible()
  const choose = async (label: string, value: string) => {
    await dialog
      .getByRole("tablist", { name: label, exact: true })
      .getByRole("tab", { name: value, exact: true })
      .click()
  }
  const tab = page.locator('[data-grid-item-id="tab-1"] [data-tab-surface]')
  const folder = page.locator('[data-grid-item-id="folder-1"]')
  const tabBorder = tab.locator("[data-tab-border]")
  const folderBorder = folder.locator("[data-folder-border]")
  await globalRadius.getByRole("tab", { name: "无", exact: true }).click()
  await choose("边框", "无")
  await choose("阴影", "无")
  await expect.poll(readRadii).toEqual(medium)
  await expect(tabBorder).toHaveCSS("border-top-width", "1px")
  await expect(folderBorder).toHaveCSS("border-top-width", "1px")
  await openStripTabSettings(dialog)
  await choose("圆角", "大")
  await choose("边框", "强")
  await choose("阴影", "中")
  const large = await readRadii()
  expect(large.tab).toBe(large.folder)
  expect(large.tab).not.toBe(medium.tab)
  expect(large.todo).toBe(large.tab)
  const inheritedColor = await tabBorder.evaluate(
    (el) => getComputedStyle(el).borderTopColor
  )
  await expect(folderBorder).toHaveCSS("border-top-color", inheritedColor)
  await expect(tab).not.toHaveCSS("box-shadow", "none")
  await expect(folder.locator(".folder-glass")).not.toHaveCSS(
    "box-shadow",
    "none"
  )
  await openCardStyle(dialog, "4×1 标签")
  await choose("圆角", "无")
  await choose("边框", "无")
  await choose("阴影", "无")
  await expect(tab).toHaveCSS("border-radius", "0px")
  await expect(tabBorder).toHaveCSS("border-top-width", "0px")
  await expect(tab).toHaveCSS("box-shadow", "none")
  await expect(folderBorder).toHaveCSS("border-radius", large.folder!)
  await openFolderSettings(dialog)
  await choose("圆角", "小")
  await choose("边框", "淡")
  await choose("阴影", "大")
  const custom = await readRadii()
  expect(custom.folder).not.toBe(large.folder)
  expect(custom.todo).toBe(large.todo)
  await expect(folderBorder).not.toHaveCSS("border-top-color", inheritedColor)
  await expect(folder.locator(".folder-glass")).toHaveAttribute(
    "data-folder-shadow",
    "large"
  )
  await openStripTabSettings(dialog)
  await choose("圆角", "中")
  await choose("边框", "中")
  await choose("阴影", "小")
  const updated = { ...custom, todo: medium.todo }
  await expect.poll(readRadii).toEqual(updated)
  await expect(page.locator("html")).toHaveAttribute("data-ui-radius", "none")
  await expect(page.locator("html")).toHaveAttribute("data-ui-border", "none")
  await expect(page.locator("html")).toHaveAttribute("data-ui-shadow", "none")
  await openFolderSettings(dialog)
  await dialog
    .getByRole("button", { name: "重置「边框」", exact: true })
    .click()
  await expect(folderBorder).toHaveCSS(
    "border-top-color",
    await dialog
      .locator('[data-appearance-preview-size="large"] [data-folder-border]')
      .evaluate((el) => getComputedStyle(el).borderTopColor)
  )
  await expect
    .poll(
      async () =>
        (
          await readStoredState<{ folderFrame: unknown }>(
            page,
            "omt.home-settings"
          )
        ).folderFrame
    )
    .toEqual({ radius: "small" })
  await page.reload()
  await expect.poll(readRadii).toEqual(updated)
  await expect(tabBorder).toHaveCSS("border-top-width", "0px")
  await expect(folder.locator(".folder-glass")).toHaveAttribute(
    "data-folder-shadow",
    "large"
  )
  await folder.getByRole("button", { name: "示例文件夹", exact: true }).click()
  const expanded = page.locator('[data-expanded-collection="folder-1"]')
  await expect(expanded).toHaveCSS("border-radius", custom.folder!)
  await expect(expanded).toHaveAttribute("data-folder-shadow", "large")
})
