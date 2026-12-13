import PreviewSettings from "../shared/preview-settings"
import { FolderSimple } from "@phosphor-icons/react"
import { folderFields, type FolderStyle } from "@/lib/home/folder-settings"
import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createFolderItem } from "@/lib/grid/factory"
import { previewEntry } from "./preview-bookmarks"
import PreviewTab from "./preview-tab"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import SettingItem from "../shared/setting-item"
import AppearancePreviewStage from "./appearance-preview-stage"
import AppearancePreviewTile from "./appearance-preview-tile"
import CardStyleSection from "./card-style-section"
import { tileAppearanceLevels } from "@/lib/appearance/tile-appearance"
import AppearanceTabs from "./appearance-tabs"

function buildPreview(name: string) {
  const cover = createFolderItem({
    name,
    tabs: (["home", "bloom", "tempo", "sunny"] as const).map(previewEntry),
  })
  const spread = createFolderItem({
    name,
    color: "#8b73ef",
    tabs: (
      [
        "home",
        "orbit",
        "bloom",
        "folio",
        "tempo",
        "palette",
        "sunny",
        "studio",
      ] as const
    ).map(previewEntry),
  })
  return [cover, { ...spread, size: "wide" }] as const
}

const folderStyleKeys = {
  linked: "settings.folders.linked",
  classic: "settings.folders.classic",
  noise: "settings.folders.noise",
  none: "settings.folders.none",
} as const

export default function FolderPane() {
  const { t } = useTranslation()
  const folderStyle = useHomeSettingsStore((state) => state.folderStyle)
  const setFolderStyle = useHomeSettingsStore((state) => state.setFolderStyle)
  const shadow = useHomeSettingsStore((state) => state.folderShadow)
  const setShadow = useHomeSettingsStore((state) => state.setFolderShadow)
  const solidBackground = useHomeSettingsStore(
    (state) => state.backgroundType === "solid"
  )
  const resetStyle = useHomeSettingsStore((state) => state.resetFolderStyle)
  const [single, wide] = useMemo(
    () => buildPreview(t("settings.previews.favorites")),
    [t]
  )
  const materialShadow =
    folderStyle === "none" && solidBackground ? "none" : "small"

  return (
    <PreviewSettings
      label={t("settings.tabs.configuration")}
      preview={
        <AppearancePreviewStage scene="folders">
          <div className="album-extras">
            <PreviewTab
              site="sunny"
              size="square-small"
              className="album-upper"
            />
            <PreviewTab
              site="bloom"
              size="square-small"
              className="album-lower"
            />
          </div>
          <div className="album-extras album-end">
            <PreviewTab
              site="orbit"
              size="square-small"
              className="album-upper"
            />
            <PreviewTab
              site="tempo"
              size="square-small"
              className="album-lower"
            />
          </div>
          <div className="preview-album">
            <div className="album-page album-right">
              <AppearancePreviewTile item={wide} className="album-recto" />
            </div>
            <div className="album-page album-leaf">
              <AppearancePreviewTile item={single} className="album-cover" />
              <AppearancePreviewTile item={wide} className="album-verso" />
            </div>
          </div>
        </AppearancePreviewStage>
      }
    >
      <CardStyleSection
        title={t("settings.folders.title")}
        icon={<FolderSimple />}
        resetLabel={t("settings.folders.resetStyle")}
        onReset={resetStyle}
      >
        <SettingItem
          label={t("settings.folders.texture")}
          htmlFor="folder-style"
        >
          <Select<FolderStyle>
            value={folderStyle}
            onValueChange={(value) => {
              if (value) setFolderStyle(value)
            }}
          >
            <SelectTrigger id="folder-style" className="w-full">
              <SelectValue>{t(folderStyleKeys[folderStyle])}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {folderFields.folderStyle.options.map((style) => (
                <SelectItem key={style} value={style}>
                  {t(folderStyleKeys[style])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingItem>
        <AppearanceTabs
          label={t("settings.uiAppearance.shadow")}
          options={tileAppearanceLevels}
          value={shadow === "auto" ? materialShadow : shadow}
          onChange={setShadow}
        />
      </CardStyleSection>
    </PreviewSettings>
  )
}
