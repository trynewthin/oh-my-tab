import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react"
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core"

import { itemWidth } from "@/lib/grid/grid-layout"
import { acceptsButtonSlot } from "@/lib/grid/button-slot"
import type {
  GridPlacement,
  GridPosition,
  GridPositions,
} from "@/lib/grid/grid-layout"
import type { GridItem } from "@/lib/grid/types"
import { commitDragSession, createDragSession } from "./drag-session"
import {
  confirmedFolderDrop,
  draggedBounds,
  FOLDER_CHARGE_DURATION,
  FOLDER_RELEASE_DURATION,
  overlapRatio,
  retainedFolderDrop,
} from "./folder-drop"
import { containsPoint, gridPositionFromPoint } from "./geometry"
import {
  sameDragIntent,
  type DragSession,
  type Intent,
  type Point,
} from "./model"
import {
  readGridItemBounds,
  folderInsertionIndex,
  todoInsertionIndex,
} from "./surfaces"

const FOLDER_DROP_INSET = 0.08
const FOLDER_DROP_EXIT_INSET = 0.04

// One frame scheduler handles pointer updates and folder charge/release timing.
export function useGridDrag({
  items,
  widthColumns,
  width,
  gridGap,
  coordinateScale = 1,
  gridRef,
  pointer,
  closeFolder,
  resolvePlacements,
  commitLayout,
  resolveDrop,
}: {
  items: GridItem[]
  widthColumns: number
  width: number
  gridGap: number
  coordinateScale?: number
  gridRef: MutableRefObject<HTMLDivElement | null>
  pointer: MutableRefObject<Point | null>
  closeFolder: () => void
  /** Base placements for a column count, from the stored layout (no preview). */
  resolvePlacements: (columns: number) => Record<string, GridPlacement>
  /** Where a grid drop lands. Defaults to the application action; previews pass local state. */
  commitLayout?: (columns: number, positions: GridPositions) => void
  /** Returning null rejects the drop (tiles revert); defaults to placeItems. */
  resolveDrop?: (
    positions: GridPositions,
    target: { id: string; position: GridPosition }
  ) => GridPositions | null
}) {
  const [dragging, setDragging] = useState<DragSession | null>(null)
  const sessionRef = useRef<DragSession | null>(null)
  const [intent, setIntent] = useState<Intent>({ kind: "none" })
  const intentRef = useRef<Intent>({ kind: "none" })
  const [heldLayout, setHeldLayout] = useState<GridPositions | null>(null)
  const [dialogSuspended, setDialogSuspended] = useState(false)
  const hover = useRef<{
    folderId: string
    startedAt: number
  } | null>(null)
  const release = useRef<{
    startedAt: number
    from: number
  } | null>(null)
  const intentFrame = useRef<number | null>(null)
  const pendingDelta = useRef<Point>({ x: 0, y: 0 })
  const dropTargetIds = useMemo(
    () =>
      new Set(
        items
          .filter(
            (item) => item.kind === "folder" || item.kind === "button-slot"
          )
          .map((item) => item.id)
      ),
    [items]
  )

  const columns = dragging?.columns ?? widthColumns
  const columnStep = ((width + gridGap) / columns) * coordinateScale
  const rowStep = columnStep

  function publish(next: Intent) {
    intentRef.current = next
    setIntent((previous) => (sameDragIntent(previous, next) ? previous : next))
  }
  function clearHover() {
    if (!hover.current) return
    hover.current = null
    setHeldLayout(null)
  }
  function clearRelease() {
    release.current = null
  }
  function resetDrag() {
    cancelTimers()
    clearHover()
    clearRelease()
    sessionRef.current = null
    setDragging(null)
    publish({ kind: "none" })
    setDialogSuspended(false)
  }
  const cancelTimers = useCallback(() => {
    if (intentFrame.current !== null) cancelAnimationFrame(intentFrame.current)
    intentFrame.current = null
  }, [])
  useEffect(() => cancelTimers, [cancelTimers])

  function startDrag(event: DragStartEvent) {
    cancelTimers()
    clearHover()
    clearRelease()
    // startDrag only fires while idle, so the stored layout is the snapshot.
    const session = createDragSession({
      event,
      items,
      columns,
      placements: resolvePlacements(columns),
      gridElement: gridRef.current,
    })
    if (!session) return
    sessionRef.current = session
    setDragging(session)
  }

  function scheduleIntent(delta: Point) {
    pendingDelta.current = delta
    if (intentFrame.current !== null) return
    intentFrame.current = requestAnimationFrame(() => {
      intentFrame.current = null
      updateIntent(pendingDelta.current)
    })
  }

  function currentRelease() {
    const currentIntent = intentRef.current
    return currentIntent.kind === "grid" ||
      currentIntent.kind === "slot" ||
      currentIntent.kind === "folder" ||
      currentIntent.kind === "reorder" ||
      currentIntent.kind === "todo-reorder"
      ? currentIntent.releaseProgress
      : sessionRef.current?.sourceFolderId
        ? 0
        : 1
  }

  // releaseProgress only ever rises, so a grown overlay never shrinks mid-drag.
  function animateRelease(delta: Point) {
    const current = currentRelease()
    if (!release.current) {
      release.current = {
        startedAt: performance.now(),
        from: current,
      }
    }
    const transition = release.current
    const duration = FOLDER_RELEASE_DURATION * (1 - transition.from)
    const elapsed = performance.now() - transition.startedAt
    const amount = duration === 0 ? 1 : Math.min(1, elapsed / duration)
    const progress = transition.from + (1 - transition.from) * amount
    if (amount < 1) scheduleIntent(delta)
    else release.current = null
    return progress
  }

  function updateIntent(delta: Point) {
    const session = sessionRef.current
    const grid = gridRef.current?.getBoundingClientRect()
    if (!session || !grid) return
    const point =
      session.mouse && pointer.current
        ? pointer.current
        : {
            x: session.pointerOrigin.x + delta.x,
            y: session.pointerOrigin.y + delta.y,
          }
    if (session.sourceTodoId) {
      clearHover()
      clearRelease()
      const surface = Array.from(
        document.querySelectorAll<HTMLElement>("[data-todo-surface]")
      ).find(
        (node) =>
          node.dataset.todoId === session.sourceTodoId &&
          node.dataset.todoSurface === session.sourceSurface
      )
      const bounds = session.dialogBounds ?? surface?.getBoundingClientRect()
      publish(
        bounds && containsPoint(point, bounds)
          ? {
              kind: "todo-reorder",
              todoId: session.sourceTodoId,
              index: todoInsertionIndex(
                items,
                session.sourceTodoId,
                point,
                session
              ),
              releaseProgress: 1,
            }
          : { kind: "none" }
      )
      return
    }
    if (session.dialogBounds && !session.dialogExited) {
      if (containsPoint(point, session.dialogBounds)) {
        clearHover()
        clearRelease()
        publish({
          kind: "reorder",
          folderId: session.sourceFolderId!,
          index: folderInsertionIndex(
            items,
            session.sourceFolderId!,
            point,
            session
          ),
          releaseProgress: currentRelease(),
        })
        return
      }
      session.dialogExited = true
      setDialogSuspended(true)
    }
    const dropTargetBounds =
      session.item.kind === "tab" || session.item.kind === "button"
        ? readGridItemBounds(gridRef.current, dropTargetIds)
        : undefined
    if (session.item.kind === "tab" || session.item.kind === "button") {
      for (const target of items) {
        if (target.kind !== "button-slot") continue
        const bounds = dropTargetBounds?.get(target.id)
        if (!bounds || !containsPoint(point, bounds, 0.08, 0.08)) continue
        clearHover()
        clearRelease()
        publish(
          acceptsButtonSlot(target, session.item)
            ? {
                kind: "slot",
                slotId: target.id,
                releaseProgress: currentRelease(),
              }
            : { kind: "none" }
        )
        return
      }
    }
    if (session.sourceFolderId) {
      const sourceBounds = dropTargetBounds?.get(session.sourceFolderId)
      if (sourceBounds && containsPoint(point, sourceBounds)) {
        clearHover()
        clearRelease()
        publish({
          kind: "reorder",
          folderId: session.sourceFolderId,
          index: folderInsertionIndex(
            items,
            session.sourceFolderId,
            point,
            session
          ),
          releaseProgress: currentRelease(),
        })
        return
      }
    }
    if (session.item.kind === "tab") {
      const overlay = draggedBounds(point, session.grabOffset, {
        width: session.width,
        height: session.height,
      })
      let best: { folderId: string; color: string; ratio: number } | undefined
      for (const folder of items) {
        if (folder.kind !== "folder" || folder.id === session.sourceFolderId)
          continue
        const rect = dropTargetBounds?.get(folder.id)
        if (!rect) continue
        const ratio = overlapRatio(overlay, rect)
        const retained = hover.current?.folderId === folder.id
        if (
          !containsPoint(
            point,
            rect,
            retained ? FOLDER_DROP_EXIT_INSET : FOLDER_DROP_INSET,
            retained ? FOLDER_DROP_EXIT_INSET : FOLDER_DROP_INSET
          ) ||
          !(retained ? retainedFolderDrop(ratio) : confirmedFolderDrop(ratio))
        )
          continue
        if (!best || ratio > best.ratio)
          best = { folderId: folder.id, color: folder.color, ratio }
      }
      if (best) {
        if (hover.current?.folderId !== best.folderId) {
          hover.current = {
            folderId: best.folderId,
            startedAt: performance.now(),
          }
          const placements = resolvePlacements(columns)
          setHeldLayout(
            Object.fromEntries(
              items.map((item) => [
                item.id,
                { x: placements[item.id].x, y: placements[item.id].y },
              ])
            )
          )
        }
        const candidate = hover.current!
        const progress = Math.min(
          1,
          (performance.now() - candidate.startedAt) / FOLDER_CHARGE_DURATION
        )
        const ready = progress >= 1
        if (!ready) scheduleIntent(delta)
        // Approaching a folder never resizes the overlay: the folder glows and
        // previews the gap instead.
        clearRelease()
        publish({
          kind: "folder",
          folderId: best.folderId,
          ready,
          progress,
          releaseProgress: currentRelease(),
          color: best.color,
        })
        return
      }
    }
    clearHover()
    if (
      point.x < grid.left - 16 ||
      point.x > grid.right + 16 ||
      point.y < grid.top - 24
    ) {
      clearRelease()
      publish({ kind: "none" })
      return
    }
    const position = gridPositionFromPoint({
      point,
      grabOffset: session.grabOffset,
      bounds: grid,
      columns,
      columnStep,
      rowStep,
      itemWidth: itemWidth(session.item, columns),
    })
    const progress = animateRelease(delta)
    publish({
      kind: "grid",
      position,
      holdLayout: false,
      releaseProgress: progress,
      ready: session.sourceFolderId ? progress >= 1 : true,
    })
  }

  function finishDrag(event: DragEndEvent) {
    cancelTimers()
    const session = sessionRef.current
    if (!session) {
      resetDrag()
      return
    }
    const visibleAction = intentRef.current
    updateIntent(event.delta)
    const committed = commitDragSession({
      session,
      items,
      columns,
      visibleIntent: visibleAction,
      finalIntent: intentRef.current,
      commitLayout,
      resolveDrop,
    })
    if (committed && session.dialogExited) closeFolder()
    resetDrag()
  }

  return {
    dragging,
    intent,
    heldLayout,
    dialogSuspended,
    startDrag,
    scheduleIntent,
    finishDrag,
    resetDrag,
    cancelTimers,
  }
}
