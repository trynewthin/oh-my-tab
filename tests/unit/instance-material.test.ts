import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"
import { TileRenderer } from "@/components/grid/tile-renderer"
import ComponentBackground from "@/components/grid/shared/component-background"
import { linkedShell } from "@/lib/appearance/linked-shell"
import { configSchema, defaultConfig, gridSchema } from "@/lib/data/config"
import { sanitizeState } from "@/lib/data/sanitize"
import { groupComponents } from "@/lib/grid/grouping"
import { transferTab } from "@/lib/grid/tab-transfer"
import type { FolderItem, GridItem, TabItem, TodoItem } from "@/lib/grid/types"
import { sanitizeHomeSettings } from "@/lib/home"
import { buildSurfacePalette } from "@/lib/material/surface-math"
import { homeMaterialStyles } from "@/lib/material/registry"

const color = "#9297a5"
const tab: TabItem = {
  id: "a",
  kind: "tab",
  size: "square-small",
  name: "A",
  url: "https://example.com",
  color,
  texture: "sun-caustics",
}
const folder: FolderItem = {
  id: "b",
  kind: "folder",
  size: "large",
  name: "B",
  color,
  texture: "topo-contour",
  tabs: [{ id: "inside", name: "Inside", url: tab.url, texture: "none" }],
}
const todo: TodoItem = {
  id: "c",
  kind: "todo",
  size: "large",
  name: "C",
  color,
  texture: "burning-v2",
  tasks: [{ id: "task", text: "Test", done: false }],
}

function render(item: GridItem) {
  return renderToStaticMarkup(
    createElement(TileRenderer, { item, preview: true, onOpen() {} })
  )
}

test("linked is the default and preserves explicit older folder styles", () => {
  expect(defaultConfig().home.folderStyle).toBe("linked")
  const saved = defaultConfig()
  expect(
    configSchema.parse({
      ...saved,
      home: { ...saved.home, folderStyle: undefined },
    }).home.folderStyle
  ).toBe("linked")
  expect(sanitizeHomeSettings({ folderStyle: "invalid" }).folderStyle).toBe(
    "linked"
  )
  for (const folderStyle of ["linked", "noise", "classic", "none"]) {
    expect(sanitizeHomeSettings({ folderStyle }).folderStyle).toBe(folderStyle)
    expect(
      configSchema.parse({
        ...defaultConfig(),
        home: { ...defaultConfig().home, folderStyle },
      }).home.folderStyle
    ).toBe(folderStyle)
  }
})

test("only collections use linked surfaces, including a blank material", () => {
  const background = renderToStaticMarkup(
    createElement(ComponentBackground, { color })
  )
  expect(background).toContain("folder-glass--noise")
  expect(background).toContain("folder-noise-texture")
  expect(
    render({ id: "t", kind: "template", size: "small", name: "T", color })
  ).toContain("folder-glass--noise")
  for (const coupledMaterial of homeMaterialStyles) {
    const html = renderToStaticMarkup(
      createElement(ComponentBackground, { color, coupledMaterial })
    )
    expect(html).toContain("folder-glass--linked")
    expect(html).not.toMatch(/<canvas|<svg|folder-noise|<filter/)
    expect(html.includes("folder-linked-glow")).toBe(coupledMaterial !== "none")
  }
})

test.each([true, false])(
  "linked gradients use the calibrated palette, dark=%s",
  (dark) => {
    for (const hex of [color, "#ffdd00", "#11022a", "#24bd99"]) {
      const { base, accent, wash } = buildSurfacePalette(hex, dark, "harmony")
      const topo = linkedShell("topo-contour", hex, dark, "harmony", "right-in")
      expect(topo.glow).toContain(
        `88% 14%, rgb(${base.r} ${base.g} ${base.b} / ${dark ? 0.12 : 0.075})`
      )
      expect(topo.rim).toContain(
        `rgb(${base.r} ${base.g} ${base.b} / ${dark ? 0.34 : 0.22})`
      )
      expect(topo.duration).toBeUndefined()
      const water = linkedShell(
        "sun-caustics",
        hex,
        dark,
        "harmony",
        "right-in"
      )
      expect(water.glow).toContain(
        `to bottom left, rgb(${accent.r} ${accent.g} ${accent.b} / ${dark ? 0.14 : 0.1})`
      )
      expect(water.glow).toContain(
        `rgb(${wash.r} ${wash.g} ${wash.b} / ${dark ? 0.05 : 0.035})`
      )
      const heat = linkedShell("burning", hex, dark, "harmony", "bottom-up")
      expect(heat.glow).toContain(
        `at calc(100% + 12px) 52%, rgb(${accent.r} ${accent.g} ${accent.b} / ${dark ? 0.2 : 0.12})`
      )
      expect(
        linkedShell("burning-v2", hex, dark, "harmony", "right-in")
      ).toEqual(heat)
      expect(
        linkedShell("burning-v2", hex, dark, "harmony", "bottom-up").glow
      ).toContain("at 52% calc(100% + 12px)")
      expect(linkedShell("none", hex, dark, "harmony", "right-in")).toEqual({})
    }
  }
)

test("collection shells and rows share one material while standalone tabs use their own", () => {
  expect(render(tab)).toContain('data-effect-style="sun-caustics"')
  for (const item of [folder, todo]) {
    for (const texture of [item.texture, undefined, "none"] as const) {
      const html = render({ ...item, texture })
      const expected = texture ?? defaultConfig().home.tabTexture
      expect(html).toContain("folder-glass--linked")
      if (expected !== "none")
        expect(html).toContain(`data-material="${expected}"`)
      expect(html).toContain(`data-effect-style="${expected}"`)
    }
  }
})

test("v5 backups and local recovery normalize old materials without modifying the source", () => {
  const config = defaultConfig()
  config.grid.items = [tab, folder, todo]
  expect(config.version).toBe(5)
  expect(configSchema.parse(JSON.parse(JSON.stringify(config))).grid).toEqual(
    config.grid
  )
  const legacy = {
    items: [
      { ...tab, texture: "particles" },
      {
        ...folder,
        texture: "particles",
        tabs: [{ ...folder.tabs[0], texture: "particles" }],
      },
      { ...todo, texture: "particles" },
    ],
    layouts: {},
  }
  const expected = [
    { texture: "topo-contour" },
    { texture: "topo-contour", tabs: [{ texture: "topo-contour" }] },
    { texture: "topo-contour" },
  ]
  expect(gridSchema.parse(legacy).items).toMatchObject(expected)
  expect(sanitizeState("omt.tab-grid", legacy)).toMatchObject({
    ok: true,
    state: { items: expected },
  })
  expect(legacy.items[0].texture).toBe("particles")
  const invalid = {
    ...legacy,
    items: [
      { ...folder, texture: "bad", tabs: [{ ...folder.tabs[0], texture: 42 }] },
    ],
  }
  expect(gridSchema.safeParse(invalid).success).toBe(false)
  const recovered = sanitizeState("omt.tab-grid", invalid)
  expect(recovered).toMatchObject({
    ok: true,
    state: { items: [{ id: folder.id, tabs: [{ id: "inside" }] }] },
  })
  if (recovered.ok)
    expect(JSON.stringify(recovered.state)).not.toContain("texture")
})

test("a folder round trip preserves overrides and grouping inherits the first layout item", () => {
  const grouped = transferTab(
    { items: [tab, folder], layouts: {} },
    { tabId: tab.id, toFolderId: folder.id, columns: 8 }
  )
  expect(grouped.items).toMatchObject([
    {
      texture: folder.texture,
      tabs: [{ texture: "none" }, { texture: tab.texture }],
    },
  ])
  const released = transferTab(grouped, {
    tabId: tab.id,
    fromFolderId: folder.id,
    columns: 8,
  })
  expect(released.items).toContainEqual(tab)
  const other = { ...tab, id: "other", texture: "none" as const }
  const merged = groupComponents(
    {
      items: [tab, other],
      layouts: { 8: { a: { x: 1, y: 0 }, other: { x: 0, y: 0 } } },
      lastLayoutColumns: 8,
    },
    ["a", "other"],
    "Grouped"
  )
  expect(merged?.items).toMatchObject([
    { texture: "none", tabs: [{ texture: "none" }, { texture: tab.texture }] },
  ])
})
