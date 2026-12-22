import { expect, test } from "@playwright/test"
import { readStoredState } from "../helpers/storage"

for (const [size, expectedRows] of [
  ["large", 4],
  ["tall", 9],
] as const) {
  test(`${size} folder fills its height with ${expectedRows} complete rows`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ size }) => {
        localStorage.setItem(
          "omt.onboarding",
          JSON.stringify({ state: { seen: true }, version: 0 })
        )
        localStorage.setItem(
          "omt.tab-grid",
          JSON.stringify({
            state: {
              items: [
                {
                  id: "folder",
                  kind: "folder",
                  name: "资料",
                  size,
                  color: "#6c8bd4",
                  tabs: Array.from({ length: 20 }, (_, i) => ({
                    id: String(i),
                    name: `网站 ${i + 1}`,
                    url: `https://example.com/${i}`,
                  })),
                },
              ],
              layouts: {},
            },
            version: 0,
          })
        )
      },
      { size }
    )
    await page.goto("/")
    const region = page.getByRole("region", { name: "资料内的标签" })
    await expect(region).toBeVisible()
    // Measure live row pitch: gaps can shrink while cells remain pixel-aligned.
    const geometry = await region.evaluate((element) => {
      const style = getComputedStyle(element)
      const available =
        element.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom)
      const rows = Array.from(
        element.querySelectorAll<HTMLElement>("[data-stack-row]")
      )
      const rowHeight = rows[0]?.getBoundingClientRect().height ?? 0
      const step =
        rows.length > 1
          ? rows[1].getBoundingClientRect().top -
            rows[0].getBoundingClientRect().top
          : rowHeight
      const fitted =
        step > 0
          ? Math.max(
              1,
              Math.min(
                rows.length,
                Math.floor((available - rowHeight) / step + 1e-6) + 1
              )
            )
          : rows.length
      return { available, rowHeight, step, fitted, total: rows.length }
    })
    expect(geometry.fitted).toBe(expectedRows)
    expect(geometry.rowHeight).toBe(55)
    expect((geometry.rowHeight - 1) % 9).toBeCloseTo(0, 5)
    expect(geometry.step - geometry.rowHeight).toBeLessThanOrEqual(8)
    await expect(region.getByRole("link")).toHaveCount(geometry.fitted)
    // The resize observer centers the visible rows after the preview is shown.
    await expect(async () => {
      const bounds = (await region.boundingBox())!
      const boxes = await region
        .getByRole("link")
        .evaluateAll((elements) =>
          elements.map((element) => element.getBoundingClientRect())
        )
      expect(boxes).toHaveLength(geometry.fitted)
      for (const box of boxes) {
        expect(box.top).toBeGreaterThanOrEqual(bounds.y - 0.5)
        expect(box.bottom).toBeLessThanOrEqual(bounds.y + bounds.height + 0.5)
      }
      const highest = Math.min(...boxes.map((box) => box.top))
      const lowest = Math.max(...boxes.map((box) => box.bottom))
      const padding = await region.evaluate((element) => {
        const style = getComputedStyle(element)
        return {
          top: Number.parseFloat(style.paddingTop),
          bottom: Number.parseFloat(style.paddingBottom),
        }
      })
      const contentTop = bounds.y + padding.top
      const contentBottom = bounds.y + bounds.height - padding.bottom
      expect(highest - contentTop).toBeCloseTo(contentBottom - lowest, 0)
    }).toPass({ timeout: 5_000 })
    expect(geometry.fitted).toBeGreaterThan(1)
    expect(geometry.fitted).toBeLessThan(geometry.total)
    await page.getByRole("button", { name: "资料", exact: true }).click()
    const expanded = page.getByRole("dialog", { name: "资料", exact: true })
    const expandedGrid = expanded.locator("[data-expanded-folder-grid]")
    await expect(
      expandedGrid.locator("[data-stack-row]").first()
    ).not.toHaveCSS("position", "fixed")
    const columnCount = () =>
      expandedGrid.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.split(" ").length
      )
    await expect.poll(columnCount).toBe(3)
    const expandedTab = (await expandedGrid
      .locator("[data-stack-row]")
      .first()
      .boundingBox())!
    expect(expandedTab.height).toBeCloseTo(48, 1)
    await expect
      .poll(() =>
        expandedGrid.locator("[data-stack-row]").evaluateAll((rows) =>
          rows.slice(0, 4).map((row) => {
            const effect = row.querySelector<HTMLElement>("[data-effect-style]")
            const canvas = effect?.querySelector<HTMLCanvasElement>(
              "[data-burning-canvas]"
            )
            if (!effect || !canvas) return null
            return (
              canvas.getBoundingClientRect().top -
              effect.getBoundingClientRect().top
            )
          })
        )
      )
      .toEqual([0, 0, 0, 0])
    await page.setViewportSize({ width: 390, height: 969 })
    await expect.poll(columnCount).toBe(1)
    await page.setViewportSize({ width: 1440, height: 1000 })
    await expect.poll(columnCount).toBe(3)
    const folder = page.locator('[data-grid-item-id="folder"]')
    await expanded.getByRole("button", { name: "关闭文件夹" }).click()
    await expect(expanded).toHaveCount(0)
    await expect(folder).toHaveCSS("visibility", "visible")
    await region.focus()
    await region.press("End")
    await expect(
      region.getByRole("link", { name: "网站 20", exact: true })
    ).toBeVisible()
  })
}

test("legacy compact folders retain bookmarks and their stored size", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
    localStorage.setItem(
      "omt.tab-grid",
      JSON.stringify({
        state: {
          items: [
            {
              id: "legacy",
              kind: "folder",
              name: "已有收藏",
              size: "small",
              color: "#3478f6",
              tabs: [
                { id: "saved", name: "保留的网站", url: "https://example.com" },
              ],
            },
          ],
          layouts: {},
        },
        version: 0,
      })
    )
  })
  await page.goto("/")
  await expect(
    page.getByRole("link", { name: "保留的网站", exact: true })
  ).toBeVisible()
  await expect
    .poll(async () => {
      const state = await readStoredState<{
        items: { id: string; size: string }[]
      }>(page, "omt.tab-grid")
      return state.items.find((item) => item.id === "legacy")?.size
    })
    .toBe("small")
})

for (const [size, expectedRows] of [
  ["wide", 4],
  ["wide-tall", 9],
] as const) {
  test(`${size} folder keeps two columns on the minimum-width grid`, async ({
    page,
  }) => {
    await page.addInitScript((size) => {
      localStorage.setItem(
        "omt.onboarding",
        JSON.stringify({ state: { seen: true }, version: 0 })
      )
      localStorage.setItem(
        "omt.tab-grid",
        JSON.stringify({
          state: {
            items: [
              {
                id: "wide-folder",
                kind: "folder",
                name: "双列",
                size,
                color: "#3478f6",
                tabs: Array.from({ length: 20 }, (_, i) => ({
                  id: String(i),
                  name: `链接 ${i}`,
                  url: `https://example.com/${i}`,
                })),
              },
            ],
            layouts: {},
          },
          version: 0,
        })
      )
    }, size)
    await page.goto("/")
    const folder = page.locator('[data-grid-item-id="wide-folder"]')
    await expect(folder).toHaveCSS("grid-column-end", "span 8")
    const links = folder.getByRole("link")
    await expect(links).toHaveCount(expectedRows * 2)
    await expect
      .poll(async () => {
        const a = await links.nth(0).boundingBox(),
          b = await links.nth(1).boundingBox()
        return !!a && !!b && Math.abs(a.y - b.y) < 1 && b.x > a.x
      })
      .toBe(true)
    await page.reload()
    await expect(folder).toHaveCSS("grid-column-end", "span 8")
    await page.setViewportSize({ width: 375, height: 900 })
    await expect(folder).toHaveCSS("grid-column-end", "span 8")
    await expect(links).toHaveCount(expectedRows * 2)
    await expect
      .poll(async () => {
        const a = await links.nth(0).boundingBox(),
          b = await links.nth(1).boundingBox()
        return !!a && !!b && Math.abs(a.y - b.y) < 1 && b.x > a.x
      })
      .toBe(true)
  })
}

test("folders resize by columns and single rows and keep their contents across widths", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("omt.tab-grid")) return
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
    const item = {
      id: "variable",
      kind: "folder",
      size: "large",
      name: "项目",
      color: "#458add",
      tabs: Array.from({ length: 35 }, (_, i) => ({
        id: "link" + i,
        name: "网站 " + i,
        url: "https://example.com/" + i,
      })),
    }
    localStorage.setItem(
      "omt.tab-grid",
      JSON.stringify({
        state: {
          items: [item],
          layouts: {
            16: { variable: { x: 0, y: 0 } },
            8: { variable: { x: 4, y: 0 } },
          },
        },
        version: 0,
      })
    )
  })
  await page.goto("/")
  const folder = page.locator('[data-grid-item-id="variable"]')
  await folder.getByText("项目", { exact: true }).click({ button: "right" })
  await page.getByRole("menuitem", { name: "编辑", exact: true }).click()
  const handle = folder.locator('button[aria-label="调整项目大小"]')
  const bounds = (await handle.boundingBox())!
  await page.mouse.move(
    bounds.x + bounds.width - 5,
    bounds.y + bounds.height - 5
  )
  await page.mouse.down()
  await page.mouse.move(
    bounds.x + bounds.width - 5 + 75.5,
    bounds.y + bounds.height - 5 + 75.5
  )
  await expect(folder).toHaveCSS("grid-row-end", "span 5")
  await expect(folder).toHaveCSS("grid-column-end", "span 4")
  await page.mouse.move(
    bounds.x + bounds.width - 5 + 3 * 75.5,
    bounds.y + bounds.height - 5 + 75.5,
    { steps: 10 }
  )
  await page.mouse.up()
  await expect(folder).toHaveCSS("grid-column-end", "span 8")
  await expect(folder).toHaveCSS("grid-row-end", "span 5")
  await handle.press("ArrowRight")
  await expect(folder).toHaveCSS("grid-column-end", "span 12")
  await expect(folder.locator("[data-folder-columns]")).toHaveAttribute(
    "data-folder-columns",
    "3"
  )
  await handle.press("ArrowLeft")
  await expect(folder).toHaveCSS("grid-column-end", "span 8")
  await handle.press("ArrowDown")
  await expect(folder).toHaveCSS("grid-row-end", "span 6")
  const data = async () =>
    await readStoredState<{
      items: { span: { width: number; height: number }; tabs: unknown[] }[]
      layouts: Record<number, Record<string, { x: number }>>
    }>(page, "omt.tab-grid")
  await expect
    .poll(async () => (await data()).items[0].span)
    .toEqual({ width: 8, height: 6 })
  expect((await data()).layouts[8].variable.x).toBe(0)
  await page.reload()
  await expect(folder).toHaveCSS("grid-column-end", "span 8")
  await expect(folder).toHaveCSS("grid-row-end", "span 6")
  const region = folder.getByRole("region")
  await expect(region).toHaveAttribute("data-folder-columns", "2")
  await page.screenshot({
    path: testInfo.outputPath("folder-8x6.png"),
    animations: "disabled",
  })
  await region.press("End")
  await expect(
    folder.getByRole("link", { name: "网站 34", exact: true })
  ).toBeVisible()
  await folder.getByRole("button", { name: "项目", exact: true }).click()
  await expect(
    page.getByRole("dialog", { name: "项目" }).getByRole("link")
  ).toHaveCount(35)
})

test("non-4-row folders scroll cleanly to the bottom without clipping or ghost rows, and large-radius resize handle hugs the squircle corner", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "omt.onboarding",
      JSON.stringify({ state: { seen: true }, version: 0 })
    )
    localStorage.setItem(
      "omt.theme-mode",
      JSON.stringify({ state: { theme: "dark" }, version: 0 })
    )
    localStorage.setItem(
      "omt.home-settings",
      JSON.stringify({
        state: {
          cardFrame: { radius: "large", border: "strong" },
          tabTexture: "burning",
          squareTabTexture: "burning",
        },
        version: 0,
      })
    )
    const makeTabs = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: `${prefix}-${i}`,
        name: `书签 ${i + 1}`,
        url: `https://example.com/${prefix}/${i}`,
      }))
    localStorage.setItem(
      "omt.tab-grid",
      JSON.stringify({
        state: {
          items: [
            {
              id: "five-rows",
              kind: "folder",
              name: "Workbench",
              size: "large",
              span: { width: 4, height: 5 },
              color: "#34d399",
              tabs: makeTabs("five", 8),
            },
            {
              id: "six-rows",
              kind: "folder",
              name: "SixRows",
              size: "large",
              span: { width: 4, height: 6 },
              color: "#60a5fa",
              tabs: makeTabs("six", 10),
            },
            {
              id: "handle-folder",
              kind: "folder",
              name: "Design inspiration",
              size: "large",
              color: "#a855f7",
              tabs: makeTabs("handle", 1),
            },
          ],
          layouts: {},
        },
        version: 0,
      })
    )
  })
  await page.goto("/")

  for (const [id, name, expectedVisible, total] of [
    ["five-rows", "Workbench", 5, 8],
    ["six-rows", "SixRows", 6, 10],
  ] as const) {
    const folder = page.locator(`[data-grid-item-id="${id}"]`)
    const region = folder.getByRole("region", { name: `${name}内的标签` })
    await expect(region).toBeVisible()
    await expect(region.getByRole("link")).toHaveCount(expectedVisible)
    await region.focus()
    await region.press("End")
    await expect(
      region.getByRole("link", { name: `书签 ${total}`, exact: true })
    ).toBeVisible()

    // Every visible row at the bottom must sit fully within the folder viewport
    // with no clipped bottom row and no ghost row lingering under the header.
    await expect(async () => {
      const report = await region.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        const paddingTop = Number.parseFloat(style.paddingTop)
        const paddingBottom = Number.parseFloat(style.paddingBottom)
        const contentTop = rect.top + paddingTop
        const contentBottom = rect.bottom - paddingBottom
        const rows = Array.from(
          el.querySelectorAll<HTMLElement>("[data-stack-row]")
        )
        const visible = rows
          .filter(
            (row) => Number.parseFloat(getComputedStyle(row).opacity) > 0.05
          )
          .map((row) => ({
            top: row.getBoundingClientRect().top,
            bottom: row.getBoundingClientRect().bottom,
            opacity: Number.parseFloat(getComputedStyle(row).opacity),
          }))
        return { contentTop, bottom: contentBottom, visible }
      })
      expect(report.visible).toHaveLength(expectedVisible)
      for (const row of report.visible) {
        expect(row.top).toBeGreaterThanOrEqual(report.contentTop - 0.5)
        expect(row.bottom).toBeLessThanOrEqual(report.bottom + 0.5)
        expect(row.opacity).toBeGreaterThan(0.95)
      }
      const topGap = report.visible[0].top - report.contentTop
      const bottomGap =
        report.bottom - report.visible[report.visible.length - 1].bottom
      expect(Math.abs(topGap - bottomGap)).toBeLessThanOrEqual(1.5)
    }).toPass({ timeout: 5_000 })

    await folder.screenshot({
      path: testInfo.outputPath(`${id}-bottom.png`),
      animations: "disabled",
    })
  }

  // Open edit mode on the large-radius folder and capture its resize handle.
  const handleFolder = page.locator('[data-grid-item-id="handle-folder"]')
  await handleFolder
    .getByText("Design inspiration", { exact: true })
    .click({ button: "right" })
  await page.getByRole("menuitem", { name: "编辑", exact: true }).click()
  const handle = handleFolder.locator(
    'button[aria-label="调整Design inspiration大小"]'
  )
  await expect(handle).toBeVisible()
  await handleFolder.screenshot({
    path: testInfo.outputPath("folder-resize-handle-large.png"),
    animations: "disabled",
  })
})

test("folder inner tab shadows bleed cleanly on all four sides in card and expanded views", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    for (const [key, state] of Object.entries({
      "omt.onboarding": { seen: true },
      "omt.theme-mode": { theme: "light" },
      "omt.home-settings": {
        cardFrame: { radius: "large", border: "soft" },
        tabAppearance: { shadow: "large" },
        tabTexture: "topo-contour",
      },
      "omt.tab-grid": {
        items: [
          {
            id: "work",
            kind: "folder",
            name: "Work",
            size: "large",
            color: "#d97757",
            tabs: [
              { id: "t1", name: "Alpha", url: "https://example.com/1" },
              { id: "t2", name: "Beta", url: "https://example.com/2" },
              { id: "t3", name: "Gamma", url: "https://example.com/3" },
              { id: "t4", name: "Delta", url: "https://example.com/4" },
            ],
          },
        ],
        layouts: {},
      },
    }))
      localStorage.setItem(key, JSON.stringify({ state, version: 0 }))
  })
  await page.goto("/")
  const folder = page.locator('[data-grid-item-id="work"]')
  const region = folder.getByRole("region", { name: "Work内的标签" })
  await expect(region).toBeVisible()

  const measureBleed = async (container: ReturnType<typeof page.locator>) =>
    container.evaluate((viewport) => {
      const box = viewport.getBoundingClientRect()
      const rows = Array.from(
        viewport.querySelectorAll<HTMLElement>("[data-stack-row]")
      ).map((row) => row.getBoundingClientRect())
      const minLeft = Math.min(...rows.map((r) => r.left))
      const maxRight = Math.max(...rows.map((r) => r.right))
      const minTop = Math.min(...rows.map((r) => r.top))
      const maxBottom = Math.max(...rows.map((r) => r.bottom))
      return {
        left: minLeft - box.left,
        right: box.right - maxRight,
        top: minTop - box.top,
        bottom: box.bottom - maxBottom,
        scrollOverflow: viewport.scrollHeight - viewport.clientHeight,
      }
    })

  const cardBleed = await measureBleed(region)
  expect(cardBleed.left).toBeGreaterThanOrEqual(10)
  expect(cardBleed.right).toBeGreaterThanOrEqual(10)
  expect(cardBleed.top).toBeGreaterThanOrEqual(16)
  expect(cardBleed.bottom).toBeGreaterThanOrEqual(10)
  expect(cardBleed.scrollOverflow).toBeLessThanOrEqual(1)

  await folder.screenshot({
    path: testInfo.outputPath("folder-shadow-bleed-card.png"),
    animations: "disabled",
  })

  await folder.getByRole("button", { name: "Work", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Work", exact: true })
  const expandedRegion = dialog.getByRole("region", { name: "Work内的标签" })
  await expect(expandedRegion).toBeVisible()
  await expect(
    dialog.locator("[data-expanded-folder-grid] [data-stack-row]").first()
  ).not.toHaveCSS("position", "fixed")

  const dialogBleed = await measureBleed(expandedRegion)
  expect(dialogBleed.left).toBeGreaterThanOrEqual(16)
  expect(dialogBleed.right).toBeGreaterThanOrEqual(16)
  expect(dialogBleed.top).toBeGreaterThanOrEqual(14)
  expect(dialogBleed.bottom).toBeGreaterThanOrEqual(16)

  await dialog.screenshot({
    path: testInfo.outputPath("folder-shadow-bleed-dialog.png"),
    animations: "disabled",
  })
})
