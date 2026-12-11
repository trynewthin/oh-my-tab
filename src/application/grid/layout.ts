import { i18n } from "@/i18n"
import {
  ensureLayoutColumns,
  placeItems,
  positionsOnly,
  type GridPositions,
} from "@/lib/grid/grid-layout"
import { useGridStore } from "@/stores/grid-store"
import { toast } from "@/stores/toast-store"

export function ensureLayout(columns: number) {
  useGridStore.projection.update(
    (state) => ensureLayoutColumns(state, columns) ?? state
  )
}

export function setLayout(columns: number, positions: GridPositions) {
  useGridStore.projection.update((state) => ({
    layouts: { ...state.layouts, [columns]: positions },
    lastLayoutColumns: columns,
  }))
}

export function tidyGrid() {
  const state = useGridStore.getState()
  const columns = state.lastLayoutColumns
  if (!columns || !state.items.length) return
  const previous = state.layouts[columns] ?? {}
  const ordered = [...state.items].sort((leftItem, rightItem) => {
    const left = previous[leftItem.id] ?? { x: 0, y: 0 }
    const right = previous[rightItem.id] ?? { x: 0, y: 0 }
    return left.y - right.y || left.x - right.x
  })
  setLayout(columns, positionsOnly(placeItems(ordered, columns, {})))
  toast(i18n.t("shell.moreActions.tidyDone"), "success", {
    label: i18n.t("shell.moreActions.undo"),
    run: () => setLayout(columns, previous),
  })
}
