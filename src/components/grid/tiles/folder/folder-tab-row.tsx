import type { HomeMaterial } from "@/lib/material/registry"
import TabBackground from "@/components/grid/shared/tab-background"
import TabUI from "@/components/grid/tiles/bookmark/tab-ui"
import TabSurface from "@/components/grid/shared/tab-surface"
import type { TabEntry, TabItem } from "@/lib/grid/types"
import { TEXTURE_STEP } from "@/components/effects/texture-grid"

export type FolderTabRendererProps = {
  tab: TabEntry
  material: HomeMaterial
  color: string
  folderId: string
  index: number
  surface: "preview" | "dialog"
  rowPitch?: number
  textureId?: string
  animated?: boolean
}

export default function FolderTabRow({
  tab,
  material,
  color,
  folderId,
  textureId = folderId,
  index = 0,
  rowPitch,
  animated = false,
  entrance = false,
  preview = false,
}: {
  tab: TabEntry
  material: HomeMaterial | undefined
  color: string
  folderId: string
  textureId?: string
  index?: number
  // Convert the row pitch to texture rows; it must never shift local geometry.
  rowPitch?: number
  animated?: boolean
  entrance?: boolean
  preview?: boolean
}) {
  const item: TabItem = {
    ...tab,
    kind: "tab",
    size: "small",
    color,
    texture: material,
  }
  return (
    <div className="pointer-events-auto relative isolate h-full min-w-0 shrink-0">
      <TabSurface size="small" showShadow>
        <TabBackground
          item={item}
          textureId={textureId}
          textureOffsetY={rowPitch === 0 ? 0 : index * (rowPitch ?? 54)}
          textureRow={index * Math.round((rowPitch ?? 54) / TEXTURE_STEP)}
          animated={animated}
          entrance={entrance}
        />
        <TabUI item={item} preview={preview} compact />
      </TabSurface>
    </div>
  )
}
