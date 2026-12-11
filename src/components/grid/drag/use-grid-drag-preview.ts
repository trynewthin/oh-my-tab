import { useEffect, useMemo, useState } from "react"
import {
  placeItems,
  type GridPosition,
  type GridPositions,
} from "@/lib/grid/grid-layout"
import type { GridItem } from "@/lib/grid/types"
import {
  previewFolderTabs,
  previewTodoTasks,
  type DragSession,
  type Intent,
} from "./model"
import { resolvePreviewDrop } from "./preview-drop"

export function useGridDragPreview({
  items,
  dragging,
  intent,
  positions,
  columns,
  preview,
  previewRows,
  resizeTarget,
  folderId,
}: {
  items: GridItem[]
  dragging: DragSession | null
  intent: Intent
  positions: GridPositions
  columns: number
  preview: boolean
  previewRows?: number
  resizeTarget: { id: string } | null
  folderId: string | null
}) {
  const [settledTarget, setSettledTarget] = useState<
    | {
        id: string
        position: GridPosition
      }
    | undefined
  >(undefined)
  const gridTarget =
    dragging && intent.kind === "grid"
      ? { id: dragging.item.id, position: intent.position }
      : undefined
  const targetId = gridTarget?.id
  const targetX = gridTarget?.position.x
  const targetY = gridTarget?.position.y
  const holdPreview =
    intent.kind !== "grid" || !!intent.holdLayout || !intent.ready
  useEffect(() => {
    if (
      !targetId ||
      targetX === undefined ||
      targetY === undefined ||
      holdPreview
    ) {
      const timer = setTimeout(() => setSettledTarget(undefined), 0)
      return () => clearTimeout(timer)
    }
    const timer = setTimeout(() => {
      setSettledTarget({ id: targetId, position: { x: targetX, y: targetY } })
    }, 120)
    return () => clearTimeout(timer)
  }, [targetId, targetX, targetY, holdPreview])
  const includeFolderTab = !!(dragging?.sourceFolderId && gridTarget)
  const previewItems = useMemo(
    () => (includeFolderTab && dragging ? [...items, dragging.item] : items),
    [items, dragging, includeFolderTab]
  )
  const liveTarget =
    dragging && intent.kind === "grid" && !intent.holdLayout
      ? settledTarget
      : undefined
  const sourceFolderId = dragging?.sourceFolderId
  const placements = useMemo(() => {
    if (preview && liveTarget) {
      // Preview runs the drop-commit resolution, so animation matches the landing.
      const resolved = resolvePreviewDrop(
        items,
        columns,
        previewRows,
        positions,
        liveTarget
      )
      if (resolved) return placeItems(items, columns, resolved)
      return placeItems(items, columns, positions)
    }
    return placeItems(
      previewItems,
      columns,
      positions,
      resizeTarget
        ? {
            id: resizeTarget.id,
            position: positions[resizeTarget.id] ?? { x: 0, y: 0 },
          }
        : liveTarget,
      resizeTarget ? [resizeTarget.id] : sourceFolderId ? [sourceFolderId] : []
    )
  }, [
    preview,
    liveTarget,
    items,
    columns,
    previewRows,
    positions,
    previewItems,
    resizeTarget,
    sourceFolderId,
  ])

  const folderIntentId =
    intent.kind === "folder" || intent.kind === "reorder"
      ? intent.folderId
      : undefined
  const folderIntentIndex = intent.kind === "reorder" ? intent.index : undefined
  const intentKind = intent.kind
  const sourceFolderIndex = dragging?.sourceFolderIndex
  const draggedId = dragging?.item.id
  const folderPreviews = useMemo(() => {
    const result = new Map<
      string,
      Extract<GridItem, { kind: "folder" }>["tabs"]
    >()
    for (const item of items) {
      if (item.kind !== "folder") continue
      if (
        item.id === folderIntentId &&
        (intentKind === "folder" || intentKind === "reorder")
      ) {
        result.set(
          item.id,
          previewFolderTabs(
            item.tabs,
            draggedId,
            folderIntentIndex ?? item.tabs.length
          )
        )
      } else if (
        item.id === sourceFolderId &&
        sourceFolderIndex !== undefined
      ) {
        result.set(
          item.id,
          previewFolderTabs(item.tabs, draggedId, sourceFolderIndex)
        )
      }
    }
    return result
  }, [
    items,
    folderIntentId,
    folderIntentIndex,
    intentKind,
    sourceFolderId,
    sourceFolderIndex,
    draggedId,
  ])
  const todoIntentId =
    intent.kind === "todo-reorder" ? intent.todoId : undefined
  const todoIntentIndex =
    intent.kind === "todo-reorder" ? intent.index : undefined
  const draggedTaskId = dragging?.todoTask?.id
  const todoPreview = useMemo(() => {
    const todo = items.find(
      (item) => item.id === todoIntentId && item.kind === "todo"
    )
    return todo?.kind === "todo" && todoIntentIndex !== undefined
      ? previewTodoTasks(todo.tasks, draggedTaskId, todoIntentIndex)
      : undefined
  }, [items, todoIntentId, todoIntentIndex, draggedTaskId])

  const expandedFolder =
    folderId === null
      ? undefined
      : items.find(
          (item): item is Extract<GridItem, { kind: "folder" }> =>
            item.id === folderId && item.kind === "folder"
        )
  const expandedTabs =
    expandedFolder === undefined
      ? undefined
      : intent.kind === "reorder" && intent.folderId === folderId
        ? previewFolderTabs(
            expandedFolder.tabs,
            dragging?.item.id,
            intent.index
          )
        : dragging?.sourceFolderId === folderId &&
            dragging.sourceFolderIndex !== undefined
          ? previewFolderTabs(
              expandedFolder.tabs,
              dragging.item.id,
              dragging.sourceFolderIndex
            )
          : undefined

  return {
    placements,
    folderPreviews,
    todoIntentId,
    todoPreview,
    expandedFolder,
    expandedTabs,
  }
}
