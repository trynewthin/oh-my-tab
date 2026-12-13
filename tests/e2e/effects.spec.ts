import { openMaterialStyle, openStripTabSettings } from "../helpers/settings"
import { expect, test, type Locator } from "@playwright/test"
import { readStoredState } from "../helpers/storage"

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
    if (!localStorage.getItem("omt.home-settings"))
      localStorage.setItem(
        "omt.home-settings",
        JSON.stringify({
          state: { transitionsEnabled: true, burningAmplitude: 1 },
          version: 0,
        })
      )
  })
  await page.goto("/")
})

test("toolbar reverses an interrupted transition and honors reduced motion", async ({
  page,
}) => {
  const toggle = async () => {
    await page.getByRole("button", { name: "更多操作", exact: true }).click()
    await page.getByRole("button", { name: /^批量操作/ }).click()
  }
  const surface = page.locator('[aria-label="批量操作"]')
  await toggle()
  await expect(surface).toHaveAttribute("data-transition-phase", "visible")
  await toggle()
  await toggle()
  await expect(surface).toHaveAttribute("data-transition-phase", "visible")
  await expect(surface).toBeVisible()
  await page.emulateMedia({ reducedMotion: "reduce" })
  await toggle()
  await expect(surface).toHaveAttribute("data-transition-phase", "hidden")
  await toggle()
  await expect(surface).toHaveAttribute("data-transition-phase", "visible")
})

test("settings flame mounts with its pane and stops when hidden", async ({
  page,
}) => {
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await openStripTabSettings(dialog)
  const flame = dialog
    .locator("[data-appearance-preview] [data-effect-phase]")
    .first()
  await expect(flame).toHaveAttribute("data-effect-phase", "visible")
  await expect(flame.locator("[data-burn-cell]").first()).toBeAttached()
  await dialog.getByRole("button", { name: "主页", exact: true }).click()
  await expect(
    dialog.locator("[data-appearance-preview] [data-effect-phase]")
  ).toHaveCount(0)
  await openStripTabSettings(dialog)
  await expect(flame).toHaveAttribute("data-effect-phase", "visible")
  await expect(flame.locator("[data-burn-cell]").first()).toBeAttached()
})

test("toast disposal follows the exit lifecycle", async ({ page }) => {
  await page.getByRole("button", { name: "更多操作", exact: true }).click()
  await page.getByRole("button", { name: "添加标签", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "配置标签", exact: true })
  await dialog.getByLabel("名称", { exact: true }).fill("无效标签")
  await dialog.getByLabel("网址", { exact: true }).fill("javascript:alert(1)")
  await dialog.getByRole("button", { name: "确认添加", exact: true }).click()
  const toast = page.locator('[aria-label="操作通知"] [data-transition-phase]')
  await expect(toast).toHaveAttribute("data-transition-phase", "visible")
  await page.getByRole("button", { name: "关闭通知", exact: true }).click()
  await expect(toast).toHaveCount(0)
  await expect(dialog).toBeVisible()
})

test("material submenu opens bespoke stages, keeps stages fixed while scrolling, and toggles custom disclosures", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 960, height: 540 })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const nav = dialog.locator("aside nav")
  await nav.getByRole("button", { name: "材质", exact: true }).click()

  for (const label of [
    "像素燃烧",
    "像素燃烧 V2",
    "等高地貌",
    "水光焦散",
    "折光玻璃",
    "费尔岛针织",
  ]) {
    await expect(
      nav.getByRole("button", { name: label, exact: true })
    ).toBeVisible()
  }
  await expect(
    nav.getByRole("button", { name: "无", exact: true })
  ).toHaveCount(0)
  await expect(
    nav.getByRole("button", { name: "星轨唱片", exact: true })
  ).toHaveCount(0)

  const configuration = dialog.getByRole("region", { name: "材质配置" })
  const stage = dialog.locator("[data-material-stage]")

  // 像素燃烧：复用 4×1 书签流舞台 + 快捷档位，无多余折叠抽屉
  await nav.getByRole("button", { name: "像素燃烧", exact: true }).click()
  await expect(stage).toHaveAttribute("data-material-stage", "burning")
  await expect(stage.locator('[data-card-scene="small"]')).toHaveCount(1)
  await expect(stage.locator(".bookmark-ribbon")).toHaveCount(2)
  await expect(stage.locator('[data-effect-style="burning"]')).toHaveCount(8)
  await expect(dialog.locator("[data-material-custom-section]")).toHaveCount(0)
  await dialog.getByRole("tab", { name: "炽烈", exact: true }).click()
  await expect(dialog.getByRole("slider", { name: "燃烧幅度" })).toHaveValue(
    "1.5"
  )
  await dialog.getByRole("button", { name: "恢复像素燃烧默认值" }).click()
  await expect(dialog.getByRole("slider", { name: "燃烧幅度" })).toHaveValue(
    "1"
  )

  // 等高地貌：纯地形画布（无冗余取样卡）、默认折叠自定义参数，以及滚动参数时舞台固定在顶部
  await nav.getByRole("button", { name: "等高地貌", exact: true }).click()
  await expect(stage).toHaveAttribute("data-material-stage", "topo-contour")
  await expect(stage.getByRole("button", { name: /取样卡片/ })).toHaveCount(0)

  const customToggle = dialog.getByRole("button", { name: /自定义参数/ })
  await expect(customToggle).toHaveAttribute("aria-expanded", "false")
  await customToggle.click()
  await expect(customToggle).toHaveAttribute("aria-expanded", "true")
  await expect(dialog.getByRole("slider", { name: "等高线密度" })).toBeVisible()

  const stageTop = () =>
    stage.evaluate((element) => element.getBoundingClientRect().top)
  const fixedTop = await stageTop()
  const panelBleed = await configuration.evaluate((scroller) => {
    const panel = scroller.querySelector<HTMLElement>("[data-settings-panel]")!
    const content = scroller.closest<HTMLElement>("[data-application-content]")!
    const s = scroller.getBoundingClientRect()
    const p = panel.getBoundingClientRect()
    return {
      leftBleed: Math.round(p.left - s.left),
      rightBleed: Math.round(s.right - p.right),
      horizontalOverflow: content.scrollWidth - content.clientWidth,
    }
  })
  expect(panelBleed.leftBleed).toBeGreaterThanOrEqual(16)
  expect(panelBleed.rightBleed).toBeGreaterThanOrEqual(16)
  expect(panelBleed.horizontalOverflow).toBeLessThanOrEqual(0)
  await configuration.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect
    .poll(() => configuration.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  expect(await stageTop()).toBeCloseTo(fixedTop, 0)

  // 水光焦散：纯水光画布（无冗余取样卡）
  await nav.getByRole("button", { name: "水光焦散", exact: true }).click()
  await expect(stage).toHaveAttribute("data-material-stage", "sun-caustics")
  await expect(stage.getByRole("button", { name: /取样卡片/ })).toHaveCount(0)

  // 折光玻璃：专用色彩背景 + 卡片与控件双活体样本
  await nav.getByRole("button", { name: "折光玻璃", exact: true }).click()
  await expect(stage).toHaveAttribute("data-material-stage", "liquid-glass")
  await expect(stage.locator(".glass-preview-backdrop")).toHaveCount(1)
  await expect(stage.locator('[data-effect-style="liquid-glass"]')).toHaveCount(
    2
  )
  await expect(
    dialog.getByRole("button", { name: /自定义参数/ })
  ).toHaveAttribute("aria-expanded", "false")

  // 费尔岛针织：纯粹的可拖拽织布画布，不含多余的单元/参考线/导出按钮
  await nav.getByRole("button", { name: "费尔岛针织", exact: true }).click()
  await expect(stage).toHaveAttribute("data-material-stage", "fair-isle")
  await expect(stage.getByRole("button")).toHaveCount(0)
  await expect(dialog.getByRole("button", { name: "导出纹样" })).toHaveCount(0)
  await expect(
    dialog.getByRole("button", { name: /自定义参数/ })
  ).toHaveAttribute("aria-expanded", "false")
})

test("new materials render on tab previews and persist their parameters independently", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const styleButton = dialog.getByRole("button", { name: "选择背景样式" })
  const preview = dialog.locator("[data-appearance-preview]")
  const selectStyle = async (name: string) => {
    await styleButton.click()
    await page.getByRole("radio", { name, exact: true }).click()
    await page.keyboard.press("Escape")
  }
  const hasPaint = (canvas: Locator) =>
    canvas.evaluate((node: HTMLCanvasElement) =>
      node
        .getContext("2d")!
        .getImageData(0, 0, node.width, node.height)
        .data.some((value, index) => index % 4 === 3 && value > 0)
    )

  for (const [name, id, presetName, sliderName, value] of [
    ["等高地貌", "topo-contour", "冰川山脊", "等高线密度", "6"],
    ["水光焦散", "sun-caustics", "晶棱星芒", "光纹锐度", "1.4"],
  ] as const) {
    await openStripTabSettings(dialog)
    await selectStyle(name)
    const surfaces = preview.locator(`[data-effect-style="${id}"]`)
    await expect(surfaces).toHaveCount(5)
    await expect(surfaces.first()).toHaveAttribute(
      "data-effect-phase",
      "visible"
    )
    await expect
      .poll(() => hasPaint(surfaces.first().locator(`[data-${id}-canvas]`)))
      .toBe(true)

    await openMaterialStyle(dialog, name)
    const stageCanvas = dialog.locator(
      `[data-material-preview-stage] [data-${id}-canvas]`
    )
    await expect.poll(() => hasPaint(stageCanvas)).toBe(true)
    const dark = await stageCanvas.evaluate((node: HTMLCanvasElement) =>
      node.toDataURL()
    )
    await page.evaluate(() => document.documentElement.classList.toggle("dark"))
    await expect
      .poll(() =>
        stageCanvas.evaluate((node: HTMLCanvasElement) => node.toDataURL())
      )
      .not.toBe(dark)

    const presetCard = dialog.getByRole("button", {
      name: presetName,
      exact: true,
    })
    await expect(presetCard.locator(`[data-${id}-canvas]`)).toHaveCount(1)
    await presetCard.click()
    await expect(presetCard).toHaveAttribute("aria-pressed", "true")

    const customToggle = dialog.getByRole("button", { name: /自定义参数/ })
    await customToggle.click()
    const slider = dialog.getByRole("slider", { name: sliderName })
    await expect(slider).toHaveValue(value)
    await slider.press("End")
    await expect(presetCard).toHaveAttribute("aria-pressed", "false")
    await expect(customToggle).toContainText("已微调")
    await slider.press("ArrowLeft")
  }

  await expect
    .poll(async () => {
      const state = await readStoredState<{
        tabTexture: string
        burningAmplitude: number
        topoContour: { density: number }
        sunCaustics: { sharpness: number }
      }>(page, "omt.home-settings")
      return [
        state.tabTexture,
        state.burningAmplitude,
        state.topoContour?.density,
        state.sunCaustics?.sharpness,
      ]
    })
    .toEqual(["sun-caustics", 1, 10, 1.55])

  await page.reload()
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  await openStripTabSettings(dialog)
  await expect(styleButton).toContainText("水光焦散")
  await openMaterialStyle(dialog, "水光焦散")
  await dialog.getByRole("button", { name: /自定义参数/ }).click()
  await expect(dialog.getByRole("slider", { name: "光纹锐度" })).toHaveValue(
    "1.55"
  )
  await dialog
    .getByRole("button", { name: "恢复水光焦散默认值", exact: true })
    .click()
  await expect(dialog.getByRole("slider", { name: "光纹锐度" })).toHaveValue(
    "1"
  )
  await openMaterialStyle(dialog, "等高地貌")
  await dialog.getByRole("button", { name: /自定义参数/ }).click()
  await expect(dialog.getByRole("slider", { name: "等高线密度" })).toHaveValue(
    "10"
  )
})

test("Pixel burn V2 paints a still canvas, saves presets and resets its own parameters", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await openMaterialStyle(dialog, "像素燃烧 V2")
  await expect(
    dialog.getByRole("tab", { name: "底部升腾", exact: true })
  ).toHaveCount(0)
  const canvas = dialog.locator(
    "[data-material-preview-stage] [data-burning-v2-canvas]"
  )
  await expect(canvas).toHaveCount(1)
  const presetCard = dialog.getByRole("button", {
    name: "魔法双焰",
    exact: true,
  })
  const defaultPresetCard = dialog.getByRole("button", {
    name: "炽焰像素",
    exact: true,
  })
  const thumbnail = presetCard.locator("[data-burning-v2-canvas]")
  const pixels = (element: Locator) =>
    element.evaluate((node: HTMLCanvasElement) => node.toDataURL())
  const hasPaint = () =>
    canvas.evaluate((node: HTMLCanvasElement) =>
      node
        .getContext("2d")!
        .getImageData(0, 0, node.width, node.height)
        .data.some((value, index) => index % 4 === 3 && value > 0)
    )
  await expect(thumbnail).toHaveCount(1)
  await expect.poll(hasPaint).toBe(true)
  const light = await pixels(canvas)
  await presetCard.click()
  await expect(presetCard).toHaveAttribute("aria-pressed", "true")
  await dialog.getByRole("button", { name: /自定义参数/ }).click()
  await expect(dialog.getByRole("slider", { name: "火势活力" })).toHaveValue(
    "76"
  )
  await expect.poll(() => pixels(canvas)).not.toBe(light)
  const custom = await pixels(canvas)
  await page.evaluate(() => document.documentElement.classList.toggle("dark"))
  await expect.poll(() => pixels(canvas)).not.toBe(custom)
  await expect
    .poll(async () => {
      const state = await readStoredState<{
        burningAmplitude: number
        burningV2: { preset: string }
      }>(page, "omt.home-settings")
      return [state.burningAmplitude, state.burningV2?.preset]
    })
    .toEqual([1, "arcane-dual"])
  await dialog.getByRole("button", { name: "恢复像素燃烧 V2 默认值" }).click()
  await expect(defaultPresetCard).toHaveAttribute("aria-pressed", "true")
  await expect(dialog.getByRole("slider", { name: "火势活力" })).toHaveValue(
    "70"
  )
})
