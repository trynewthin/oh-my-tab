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
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import SettingItem from "../shared/setting-item"
import AppearancePreviewStage from "./appearance-preview-stage"
import AppearancePreviewTile from "./appearance-preview-tile"
import CardStyleSection from "./card-style-section"
import { tileAppearanceLevels } from "@/lib/appearance/tile-appearance"
import AppearanceTabs from "./appearance-tabs"

const flightPath = "M 8 71 Q 94 -46 180 71"

function buildPreview(t: (key: string) => string) {
  const favorites = createFolderItem({
    name: t("settings.previews.favorites"),
    tabs: [
      previewEntry("home"),
      previewEntry("bloom"),
      previewEntry("tempo"),
      previewEntry("sunny"),
    ],
  })
  const readLater = createFolderItem({
    name: t("settings.previews.readLater"),
    color: "#9373e7",
    tabs: [
      previewEntry("orbit"),
      previewEntry("folio"),
      previewEntry("bloom"),
      previewEntry("palette"),
      previewEntry("tempo"),
      previewEntry("sunny"),
      previewEntry("home"),
    ],
  })
  return [favorites, { ...readLater, size: "wide" }] as const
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
  const [favorites, readLater] = useMemo(() => buildPreview(t), [t])
  const materialShadow =
    folderStyle === "none" && solidBackground ? "none" : "small"

  return (
    <PreviewSettings
      label={t("settings.tabs.configuration")}
      preview={
        <AppearancePreviewStage scene="folders">
          <AppearancePreviewTile item={favorites} className="folder-source" />
          <AppearancePreviewTile
            item={readLater}
            className="folder-destination"
          />
          <div className="folder-flight">
            <svg viewBox="0 0 188 76" fill="none" preserveAspectRatio="none">
              <path
                d={flightPath}
                stroke="currentColor"
                strokeDasharray="3 5"
                strokeWidth="1.5"
              />
            </svg>
            <div
              className="bookmark-route"
              style={{ offsetPath: `path("${flightPath}")` }}
            >
              <svg
                className="flying-bookmark"
                viewBox="0 0 32 36"
                fill="currentColor"
              >
                <path d="M5 5Q5 2 8 2H24Q27 2 27 5V32L16 25 5 32Z" />
                <path
                  d="M11 10H21M11 15H18"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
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
