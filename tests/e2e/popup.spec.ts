import { expect, test } from "@playwright/test"
import { readStoredState } from "../helpers/storage"

for (const [theme, effectStyle] of [
  ["light", "burning"],
  ["dark", "burning"],
  ["dark", "topo-contour"],
  ["light", "sun-caustics"],
] as const) {
  test(`popup uses shared ${effectStyle} background and opaque ${theme} controls`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ theme, effectStyle }) => {
        localStorage.setItem(
          "omt.theme-mode",
          JSON.stringify({ state: { theme }, version: 0 })
        )
        localStorage.setItem(
          "omt.home-settings",
          JSON.stringify({
            state: {
              color: "#a58bc6",
              tabTexture: effectStyle,
              burningAmplitude: 1,
              transitionsEnabled: false,
            },
            version: 0,
          })
        )
        Object.defineProperty(window, "chrome", {
          value: {
            tabs: {
              query: async () => [
                { title: "示例网页", url: "https://example.com/page" },
              ],
            },
          },
        })
      },
      { theme, effectStyle }
    )
    await page.goto("/popup.html")
    await expect(page.getByLabel("名称", { exact: true })).toHaveValue(
      "示例网页"
    )
    await expect(
      page.locator(`[data-effect-style="${effectStyle}"]`)
    ).toBeVisible()
    if (effectStyle !== "burning") {
      const canvas = page.locator(`[data-${effectStyle}-canvas]`)
      await expect
        .poll(() =>
          canvas.evaluate((node: HTMLCanvasElement) =>
            node
              .getContext("2d")!
              .getImageData(0, 0, node.width, node.height)
              .data.some((value, index) => index % 4 === 3 && value > 0)
          )
        )
        .toBe(true)
    }
    for (const name of ["名称", "链接"]) {
      const appearance = await page
        .getByLabel(name, { exact: true })
        .evaluate((node) => {
          const style = getComputedStyle(node)
          return {
            background: style.backgroundColor,
            border: style.borderColor,
            width: style.borderTopWidth,
          }
        })
      expect(appearance.background).not.toBe("rgba(0, 0, 0, 0)")
      expect(appearance.border).not.toBe("rgba(0, 0, 0, 0)")
      expect(appearance.width).toBe("1px")
    }
    await page.getByRole("button", { name: "添加", exact: true }).click()
    await expect(
      page.getByRole("button", { name: "成功", exact: true })
    ).toBeVisible()
    await expect
      .poll(async () => {
        const state = await readStoredState<{ items: { url: string }[] }>(
          page,
          "omt.tab-grid"
        )
        return state.items.some(
          (item) => item.url === "https://example.com/page"
        )
      })
      .toBe(true)
  })
}

for (const inFolder of [false, true]) {
  test(`popup updates an existing ${inFolder ? "folder" : "homepage"} bookmark without duplicates`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ inFolder }) => {
        const bookmark = {
          id: "saved",
          kind: "tab",
          name: "自定义名称",
          url: "https://example.com/",
          size: "medium",
          color: "#a58bc6",
          dynamicEffect: true,
        }
        localStorage.setItem(
          "omt.tab-grid",
          JSON.stringify({
            state: {
              items: inFolder
                ? [
                    {
                      id: "folder",
                      kind: "folder",
                      name: "资料",
                      size: "large",
                      color: "#42b883",
                      tabs: [bookmark],
                    },
                  ]
                : [bookmark],
              layouts: {
                12: { [inFolder ? "folder" : "saved"]: { x: 4, y: 3 } },
              },
            },
            version: 0,
          })
        )
        Object.defineProperty(window, "chrome", {
          value: {
            tabs: {
              query: async () => [
                { title: "网页标题", url: "https://example.com" },
              ],
            },
          },
        })
      },
      { inFolder }
    )
    await page.goto("/popup.html")
    await expect(
      page.getByRole("button", { name: "更新", exact: true })
    ).toBeVisible()
    await expect(page.getByLabel("名称", { exact: true })).toHaveValue(
      "自定义名称"
    )
    await page.getByLabel("名称", { exact: true }).fill("更新后的名称")
    await page.getByRole("button", { name: "更新", exact: true }).click()
    await expect(
      page.getByRole("button", { name: "成功", exact: true })
    ).toBeVisible()
    await expect
      .poll(async () => {
        const state = await readStoredState<{
          items: { name: string; tabs?: { name: string }[] }[]
        }>(page, "omt.tab-grid")
        const bookmark = inFolder ? state.items[0]?.tabs?.[0] : state.items[0]
        return bookmark?.name
      })
      .toBe("更新后的名称")
    const state = await readStoredState<{
      items: {
        name: string
        tabs?: {
          id: string
          name: string
          size: string
          color: string
          dynamicEffect: boolean
        }[]
        id?: string
        size?: string
        color?: string
        dynamicEffect?: boolean
      }[]
      layouts: Record<number, Record<string, { x: number; y: number }>>
    }>(page, "omt.tab-grid")
    expect(state.items).toHaveLength(1)
    const bookmark = inFolder ? state.items[0].tabs[0] : state.items[0]
    if (inFolder) expect(state.items[0].tabs).toHaveLength(1)
    expect(bookmark).toMatchObject({
      id: "saved",
      name: "更新后的名称",
      size: "medium",
      color: "#a58bc6",
      dynamicEffect: true,
    })
    expect(state.layouts[12][inFolder ? "folder" : "saved"]).toEqual({
      x: 4,
      y: 3,
    })
  })
}
