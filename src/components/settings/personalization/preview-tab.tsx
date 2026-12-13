import type { CSSProperties } from "react"
import type { TabSize } from "@/lib/grid/types"
import type { HomeMaterial } from "@/lib/material/registry"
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
  texture,
  dynamicEffect: dynamicEffectOverride,
}: {
  site: PreviewBookmark
  size: TabSize
  className?: string
  index?: number
  texture?: HomeMaterial
  dynamicEffect?: boolean
}) {
  const color = useHomeSettingsStore((state) =>
    site === "home" ? state.color : previewBookmarks[site].color
  )
  const savedDynamicEffect = useHomeSettingsStore(
    (state) => state.newTabsDynamicEffect
  )
  const dynamicEffect = dynamicEffectOverride ?? savedDynamicEffect
  return (
    <AppearancePreviewTile
      className={className}
      style={{ "--index": index } as CSSProperties}
      item={{
        ...previewEntry(site),
        kind: "tab",
        size,
        color,
        dynamicEffect,
        ...(texture ? { texture } : {}),
      }}
    />
  )
}
