import { useCardFrameAttributes } from "@/components/grid/shared/use-card-frame"
import { cardScope } from "@/lib/appearance/card-frame"
import { MaterialScaleContext } from "@/components/effects/material-scale-context"
import { Check } from "@phosphor-icons/react"
import { useMemo, type ComponentType } from "react"
import { createPortal } from "react-dom"
import {
  DragOverlay,
  defaultDropAnimationSideEffects,
  type Modifier,
} from "@dnd-kit/core"

import { itemHeight, itemWidth } from "@/lib/grid/grid-layout"
import { getComponentDefinition } from "@/lib/grid/registry"
import EffectSurface from "@/components/effects/effect-surface"
import type { TileRendererProps } from "@/components/grid/shared/tile-renderer-props"
import { mixHexColor } from "./folder-drop"
import type { DragSession, Intent } from "./model"

// Fractional translates rasterize the 8px texture cells and the icon at
// half-pixel offsets, which reads as a slide on grab and drop.
const snapToWholePixels: Modifier = ({ transform }) => ({
  ...transform,
  x: Math.round(transform.x),
  y: Math.round(transform.y),
})
const ignoreOpen = () => {}

// Floating drag preview, portalled into document.body to escape clipping.
export default function GridDragOverlay({
  dragging,
  intent,
  preview,
  columns,
  columnStep,
  rowStep,
  gridGap,
  contentScale: gridScale = 1,
  Tile,
}: {
  Tile: ComponentType<TileRendererProps>
  dragging: DragSession | null
  intent: Intent
  preview: boolean
  columns: number
  columnStep: number
  rowStep: number
  gridGap: number
  contentScale?: number
}) {
  const releaseProgress =
    dragging &&
    (intent.kind === "grid" ||
      intent.kind === "slot" ||
      intent.kind === "folder" ||
      intent.kind === "reorder" ||
      intent.kind === "todo-reorder")
      ? intent.releaseProgress
      : dragging?.sourceFolderId
        ? 0
        : 1
  const folderColor = intent.kind === "folder" ? intent.color : undefined
  const folderProgress = intent.kind === "folder" ? intent.progress : 0
  const overlayItem = useMemo(
    () =>
      !dragging
        ? undefined
        : folderColor !== undefined && dragging.item.kind === "tab"
          ? {
              ...dragging.item,
              color: mixHexColor(
                dragging.item.color,
                folderColor,
                folderProgress
              ),
            }
          : dragging.sourceFolderId &&
              dragging.sourceFolderColor &&
              dragging.item.kind === "tab"
            ? {
                ...dragging.item,
                texture:
                  releaseProgress < 1
                    ? dragging.sourceFolderTexture
                    : dragging.item.texture,
                color: mixHexColor(
                  dragging.sourceFolderColor,
                  dragging.item.color,
                  releaseProgress
                ),
              }
            : dragging.item,
    [dragging, folderColor, folderProgress, releaseProgress]
  )
  // A folder tab starts as its source row and only grows (releaseProgress);
  // grid items keep their grab size for the whole drag.
  const compactSize = dragging?.sourceFolderId
    ? { width: dragging.width, height: dragging.height }
    : undefined
  const fullWidth = dragging
    ? columnStep * itemWidth(dragging.item, columns) - gridGap
    : undefined
  const fullHeight = dragging
    ? itemHeight(dragging.item) * rowStep - gridGap
    : undefined
  const overlayWidth =
    dragging && compactSize && fullWidth !== undefined
      ? compactSize.width + (fullWidth - compactSize.width) * releaseProgress
      : dragging?.width
  const overlayHeight =
    dragging && compactSize && fullHeight !== undefined
      ? compactSize.height + (fullHeight - compactSize.height) * releaseProgress
      : dragging?.height
  const frame = useCardFrameAttributes(
    dragging?.todoTask
      ? undefined
      : dragging?.sourceFolderId && releaseProgress < 1
        ? "small"
        : cardScope(overlayItem)
  )
  const surface = dragging && getComponentDefinition(dragging.item.kind).surface
  const border = surface?.frameBorder ?? "none"
  const unclipped =
    surface?.preview === "unclipped" ||
    overlayItem?.kind === "button" ||
    overlayItem?.kind === "button-slot"
  const embeddedInput = surface?.preview === "embedded-input"
  const sourceScale = dragging?.dialogScale ?? gridScale
  const contentScale = dragging?.todoTask
    ? sourceScale
    : sourceScale + (gridScale - sourceScale) * releaseProgress
  const contentWidth =
    overlayWidth === undefined ? undefined : overlayWidth / contentScale
  const contentHeight =
    overlayHeight === undefined ? undefined : overlayHeight / contentScale

  return createPortal(
    <DragOverlay
      zIndex={1000}
      modifiers={preview ? [snapToWholePixels] : undefined}
      dropAnimation={
        dragging?.sourceFolderId ||
        (intent.kind === "folder" && intent.ready) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? null
          : {
              duration: 280,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              sideEffects: defaultDropAnimationSideEffects({
                styles: { active: { opacity: "0" } },
              }),
            }
      }
    >
      {dragging && (
        <div
          aria-hidden="true"
          data-tab-grid-overlay
          {...frame}
          className="pointer-events-none relative cursor-grabbing"
          style={{ width: overlayWidth, height: overlayHeight }}
        >
          <div
            className={`absolute top-0 left-0 isolate rounded-(--ui-radius-tile) ${unclipped ? "" : embeddedInput ? "overflow-hidden [&_[data-search-input-shell]]:border-transparent [&_[data-search-input-shell]]:ring-0" : "overflow-hidden"}`}
            style={{
              width: contentWidth,
              height: contentHeight,
              transform: `scale(${contentScale})`,
              transformOrigin: "top left",
              // No lift shadow while previewing. The settled tile's 1px border
              // must stay, or the padding box shifts and children slide.
              boxShadow:
                !preview && releaseProgress > 0 && border !== "none"
                  ? `0 10px 15px -3px rgb(0 0 0 / ${0.1 * releaseProgress}), 0 4px 6px -4px rgb(0 0 0 / ${0.1 * releaseProgress})`
                  : undefined,
              borderWidth:
                border === "none"
                  ? 0
                  : preview || releaseProgress > 0
                    ? border === "inset"
                      ? 1
                      : "var(--ui-tile-border-width)"
                    : 0,
              borderStyle: "solid",
              borderColor:
                border === "inset"
                  ? "transparent"
                  : preview
                    ? "var(--ui-border-tile)"
                    : `color-mix(in srgb, var(--ui-border-tile) ${releaseProgress * 100}%, transparent)`,
            }}
          >
            <MaterialScaleContext value={Math.max(1, contentScale)}>
              {dragging.todoTask ? (
                <div className="relative flex h-full items-center gap-2 px-3 py-2">
                  <EffectSurface
                    effectStyle={
                      dragging.item.kind === "tab"
                        ? dragging.item.texture
                        : undefined
                    }
                    color={dragging.item.color}
                    textureId={dragging.todoTask.id}
                  />
                  <span className="relative z-10 flex size-4 shrink-0 items-center justify-center rounded-sm border border-foreground/50">
                    {dragging.todoTask.done && <Check size={12} />}
                  </span>
                  <span className="relative z-10 min-w-0 flex-1 truncate text-sm font-medium">
                    {dragging.todoTask.text}
                  </span>
                </div>
              ) : (
                <Tile
                  item={overlayItem ?? dragging.item}
                  onOpen={ignoreOpen}
                  preview
                  effectScope="preview"
                  compactTab={releaseProgress < 1}
                />
              )}
            </MaterialScaleContext>
          </div>
        </div>
      )}
    </DragOverlay>,
    document.body
  )
}
