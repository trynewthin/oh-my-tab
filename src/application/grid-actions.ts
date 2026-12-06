import { i18n } from "@/i18n"
import type { ImportedBookmark } from "@/lib/bookmark-import"
import { resolveGroupAction } from "@/lib/grid/grid-operations"
import { restoreItems } from "@/lib/grid/operations"
import { componentLabel } from "@/lib/grid/registry"
import type { GridItem, TabEntry } from "@/lib/grid/types"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useTabGridStore } from "@/stores/tab-grid-store"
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
  const before = useTabGridStore.getState()
  const previous = { items: before.items, layouts: before.layouts }
  const removed = before.removeItems(ids)
  if (!removed) return
  toast(describeRemoval(removed), "warning", {
    label: i18n.t("grid.notify.undo"),
    run: () => {
      useTabGridStore.projection.update((state) =>
        restoreItems(state, removed, previous)
      )
      toast(
        i18n.t("grid.notify.restoredCount", { count: removed.length }),
        "success"
      )
    },
  })
}

export function groupItems(ids: string[], name?: string) {
  const state = useTabGridStore.getState()
  const selected = state.items.filter((item) => ids.includes(item.id))
  const action = resolveGroupAction(selected)
  if (!state.groupItems(ids, name)) return false
  if (action.kind === "move") {
    const folder = selected.find((item) => item.id === action.folderId)
    toast(
      i18n.t("grid.notify.movedIntoFolder", {
        name:
          folder?.kind === "folder"
            ? folder.name
            : i18n.t("grid.component.folder.label"),
      }),
      "success"
    )
  } else {
    toast(
      i18n.t("grid.notify.createdFolder", { name: (name ?? "").trim() }),
      "success"
    )
  }
  return true
}

export function importBookmarks(bookmarks: ImportedBookmark[]) {
  return useTabGridStore
    .getState()
    .importBookmarks(bookmarks, defaultDynamicEffect())
}

export function upsertBookmark(name: string, url: string) {
  const result = useTabGridStore
    .getState()
    .upsertBookmark(name, url, defaultDynamicEffect())
  if (result.kind === "invalid")
    throw new Error(i18n.t("grid.notify.invalidBookmark"))
}

export function saveItem(item: GridItem) {
  useTabGridStore.getState().saveItem(item, defaultDynamicEffect())
}

export function addFolderTab(folderId: string, tab: TabEntry) {
  useTabGridStore.getState().addFolderTab(folderId, tab, defaultDynamicEffect())
}
