import { useTranslation } from "react-i18next"
import {
  tileAppearanceLevels,
  tileBorderLevel,
  tileBorderStroke,
  type TileAppearanceLevel,
} from "@/lib/tile-appearance"
import type { FolderBorder } from "@/lib/folder-border"
import AppearanceTabs from "./appearance-tabs"

type Stroke = Pick<FolderBorder, "style" | "width" | "opacity">

export default function TileBorderLevelField({
  stroke,
  level: levelOverride,
  onChange,
}: {
  stroke: Stroke
  level?: TileAppearanceLevel | null
  onChange: (stroke: Stroke) => void
}) {
  const { t } = useTranslation()
  const level =
    levelOverride === undefined ? tileBorderLevel(stroke) : levelOverride
  return (
    <AppearanceTabs
      label={t("settings.uiAppearance.border")}
      options={tileAppearanceLevels}
      value={level}
      hint={
        level === null ? t("settings.uiAppearance.legacyBorder") : undefined
      }
      onChange={(next) => onChange(tileBorderStroke(next, stroke.style))}
    />
  )
}
