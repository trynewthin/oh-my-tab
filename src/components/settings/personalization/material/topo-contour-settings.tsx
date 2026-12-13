import { useTranslation } from "react-i18next"
import TopoContourSurface from "@/components/effects/topo-contour-surface"
import AppearanceTabs from "@/components/settings/personalization/appearance-tabs"
import {
  applyTopoContourPreset,
  DEFAULT_TOPO_CONTOUR,
  matchTopoContourPreset,
  topoContourPresets,
  topoContourRanges,
  topoContourShadings,
  type TopoContourSettings,
} from "@/lib/material/topo-contour"
import CanvasMaterialSettings, {
  type CanvasMaterialFieldsProps,
} from "./canvas-material-settings"

export default function TopoContourSettingsFields(
  props: CanvasMaterialFieldsProps<TopoContourSettings>
) {
  const { t } = useTranslation()
  return (
    <CanvasMaterialSettings
      {...props}
      material="topoContour"
      presets={topoContourPresets}
      ranges={topoContourRanges}
      defaults={DEFAULT_TOPO_CONTOUR}
      applyPreset={applyTopoContourPreset}
      matchPreset={matchTopoContourPreset}
      renderPresetThumbnail={(preset, params) => (
        <TopoContourSurface
          color={props.color}
          textureId={`topo-preset-${preset}`}
          params={params}
          coverage={100}
          thumbnail
          transparent
        />
      )}
      extraFields={(change) => (
        <AppearanceTabs
          label={t("settings.material.topoContour.shading")}
          options={topoContourShadings}
          value={props.value.shading}
          onChange={(shading) => change({ shading })}
          getOptionLabel={(shading) =>
            t(`settings.material.topoContour.shadings.${shading}`)
          }
        />
      )}
    />
  )
}
