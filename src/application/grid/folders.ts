import { i18n } from "@/i18n"
import { groupComponents, resolveGroupAction } from "@/lib/grid/grouping"
import {
  addFolderTab as appendFolderTab,
  removeFolderTab as deleteFolderTab,
  setItemDynamicEffect,
  updateFolderTab as patchFolderTab,
} from "@/lib/grid/operations"
import {
  transferTab as moveTab,
  type TabTransfer,
} from "@/lib/grid/tab-transfer"
import type { TabEntry } from "@/lib/grid/types"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useTabGridStore } from "@/stores/tab-grid-store"
import { toast } from "@/stores/toast-store"

export function groupItems(ids: string[], name?: string) {
  const state = useTabGridStore.getState()
  const selected = state.items.filter((item) => ids.includes(item.id))
  const action = resolveGroupAction(selected)
  const next = groupComponents(state, ids, name)
  if (!next) return false
  useTabGridStore.projection.update(next)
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

export function addFolderTab(folderId: string, tab: TabEntry) {
  const { newTabsDynamicEffect } = useHomeSettingsStore.getState()
  useTabGridStore.projection.update((state) => {
    const items = appendFolderTab(state.items, folderId, tab)
    return {
      items: newTabsDynamicEffect
        ? setItemDynamicEffect(items, folderId, true)
        : items,
    }
  })
}

export function updateFolderTab(
  folderId: string,
  tabId: string,
  changes: Partial<Pick<TabEntry, "name" | "url" | "icon">>
) {
  useTabGridStore.projection.update((state) => {
    const folder = state.items.find((item) => item.id === folderId)
    const current =
      folder?.kind === "folder"
        ? folder.tabs.find((tab) => tab.id === tabId)
        : undefined
    if (!current) return state
    return {
      items: patchFolderTab(state.items, folderId, tabId, {
        name: current.name,
        url: current.url,
        icon: current.icon,
        ...changes,
      }),
    }
  })
}

export function removeFolderTab(folderId: string, tabId: string) {
  useTabGridStore.projection.update((state) => ({
    items: deleteFolderTab(state.items, folderId, tabId),
  }))
}

export function transferTab(move: TabTransfer) {
  useTabGridStore.projection.update((state) => moveTab(state, move))
}
