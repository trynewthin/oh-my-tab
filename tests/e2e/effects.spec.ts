import { openStripTabSettings } from "../helpers/settings"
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

test("material cards configure independent preview surfaces and enforce placement support", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.setViewportSize({ width: 900, height: 410 })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await openStripTabSettings(dialog)
  await dialog.getByRole("button", { name: "材质", exact: true }).click()
  const preview = dialog.getByRole("group", { name: "材质预览" })
  const stage = preview.locator("[data-material-preview-stage]")
  const controls = stage.locator(":scope > [data-material-preview-controls]")
  const backgroundMaterial = controls.locator(
    '[data-material-placement="background"] dd'
  )
  const catalog = dialog.getByRole("group", { name: "材质列表" })
  const materials = stage.locator(
    ":scope > :not([data-material-preview-controls]) [data-effect-style]"
  )
  const customize = controls.getByRole("button", {
    name: "自定义",
    exact: true,
  })
  const viewport = catalog.locator("[data-material-carousel-viewport]")
  const configuration = dialog.getByRole("region", { name: "材质配置" })
  const configurationScroll = () =>
    configuration.evaluate((element) => element.scrollTop)
  const none = catalog.getByRole("button", { name: "无", exact: true })
  const burningV2Card = catalog.getByRole("button", {
    name: "像素燃烧 V2",
    exact: true,
  })
  const topoCard = catalog.getByRole("button", { name: "等高地貌" })
  const starTrailsCard = catalog.getByRole("button", { name: "星轨唱片" })
  const previous = catalog.getByRole("button", { name: "上一个材质" })
  const next = catalog.getByRole("button", { name: "下一个材质" })
  const leadingOffset = async (card: Locator) => {
    const cardBox = await card.boundingBox()
    const viewportBox = await viewport.boundingBox()
    if (!cardBox || !viewportBox) return Infinity
    return Math.abs(cardBox.y - viewportBox.y)
  }

  await expect(
    catalog.getByRole("button", { name: "像素燃烧", exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await expect(customize).toHaveAttribute("aria-expanded", "false")
  await expect(controls.getByRole("combobox")).toHaveCount(0)
  await expect(stage.locator('[data-effect-style="burning"]')).toHaveCount(1)
  const frameBox = await preview
    .locator("[data-appearance-preview]")
    .boundingBox()
  const stageBox = await stage.boundingBox()
  const catalogBox = await catalog.boundingBox()
  const controlsBox = await controls.boundingBox()
  expect(
    Math.abs(
      controlsBox!.y + controlsBox!.height - (stageBox!.y + stageBox!.height)
    )
  ).toBeLessThanOrEqual(2)
  expect(catalogBox!.x).toBeGreaterThanOrEqual(frameBox!.x + frameBox!.width)
  expect(catalogBox!.y).toBeCloseTo(frameBox!.y, 0)
  expect(catalogBox!.height).toBeCloseTo(frameBox!.height, 0)

  await previous.click()
  await expect.poll(() => leadingOffset(none)).toBeLessThan(2)

  await next.click()
  await next.click()
  await expect.poll(() => leadingOffset(burningV2Card)).toBeLessThan(2)
  await viewport.hover()
  const scrollTopBeforeWheel = await configurationScroll()
  await page.mouse.wheel(0, 100)
  await expect.poll(() => leadingOffset(topoCard)).toBeLessThan(2)
  expect(await configurationScroll()).toBe(scrollTopBeforeWheel)
  await topoCard.click()
  await expect(topoCard).toHaveAttribute("aria-pressed", "true")
  await expect(stage.locator('[data-effect-style="topo-contour"]')).toHaveCount(
    1
  )
  await customize.click()
  await expect(controls.getByRole("combobox")).toHaveCount(3)

  const chooseMaterial = (placement: string) =>
    controls
      .getByRole("combobox", { name: `选择${placement}材质`, exact: true })
      .click()
  const materialOption = (name: string) =>
    page.getByRole("option", { name, exact: true })

  await chooseMaterial("背景")
  await expect(materialOption("折光玻璃")).toHaveCount(0)
  await expect(materialOption("玻璃预览背景")).toBeVisible()
  await expect(materialOption("等高地貌")).toHaveAttribute(
    "aria-selected",
    "true"
  )
  await materialOption("星轨唱片").click()

  for (const placement of ["控件", "卡片背景"]) {
    await chooseMaterial(placement)
    await expect(page.getByRole("option")).toHaveCount(2)
    await expect(materialOption("无")).toHaveAttribute("aria-selected", "true")
    await materialOption("折光玻璃").click()
  }
  const starTrailsName = backgroundMaterial.getByRole("button", {
    name: "星轨唱片",
    exact: true,
  })
  await expect(starTrailsName).toBeVisible()
  await expect(topoCard).toHaveAttribute("aria-pressed", "true")
  await expect.poll(() => leadingOffset(topoCard)).toBeLessThan(2)

  await starTrailsName.click()
  await expect(starTrailsCard).toHaveAttribute("aria-pressed", "true")
  await expect.poll(() => leadingOffset(starTrailsCard)).toBeLessThan(2)
  const starTrails = dialog.getByRole("region", { name: "星轨唱片" })
  await expect(
    starTrails.getByRole("slider", { name: "运行速度" })
  ).toBeVisible()
  await expect(backgroundMaterial).toHaveText("星轨唱片")
  await expect(
    preview.locator('[data-material-placement="card"] dd')
  ).toHaveText("折光玻璃")
  await expect(
    preview.locator('[data-material-placement="control"] dd')
  ).toHaveText("折光玻璃")
  await expect(stage.locator('[data-effect-style="star-trails"]')).toHaveCount(
    1
  )
  const controlSurfaces = controls.locator(
    '[data-material-placement], button[data-slot="button"]'
  )
  await expect(controlSurfaces).toHaveCount(6)
  await expect(
    controls.locator('[data-effect-style="liquid-glass"]')
  ).toHaveCount(6)

  const previewTop = () =>
    preview.evaluate((element) => element.getBoundingClientRect().top)
  const catalogTop = () =>
    catalog.evaluate((element) => element.getBoundingClientRect().top)
  await configuration.focus()
  await configuration.press("Home")
  await expect.poll(configurationScroll).toBe(0)
  const fixedPreviewTop = await previewTop()
  const fixedCatalogTop = await catalogTop()
  await configuration.press("End")
  await expect.poll(configurationScroll).toBeGreaterThan(0)
  expect(await previewTop()).toBeCloseTo(fixedPreviewTop, 0)
  expect(await catalogTop()).toBeCloseTo(fixedCatalogTop, 0)

  await controls.getByRole("button", { name: "收起材质列表" }).click()
  await expect(catalog).toBeHidden()
  const expandCatalog = controls.getByRole("button", { name: "展开材质列表" })
  await expect(expandCatalog).toHaveAttribute("aria-expanded", "false")
  await expect(starTrails).toBeVisible()
  await expandCatalog.click()
  await expect(catalog).toBeVisible()
  await expect(starTrailsCard).toHaveAttribute("aria-pressed", "true")

  await expect(materials).toHaveCount(3)

  const scrollable = preview.getByRole("region", { name: "可滚动的材质预览" })
  await scrollable.focus()
  const surfacePositions = () =>
    materials.evaluateAll((surfaces) =>
      surfaces.map((surface) => {
        const stage = surface.closest("[data-material-placement-preview]")!
        return (
          surface.getBoundingClientRect().top -
          stage.getBoundingClientRect().top
        )
      })
    )
  const [backgroundTop, cardTop, controlTop] = await surfacePositions()
  const controlsTop = (await controls.boundingBox())!.y
  await scrollable.press("ArrowDown")
  await expect
    .poll(() => scrollable.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(0)
  const [scrolledBackgroundTop, scrolledCardTop, scrolledControlTop] =
    await surfacePositions()
  expect(scrolledBackgroundTop).toBeLessThan(backgroundTop)
  expect(scrolledCardTop).toBeCloseTo(cardTop, 0)
  expect(scrolledControlTop).toBeCloseTo(controlTop, 0)
  expect((await controls.boundingBox())!.y).toBeCloseTo(controlsTop, 0)
  await controls.getByRole("button", { name: "重置材质预览" }).click()
  await expect(backgroundMaterial).toHaveText("等高地貌")
  await expect(
    preview.locator('[data-material-placement="card"] dd')
  ).toHaveText("无")
  await expect(
    preview.locator('[data-material-placement="control"] dd')
  ).toHaveText("无")
  await expect(topoCard).toHaveAttribute("aria-pressed", "true")
  await controls.getByRole("button", { name: "收起自定义" }).click()
  await expect(customize).toHaveAttribute("aria-expanded", "false")
  await expect(controls.getByRole("combobox")).toHaveCount(0)
  await expect(stage.locator('[data-effect-style="topo-contour"]')).toHaveCount(
    1
  )
})

test("new materials render on tab previews and persist their parameters independently", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  const catalog = dialog.getByRole("group", { name: "材质列表" })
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
    await expect(surfaces).toHaveCount(4)
    await expect(surfaces.first()).toHaveAttribute(
      "data-effect-phase",
      "visible"
    )
    await expect
      .poll(() => hasPaint(surfaces.first().locator(`[data-${id}-canvas]`)))
      .toBe(true)
    await dialog.getByRole("button", { name: "材质", exact: true }).click()
    const option = catalog.getByRole("button", { name, exact: true })
    await option.click()
    const stage = dialog.locator(
      `[data-material-preview-stage] [data-${id}-canvas]`
    )
    await expect.poll(() => hasPaint(stage)).toBe(true)
    await expect(option.locator(`[data-${id}-canvas]`)).toHaveCount(1)
    const dark = await stage.evaluate((node: HTMLCanvasElement) =>
      node.toDataURL()
    )
    await page.evaluate(() => document.documentElement.classList.toggle("dark"))
    await expect
      .poll(() => stage.evaluate((node: HTMLCanvasElement) => node.toDataURL()))
      .not.toBe(dark)
    const preset = dialog.getByRole("combobox", { name: "预设", exact: true })
    await preset.click()
    await page.getByRole("option", { name: presetName, exact: true }).click()
    const slider = dialog.getByRole("slider", { name: sliderName })
    await expect(slider).toHaveValue(value)
    await slider.press("End")
    await expect(preset).toContainText("自定义")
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
  await dialog.getByRole("button", { name: "材质", exact: true }).click()
  await catalog.getByRole("button", { name: "水光焦散", exact: true }).click()
  await expect(dialog.getByRole("slider", { name: "光纹锐度" })).toHaveValue(
    "1.55"
  )
  await dialog
    .getByRole("button", { name: "恢复水光焦散默认值", exact: true })
    .click()
  await expect(dialog.getByRole("slider", { name: "光纹锐度" })).toHaveValue(
    "1"
  )
  await catalog.getByRole("button", { name: "上一个材质", exact: true }).click()
  await catalog.getByRole("button", { name: "等高地貌", exact: true }).click()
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
  await openStripTabSettings(dialog)
  await dialog.getByRole("button", { name: "材质", exact: true }).click()
  const catalog = dialog.getByRole("group", { name: "材质列表" })
  const option = catalog.getByRole("button", {
    name: "像素燃烧 V2",
    exact: true,
  })
  await option.click()
  const thumbnail = option.locator("[data-burning-v2-canvas]")
  const canvas = dialog.locator(
    "[data-material-preview-stage] [data-burning-v2-canvas]"
  )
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
  const stillThumbnail = await pixels(thumbnail)
  const tab = dialog.getByRole("tab", { name: "底部升腾", exact: true })
  await tab.click()
  const preset = dialog.getByRole("combobox", { name: "风格预设" })
  await preset.click()
  await page.getByRole("option", { name: "魔法双焰", exact: true }).click()
  await expect(tab).toHaveAttribute("aria-selected", "true")
  await expect(dialog.getByRole("slider", { name: "火势活力" })).toHaveValue(
    "76"
  )
  await expect.poll(() => pixels(canvas)).not.toBe(light)
  await expect.poll(() => pixels(thumbnail)).not.toBe(stillThumbnail)
  const custom = await pixels(canvas)
  await page.evaluate(() => document.documentElement.classList.toggle("dark"))
  await expect.poll(() => pixels(canvas)).not.toBe(custom)
  await expect
    .poll(async () => {
      const state = await readStoredState<{
        burningAmplitude: number
        burningV2: { preset: string; direction: string }
      }>(page, "omt.home-settings")
      return [
        state.burningAmplitude,
        state.burningV2?.preset,
        state.burningV2?.direction,
      ]
    })
    .toEqual([1, "arcane-dual", "bottom-up"])
  await dialog.getByRole("button", { name: "恢复像素燃烧 V2 默认值" }).click()
  await expect(preset).toContainText("炽焰像素")
  await expect(dialog.getByRole("slider", { name: "火势活力" })).toHaveValue(
    "70"
  )
})
