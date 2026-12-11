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

export default function SunCausticsSettingsFields(
  props: CanvasMaterialFieldsProps<SunCausticsSettings>
) {
  return (
    <CanvasMaterialSettings
      {...props}
      material="sunCaustics"
      presets={sunCausticsPresets}
      ranges={sunCausticsRanges}
      defaults={DEFAULT_SUN_CAUSTICS}
      applyPreset={applySunCausticsPreset}
      matchPreset={matchSunCausticsPreset}
    />
  )
}
