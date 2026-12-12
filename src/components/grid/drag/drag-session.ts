import type { DragStartEvent } from "@dnd-kit/core"

import { transferTab } from "@/application/grid/folders"
import { setLayout } from "@/application/grid/layout"
import { transferIntoSlot, updateTodoTasks } from "@/application/grid/widgets"
import {
  placeItems,
  type GridPlacement,
  type GridPosition,
  type GridPositions,
} from "@/lib/grid/grid-layout"
import type { GridItem, TabItem, TodoTask } from "@/lib/grid/types"

import type { GridDragData } from "./drag-types"
import { reorderTodoTasks, type DragSession, type Intent } from "./model"

export function createDragSession({
  event,
  items,
  columns,
  placements,
  gridElement,
}: {
  event: DragStartEvent
  items: GridItem[]
  columns: number
  placements: Record<string, GridPlacement>
  gridElement: HTMLDivElement | null
}): DragSession | null {
  const data = event.active.data.current as GridDragData | undefined
  let item: GridItem | undefined
  let element: Element | null | undefined
  let sourceFolderId: string | undefined
  let sourceFolderIndex: number | undefined
  let sourceFolderColor: string | undefined
  let sourceFolderTexture: TabItem["texture"]
  let sourceTodoId: string | undefined
  let sourceTodoIndex: number | undefined
  let todoTask: TodoTask | undefined
  if (data?.type === "folder-tab") {
    const folder = items.find((entry) => entry.id === data.folderId)
    const tab =
      folder?.kind === "folder"
        ? folder.tabs.find((entry) => entry.id === data.tabId)
        : undefined
    if (!tab || folder?.kind !== "folder") return null
    item = {
      ...tab,
      kind: "tab",
      size: tab.size ?? "small",
      color: tab.color ?? folder.color,
    } as TabItem
    sourceFolderId = folder.id
    sourceFolderIndex = folder.tabs.findIndex(
      (entry) => entry.id === data.tabId
    )
    sourceFolderColor = folder.color
    sourceFolderTexture = folder.texture
    element = data.getElement()
  } else if (data?.type === "todo-task") {
    const todo = items.find((entry) => entry.id === data.todoId)
    todoTask =
      todo?.kind === "todo"
        ? todo.tasks.find((entry) => entry.id === data.taskId)
        : undefined
    if (!todoTask || todo?.kind !== "todo") return null
    item = {
      id: todoTask.id,
      kind: "tab",
      name: todoTask.text,
      url: "",
      size: "small",
      color: todo.color,
      texture: todo.texture,
    }
    sourceTodoId = todo.id
    sourceTodoIndex = todo.tasks.findIndex((entry) => entry.id === data.taskId)
    element = data.getElement()
  } else {
    item = items.find((entry) => entry.id === event.active.id)
    element = Array.from(gridElement?.children ?? []).find(
      (node) =>
        node.getAttribute("data-grid-item-id") === String(event.active.id)
    )
  }
  const dialog = element?.closest<HTMLElement>("[data-expanded-collection]")
  const rect = element?.getBoundingClientRect()
  if (!item || !rect) return null
  const mouse = event.activatorEvent instanceof MouseEvent
  const point = mouse
    ? {
        x: (event.activatorEvent as MouseEvent).clientX,
        y: (event.activatorEvent as MouseEvent).clientY,
      }
    : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  return {
    columns,
    item,
    width: rect.width,
    height: rect.height,
    origin: placements[sourceFolderId ?? sourceTodoId ?? item.id],
    grabOffset: { x: point.x - rect.left, y: point.y - rect.top },
    pointerOrigin: point,
    mouse,
    positions: Object.fromEntries(
      Object.entries(placements).map(([id, { x, y }]) => [id, { x, y }])
    ),
    sourceFolderId,
    sourceFolderIndex,
    sourceFolderColor,
    sourceFolderTexture,
    sourceTodoId,
    sourceTodoIndex,
    todoTask,
    sourceSurface: data?.surface,
    dialogBounds: dialog?.getBoundingClientRect(),
    dialogScale: dialog ? Number(dialog.dataset.detailScale) : undefined,
    dialogExited: false,
  }
}

export function commitDragSession({
  session,
  items,
  columns,
  visibleIntent,
  finalIntent,
  commitLayout,
  resolveDrop,
}: {
  session: DragSession
  items: GridItem[]
  columns: number
  visibleIntent: Intent
  finalIntent: Intent
  commitLayout?: (columns: number, positions: GridPositions) => void
  resolveDrop?: (
    positions: GridPositions,
    target: { id: string; position: GridPosition }
  ) => GridPositions | null
}) {
  let action = finalIntent
  if (action.kind === "folder" && !action.ready)
    action = visibleIntent.kind === "folder" ? { kind: "none" } : visibleIntent
  if (action.kind === "grid" && session.sourceFolderId && !action.ready)
    action = { kind: "none" }
  let committed = false
  if (action.kind === "slot") {
    committed = transferIntoSlot({
      itemId: session.item.id,
      slotId: action.slotId,
      fromFolderId: session.sourceFolderId,
    })
  } else if (
    action.kind === "folder" &&
    action.ready &&
    session.item.kind === "tab"
  ) {
    transferTab({
      tabId: session.item.id,
      fromFolderId: session.sourceFolderId,
      toFolderId: action.folderId,
      columns,
    })
    committed = true
  } else if (action.kind === "reorder" && session.sourceFolderId) {
    transferTab({
      tabId: session.item.id,
      fromFolderId: session.sourceFolderId,
      toFolderId: action.folderId,
      index: action.index,
      columns,
    })
    committed = true
  } else if (
    action.kind === "todo-reorder" &&
    session.sourceTodoId &&
    session.todoTask
  ) {
    updateTodoTasks(session.sourceTodoId, (tasks) =>
      reorderTodoTasks(tasks, session.todoTask!, action.index)
    )
    committed = true
  } else if (action.kind === "grid" && action.ready) {
    if (session.sourceFolderId) {
      transferTab({
        tabId: session.item.id,
        fromFolderId: session.sourceFolderId,
        columns,
        position: action.position,
      })
      committed = true
    } else {
      const target = { id: session.item.id, position: action.position }
      const positions = resolveDrop
        ? resolveDrop(session.positions, target)
        : Object.fromEntries(
            Object.entries(
              placeItems(items, columns, session.positions, target)
            ).map(([id, { x, y }]) => [id, { x, y }])
          )
      if (positions) {
        if (commitLayout) commitLayout(columns, positions)
        else setLayout(columns, positions)
        committed = true
      }
    }
  }
  return committed
}
