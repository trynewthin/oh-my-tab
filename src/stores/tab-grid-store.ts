import { project } from "@/lib/data/projection"
import { groupComponents } from "@/lib/grid/grid-operations"
import { mergeBookmarks, type ImportedBookmark } from "@/lib/bookmark-import"
import { ensureLayoutColumns } from "@/lib/grid/grid-layout"
import { create } from "zustand"
import { type GridItem, type TabEntry, type TodoTask } from "@/lib/grid/types"
import { sanitizePersisted } from "@/lib/grid/persisted"
import { createFolderItem, createTabItem } from "@/lib/grid/factory"
import {
  addFolderTab,
  randomizeItemColor,
  removeFolderTab,
  removeItems,
  resizeItem,
  setItemDynamicEffect,
  setAllTabDynamicEffects,
  updateFolderTab,
  updateTodoTasks,
  upsertBookmark,
  upsertItem,
  type UpsertBookmarkResult,
} from "@/lib/grid/operations"

import type { GridPositions } from "@/lib/grid/grid-layout"

import { transferTab, type TabTransfer } from "@/lib/grid/tab-transfer"
import {
  transferIntoButtonSlot,
  removeButtonSlotControl,
  type SlotRemoval,
  type SlotTransfer,
} from "@/lib/grid/button-slot"

import { randomComponentColor } from "@/lib/component-colors"

type TabGridState = {
  updateTodoTasks: (
    id: string,
    change: (tasks: TodoTask[]) => TodoTask[]
  ) => void
  lastLayoutColumns?: number
  ensureLayout: (columns: number) => void
  mockDataVersion: number
  layouts: Record<number, GridPositions>
  setLayout: (columns: number, positions: GridPositions) => void
  transferTab: (move: TabTransfer) => void
  transferIntoSlot: (move: SlotTransfer) => boolean
  removeSlotControl: (removal: SlotRemoval) => boolean
  items: GridItem[]

  setItemDynamicEffect: (id: string, enabled: boolean) => void
  setAllTabDynamicEffects: (enabled: boolean) => void
  randomizeItemColor: (id: string) => void
  resizeItem: (id: string, size: GridItem["size"]) => void
  removeItems: (ids: string[]) => GridItem[] | undefined
  groupItems: (ids: string[], name?: string) => boolean
  importBookmarks: (
    bookmarks: ImportedBookmark[],
    defaultDynamicEffect?: boolean
  ) => {
    added: number
    duplicates: number
  }
  saveItem: (item: GridItem, defaultDynamicEffect?: boolean) => void
  upsertBookmark: (
    name: string,
    url: string,
    defaultDynamicEffect?: boolean
  ) => UpsertBookmarkResult
  updateFolderTab: (
    folderId: string,
    tabId: string,
    changes: Pick<TabEntry, "name" | "url"> & { icon?: string }
  ) => void
  addFolderTab: (
    folderId: string,
    tab: TabEntry,
    defaultDynamicEffect?: boolean
  ) => void
  removeFolderTab: (folderId: string, tabId: string) => void
}

export const useTabGridStore = create<TabGridState>()(
  project(
    (set, get) => ({
      mockDataVersion: 0,
      layouts: {},
      ensureLayout: (columns) =>
        set((state) => ensureLayoutColumns(state, columns) ?? state),
      setLayout: (columns, positions) =>
        set((state) => ({
          layouts: { ...state.layouts, [columns]: positions },
          lastLayoutColumns: columns,
        })),
      items: [],
      updateTodoTasks: (id, change) =>
        set((state) => ({ items: updateTodoTasks(state.items, id, change) })),
      transferTab: (move) => set((state) => transferTab(state, move)),
      transferIntoSlot: (move) => {
        const next = transferIntoButtonSlot(get(), move)
        if (!next) return false
        set(next)
        return true
      },
      removeSlotControl: (removal) => {
        const next = removeButtonSlotControl(get(), removal)
        if (!next) return false
        set(next)
        return true
      },
      setItemDynamicEffect: (id, enabled) =>
        set((state) => ({
          items: setItemDynamicEffect(state.items, id, enabled),
        })),
      setAllTabDynamicEffects: (enabled) =>
        set((state) => ({
          items: setAllTabDynamicEffects(state.items, enabled),
        })),
      randomizeItemColor: (id) =>
        set((state) => ({
          items: randomizeItemColor(state.items, id, randomComponentColor),
        })),
      resizeItem: (id, size) =>
        set((state) => ({ items: resizeItem(state.items, id, size) })),
      removeItems: (ids) => {
        const result = removeItems(get(), ids)
        if (!result) return
        set({ items: result.items, layouts: result.layouts })
        return result.removed
      },
      groupItems: (ids, name) => {
        const next = groupComponents(get(), ids, name)
        if (!next) return false
        set(next)
        return true
      },
      importBookmarks: (bookmarks, dynamicEffect = false) => {
        const result = mergeBookmarks(get().items, bookmarks, {
          createTab: (input) => createTabItem({ ...input, dynamicEffect }),
          createFolder: (input) =>
            createFolderItem({ ...input, dynamicEffect }),
        })
        if (result.added) set({ items: result.items })
        return { added: result.added, duplicates: result.duplicates }
      },
      upsertBookmark: (name, url, dynamicEffect) => {
        const { items, result } = upsertBookmark(
          get().items,
          name,
          url,
          dynamicEffect
        )
        if (result.kind !== "invalid") set({ items })
        return result
      },
      saveItem: (item, dynamicEffect = false) =>
        set((state) => {
          const isNew = !state.items.some((existing) => existing.id === item.id)
          const next =
            isNew && item.kind === "tab" && dynamicEffect
              ? { ...item, dynamicEffect: true }
              : item
          return { items: upsertItem(state.items, next) }
        }),
      updateFolderTab: (folderId, tabId, changes) =>
        set((state) => ({
          items: updateFolderTab(state.items, folderId, tabId, changes),
        })),
      addFolderTab: (folderId, tab, dynamicEffect = false) =>
        set((state) => {
          const items = addFolderTab(state.items, folderId, tab)
          return {
            items: dynamicEffect
              ? setItemDynamicEffect(items, folderId, true)
              : items,
          }
        }),
      removeFolderTab: (folderId, tabId) =>
        set((state) => ({
          items: removeFolderTab(state.items, folderId, tabId),
        })),
    }),
    {
      section: "grid",
      // lastLayoutColumns stays tab-local: persisting it makes tabs with
      // different column counts overwrite each other in a ping-pong loop.
      partialize: ({ items, layouts, mockDataVersion }) => ({
        items,
        layouts,
        mockDataVersion,
      }),
      merge: (persisted, current) => {
        if (persisted == null) return current
        // 演示数据由应用启动流程写入，恢复时只读取已保存的数据。
        return {
          ...current,
          ...sanitizePersisted(persisted),
        }
      },
    }
  )
)
