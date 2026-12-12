import type { GridItem } from "@/lib/grid/types"
import {
  FOLDER_GAP_ID,
  TODO_GAP_ID,
} from "@/components/grid/shared/collection-gaps"
import { type Bounds, type DragSession, type Point } from "./model"

// The only module that reads the rendered grid, folder and todo surfaces from
// the DOM, keeping the drag hook free of queries. No React, stores, dnd-kit or
// mutation belongs here.
export function readGridItemBounds(
  grid: HTMLDivElement | null,
  ids: ReadonlySet<string>
): Map<string, Bounds> {
  const bounds = new Map<string, Bounds>()
  if (!grid || ids.size === 0) return bounds
  for (const element of Array.from(grid?.children ?? [])) {
    const id = element.getAttribute("data-grid-item-id")
    if (id && ids.has(id)) bounds.set(id, element.getBoundingClientRect())
  }
  return bounds
}

function isMultiColumn(surface: HTMLElement) {
  if (Number(surface.dataset.folderColumns) > 1) return true
  const grid = surface.matches("[data-expanded-collection-grid]")
    ? surface
    : surface.querySelector("[data-expanded-collection-grid]")
  return (
    !!grid && getComputedStyle(grid).gridTemplateColumns.split(" ").length > 1
  )
}

function beforeRow(point: Point, rect: DOMRect, multiColumn: boolean) {
  return multiColumn
    ? point.y < rect.top ||
        (point.y <= rect.bottom && point.x < rect.left + rect.width / 2)
    : point.y < rect.top + rect.height / 2
}

export function folderInsertionIndex(
  items: GridItem[],
  id: string,
  point: Point,
  session: DragSession
): number {
  const folder = items.find((item) => item.id === id)
  if (folder?.kind !== "folder") return 0
  const remaining = folder.tabs.filter((tab) => tab.id !== session.item.id)
  const surface = Array.from(
    document.querySelectorAll<HTMLElement>("[data-folder-surface]")
  ).find(
    (node) =>
      node.dataset.folderId === id &&
      node.dataset.folderSurface ===
        (session.dialogBounds && !session.dialogExited ? "dialog" : "preview")
  )
  if (!surface) return remaining.length
  const viewport = surface.getBoundingClientRect()
  const multiColumn = isMultiColumn(surface)
  const rows = Array.from(
    surface.querySelectorAll<HTMLElement>("[data-stack-row]")
  )
  for (const row of rows) {
    if (
      !row.dataset.tabId ||
      row.dataset.tabId === session.item.id ||
      row.dataset.tabId === FOLDER_GAP_ID ||
      row.inert
    )
      continue
    const rect = row.getBoundingClientRect()
    if (rect.bottom <= viewport.top || rect.top >= viewport.bottom) continue
    if (beforeRow(point, rect, multiColumn))
      return Math.max(
        0,
        remaining.findIndex((tab) => tab.id === row.dataset.tabId)
      )
  }
  const visible = rows.filter(
    (row) =>
      !row.inert &&
      row.dataset.tabId &&
      row.dataset.tabId !== session.item.id &&
      row.dataset.tabId !== FOLDER_GAP_ID &&
      row.getBoundingClientRect().top < viewport.bottom
  )
  const last = visible.at(-1)
  return last
    ? remaining.findIndex((tab) => tab.id === last.dataset.tabId) + 1
    : remaining.length
}

export function todoInsertionIndex(
  items: GridItem[],
  id: string,
  point: Point,
  session: DragSession
): number {
  const todo = items.find((item) => item.id === id)
  if (todo?.kind !== "todo") return 0
  const remaining = todo.tasks.filter(
    (task) => task.id !== session.todoTask?.id
  )
  const surface = Array.from(
    document.querySelectorAll<HTMLElement>("[data-todo-surface]")
  ).find(
    (node) =>
      node.dataset.todoId === id &&
      node.dataset.todoSurface === session.sourceSurface
  )
  if (!surface) return remaining.length
  const multiColumn = isMultiColumn(surface)
  const rows = Array.from(
    surface.querySelectorAll<HTMLElement>("[data-stack-row]")
  )
  for (const row of rows) {
    if (
      !row.dataset.tabId ||
      row.dataset.tabId === session.todoTask?.id ||
      row.dataset.tabId === TODO_GAP_ID
    )
      continue
    const rect = row.getBoundingClientRect()
    if (beforeRow(point, rect, multiColumn))
      return Math.max(
        0,
        remaining.findIndex((task) => task.id === row.dataset.tabId)
      )
  }
  return remaining.length
}
