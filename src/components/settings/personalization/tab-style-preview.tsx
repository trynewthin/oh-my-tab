import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import { createTabItem } from "@/lib/grid/factory"
import type { TabItem, TabSize } from "@/lib/grid/types"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import AppearancePreviewStage from "./appearance-preview-stage"
import AppearancePreviewTile from "./appearance-preview-tile"

const appIcon = `${import.meta.env.BASE_URL}icons/mark-128.png`

function previewTab(name: string, size: TabSize): TabItem {
  return {
    ...createTabItem({ name, url: "https://oh-my-tab.example" }),
    size,
    icon: appIcon,
  }
}

export default function TabStylePreview({ size }: { size?: TabSize }) {
  const { t } = useTranslation()
  const color = useHomeSettingsStore((state) => state.color)
  const dynamicEffect = useHomeSettingsStore(
    (state) => state.newTabsDynamicEffect
  )
  const samples = useMemo(
    () =>
      size
        ? [
            {
              item: previewTab("Oh My Tab", size),
              className: "top-1/2 left-1/2 -translate-1/2",
            },
          ]
        : [
            {
              item: previewTab("Oh My Tab", "square-large"),
              className: "top-4 left-4",
            },
            {
              item: previewTab(t("settings.previews.newTab"), "medium"),
              className: "top-[54px] left-[318px]",
            },
            {
              item: previewTab(t("settings.previews.extensions"), "small"),
              className: "top-[205px] left-[318px]",
            },
            {
              item: previewTab("Oh My Tab", "square-medium"),
              className: "top-[54px] left-[620px]",
            },
            {
              item: previewTab(t("settings.previews.settings"), "square-small"),
              className: "top-[205px] left-[620px]",
            },
          ],
    [size, t]
  )
  return (
    <AppearancePreviewStage
      fitTiles
      tileWidth={size ? 318 : 771}
      tileHeight={!size || size === "square-large" ? 318 : 168}
    >
      {samples.map(({ item, className }) => (
        <AppearancePreviewTile
          key={item.id}
          item={{ ...item, color, dynamicEffect }}
          className={className}
        />
      ))}
    </AppearancePreviewStage>
  )
}
