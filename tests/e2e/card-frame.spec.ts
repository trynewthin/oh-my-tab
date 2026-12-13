import { expect, test } from "@playwright/test"
import { openCardStyle } from "../helpers/settings"
import { readStoredState } from "../helpers/storage"

test("a previous UI radius and border are copied once and stay independent after reloading", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const tab = {
      kind: "tab",
      id: "t",
      size: "small",
      name: "Example",
      url: "https://example.com",
      color: "#735ad4",
    }
    const folder = {
      kind: "folder",
      id: "f",
      size: "large",
      name: "Collection",
      color: "#735ad4",
      tabs: [{ id: "child", name: "Inside", url: "https://inside.example" }],
    }
    for (const [key, state] of Object.entries({
      "omt.theme-mode": {
        theme: "light",
        uiRadius: "none",
        uiBorder: "none",
        uiShadow: "strong",
      },
      "omt.home-settings": {
        tabAppearance: { shadow: "medium" },
        folderShadow: "large",
      },
      "omt.onboarding": { seen: true },
      "omt.tab-grid": { items: [tab, folder], layouts: {} },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  })
  await page.goto("/")
  const tab = page.locator('[data-grid-item-id="t"]')
  const folder = page.locator('[data-grid-item-id="f"]')
  await expect(tab).toHaveCSS("border-radius", "0px")
  await expect(folder.locator("[data-folder-border]")).toHaveCSS(
    "border-top-width",
    "0px"
  )
  await expect(folder.locator(".folder-glass")).toHaveAttribute(
    "data-folder-shadow",
    "large"
  )
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await dialog.getByRole("button", { name: "全局样式", exact: true }).click()
  for (const label of ["圆角", "边框", "阴影"]) {
    await dialog
      .getByRole("tablist", { name: label, exact: true })
      .getByRole("tab", { name: "中", exact: true })
      .click()
  }
  await expect
    .poll(
      async () =>
        (
          await readStoredState<{
            uiRadius: string
            uiBorder: string
            uiShadow: string
          }>(page, "omt.theme-mode")
        ).uiShadow
    )
    .toBe("medium")
  await page.reload()
  await expect(page.locator("html")).toHaveAttribute("data-ui-radius", "medium")
  await expect(tab.locator("[data-tab-border]")).toHaveCSS(
    "border-top-width",
    "0px"
  )
  await expect(tab).toHaveCSS("border-radius", "0px")
  await expect(folder).toHaveCSS("border-radius", "0px")
  await expect(folder.locator("[data-tab-surface]")).toHaveAttribute(
    "data-tab-shadow",
    "medium"
  )
  const rect = (await folder.boundingBox())!
  await page.mouse.move(rect.x + 15, rect.y + 10)
  await page.mouse.down()
  await page.mouse.move(rect.x + 80, rect.y + 50, { steps: 6 })
  const overlay = page.locator("[data-tab-grid-overlay]")
  await expect(overlay.locator("[data-folder-border]")).toHaveCSS(
    "border-radius",
    "0px"
  )
  await expect(overlay.locator("[data-folder-border]")).toHaveCSS(
    "border-top-width",
    "0px"
  )
  await page.keyboard.press("Escape")
  await page.mouse.up()
  await expect(overlay).toHaveCount(0)
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  await openCardStyle(dialog, "文件夹")
  await dialog
    .getByRole("button", { name: "重置「阴影」", exact: true })
    .click()
  await expect(folder.locator(".folder-glass")).toHaveAttribute(
    "data-folder-shadow",
    "medium"
  )
  await dialog
    .getByRole("tablist", { name: "圆角", exact: true })
    .getByRole("tab", { name: "大", exact: true })
    .click()
  await expect(folder).not.toHaveCSS("border-radius", "0px")
  await expect(folder.locator("[data-tab-surface]")).toHaveCSS(
    "border-radius",
    "0px"
  )
  await dialog.getByRole("button", { name: "重置样式", exact: true }).click()
  await page.getByRole("button", { name: "确认重置", exact: true }).click()
  await expect(folder).toHaveCSS("border-radius", "0px")
})

test("large card radius keeps shadow, border and surface clipped to the same corner curve", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.theme-mode": { theme: "light" },
      "omt.home-settings": {
        cardFrame: { radius: "large", border: "strong" },
        tabAppearance: { shadow: "large" },
        squareTabAppearance: { shadow: "large" },
        tabTexture: "burning",
        squareTabTexture: "burning",
      },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  await page.getByRole("button", { name: "打开设置", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "设置", exact: true })
  await openCardStyle(dialog, "通用")

  const preview = dialog.locator("[data-appearance-preview]")
  const largeTile = preview.locator(
    '[data-appearance-preview-size="square-large"]'
  )
  await expect(largeTile).toBeVisible()
  await preview.screenshot({
    path: testInfo.outputPath("large-frame-preview.png"),
    animations: "disabled",
  })

  const frame = await largeTile.evaluate((tile) => {
    const surface = tile.querySelector<HTMLElement>("[data-tab-surface]")!
    const border = tile.querySelector<HTMLElement>("[data-tab-border]")!
    const clip = surface.firstElementChild as HTMLElement
    const surfaceStyle = getComputedStyle(surface)
    const borderStyle = getComputedStyle(border)
    const clipStyle = getComputedStyle(clip)
    return {
      surfaceRadius: surfaceStyle.borderTopLeftRadius,
      borderRadius: borderStyle.borderTopLeftRadius,
      clipRadius: clipStyle.borderTopLeftRadius,
      clipPath: clipStyle.clipPath,
      borderParentIsSurface: border.parentElement === surface,
      surfaceShadow: surfaceStyle.boxShadow,
      borderWidth: borderStyle.borderTopWidth,
    }
  })

  expect(frame.clipPath).toBe("border-box")
  expect(frame.borderParentIsSurface).toBe(true)
  expect(frame.borderRadius).toBe(frame.surfaceRadius)
  expect(frame.clipRadius).toBe(frame.surfaceRadius)
  expect(frame.surfaceShadow).not.toBe("none")
  expect(frame.borderWidth).toBe("1px")
})
