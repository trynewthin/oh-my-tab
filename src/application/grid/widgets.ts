import { updateGridItem } from "@/application/grid/items"
import {
  appendButtonSlotControl,
  removeButtonSlotControl,
  transferIntoButtonSlot,
  type SlotRemoval,
  type SlotTransfer,
} from "@/lib/grid/button-slot"
import { updateTodoTasks as changeTodoTasks } from "@/lib/grid/operations"
import type { ButtonSlotControl, TodoTask } from "@/lib/grid/types"
import { isUtilityWidget, type UtilityWidgetItem } from "@/lib/widgets/types"
import { useGridStore } from "@/stores/grid-store"

export function addButtonSlotControl(id: string, control: ButtonSlotControl) {
  let added = false
  updateGridItem(id, (current) => {
    if (current.kind !== "button-slot") return current
    const next = appendButtonSlotControl(current, control)
    if (!next) return current
    added = true
    return next
  })
  return added
}

export function transferIntoSlot(move: SlotTransfer) {
  const next = transferIntoButtonSlot(useGridStore.getState(), move)
  if (!next) return false
  useGridStore.projection.update(next)
  return true
}

export function removeSlotControl(removal: SlotRemoval) {
  const next = removeButtonSlotControl(useGridStore.getState(), removal)
  if (!next) return false
  useGridStore.projection.update(next)
  return true
}

export function updateTodoTasks(
  id: string,
  change: (tasks: TodoTask[]) => TodoTask[]
) {
  useGridStore.projection.update((state) => ({
    items: changeTodoTasks(state.items, id, change),
  }))
}

/** Read current state at mutation time; never resurrect a removed widget. */
export function updateUtilityWidget(
  id: string,
  change: (item: UtilityWidgetItem) => UtilityWidgetItem
) {
  updateGridItem(id, (current) =>
    isUtilityWidget(current) ? change(current) : current
  )
}
