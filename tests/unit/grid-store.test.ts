import { addFolderTab, groupItems } from "@/application/grid/folders"
import {
  importBookmarks,
  removeItems,
  saveItem,
  setAllTabDynamicEffects,
  upsertBookmark,
} from "@/application/grid/items"
import { describe, expect, it, beforeEach } from "vitest"
import { useGridStore } from "@/stores/grid-store"
import { useToastStore } from "@/stores/toast-store"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import type { FolderItem, GridItem, TabItem } from "@/lib/grid/types"

let seq = 0
const tab = (over: Partial<TabItem> = {}): TabItem => ({
  id: `t${++seq}`,
  kind: "tab",
  name: `tab${seq}`,
  url: `https://e${seq}.example/`,
  size: "small",
  color: "#6c8bd4",
  ...over,
})
function reset(items: GridItem[] = []) {
  useGridStore.setState({
    items,
    layouts: {},
    lastLayoutColumns: undefined,
  })
  useToastStore.setState({ messages: [] })
  useHomeSettingsStore.setState({ newTabsDynamicEffect: false })
}

beforeEach(() => reset())

describe("grid actions", () => {
  it("groups tabs into a new folder", () => {
    const [a, b] = [tab(), tab()]
    reset([a, b])
    useGridStore.setState({
      lastLayoutColumns: 24,
      layouts: { 24: { [a.id]: { x: 0, y: 0 }, [b.id]: { x: 4, y: 0 } } },
    })
    expect(groupItems([a.id, b.id], "工作")).toBe(true)
    const items = useGridStore.getState().items
    expect(items).toHaveLength(1)
    expect(items[0].kind).toBe("folder")
    expect(items[0].name).toBe("工作")
    expect((items[0] as FolderItem).tabs).toHaveLength(2)
  })

  it("removes items and restores them with layout on undo", () => {
    const [a, b] = [tab(), tab()]
    reset([a, b])
    useGridStore.setState({
      lastLayoutColumns: 24,
      layouts: { 24: { [a.id]: { x: 0, y: 0 }, [b.id]: { x: 4, y: 0 } } },
    })
    removeItems([a.id])
    let items = useGridStore.getState().items
    expect(items.map((i) => i.id)).toEqual([b.id])
    expect(useGridStore.getState().layouts[24][a.id]).toBeUndefined()

    const message = useToastStore.getState().messages.at(-1)
    expect(message?.action).toBeTruthy()
    message!.action!.run()

    items = useGridStore.getState().items
    expect(items.map((i) => i.id)).toEqual([a.id, b.id])
    expect(useGridStore.getState().layouts[24][a.id]).toEqual({
      x: 0,
      y: 0,
    })
  })

  it("keeps existing order and layout when undoing a middle removal", () => {
    const [a, b, c] = [tab(), tab(), tab()]
    reset([a, b, c])
    useGridStore.setState({
      lastLayoutColumns: 24,
      layouts: {
        24: {
          [a.id]: { x: 0, y: 0 },
          [b.id]: { x: 4, y: 0 },
          [c.id]: { x: 8, y: 0 },
        },
      },
    })
    removeItems([b.id])
    useToastStore.getState().messages.at(-1)!.action!.run()
    expect(useGridStore.getState().items.map((i) => i.id)).toEqual([
      a.id,
      b.id,
      c.id,
    ])
    expect(useGridStore.getState().layouts[24][b.id]).toEqual({
      x: 4,
      y: 0,
    })
  })

  it("deduplicates bookmark imports by URL", () => {
    const existing = tab({ url: "https://dup.example/" })
    reset([existing])
    const result = importBookmarks([
      { name: "dup", url: "https://dup.example/", folder: "" },
      { name: "new", url: "https://new.example/", folder: "" },
    ])
    expect(result).toEqual({ added: 1, duplicates: 1 })
    expect(useGridStore.getState().items).toHaveLength(2)
  })

  it("upserts a bookmark by URL and normalizes the address", () => {
    const existing = tab({ url: "https://site.example/", name: "old" })
    reset([existing])
    upsertBookmark("renamed", "site.example", "#ff0000")
    const items = useGridStore.getState().items
    expect(items).toHaveLength(1)
    expect(items[0].name).toBe("renamed")
    expect(items[0].color).toBe(existing.color)
    expect((items[0] as TabItem).url).toBe("https://site.example/")
  })

  it("only applies a ready icon color to newly saved bookmarks", () => {
    const child = tab({ color: "#123456" })
    const folder: FolderItem = {
      id: "folder",
      kind: "folder",
      name: "folder",
      color: "#998877",
      size: "large",
      tabs: [child],
    }
    reset([folder])
    upsertBookmark("edited", child.url, "#dd6051")
    expect(useGridStore.getState().items[0]).toMatchObject({
      ...folder,
      tabs: [{ ...child, name: "edited" }],
    })
    upsertBookmark("new", "https://new.example/", "#dd6051")
    expect(
      useGridStore.getState().items.find((item) => item.name === "new")?.color
    ).toBe("#dd6051")
    importBookmarks([
      { name: "import", url: "https://new.example/path", folder: "" },
    ])
    expect(
      useGridStore.getState().items.find((item) => item.name === "import")
        ?.color
    ).toBe("#6c8bd4")
  })

  it("creates a bookmark when no URL match exists", () => {
    reset()
    upsertBookmark("new", "https://fresh.example/")
    const items = useGridStore.getState().items
    expect(items).toHaveLength(1)
    expect(items[0].name).toBe("new")
    expect(items[0].color).toBe("#6c8bd4")
  })

  it("applies the new-tab dynamic effect default across creation paths", () => {
    useHomeSettingsStore.setState({ newTabsDynamicEffect: true })
    upsertBookmark("new", "https://fresh.example/")
    importBookmarks([
      {
        name: "Imported",
        url: "https://imported.example/",
        folder: "",
      },
    ])
    saveItem(tab({ dynamicEffect: false }))
    const folder = {
      id: "folder",
      kind: "folder",
      name: "Folder",
      size: "large",
      color: "#6c8bd4",
      tabs: [],
    } satisfies FolderItem
    saveItem(folder)
    addFolderTab("folder", {
      id: "nested",
      name: "Nested",
      url: "https://nested.example/",
      dynamicEffect: false,
    })
    const items = useGridStore.getState().items
    expect(
      items
        .filter((item) => item.kind === "tab")
        .every((item) => item.dynamicEffect === true)
    ).toBe(true)
    expect(
      (items.find((item) => item.id === "folder") as FolderItem).tabs[0]
        .dynamicEffect
    ).toBe(false)
    expect(
      (items.find((item) => item.id === "folder") as FolderItem).dynamicEffect
    ).toBe(true)
  })

  it("re-enables dynamic effects for all existing root and folder tabs", () => {
    const root = tab({ dynamicEffect: false })
    const nested = tab({ dynamicEffect: false })
    const container = {
      id: "folder",
      kind: "folder",
      name: "Folder",
      size: "large",
      color: "#6c8bd4",
      tabs: [nested],
      dynamicEffect: false,
    } satisfies FolderItem
    reset([root, container])
    setAllTabDynamicEffects(true)
    const items = useGridStore.getState().items
    expect((items[0] as TabItem).dynamicEffect).toBe(true)
    expect((items[1] as FolderItem).tabs[0].dynamicEffect).toBe(false)
    expect((items[1] as FolderItem).dynamicEffect).toBe(true)
    setAllTabDynamicEffects(false)
    const disabled = useGridStore.getState().items
    expect((disabled[0] as TabItem).dynamicEffect).toBe(false)
    expect((disabled[1] as FolderItem).dynamicEffect).toBe(false)
  })

  it("rejects bookmark upserts with empty name or invalid URL", () => {
    expect(() => upsertBookmark(" ", "https://x.example")).toThrow(
      /名称和有效网址/
    )
    expect(() => upsertBookmark("x", "not a url")).toThrow(/名称和有效网址/)
  })
})
