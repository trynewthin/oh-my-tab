import { useCardFrameAttributes } from "@/components/grid/shared/use-card-frame"
import { cardScope } from "@/lib/appearance/card-frame"
import type { CSSProperties } from "react"
import { TileRenderer } from "@/components/grid/tile-renderer"
import { gridTrackWidth } from "@/lib/grid/grid-layout"
import { getItemGridDimensions } from "@/lib/grid/registry"
import type { FolderItem, TabItem } from "@/lib/grid/types"

export default function AppearancePreviewTile({
  item,
  className = "",
  style,
}: {
  item: FolderItem | TabItem
  className?: string
  style?: CSSProperties
}) {
  const { width, height } = getItemGridDimensions(item)
  const folder = item.kind === "folder"
  const frame = useCardFrameAttributes(cardScope(item))

  return (
    <div
      data-appearance-preview-size={item.size}
      {...frame}
      className={`absolute isolate ${folder ? "rounded-(--ui-radius-tile) border border-transparent" : ""} ${className}`}
      style={{
        ...style,
        width: gridTrackWidth(width),
        height: gridTrackWidth(height),
      }}
    >
      <TileRenderer item={item} preview onOpen={() => {}} />
    </div>
  )
}
