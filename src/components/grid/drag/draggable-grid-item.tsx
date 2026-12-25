import {
  cardFrameAttributes,
  useCardFrame,
} from "@/components/grid/shared/use-card-frame"
import { cardScope } from "@/lib/appearance/card-frame"
import { useDraggable } from "@dnd-kit/core"
import { useCallback, type ComponentType } from "react"
import type { GridPlacement } from "@/lib/grid/grid-layout"
import { useGridMotion } from "./use-grid-motion"
import GridSelectionItem from "@/components/grid/grid-selection-item"
import type { TileRendererProps } from "@/components/grid/shared/tile-renderer-props"
import type { GridItem, TabEntry, TodoTask } from "@/lib/grid/types"
import { getComponentDefinition } from "@/lib/grid/registry"
import { useTranslation } from "react-i18next"
import GridItemContextMenu from "@/components/grid/grid-item-context-menu"
import GridResizeHandle, { type GridResizeControls } from "./grid-resize-handle"
import { useGridResizeMotion } from "./use-grid-resize-motion"

export default function DraggableGridItem({
  item,
  onOpen,
  onEdit,
  placement,
  dropProgress,
  folderTabs,
  todoTasks,
  interactive = true,
  resize,
  selection,
  bulkMoving = false,
  onAnchorChange,
  onAddControl,
  onRemoveControl,
  Tile,
}: {
  Tile: ComponentType<TileRendererProps>
  dropProgress?: number
  folderTabs?: TabEntry[]
  todoTasks?: TodoTask[]
  placement: GridPlacement
  item: GridItem
  onOpen: (item: GridItem) => void
  onEdit: (item: GridItem) => void
  // Preview grids keep drag+FLIP but drop the context menu and dialog hooks.
  interactive?: boolean
  resize?: GridResizeControls
  bulkMoving?: boolean
  selection?: {
    selected: boolean
    onToggle: () => void
    label: string
  }
  onAnchorChange?: (element: HTMLElement | null) => void
  onAddControl?: () => void
  onRemoveControl?: (controlId: string, anchor: HTMLElement) => void
}) {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: item.id,
    disabled: !!resize || !!selection,
  })

  const { surface } = getComponentDefinition(item.kind)
  const border = surface.frameBorder
  const frame = useCardFrame(cardScope(item))

  const setAnchor = useCallback(
    (element: HTMLElement | null) => {
      setNodeRef(element)
      onAnchorChange?.(element)
    },
    [setNodeRef, onAnchorChange]
  )
  const motionRef = useGridMotion(
    placement,
    isDragging || bulkMoving,
    setAnchor
  )
  const visualRef = useGridResizeMotion(
    placement,
    resize?.columnStep ?? 0,
    resize?.rowStep ?? 0
  )
  const open = useCallback(() => onOpen(item), [onOpen, item])
  const edit = useCallback(() => onEdit(item), [onEdit, item])

  const tile = (
    <article
      ref={motionRef}
      data-grid-item-id={item.id}
      {...cardFrameAttributes(frame)}
      data-grid-editing={resize ? "" : undefined}
      {...attributes}
      role="group"
      aria-label={t("grid.chrome.dragItem", { name: item.name })}
      className={`group relative isolate min-w-0 rounded-(--ui-radius-tile) outline-none ${resize || selection ? "cursor-default" : "cursor-grab"} ${isDragging ? "invisible" : "focus-visible:ring-2 focus-visible:ring-ring"}`}
      style={{
        gridColumn: `${placement.x + 1} / span ${placement.width}`,
        gridRow: `${placement.y + 1} / span ${placement.height}`,
      }}
      onMouseDownCapture={(event) => {
        if (resize || selection) return
        if (event.button === 0 && item.kind === "search-minimal")
          listeners?.onMouseDown?.(event)
      }}
      onMouseDown={(event) => {
        if (resize || selection) return
        if (event.button !== 0 || item.kind === "search-minimal") return
        listeners?.onMouseDown?.(event)
      }}
      onKeyDown={(event) => {
        if (resize || selection) return
        if (event.target === event.currentTarget) listeners?.onKeyDown?.(event)
      }}
      onContextMenuCapture={(event) => {
        if (selection) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      <div
        ref={visualRef}
        data-grid-resize-surface
        data-card-shadow={border === "visible" ? frame?.shadow : undefined}
        className={`relative h-full w-full origin-top-left rounded-[inherit] ${border === "inset" ? "border border-transparent" : border === "visible" ? "border border-ui-border-tile" : ""}`}
        style={
          border === "visible"
            ? { borderWidth: "var(--ui-tile-border-width)" }
            : undefined
        }
      >
        <div
          data-grid-item-content
          inert={
            selection || (resize && item.kind !== "button-slot")
              ? true
              : undefined
          }
          className={`relative h-full rounded-[inherit] transition-transform duration-200 ease-out motion-reduce:transition-none ${isDragging ? "hidden" : ""}`}
          style={{
            transform:
              dropProgress !== undefined
                ? `scale(${1 + dropProgress * 0.04})`
                : undefined,
          }}
        >
          <Tile
            item={item}
            onOpen={open}
            preview={!interactive}
            effectScope={interactive ? "home" : "preview"}
            editing={!!resize}
            onAddControl={onAddControl}
            onRemoveControl={onRemoveControl}
            folderTabs={folderTabs}
            todoTasks={todoTasks}
          />
        </div>
        {selection && (
          <GridSelectionItem
            item={item}
            selected={selection.selected}
            onToggle={selection.onToggle}
            selectAriaLabel={selection.label}
          />
        )}
        {resize && (
          <GridResizeHandle item={item} placement={placement} {...resize} />
        )}
      </div>
    </article>
  )

  if (!interactive) return tile

  return (
    <GridItemContextMenu item={item} onEdit={edit}>
      {tile}
    </GridItemContextMenu>
  )
}
