import SunCausticsSurface from "@/components/effects/sun-caustics-surface"
import {
  applySunCausticsPreset,
  DEFAULT_SUN_CAUSTICS,
  matchSunCausticsPreset,
  sunCausticsPresets,
  sunCausticsRanges,
  type SunCausticsSettings,
} from "@/lib/material/sun-caustics"
import CanvasMaterialSettings, {
  type CanvasMaterialFieldsProps,
} from "./canvas-material-settings"

const primaryRanges = ["speed"] as const

export default function SunCausticsSettingsFields(
  props: CanvasMaterialFieldsProps<SunCausticsSettings>
) {
  return (
    <CanvasMaterialSettings
      {...props}
      material="sunCaustics"
      presets={sunCausticsPresets}
      ranges={sunCausticsRanges}
      primaryRanges={primaryRanges}
      defaults={DEFAULT_SUN_CAUSTICS}
      applyPreset={applySunCausticsPreset}
      matchPreset={matchSunCausticsPreset}
      renderPresetThumbnail={(preset, params) => (
        <SunCausticsSurface
          color={props.color}
          textureId={`sun-caustics-preset-${preset}`}
          params={params}
          coverage={100}
          thumbnail
          transparent
        />
      )}
    />
  )
}
