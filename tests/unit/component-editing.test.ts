import { beforeEach, expect, test } from "vitest"
import { createCatalogComponent } from "@/application/grid/catalog"
import { createTabItem } from "@/lib/grid/factory"
import { applyUtilityConfiguration } from "@/lib/widgets/model"
import { useGridStore } from "@/stores/grid-store"
import { resizeItem, updateGridItem } from "@/application/grid/items"
import { updateUtilityWidget } from "@/application/grid/widgets"

beforeEach(() => useGridStore.setState({ items: [], layouts: {} }))

test("live field updates preserve the latest resized shape", () => {
  const item = createTabItem({ name: "KEEP", url: "https://example.com" })
  useGridStore.setState({ items: [item] })
  resizeItem(item.id, "square-medium")
  updateGridItem(item.id, (current) => ({ ...current, color: "#123456" }))
  expect(useGridStore.getState().items).toEqual([
    { ...item, size: "square-medium", color: "#123456" },
  ])
})

test("closing or delayed edits cannot resurrect a removed component", () => {
  const item = createTabItem({ name: "KEEP", url: "https://example.com" })
  updateGridItem(item.id, () => {
    throw new Error("Removed item must not be edited")
  })
  expect(useGridStore.getState().items).toEqual([])
})

test("invalid updates leave the saved component untouched", () => {
  const item = createTabItem({ name: "KEEP", url: "https://example.com" })
  useGridStore.setState({ items: [item] })
  expect(() =>
    updateGridItem(item.id, (current) =>
      current.kind === "tab"
        ? { ...current, url: "javascript:alert(1)" }
        : current
    )
  ).toThrow()
  expect(useGridStore.getState().items).toEqual([item])
})

test("timer settings retain running progress updated after editing began", () => {
  const item = createCatalogComponent("pomodoro")
  if (item.kind !== "pomodoro") throw new Error("Expected timer")
  const draft = { ...item, loop: true }
  const live = {
    ...item,
    endsAt: 1_800_000_000_000,
    remainingMs: 30_000,
    completedToday: 3,
    completedOn: "2026-10-31",
  }
  useGridStore.setState({ items: [live] })
  updateUtilityWidget(item.id, (current) =>
    applyUtilityConfiguration(current, draft)
  )
  expect(useGridStore.getState().items).toEqual([{ ...live, loop: true }])
})
