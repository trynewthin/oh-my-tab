import { TileRenderer } from "@/components/grid/tile-renderer"
import { gridTrackWidth } from "@/lib/grid/grid-layout"
import { getItemGridDimensions } from "@/lib/grid/registry"
import type { FolderItem, TabItem } from "@/lib/grid/types"

export default function AppearancePreviewTile({
  item,
  className,
}: {
  item: FolderItem | TabItem
  className: string
}) {
  const { width, height } = getItemGridDimensions(item)
  const folder = item.kind === "folder"

  return (
    <div
      data-appearance-preview-size={item.size}
      className={`absolute isolate ${folder ? "rounded-(--ui-radius-tile) border border-transparent" : ""} ${className}`}
      style={{
        width: gridTrackWidth(width),
        height: gridTrackWidth(height),
      }}
    >
      <TileRenderer item={item} preview onOpen={() => {}} />
    </div>
  )
}
