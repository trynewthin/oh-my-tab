import { useLayoutEffect, useRef, useState } from "react"
import {
  getComponentDefinition,
  getComponentSize,
  type CatalogComponentKind,
  type GridItemSize,
} from "@/lib/grid/registry"
import { cardScope } from "@/lib/appearance/card-frame"
import {
  cardFrameAttributes,
  useCardFrame,
} from "@/components/grid/shared/use-card-frame"
import { GRID_CELL_SIZE, GRID_GAP } from "@/lib/grid/grid-layout"
import HomeSurface from "@/components/home/home-surface"
import { TileRenderer } from "./tile-renderer"
import { createCatalogComponent } from "@/application/grid/catalog"
import { canvasDimensions, resizeDots } from "@/lib/grid/dot-canvas-data"
import { useTranslation } from "react-i18next"

export default function CatalogComponentPreview({
  kind,
  size,
  detail = false,
  fill = false,
}: {
  kind: CatalogComponentKind
  size?: GridItemSize
  detail?: boolean
  fill?: boolean
}) {
  const stage = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState({ width: 0, height: 0 })
  const definition = getComponentDefinition(kind)
  const resolved = size ?? definition.defaultSize
  const frame = useCardFrame(cardScope({ kind, size: resolved }))
  const unclipped =
    kind === "button" ||
    kind === "button-slot" ||
    definition.surface.preview === "embedded-input"
  const dimensions = getComponentSize(kind, resolved)!
  const columns = dimensions.width
  const width = columns * (GRID_CELL_SIZE + GRID_GAP) - GRID_GAP
  const height = dimensions.height * (GRID_CELL_SIZE + GRID_GAP) - GRID_GAP
  const scale = Math.min(1, available.width / width, available.height / height)

  useLayoutEffect(() => {
    const node = stage.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => {
      setAvailable({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <HomeSurface
      className={`flex w-full items-center justify-center overflow-hidden ${fill ? `h-full ${detail ? "px-5 pt-8 pb-44 sm:px-8 sm:pt-10" : "p-5"}` : `rounded-2xl p-5 ${detail ? "h-64 sm:h-72" : "h-44"}`}`}
    >
      <div
        ref={stage}
        data-catalog-preview-stage
        className="flex size-full items-center justify-center"
      >
        <div
          className="relative shrink-0"
          style={{ width: width * scale, height: height * scale }}
        >
          <div
            data-catalog-preview-content
            {...cardFrameAttributes(frame)}
            data-card-shadow={
              definition.surface.frameBorder === "visible"
                ? frame?.shadow
                : undefined
            }
            aria-hidden="true"
            inert
            className={`absolute top-0 left-0 isolate origin-top-left ${unclipped ? "" : "overflow-hidden"} rounded-(--ui-radius-tile) ${definition.surface.frameBorder === "none" ? "" : "border border-ui-border-tile"}`}
            style={{
              borderWidth:
                definition.surface.frameBorder === "visible"
                  ? "var(--ui-tile-border-width)"
                  : undefined,
              width,
              height,
              transform: `scale(${scale})`,
            }}
          >
            <CatalogTile kind={kind} size={resolved} />
          </div>
        </div>
      </div>
    </HomeSurface>
  )
}

function CatalogTile({
  kind,
  size,
}: {
  kind: CatalogComponentKind
  size?: GridItemSize
}) {
  const { t } = useTranslation()
  const item = createCatalogComponent(kind, size)
  if (item.kind === "button-slot")
    item.controls = [
      {
        id: "slot-preview-components",
        kind: "system",
        action: "open-components",
      },
      { id: "slot-preview-settings", kind: "system", action: "open-settings" },
    ]
  if (item.kind === "todo") {
    item.tasks = [
      { id: "1", text: t("grid.dialog.previewTaskPlan"), done: true },
      { id: "2", text: t("grid.dialog.previewTaskRead"), done: false },
    ]
  }
  if (item.kind === "dot-canvas") {
    const pixels = Array.from({ length: 576 }, (_, i) => {
      const x = i % 24
      const y = Math.floor(i / 24)
      if (x < 3 || x > 20 || y < 3 || y > 20) return ""
      if (x >= 16 && x <= 18 && y >= 5 && y <= 7) return "#f4c76b"
      if (y >= 12 + Math.abs(x - 15) && y <= 20) return "#3291ff"
      if (y >= 8 + Math.abs(x - 8) && y <= 20) return "#75c8e8"
      return ""
    })
    const dimensions = canvasDimensions(item.size)
    item.pixels = resizeDots(pixels, 24, dimensions.columns, dimensions.rows)
    item.pixelColumns = dimensions.columns
  }
  return <TileRenderer item={item} preview sample onOpen={() => {}} />
}
