import {
  placeItems,
  positionsOnly,
  reconcileLayouts,
} from "@/lib/grid/grid-layout"
import type { ResizeSize } from "@/lib/grid/resize"
import { i18n } from "@/i18n"
import {
  mergeBookmarks,
  type ImportedBookmark,
} from "@/lib/bookmarks/bookmark-import"
import { randomComponentColor } from "@/lib/appearance/component-colors"
import { createFolderItem, createTabItem } from "@/lib/grid/factory"
import {
  randomizeItemColor as randomizeColor,
  removeItems as removeGridItems,
  resizeItem as resizeGridItem,
  restoreItems,
  setAllTabDynamicEffects as setGridDynamicEffects,
  upsertBookmark as upsertGridBookmark,
  upsertItem,
} from "@/lib/grid/operations"
import { componentLabel } from "@/lib/grid/registry"
import type { GridItem } from "@/lib/grid/types"
import { validGridItem } from "@/lib/grid/validation"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useGridStore } from "@/stores/grid-store"
import { toast } from "@/stores/toast-store"

const defaultDynamicEffect = () =>
  useHomeSettingsStore.getState().newTabsDynamicEffect

function describeRemoval(removed: GridItem[]) {
  if (removed.length !== 1)
    return i18n.t("grid.notify.removedCount", { count: removed.length })
  const [item] = removed
  return i18n.t("grid.notify.removedItem", {
    label: componentLabel(item.kind, (key) => i18n.t(key)),
    name: item.name,
  })
}

export function removeItem(id: string) {
  removeItems([id])
}

export function removeItems(ids: string[]) {
  const { items, layouts } = useGridStore.getState()
  const previous = { items, layouts }
  const result = removeGridItems(previous, ids)
  if (!result) return
  const { removed } = result
  useGridStore.projection.update({
    items: result.items,
    layouts: result.layouts,
  })
  toast(describeRemoval(removed), "warning", {
    label: i18n.t("grid.notify.undo"),
    run: () => {
      useGridStore.projection.update((state) =>
        restoreItems(state, removed, previous)
      )
      toast(
        i18n.t("grid.notify.restoredCount", { count: removed.length }),
        "success"
      )
    },
  })
}

export function importBookmarks(bookmarks: ImportedBookmark[]) {
  const { items } = useGridStore.getState()
  const dynamicEffect = defaultDynamicEffect()
  const result = mergeBookmarks(items, bookmarks, {
    createTab: (input) => createTabItem({ ...input, dynamicEffect }),
    createFolder: (input) => createFolderItem({ ...input, dynamicEffect }),
  })
  if (result.added) useGridStore.projection.update({ items: result.items })
  return { added: result.added, duplicates: result.duplicates }
}

export function upsertBookmark(name: string, url: string, newColor?: string) {
  const { items, result } = upsertGridBookmark(
    useGridStore.getState().items,
    name,
    url,
    defaultDynamicEffect(),
    newColor
  )
  if (result.kind === "invalid")
    throw new Error(i18n.t("grid.notify.invalidBookmark"))
  useGridStore.projection.update({ items })
}

export function saveItem(item: GridItem) {
  const dynamicEffect = defaultDynamicEffect()
  useGridStore.projection.update((state) => {
    const isNew = !state.items.some((existing) => existing.id === item.id)
    const next =
      isNew && item.kind === "tab" && dynamicEffect
        ? { ...item, dynamicEffect: true }
        : item
    return { items: upsertItem(state.items, next) }
  })
}

export function updateGridItem(
  id: string,
  change: (item: GridItem) => GridItem
) {
  useGridStore.projection.update((state) => {
    const current = state.items.find((item) => item.id === id)
    if (!current) return state
    const next = change(current)
    if (next === current) return state
    if (
      next.id !== current.id ||
      next.kind !== current.kind ||
      !validGridItem(next)
    )
      throw new Error("Invalid component update")
    return { items: upsertItem(state.items, next) }
  })
}

export function resizeItem(id: string, size: ResizeSize, columns?: number) {
  useGridStore.projection.update((state) => {
    const items = resizeGridItem(state.items, id, size)
    const layouts = reconcileLayouts(items, state.layouts)
    if (columns !== undefined) {
      const positions = state.layouts[columns] ?? {}
      layouts[columns] = positionsOnly(
        placeItems(
          items,
          columns,
          positions,
          { id, position: positions[id] ?? { x: 0, y: 0 } },
          [id]
        )
      )
    }
    return { items, layouts }
  })
}

export function randomizeItemColor(id: string) {
  useGridStore.projection.update((state) => ({
    items: randomizeColor(state.items, id, randomComponentColor),
  }))
}

export function setAllTabDynamicEffects(enabled: boolean) {
  useGridStore.projection.update((state) => ({
    items: setGridDynamicEffects(state.items, enabled),
  }))
}
