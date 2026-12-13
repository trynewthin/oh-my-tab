import type { Locator } from "@playwright/test"

export async function openCardStyle(dialog: Locator, name: string) {
  const menu = dialog.getByRole("button", { name: "卡片样式", exact: true })
  if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click()
  await dialog.getByRole("button", { name, exact: true }).click()
}

export async function openStripTabSettings(dialog: Locator) {
  await openCardStyle(dialog, "通用")
}

export async function openFolderSettings(dialog: Locator) {
  await openCardStyle(dialog, "文件夹")
}

export async function openMaterialStyle(dialog: Locator, name: string) {
  const menu = dialog.getByRole("button", { name: "材质", exact: true })
  if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click()
  await dialog.getByRole("button", { name, exact: true }).click()
}
