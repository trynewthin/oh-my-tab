import type { HomeSettings } from "@/lib/home"
import {
  appendSearchShortcut,
  moveSearchShortcut,
  removeSearchShortcut,
  setSearchShortcutBoundary,
} from "@/lib/search/search-shortcuts"
import type { SearchShortcutConfig } from "@/lib/search/search-shortcuts"
import type { SystemActionId } from "@/lib/system-actions"
import type { SetHomeSettings } from "@/stores/home/types"

export function createSearchSlice(set: SetHomeSettings) {
  function updateShortcuts(
    reduce: (config: SearchShortcutConfig) => SearchShortcutConfig
  ) {
    set((state) => {
      const searchShortcuts = reduce(state.searchShortcuts)
      return searchShortcuts === state.searchShortcuts
        ? state
        : { searchShortcuts }
    })
  }

  return {
    setSearchBoxStyle: (searchBoxStyle: HomeSettings["searchBoxStyle"]) =>
      set({ searchBoxStyle }),
    addSearchShortcut: (action: SystemActionId) =>
      updateShortcuts((config) =>
        appendSearchShortcut(config, { id: crypto.randomUUID(), action })
      ),
    removeSearchShortcut: (id: string) =>
      updateShortcuts((config) => removeSearchShortcut(config, id)),
    moveSearchShortcut: (id: string, index: number) =>
      updateShortcuts((config) => moveSearchShortcut(config, id, index)),
    setSearchShortcutBoundary: (index: number) =>
      updateShortcuts((config) => setSearchShortcutBoundary(config, index)),
  }
}
