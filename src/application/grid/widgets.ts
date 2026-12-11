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
import { useTabGridStore } from "@/stores/tab-grid-store"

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
  const next = transferIntoButtonSlot(useTabGridStore.getState(), move)
  if (!next) return false
  useTabGridStore.projection.update(next)
  return true
}

export function removeSlotControl(removal: SlotRemoval) {
  const next = removeButtonSlotControl(useTabGridStore.getState(), removal)
  if (!next) return false
  useTabGridStore.projection.update(next)
  return true
}

export function updateTodoTasks(
  id: string,
  change: (tasks: TodoTask[]) => TodoTask[]
) {
  useTabGridStore.projection.update((state) => ({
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
