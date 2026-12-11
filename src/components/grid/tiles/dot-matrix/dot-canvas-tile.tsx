import { useTranslation } from "react-i18next"
import { canvasDimensions, resizeDots } from "@/lib/grid/dot-canvas-data"
import type { GridItem } from "@/lib/grid/types"
import DotArt from "./dot-art"

export default function DotCanvasTile({
  item,
  onOpen,
}: {
  item: Extract<GridItem, { kind: "dot-canvas" }>
  onOpen: () => void
}) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      aria-label={t("grid.dotCanvas.editCanvas", { name: item.name })}
      onClick={onOpen}
      className="flex h-full w-full flex-col rounded-[inherit] bg-transparent text-left"
    >
      <div className="min-h-0 w-full flex-1 overflow-hidden rounded-[inherit]">
        <DotArt
          pixels={resizeDots(
            item.pixels,
            item.pixelColumns,
            canvasDimensions(item.size).columns,
            canvasDimensions(item.size).rows
          )}
          pixelColumns={canvasDimensions(item.size).columns}
        />
      </div>
    </button>
  )
}
