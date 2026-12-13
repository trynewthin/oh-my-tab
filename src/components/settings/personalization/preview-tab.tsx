import type { CSSProperties } from "react"
import type { TabSize } from "@/lib/grid/types"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import AppearancePreviewTile from "./appearance-preview-tile"
import {
  previewBookmarks,
  previewEntry,
  type PreviewBookmark,
} from "./preview-bookmarks"

export default function PreviewTab({
  site,
  size,
  className,
  index = 0,
}: {
  site: PreviewBookmark
  size: TabSize
  className?: string
  index?: number
}) {
  const color = useHomeSettingsStore((state) =>
    site === "home" ? state.color : previewBookmarks[site].color
  )
  const dynamicEffect = useHomeSettingsStore(
    (state) => state.newTabsDynamicEffect
  )
  return (
    <AppearancePreviewTile
      className={className}
      style={{ "--index": index } as CSSProperties}
      item={{ ...previewEntry(site), kind: "tab", size, color, dynamicEffect }}
    />
  )
}
