import type { Locator } from "@playwright/test"

export async function openStripTabSettings(dialog: Locator) {
  await dialog.getByRole("button", { name: "标签页", exact: true }).click()
}
