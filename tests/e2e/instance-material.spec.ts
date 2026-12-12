import { openFolderSettings } from "../helpers/settings"
import { expect, test, type Locator, type Page } from "@playwright/test"
import { readStoredState } from "../helpers/storage"

async function selectMaterial(page: Page, panel: Locator, name: string) {
  await panel.getByLabel("材质", { exact: true }).click()
  await page.getByRole("option", { name, exact: true }).click()
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const seed = (key: string, state: unknown) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
    }
    seed("omt.onboarding", { seen: true })
    seed("omt.theme-mode", { theme: "system" })
    seed("omt.home-settings", {
      tabTexture: "none",
      squareTabTexture: "burning",
      backgroundType: "image",
      burningV2: { direction: "bottom-up" },
    })
    seed("omt.tab-grid", {
      items: [
        {
          id: "folder",
          kind: "folder",
          name: "资料",
          size: "large",
          color: "#9297a5",
          texture: "topo-contour",
          tabs: [
            {
              id: "child",
              name: "文档",
              url: "https://example.org",
              texture: "burning",
            },
          ],
        },
        {
          id: "todo",
          kind: "todo",
          name: "清单",
          size: "large",
          color: "#8b5cf6",
          dynamicEffect: true,
          texture: "sun-caustics",
          tasks: [{ id: "task", text: "阅读", done: false }],
        },
        {
          id: "square",
          kind: "tab",
          name: "方形",
          url: "https://example.com",
          size: "square-small",
          color: "#00bbee",
        },
        {
          id: "calendar",
          kind: "calendar",
          name: "日历",
          size: "large",
          color: "#7799aa",
        },
      ],
      layouts: {},
    })
  })
  await page.goto("/")
})

test("linked shells follow theme and motion while collection rows stay independent of stored child overrides", async ({
  page,
}, testInfo) => {
  const folder = page.locator('[data-grid-item-id="folder"]')
  const todo = page.locator('[data-grid-item-id="todo"]')
  const rim = folder.locator(".folder-linked-glow")
  const water = todo.locator(".folder-linked-glow")
  await expect(
    folder.locator(".folder-glass--linked.folder-glass--blur")
  ).toHaveCount(1)
  await expect(
    page.locator('[data-grid-item-id="calendar"] .folder-glass--noise')
  ).toHaveCount(1)
  await expect(
    page.locator(".folder-glass--linked :is(canvas,svg)")
  ).toHaveCount(0)
  await expect(rim).toHaveCSS("background-image", /0\.075\)/)
  expect(
    await rim.evaluate(
      (node) => getComputedStyle(node, "::after").maskComposite
    )
  ).toMatch(/^exclude(, exclude)?$/)
  await expect(water).toHaveCSS("animation-name", "folder-linked-pulse")
  await expect(folder.locator("[data-effect-style]")).toHaveAttribute(
    "data-effect-style",
    "topo-contour"
  )
  await expect(todo.locator("[data-effect-style]")).toHaveAttribute(
    "data-effect-style",
    "sun-caustics"
  )
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(water).toHaveCSS("animation-name", "none")
  await page.screenshot({ path: testInfo.outputPath("light.png") })
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" })
  await expect(rim).toHaveCSS("background-image", /0\.12\)/)
  await page.screenshot({ path: testInfo.outputPath("dark.png") })
  await folder.getByRole("button", { name: "资料", exact: true }).click()
  const expanded = page.locator('[data-expanded-collection="folder"]')
  await expect(expanded.locator(".folder-linked-glow")).toHaveAttribute(
    "data-material",
    "topo-contour"
  )
  await expect(expanded.locator("[data-effect-style]")).toHaveAttribute(
    "data-effect-style",
    "topo-contour"
  )
  await page.keyboard.press("Escape")
  await expect(expanded).toHaveCount(0)
  await todo.getByText("清单", { exact: true }).click()
  const list = page.locator('[data-expanded-collection="todo"]')
  await expect(list.locator(".folder-linked-glow")).toHaveAttribute(
    "data-material",
    "sun-caustics"
  )
  await list.getByRole("button", { name: "添加待办", exact: true }).click()
  await expect(list.locator('[data-effect-style="sun-caustics"]')).toHaveCount(
    2
  )
})

test("editing overrides updates the live tile and returning to global keeps child materials", async ({
  page,
}) => {
  const square = page.locator('[data-grid-item-id="square"]')
  const folder = page.locator('[data-grid-item-id="folder"]')
  await expect(square.locator("[data-effect-style]")).toHaveAttribute(
    "data-effect-style",
    "burning"
  )
  await folder.getByText("资料", { exact: true }).click({ button: "right" })
  await page.getByRole("menuitem", { name: "编辑", exact: true }).click()
  const editor = page.getByRole("dialog", { name: "编辑文件夹" })
  await selectMaterial(page, editor, "像素燃烧 V2")
  await expect(folder.locator(".folder-linked-glow")).toHaveCSS(
    "background-image",
    /52% calc\(100% \+ 12px\)/
  )
  await expect(folder.locator("[data-effect-style]")).toHaveAttribute(
    "data-effect-style",
    "burning-v2"
  )
  await selectMaterial(page, editor, "跟随全局")
  await expect(folder.locator(".folder-linked-glow")).toHaveCount(0)
  await expect(folder.locator("[data-effect-style]")).toHaveAttribute(
    "data-effect-style",
    "none"
  )
  await expect
    .poll(async () => {
      const { items } = await readStoredState<{
        items: { id: string; texture?: string; tabs?: { texture?: string }[] }[]
      }>(page, "omt.tab-grid")
      const item = items.find((i) => i.id === "folder")
      return [item?.texture, item?.tabs?.[0].texture]
    })
    .toEqual([undefined, "burning"])
})

test("creation dialogs preview and save a chosen material", async ({
  page,
}) => {
  await page.getByRole("button", { name: "更多操作", exact: true }).click()
  await page.getByRole("button", { name: "添加标签", exact: true }).click()
  const tab = page.getByRole("dialog", { name: "配置标签", exact: true })
  await tab.getByLabel("名称", { exact: true }).fill("单卡")
  await tab.getByLabel("网址", { exact: true }).fill("https://example.net/")
  await selectMaterial(page, tab, "等高地貌")
  await expect(
    tab.locator(
      '[data-component-editor-preview] [data-effect-style="topo-contour"]'
    )
  ).toHaveCount(1)
  await tab.getByRole("button", { name: "确认添加" }).click()
  await expect(page.getByRole("link", { name: "单卡" })).toBeVisible()
  await page
    .locator("[data-grid-scroll]")
    .click({ button: "right", position: { x: 4, y: 4 } })
  await page.getByRole("menuitem", { name: "添加文件夹", exact: true }).click()
  const folder = page.getByRole("dialog", { name: "配置文件夹" })
  await folder.getByLabel("名称", { exact: true }).fill("收藏")
  await selectMaterial(page, folder, "水光焦散")
  await expect(folder.locator(".folder-linked-glow")).toHaveAttribute(
    "data-material",
    "sun-caustics"
  )
  await folder.getByRole("button", { name: "确认添加" }).click()
  await expect
    .poll(async () => {
      const { items } = await readStoredState<{
        items: { name: string; texture?: string }[]
      }>(page, "omt.tab-grid")
      return ["单卡", "收藏"].map(
        (name) => items.find((i) => i.name === name)?.texture
      )
    })
    .toEqual(["topo-contour", "sun-caustics"])
})

test("folder settings preview legacy styles and pause linked motion behind the panel", async ({
  page,
}) => {
  const water = page.locator('[data-grid-item-id="todo"] .folder-linked-glow')
  await expect(water).toHaveCSS("animation-play-state", "running")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const settings = page.getByRole("dialog", { name: "设置", exact: true })
  await openFolderSettings(settings)
  await expect(water).toHaveCSS("animation-play-state", "paused")
  const style = settings.getByLabel("文件夹纹理", { exact: true })
  await expect(style).toContainText("跟随标签联动")
  for (const [label, mode] of [
    ["噪点渐变", "noise"],
    ["经典光晕", "classic"],
    ["无效果", "none"],
    ["跟随标签联动", "linked"],
  ]) {
    await style.click()
    await page.getByRole("option", { name: label, exact: true }).click()
    await expect(
      settings.locator(`[data-appearance-preview] .folder-glass--${mode}`)
    ).toHaveCount(2)
  }
})
